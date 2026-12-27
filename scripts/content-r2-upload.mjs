/**
 * Phase 2：R2 内容增量上传器（默认 dry-run；只有显式 --apply 才会联网）。
 *
 * 用法（在仓库根目录运行）：
 *   node scripts/content-r2-upload.mjs                       # 默认 dry-run：只校验清单并打印上传计划（无网络、不读凭据）
 *   node scripts/content-r2-upload.mjs --only=packs/ket-core/2026.12.22.6/
 *   node scripts/content-r2-upload.mjs --apply --concurrency=4        # 仅 Phase 3 获得授权后使用
 *
 * 安全约束（全部来自已确认的 Phase 2 方案）：
 * - 上传前校验 manifest 结构 / key 白名单 / 源文件 realpath 不越界 / 重新读取源文件核对 sha256 与大小；
 * - HEAD 只有明确 404 才视为“不存在”；403 / 429 / 5xx / 网络错误（重试后仍失败）→ 该对象失败，绝不 PUT；
 * - 增量：HEAD 200 且 x-amz-meta-sha256 与 content-length 同时匹配 → skip；不可变对象不匹配默认拒绝覆盖（conflict，
 *   仅 --force 才覆盖）；可变 catalog 不匹配则覆盖上传；
 * - catalog 上传前验证清单里**全部**不可变对象在 R2 上 200 且 SHA256/长度一致（--only/--limit/--force 不能绕过）；
 *   任一不可变对象本次上传失败或远端校验失败 → 跳过全部 catalog，退出码 1；
 * - 不提供、不调用任何 DELETE 请求；不做垃圾回收；
 * - 报告记录 key / 源文件 / sha256 / 大小 / 缓存策略 / 执行结果；绝不输出凭据。
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  BUCKET_NAME,
  EMPTY_SHA256,
  buildHeadHeaders,
  buildPutHeaders,
  classifyKey,
  decideUploadAction,
  encodeR2Key,
  evaluateHeadMatch,
  isRetryableStatus,
  orderObjects,
  shouldSkipCatalogPublish,
  withRetry,
} from './lib/r2-s3.mjs'
import { validatePlanManifest, verifyObjectFile } from './lib/content-plan.mjs'

const root = process.cwd()
const args = process.argv.slice(2)
const has = (name) => args.includes(`--${name}`)
const arg = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : undefined
}
const die = (message) => {
  console.error(`[content-r2-upload] ${message}`)
  process.exit(1)
}

/* ---------- 参数解析（拒绝未知参数，避免拼写错误导致意外行为） ---------- */
const booleanFlags = new Set(['--apply', '--dry-run', '--force'])
const valueFlags = new Set(['--out', '--only', '--limit', '--concurrency', '--report'])
for (const a of args) {
  if (a.startsWith('--')) {
    const eq = a.indexOf('=')
    const name = eq >= 0 ? a.slice(0, eq) : a
    if (booleanFlags.has(name)) {
      if (eq >= 0) die(`参数 ${name} 不接受值: ${a}`)
    } else if (valueFlags.has(name)) {
      if (eq < 0) die(`参数 ${name} 需要写成 ${name}=<值>`)
    } else {
      die(`未知参数: ${a}`)
    }
  } else {
    die(`未知参数: ${a}`)
  }
}
const apply = has('apply')
if (has('dry-run') && apply) die('--dry-run 与 --apply 不能同时使用')
const force = has('force')

const only = arg('only')
if (only !== undefined && !only) die('--only 不能为空')
const limitRaw = arg('limit')
let limit = null
if (limitRaw !== undefined) {
  if (!/^\d+$/.test(limitRaw) || Number(limitRaw) < 1) die(`--limit 必须是 >=1 的整数: ${limitRaw}`)
  limit = Number(limitRaw)
}
const concurrencyRaw = arg('concurrency')
let concurrency = 4
if (concurrencyRaw !== undefined) {
  if (!/^\d+$/.test(concurrencyRaw) || Number(concurrencyRaw) < 1 || Number(concurrencyRaw) > 16) {
    die(`--concurrency 必须是 1..16 的整数: ${concurrencyRaw}`)
  }
  concurrency = Number(concurrencyRaw)
}

function resolveDeliveryPath(value, label) {
  const posix = String(value).replace(/\\/g, '/')
  if (path.isAbsolute(value) || posix.startsWith('/') || posix.split('/').includes('..')) {
    die(`${label} 必须是仓库内相对路径且不能包含 ..: ${value}`)
  }
  const abs = path.resolve(root, posix)
  const rel = path.relative(root, abs).split(path.sep).join('/')
  if (rel !== 'delivery' && !rel.startsWith('delivery/')) {
    die(`${label} 必须在仓库 delivery/ 目录下（当前解析为 ${rel || '<repo root>'}）`)
  }
  return { rel, abs }
}

