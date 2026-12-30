#!/usr/bin/env node
/**
 * R2 内容远端校验（补 check-prod 盲点：check-prod 只验 Pages 站内兼容副本，不验 R2 最新/齐全）。
 *
 * 真源：本地内容源 + catalog（`buildContentPlan` 生成的对象清单，含 key / 大小 / sha256，
 * 并已校验 catalog → packs / pool 的引用完整性）。据此对 R2 公共域逐项 HEAD，确认：
 *   - 远端 catalog、内容包（manifest/pack）、词池（manifest/gz）、图片等对象真实可访问（200）；
 *   - 远端对象大小与本地清单一致（可用时比对 Content-Length）；
 *   - 媒体公开域（音频 / 图片）抽样可访问。
 *
 * 模式：
 *   node scripts/check-content-r2.mjs          # 快速（全部 catalog + 每类抽样；日常用）
 *   node scripts/check-content-r2.mjs --full   # 全量（清单内全部对象；发布后或定期用）
 *
 * 内容根解析：--base=<url> → 环境变量 VITE_CONTENT_BASE → .env.local 的 VITE_CONTENT_BASE。
 * 只读：只发 HEAD/GET，不使用凭据、不上传、不删除。退出码：0 全通过；1 有失败；2 配置缺失。
 */
import fs from 'node:fs'
import path from 'node:path'
import { buildContentPlan } from './lib/content-plan.mjs'
import { CATALOG_KEYS } from './lib/r2-s3.mjs'

const root = process.cwd()
const args = process.argv.slice(2)
const flag = (n) => args.includes(`--${n}`)
const arg = (n) => {
  const hit = args.find((a) => a.startsWith(`--${n}=`))
  return hit ? hit.slice(n.length + 3) : undefined
}
const die = (m, code = 1) => {
  console.error(`[check-content-r2] ${m}`)
  process.exit(code)
}

function readDotEnvLocal() {
  const out = {}
  const f = path.join(root, '.env.local')
  if (!fs.existsSync(f)) return out
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#') || !t.includes('=')) continue
    const i = t.indexOf('=')
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^["']|["']$/g, '')
  }
  return out
}
const dotEnvLocal = readDotEnvLocal()
const baseRaw = (arg('base') ?? process.env.VITE_CONTENT_BASE ?? dotEnvLocal.VITE_CONTENT_BASE ?? '').trim()
if (!baseRaw) die('缺少内容根：请配置 VITE_CONTENT_BASE（环境变量或 .env.local）或使用 --base=<url>', 2)
if (/\s/.test(baseRaw) || !/^https?:\/\//i.test(baseRaw)) die(`内容根不是合法的绝对 http(s) URL：${baseRaw}`, 2)
const BASE = baseRaw.replace(/\/+$/, '')
const full = flag('full')

// 本地真源清单 + 引用完整性（catalog → packs / pool）
const { plan, errors } = buildContentPlan({ root, outDir: 'delivery/r2-content' })
if (errors.length) {
  console.error(`[check-content-r2] 本地内容引用完整性校验失败（${errors.length} 项）：`)
  for (const e of errors.slice(0, 40)) console.error(`  - ${e}`)
  process.exit(1)
}
const objects = plan.objects
const byGroup = (g) => objects.filter((o) => o.group === g)
const catalogs = objects.filter((o) => CATALOG_KEYS.includes(o.key))
const packs = byGroup('packs')
const pools = byGroup('pool')
const images = byGroup('images')

function pickQuick(arr, n) {
  return arr.slice(0, n)
}
const targets = full
  ? objects.slice()
  : [...catalogs, ...pickQuick(packs, 3), ...pools, ...pickQuick(images, 5)]

function urlFor(key) {
  return `${BASE}/${key.split('/').map(encodeURIComponent).join('/')}`
}

async function head(url) {
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(20000) })
    const len = res.headers.get('content-length')
    return { status: res.status, length: len === null ? null : Number(len) }
  } catch (e) {
    return { status: 0, length: null, error: e instanceof Error ? e.message : String(e) }
  }
}

const failures = []
let passed = 0
for (const o of targets) {
  const r = await head(urlFor(o.key))
  if (r.status !== 200) {
    failures.push({ key: o.key, reason: r.status === 0 ? 'network-error' : r.status === 404 ? 'missing' : `http-${r.status}`, error: r.error })
    continue
  }
  if (r.length !== null && r.length !== o.size) {
    failures.push({ key: o.key, reason: 'size-mismatch', expected: o.size, got: r.length })
    continue
  }
  passed += 1
}

// 媒体公开域抽样（音频 / 图片；不在清单内、单独走 R2 媒体域）
const mediaSamples = ['w/available.mp3', 'e2/about_0.mp3', 'img/available.webp']
const mediaResults = []
for (const p of mediaSamples) {
  const r = await head(`${BASE}/${p}`)
  mediaResults.push({ path: p, status: r.status })
  if (r.status !== 200 && r.status !== 404) {
    // 404 允许（并非所有包/图都存在），但网络错误/5xx 视为失败
    failures.push({ key: p, reason: r.status === 0 ? 'media-network-error' : `media-http-${r.status}` })
  }
}

const summary = {
  mode: full ? 'full' : 'quick',
  base: BASE,
  totalInPlan: objects.length,
  checked: targets.length,
  passed,
  failed: failures.length,
  groups: { catalogs: catalogs.length, packs: packs.length, pool: pools.length, images: images.length },
  mediaSamples: mediaResults,
}
console.log(JSON.stringify(summary, null, 2))
if (failures.length) {
  console.error(`[check-content-r2] 失败 ${failures.length} 项：`)
  for (const f of failures.slice(0, 40)) console.error(`  - ${f.key} [${f.reason}]${f.expected !== undefined ? ` 期望 ${f.expected} 实得 ${f.got}` : ''}${f.error ? ` (${f.error})` : ''}`)
  process.exit(1)
}
console.log('[check-content-r2] 通过：R2 内容引用完整、公开域可访问。')