const outArg = arg('out') ?? 'delivery/r2-content'
const outInfo = resolveDeliveryPath(outArg, '--out')
const outDir = outInfo.rel
const reportArg = arg('report')
let reportInfo = null
if (reportArg !== undefined) {
  if (!reportArg) die('--report 不能为空')
  reportInfo = resolveDeliveryPath(reportArg, '--report')
}

/* ---------- 读取并校验 manifest（dry-run 也会执行） ---------- */
const manifestAbs = path.join(outInfo.abs, 'manifest.json')
let plan
try {
  plan = JSON.parse(fs.readFileSync(manifestAbs, 'utf8'))
} catch (error) {
  die(`无法读取 staging manifest（${path.relative(root, manifestAbs)}）：请先运行 node scripts/content-r2-stage.mjs（${error instanceof Error ? error.message : String(error)}）`)
}
const validation = validatePlanManifest(plan, { outDir })
if (!validation.ok) {
  console.error(`[content-r2-upload] manifest 结构校验失败（${validation.errors.length} 项）：`)
  for (const line of validation.errors.slice(0, 50)) console.error(`  - ${line}`)
  process.exit(1)
}

/* ---------- 选择对象（校验先行，--only/--limit 只缩小处理范围，不改变任何检查） ---------- */
function matchesOnly(key, prefix) {
  if (key === prefix) return true
  return key.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`)
}
let selected = orderObjects(plan.objects)
if (only !== undefined) selected = selected.filter((o) => matchesOnly(o.key, only))
if (limit !== null) selected = selected.slice(0, limit)

const selectedCatalogs = selected.filter((o) => classifyKey(o.key)?.group === 'catalog')
const selectedImmutable = selected.filter((o) => o.immutable)
const allImmutable = orderObjects(plan.objects.filter((o) => o.immutable))

const groupCounts = {}
const selectedBytes = selected.reduce((sum, o) => sum + o.size, 0)
for (const o of selected) {
  const g = classifyKey(o.key)?.group ?? 'unknown'
  groupCounts[g] = (groupCounts[g] ?? 0) + 1
}

/* ---------- dry-run（默认）：不读凭据、不发起任何网络请求 ---------- */
if (!apply) {
  console.log(
    JSON.stringify(
      {
        mode: 'dry-run',
        note: '未发起任何网络请求；只有显式 --apply（Phase 3 获得授权后）才会上传',
        bucket: BUCKET_NAME,
        outDir,
        totalObjects: plan.objects.length,
        selectedObjects: selected.length,
        selectedBytes,
        groups: groupCounts,
        only: only ?? null,
        limit,
        force,
        catalogsWillBeLast: selectedCatalogs.map((o) => o.key),
        immutableGateCountOnApply: allImmutable.length,
        preview: selected.slice(0, 10).map((o) => o.key),
      },
      null,
      2,
    ),
  )
  process.exit(0)
}

/* ---------- --apply：凭据只从 process.env / .env 读取（绝不打印） ---------- */
function loadDotEnv(file) {
  const out = {}
  if (!fs.existsSync(file)) return out
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const text = line.trim()
    if (!text || text.startsWith('#') || !text.includes('=')) continue
    const i = text.indexOf('=')
    out[text.slice(0, i).trim()] = text.slice(i + 1).trim().replace(/^["']|["']$/g, '')
  }
  return out
}
const dotEnv = loadDotEnv(path.join(root, '.env'))
const pickCred = (name) => {
  const fromProcess = process.env[name]
  if (typeof fromProcess === 'string' && fromProcess.trim()) return fromProcess.trim()
  return typeof dotEnv[name] === 'string' ? dotEnv[name].trim() : ''
}
const endpoint = pickCred('CLOUDFLARE_R2_ENDPOINT').replace(/\/+$/, '')
const accessKey = pickCred('CLOUDFLARE_R2_ACCESS_KEY_ID')
const secretKey = pickCred('CLOUDFLARE_R2_SECRET_ACCESS_KEY')
if (!endpoint || !accessKey || !secretKey) {
  die('缺少 R2 凭据（CLOUDFLARE_R2_ENDPOINT / CLOUDFLARE_R2_ACCESS_KEY_ID / CLOUDFLARE_R2_SECRET_ACCESS_KEY；process.env 优先，其次 .env）')
}
let host
try {
  const parsed = new URL(endpoint)
  if (!parsed.host || (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')) throw new Error('invalid endpoint')
  host = parsed.host
} catch {
  die('CLOUDFLARE_R2_ENDPOINT 不是合法 URL')
}

const BUCKET = BUCKET_NAME
const ATTEMPTS = 3
const DELAYS = [500, 1500]
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function objectBase(object) {
  return {
    key: object.key,
    group: classifyKey(object.key)?.group ?? object.group,
    immutable: Boolean(object.immutable),
    source: object.file,
    size: object.size,
    sha256: object.sha256,
    contentType: object.contentType,
    cacheControl: object.cacheControl,
  }
}

async function headRemote(key) {
  const { headers } = buildHeadHeaders({ bucket: BUCKET, key, host, now: new Date(), accessKey, secretKey })
  const url = `${endpoint}/${BUCKET}/${encodeR2Key(key)}`
  return withRetry(
    async () => {
      try {
        const res = await fetch(url, {
          method: 'HEAD',
          headers,
          signal: AbortSignal.timeout(20000),
        })
        return { ok: true, status: res.status, headers: res.headers, error: null }
      } catch (error) {
        return {
          ok: false,
          status: 0,
          headers: null,
          error: error instanceof Error ? error.message : String(error),
        }
      }
    },
    { attempts: ATTEMPTS, delays: DELAYS, sleep, shouldRetry: (r) => !r.ok || isRetryableStatus(r.status) },
  )
}

async function putRemote(object, buffer) {
  const { headers } = buildPutHeaders({
    bucket: BUCKET,
    key: object.key,
    host,
    payloadHash: object.sha256,
    size: object.size,
    contentType: object.contentType,
    cacheControl: object.cacheControl,
    now: new Date(),
    accessKey,
    secretKey,
  })
  const url = `${endpoint}/${BUCKET}/${encodeR2Key(object.key)}`
  return withRetry(
    async () => {
      try {
        const res = await fetch(url, {
          method: 'PUT',
          headers,
          body: buffer,
          signal: AbortSignal.timeout(60000),
        })
        return { ok: true, status: res.status, error: null }
      } catch (error) {
        return {
          ok: false,
          status: 0,
          error: error instanceof Error ? error.message : String(error),
        }
      }
    },
    { attempts: ATTEMPTS, delays: DELAYS, sleep, shouldRetry: (r) => !r.ok || isRetryableStatus(r.status) },
  )
}

async function processObject(object) {
  const base = objectBase(object)

  // 1) 上传前重新读取源文件并核对 sha256 / size / realpath（--force / --only / --limit 都不能跳过）
  const verified = verifyObjectFile({ root, outDir, object })
  if (!verified.ok) {
    return { ...base, action: 'failed', reason: `local-${verified.reason}` }
  }

  // 2) HEAD（429/5xx/网络错误已有限重试；最终失败 → 绝不进入 PUT 判断）
  const head = await headRemote(object.key)
  const headStatus = head.ok ? head.status : 0
  const decision = decideUploadAction({
    headStatus,
    headHeaders: head.headers,
    localSha256: object.sha256,
    localSize: object.size,
    immutable: object.immutable,
    force,
  })
  if (decision.action === 'skip') {
    return { ...base, action: 'skipped', reason: decision.reason, httpStatus: headStatus }
  }
  if (decision.action !== 'upload') {
    // conflict（不可变对象远端内容不一致）/ blocked（HEAD 403、429、5xx 或网络错误）
    return {
      ...base,
      action: 'failed',
      reason: decision.reason,
      httpStatus: headStatus || undefined,
      ...(head.error && decision.action === 'blocked' ? { error: head.error } : {}),
    }
  }

  // 3) PUT（可重试的瞬时错误有限重试；4xx 不重试）
  const put = await putRemote(object, verified.buffer)
  if (!put.ok || put.status < 200 || put.status >= 300) {
    return {
      ...base,
      action: 'failed',
      reason: 'put-error',
      httpStatus: put.status || undefined,
      ...(put.error ? { error: put.error } : {}),
    }
  }
  return { ...base, action: 'uploaded', reason: decision.reason, httpStatus: put.status }
}

async function runPool(items, limitCount, worker) {
  const results = new Array(items.length)
  let next = 0
  const size = Math.min(limitCount, items.length)
  const runners = Array.from({ length: size }, async () => {
    for (;;) {
      const index = next
      next += 1
      if (index >= items.length) return
      results[index] = await worker(items[index], index)
    }
  })
  await Promise.all(runners)
  return results
}

async function safeProcess(object) {
  try {
    return await processObject(object)
  } catch (error) {
    return { ...objectBase(object), action: 'failed', reason: 'exception', error: error instanceof Error ? error.message : String(error) }
  }
}

/** catalog 上传前的硬门槛：清单中全部不可变对象必须在 R2 200 且 sha256/长度与清单一致。 */
async function verifyImmutableGate(objects) {
  const failures = []
  await runPool(objects, concurrency, async (object) => {
    const head = await headRemote(object.key)
    if (!head.ok) {
      failures.push({ key: object.key, status: 0, error: head.error ?? 'network-error' })
      return
    }
    if (head.status !== 200) {
      failures.push({ key: object.key, status: head.status, error: head.status === 404 ? 'missing' : 'head-error' })
      return
    }
    const evaluated = evaluateHeadMatch({
      headHeaders: head.headers,
      localSha256: object.sha256,
      localSize: object.size,
    })
    if (!evaluated.match) {
      failures.push({ key: object.key, status: head.status, error: evaluated.reason })
    }
  })
  return { checked: objects.length, passed: objects.length - failures.length, failed: failures.length, failures }
}

/* ---------- 执行上传：先不可变（并发），全部结束后再 gate + catalog（串行） ---------- */
const startedAt = new Date()
const entries = []

const immutableResults = await runPool(selectedImmutable, concurrency, safeProcess)
entries.push(...immutableResults)

let gate = null
let catalogSkipped = false
if (selectedCatalogs.length > 0) {
  gate = await verifyImmutableGate(allImmutable)
  const immutableUploadFailures = immutableResults.filter((e) => e.action === 'failed')
  if (shouldSkipCatalogPublish({ remoteGateFailures: gate.failed, immutableUploadFailures: immutableUploadFailures.length })) {
    catalogSkipped = true
    for (const object of selectedCatalogs) {
      entries.push({
        ...objectBase(object),
        action: 'skipped',
        reason:
          immutableUploadFailures.length > 0
            ? 'immutable-upload-failed'
            : 'immutable-remote-gate-failed',
      })
    }
  } else {
    for (const object of selectedCatalogs) {
      entries.push(await safeProcess(object))
    }
  }
}

const finishedAt = new Date()
const totals = {
  objects: selected.length,
  uploaded: entries.filter((e) => e.action === 'uploaded').length,
  skipped: entries.filter((e) => e.action === 'skipped').length,
  failed: entries.filter((e) => e.action === 'failed').length,
  bytes: entries.filter((e) => e.action === 'uploaded').reduce((sum, e) => sum + e.size, 0),
}
const report = {
  schemaVersion: 1,
  startedAt: startedAt.toISOString(),
  finishedAt: finishedAt.toISOString(),
  durationMs: finishedAt.getTime() - startedAt.getTime(),
  bucket: BUCKET,
  outDir,
  only: only ?? null,
  limit,
  force,
  totals,
  gate,
  catalogSkipped,
  entries,
}
const stamp = finishedAt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
const reportRel = reportInfo ? reportInfo.rel : `delivery/r2-upload-report-${stamp}.json`
const reportAbs = reportInfo ? reportInfo.abs : path.resolve(root, reportRel)
fs.mkdirSync(path.dirname(reportAbs), { recursive: true })
fs.writeFileSync(reportAbs, `${JSON.stringify(report, null, 2)}\n`)

const failures = entries.filter((e) => e.action === 'failed')
console.log(
  JSON.stringify(
    {
      mode: 'apply',
      bucket: BUCKET,
      totals,
      catalogSkipped,
      gate: gate ? { checked: gate.checked, failed: gate.failed } : null,
      report: path.relative(root, reportAbs).split(path.sep).join('/'),
    },
    null,
    2,
  ),
)
if (failures.length) {
  console.error(`[content-r2-upload] 失败 ${failures.length} 项（前 20 项）：`)
  for (const f of failures.slice(0, 20)) {
    console.error(`  - ${f.key} [${f.action}/${f.reason}] status=${f.httpStatus ?? '-'}${f.error ? ` (${f.error})` : ''}`)
  }
}
if (gate && gate.failed > 0) {
  console.error(`[content-r2-upload] 不可变对象远端校验失败 ${gate.failed} 项（前 20 项）：`)
  for (const g of gate.failures.slice(0, 20)) {
    console.error(`  - ${g.key} status=${g.status} ${g.error}`)
  }
}
if (totals.failed > 0 || catalogSkipped) process.exitCode = 1
