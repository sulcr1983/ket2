// Phase 2：内容发布清单构建 / 校验（纯函数 + 可注入 fs 读取）。
// 只读取现有公开内容与 catalog（不改写任何受保护文件、不调用生成脚本、不发网络请求）。
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import {
  BUCKET_NAME,
  CATALOG_KEYS,
  classifyKey,
  contentTypeFor,
  isSha256Hex,
  orderObjects,
  sha256Hex,
} from './r2-s3.mjs'

export const PLAN_SCHEMA_VERSION = 1

/** 已在 R2 的既有内容前缀：本工具不上传、不重传、不删除，只在清单里注明。 */
export const EXISTING_R2_PREFIXES = ['w/', 'e2/', 'passage/', 's/', 'e/', 'q/', 'img/']

const PACK_BASE_URL = /^\/content\/packs\/([^/]+)\/([^/]+)$/
const POOL_GZIP_LEVEL = 9 // 与 scripts/prepare-pool-gz.mjs 一致

function toPosix(value) {
  return String(value).split(path.sep).join('/')
}

export function isPathInside(parent, child) {
  if (!parent || !child) return false
  const rel = path.relative(path.resolve(parent), path.resolve(child))
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel)
}

function walkFiles(dir, onError) {
  const out = []
  const visit = (current) => {
    let entries
    try {
      entries = fs.readdirSync(current, { withFileTypes: true })
    } catch (error) {
      onError(`无法读取目录 ${current}: ${error instanceof Error ? error.message : String(error)}`)
      return
    }
    entries.sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      const abs = path.join(current, entry.name)
      let stat
      try {
        stat = fs.statSync(abs) // 跟随符号链接，后续 realpath 检查会拦截越界链接
      } catch (error) {
        onError(`无法 stat ${abs}: ${error instanceof Error ? error.message : String(error)}`)
        continue
      }
      if (stat.isDirectory()) visit(abs)
      else if (stat.isFile()) out.push(abs)
      else onError(`非普通文件（跳过）: ${abs}`)
    }
  }
  visit(dir)
  return out
}

/**
 * 扫描仓库内容并生成发布清单（不写盘）。
 * 返回 { plan, derivedFiles, errors, summary }：
 * - plan：可写入 delivery/<outDir>/manifest.json 的 JSON；
 * - derivedFiles：[{ file, absPath, bytes }] 需要 staging CLI 实际落盘的文件（仅 pool 的 .json.gz 与派生 manifest）；
 * - errors：任何引用/完整性校验失败（非空 → staging 必须失败退出，不写 manifest）。
 */
export function buildContentPlan({ root, outDir = 'delivery/r2-content', now = new Date() } = {}) {
  const errors = []
  const rootAbs = path.resolve(root ?? process.cwd())
  const outDirAbs = path.resolve(rootAbs, outDir)
  const outDirRel = toPosix(path.relative(rootAbs, outDirAbs))
  const contentRootAbs = path.join(rootAbs, 'public', 'content')
  const relOf = (abs) => toPosix(path.relative(rootAbs, abs))

  let realContentRoot = null
  try {
    realContentRoot = fs.realpathSync(contentRootAbs)
  } catch {
    errors.push(`public/content 不存在: ${contentRootAbs}`)
  }

  const objects = []
  const objectByKey = new Map()
  const derivedFiles = []

  const hasKey = (key) => objectByKey.has(key)

  function checkSourceRealPath(absPath, label) {
    let real
    try {
      real = fs.realpathSync(absPath)
    } catch {
      errors.push(`文件不存在: ${label}`)
      return null
    }
    if (!realContentRoot || !isPathInside(realContentRoot, real)) {
      errors.push(`源文件 realpath 越界（不在 public/content 内）: ${label} → ${real}`)
      return null
    }
    return real
  }

  function addObject(object) {
    if (objectByKey.has(object.key)) {
      errors.push(`重复 key: ${object.key}`)
      return null
    }
    objects.push(object)
    objectByKey.set(object.key, object)
    return object
  }

  function addSourceObject(absPath, key) {
    const info = classifyKey(key)
    if (!info) {
      errors.push(`非法 key: ${key}`)
      return null
    }
    if (!checkSourceRealPath(absPath, key)) return null
    let stat
    try {
      stat = fs.statSync(absPath)
    } catch {
      errors.push(`无法 stat: ${key}`)
      return null
    }
    if (!stat.isFile()) {
      errors.push(`非普通文件: ${key}`)
      return null
    }
    let buf
    try {
      buf = fs.readFileSync(absPath)
    } catch (error) {
      errors.push(`读取失败: ${key}: ${error instanceof Error ? error.message : String(error)}`)
      return null
    }
    return addObject({
      key,
      group: info.group,
      immutable: info.immutable,
      file: relOf(absPath),
      size: buf.length,
      sha256: sha256Hex(buf),
      contentType: contentTypeFor(key),
      cacheControl: info.cacheControl,
    })
  }

  function addDerivedObject(absPath, key, bytes) {
    const info = classifyKey(key)
    if (!info) {
      errors.push(`非法派生 key: ${key}`)
      return null
    }
    derivedFiles.push({ file: relOf(absPath), absPath, bytes })
    return addObject({
      key,
      group: info.group,
      immutable: info.immutable,
      file: relOf(absPath),
      size: bytes.length,
      sha256: sha256Hex(bytes),
      contentType: contentTypeFor(key),
      cacheControl: info.cacheControl,
    })
  }

  /* ---------- 1) 5 个 catalog（桶根） ---------- */
  for (const name of CATALOG_KEYS) {
    addSourceObject(path.join(contentRootAbs, name), name)
  }

  /* ---------- 2) packs：全量（含未被 catalog 引用的历史版本与包内 media/img） ---------- */
  const packsDir = path.join(contentRootAbs, 'packs')
  let packFileCount = 0
  if (!fs.existsSync(packsDir)) {
    errors.push('public/content/packs 不存在')
  } else {
    for (const abs of walkFiles(packsDir, (msg) => errors.push(msg))) {
      const rel = toPosix(path.relative(packsDir, abs))
      if (addSourceObject(abs, `packs/${rel}`)) packFileCount += 1
    }
  }

  /* ---------- 3) images/w：全部文件（不只当前被引用的 820 张） ---------- */
  const imagesDir = path.join(contentRootAbs, 'images', 'w')
  let imageFileCount = 0
  if (!fs.existsSync(imagesDir)) {
    errors.push('public/content/images/w 不存在')
  } else {
    for (const abs of walkFiles(imagesDir, (msg) => errors.push(msg))) {
      const rel = toPosix(path.relative(imagesDir, abs))
      if (addSourceObject(abs, `images/w/${rel}`)) imageFileCount += 1
    }
  }

  /* ---------- 4) pool：全部版本 → 原始 json + 派生 json.gz + 派生 gzip manifest ---------- */
  const poolDir = path.join(contentRootAbs, 'pool')
  const poolVersions = []
  if (!fs.existsSync(poolDir)) {
    errors.push('public/content/pool 不存在')
  } else {
    let poolNames = []
    try {
      poolNames = fs
        .readdirSync(poolDir)
        .filter((name) => name.endsWith('.manifest.json'))
        .sort()
    } catch (error) {
      errors.push(`无法读取 public/content/pool: ${error instanceof Error ? error.message : String(error)}`)
    }
    for (const manifestName of poolNames) {
      const ver = manifestName.slice(0, -'.manifest.json'.length)
      const rawAbs = path.join(poolDir, `${ver}.json`)
      const manifestAbs = path.join(poolDir, manifestName)
      if (!checkSourceRealPath(manifestAbs, `pool/${manifestName}`)) continue
      if (!fs.existsSync(rawAbs)) {
        errors.push(`pool 原始 JSON 缺失: pool/${ver}.json`)
        continue
      }
      let manifest
      try {
        manifest = JSON.parse(fs.readFileSync(manifestAbs, 'utf8'))
      } catch (error) {
        errors.push(`pool manifest 解析失败: pool/${manifestName}: ${error instanceof Error ? error.message : String(error)}`)
        continue
      }
      if (typeof manifest.ver === 'string' && manifest.ver !== ver) {
        errors.push(`pool manifest ver 与文件名不一致: ${manifestName} (ver=${manifest.ver})`)
      }
      const addedRaw = addSourceObject(rawAbs, `pool/${ver}.json`)
      if (!addedRaw) continue

      if (typeof manifest.sha256 === 'string' && manifest.sha256 !== addedRaw.sha256) {
        errors.push(`pool 原始 JSON sha256 与 manifest 不一致: pool/${ver}.json`)
      }
      if (Number.isFinite(manifest.rawBytes) && manifest.rawBytes !== addedRaw.size) {
        errors.push(`pool 原始 JSON 字节数 ${addedRaw.size} 与 manifest.rawBytes=${manifest.rawBytes} 不一致: pool/${ver}.json`)
      }

      // 派生 gzip：严格沿用 scripts/prepare-pool-gz.mjs 的 gzipSync(raw, { level: 9 })
      const rawBuf = fs.readFileSync(rawAbs)
      const gz = gzipSync(rawBuf, { level: POOL_GZIP_LEVEL })
      try {
        const roundTrip = gunzipSync(gz)
        if (sha256Hex(roundTrip) !== addedRaw.sha256) {
          errors.push(`pool gzip 解压后 sha 与原始不一致: pool/${ver}.json.gz`)
        }
      } catch (error) {
        errors.push(`pool gzip 自检失败: pool/${ver}.json.gz: ${error instanceof Error ? error.message : String(error)}`)
      }

      // 派生 gzip manifest：与 prepare-pool-gz 完全一致（encoding 后置 gzipBytes，2 空格缩进 + 换行）
      const derivedManifest = { ...manifest, encoding: 'gzip', gzipBytes: gz.length }
      const manifestBytes = Buffer.from(`${JSON.stringify(derivedManifest, null, 2)}\n`, 'utf8')

      const gzAbs = path.join(outDirAbs, 'pool', `${ver}.json.gz`)
      const derivedManifestAbs = path.join(outDirAbs, 'pool', manifestName)
      addDerivedObject(gzAbs, `pool/${ver}.json.gz`, gz)
      addDerivedObject(derivedManifestAbs, `pool/${ver}.manifest.json`, manifestBytes)
      poolVersions.push({ ver, rawBytes: addedRaw.size, gzipBytes: gz.length, sourceGzipBytes: manifest.gzipBytes ?? null })
    }
    if (poolNames.length === 0) errors.push('public/content/pool 下没有 *.manifest.json')
  }

  /* ---------- 5) 引用完整性：catalog → packs / pool ---------- */
  const catalogEntryCounts = {}
  for (const name of ['pack-catalog.json', 'reading-catalog.json', 'speaking-catalog.json', 'quiz-catalog.json']) {
    const catalogAbs = path.join(contentRootAbs, name)
    if (!fs.existsSync(catalogAbs)) continue // 缺失已在对象收集阶段报错
    let data
    try {
      data = JSON.parse(fs.readFileSync(catalogAbs, 'utf8'))
    } catch (error) {
      errors.push(`${name} 解析失败: ${error instanceof Error ? error.message : String(error)}`)
      continue
    }
    const packs = Array.isArray(data) ? data : Array.isArray(data?.packs) ? data.packs : null
    if (!packs) {
      errors.push(`${name} 缺少 packs 数组`)
      continue
    }
    catalogEntryCounts[name] = packs.length
    for (const entry of packs) {
      const baseUrl = entry?.baseUrl
      const match = typeof baseUrl === 'string' ? baseUrl.match(PACK_BASE_URL) : null
      if (!match) {
        errors.push(`${name} 非法 baseUrl: ${JSON.stringify(baseUrl)}`)
        continue
      }
      const dir = `packs/${match[1]}/${match[2]}`
      if (!hasKey(`${dir}/manifest.json`)) {
        errors.push(`${name} 引用缺失（目录或 manifest）: ${baseUrl}`)
      }
      if (typeof entry.poolVer === 'string' && entry.poolVer) {
        const v = entry.poolVer.replace(/\.manifest\.json$/, '')
        if (!hasKey(`pool/${v}.manifest.json`)) errors.push(`${name} poolVer 缺少 manifest: ${v}`)
        if (!hasKey(`pool/${v}.json`)) errors.push(`${name} poolVer 缺少原始 JSON: ${v}`)
        if (!hasKey(`pool/${v}.json.gz`)) errors.push(`${name} poolVer 缺少 gzip: ${v}`)
      }
    }
  }

  /* ---------- 6) 引用完整性：每个 pack manifest 的 pack.json / pool 引用 ---------- */
  const objectByKeyRef = objectByKey
  let packManifestsChecked = 0
  let packManifestWithPool = 0
  const packManifestKeys = objects
    .filter((o) => o.group === 'packs' && o.key.endsWith('/manifest.json'))
    .map((o) => o.key)
    .sort()
  for (const manifestKey of packManifestKeys) {
    const dir = manifestKey.slice(0, -'/manifest.json'.length)
    const manifestObj = objectByKeyRef.get(manifestKey)
    let manifest
    try {
      manifest = JSON.parse(fs.readFileSync(path.resolve(rootAbs, manifestObj.file), 'utf8'))
    } catch (error) {
      errors.push(`pack manifest 解析失败: ${manifestKey}: ${error instanceof Error ? error.message : String(error)}`)
      continue
    }
    packManifestsChecked += 1
    const packPath = typeof manifest.path === 'string' && manifest.path ? manifest.path : 'pack.json'
    const packKey = `${dir}/${packPath}`
    const packObj = objectByKeyRef.get(packKey)
    if (!packObj) {
      errors.push(`pack 文件缺失: ${packKey}（manifest ${manifestKey}）`)
    } else {
      if (typeof manifest.sha256 === 'string' && manifest.sha256 !== packObj.sha256) {
        errors.push(`pack.json sha256 与 manifest 不一致: ${packKey}`)
      }
      if (Number.isFinite(manifest.rawBytes) && manifest.rawBytes !== packObj.size) {
        errors.push(`pack.json rawBytes 与 manifest 不一致: ${packKey}`)
      }
    }
    if (manifest.pool && typeof manifest.pool === 'object') {
      packManifestWithPool += 1
      const manifestPath = manifest.pool.manifestPath
      if (typeof manifestPath === 'string') {
        const mapped = manifestPath.startsWith('/content/') ? manifestPath.slice('/content/'.length) : null
        if (!mapped) errors.push(`pool.manifestPath 不是 /content/ 路径: ${manifestKey}`)
        else if (!hasKey(mapped)) errors.push(`pool.manifestPath 缺失: ${mapped}（${manifestKey}）`)
      }
      const poolPath = manifest.pool.path
      if (typeof poolPath === 'string') {
        const mapped = poolPath.startsWith('/content/') ? poolPath.slice('/content/'.length) : null
        if (!mapped) errors.push(`pool.path 不是 /content/ 路径: ${manifestKey}`)
        else {
          if (!hasKey(mapped)) errors.push(`pool.path 缺失: ${mapped}（${manifestKey}）`)
          if (!hasKey(`${mapped}.gz`)) errors.push(`pool gzip 缺失: ${mapped}.gz（${manifestKey}）`)
        }
      }
    }
  }

  /* ---------- 7) 引用完整性：media-index / image-choice-words 的相对内容路径 ---------- */
  function checkEntryUrls(label, records, fields) {
    const counts = { relativeImages: 0, absoluteImages: 0, relativeOther: 0, absoluteOther: 0 }
    for (const [id, record] of records) {
      for (const field of fields) {
        const value = record?.[field]
        if (value === undefined || value === null || value === '') continue
        if (typeof value !== 'string') {
          errors.push(`${label} ${id}.${field} 非字符串`)
          continue
        }
        const isImage = field === 'image'
        if (/^https?:\/\//i.test(value)) {
          if (isImage) counts.absoluteImages += 1
          else counts.absoluteOther += 1
          continue
        }
        if (value.startsWith('/content/')) {
          const key = value.slice('/content/'.length)
          if (!hasKey(key)) errors.push(`${label} ${field} 引用缺失: ${id} → ${value}`)
          if (isImage) counts.relativeImages += 1
          else counts.relativeOther += 1
          continue
        }
        errors.push(`${label} ${field} 未识别的路径: ${id} → ${value}`)
      }
    }
    return counts
  }

  let mediaIndexRefs = { relativeImages: 0, absoluteImages: 0, relativeOther: 0, absoluteOther: 0 }
  if (hasKey('media-index.json')) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(contentRootAbs, 'media-index.json'), 'utf8'))
      const entries = data?.entries
      if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
        errors.push('media-index.json 缺少 entries 对象')
      } else {
        mediaIndexRefs = checkEntryUrls(
          'media-index',
          Object.entries(entries),
          ['image', 'wordAudio', 'exampleAudio'],
        )
      }
    } catch (error) {
      errors.push(`media-index.json 解析失败: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  let imageChoiceRefs = { relativeImages: 0, absoluteImages: 0, relativeOther: 0, absoluteOther: 0 }
  if (hasKey('image-choice-words.json')) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(contentRootAbs, 'image-choice-words.json'), 'utf8'))
      const entries = data?.entries
      if (!Array.isArray(entries)) {
        errors.push('image-choice-words.json 缺少 entries 数组')
      } else {
        imageChoiceRefs = checkEntryUrls(
          'image-choice-words',
          entries.map((entry, index) => [entry?.slug ?? `#${index}`, entry]),
          ['image', 'wordAudio'],
        )
      }
    } catch (error) {
      errors.push(`image-choice-words.json 解析失败: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  /* ---------- 8) 汇总 ---------- */
  const ordered = orderObjects(objects)
  const groups = {}
  for (const name of ['catalog', 'packs', 'pool', 'images']) {
    const subset = ordered.filter((o) => o.group === name)
    groups[name] = {
      files: subset.length,
      bytes: subset.reduce((sum, o) => sum + o.size, 0),
    }
  }
  if (groups.packs) groups.packs.versions = packManifestKeys.length
  if (groups.pool) groups.pool.versions = poolVersions.length

  const summary = {
    objects: ordered.length,
    bytes: ordered.reduce((sum, o) => sum + o.size, 0),
    groups,
    packs: { files: packFileCount, versions: packManifestKeys.length },
    images: { files: imageFileCount },
    poolVersions: poolVersions.map((p) => p.ver),
    references: {
      catalogs: catalogEntryCounts,
      packManifestsChecked,
      packManifestsWithPool: packManifestWithPool,
      mediaIndex: mediaIndexRefs,
      imageChoice: imageChoiceRefs,
    },
    existingR2Prefixes: EXISTING_R2_PREFIXES,
  }

  const plan = {
    schemaVersion: PLAN_SCHEMA_VERSION,
    generatedAt: new Date(now).toISOString(),
    bucket: BUCKET_NAME,
    outDir: outDirRel,
    existingR2Prefixes: EXISTING_R2_PREFIXES,
    summary,
    objects: ordered,
  }

  return { plan, derivedFiles, errors, summary }
}

/** 结构校验 staging manifest（上传器在 dry-run 与 --apply 之前都会调用）。 */
export function validatePlanManifest(plan, options = {}) {
  const errors = []
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
    return { ok: false, errors: ['manifest 不是对象'] }
  }
  if (plan.schemaVersion !== PLAN_SCHEMA_VERSION) {
    errors.push(`manifest schemaVersion 非 ${PLAN_SCHEMA_VERSION}: ${plan.schemaVersion}`)
  }
  if (plan.bucket !== BUCKET_NAME) {
    errors.push(`manifest bucket 非 ${BUCKET_NAME}: ${plan.bucket}`)
  }
  if (options.outDir !== undefined) {
    const wanted = toPosix(options.outDir)
    if (toPosix(plan.outDir) !== wanted) {
      errors.push(`manifest outDir 不匹配: ${plan.outDir} ≠ ${wanted}`)
    }
  }
  const objects = plan.objects
  if (!Array.isArray(objects) || objects.length === 0) {
    errors.push('manifest objects 为空')
    return { ok: false, errors }
  }
  const seen = new Set()
  const catalogSeen = new Set()
  objects.forEach((object, index) => {
    const label = `objects[${index}](${object?.key ?? '?'})`
    if (!object || typeof object !== 'object') {
      errors.push(`${label}: 非法对象`)
      return
    }
    const info = classifyKey(object.key)
    if (!info) {
      errors.push(`${label}: key 不在允许的白名单范围`)
      return
    }
    if (seen.has(object.key)) errors.push(`${label}: 重复 key`)
    seen.add(object.key)
    if (object.group !== info.group) errors.push(`${label}: group 应为 ${info.group}`)
    if (object.immutable !== info.immutable) errors.push(`${label}: immutable 应为 ${info.immutable}`)
    if (object.contentType !== contentTypeFor(object.key)) {
      errors.push(`${label}: contentType 不匹配（应为 ${contentTypeFor(object.key)}）`)
    }
    if (object.cacheControl !== info.cacheControl) errors.push(`${label}: cacheControl 不匹配`)
    if (!isSha256Hex(object.sha256)) errors.push(`${label}: sha256 非法`)
    if (!Number.isInteger(object.size) || object.size < 0) errors.push(`${label}: size 非法`)
    if (
      typeof object.file !== 'string' ||
      !object.file ||
      object.file.includes('\\') ||
      object.file.startsWith('/') ||
      object.file.split('/').includes('..')
    ) {
      errors.push(`${label}: file 必须是仓库内相对 POSIX 路径`)
    }
    if (info.group === 'catalog') catalogSeen.add(object.key)
  })
  for (const name of CATALOG_KEYS) {
    if (!catalogSeen.has(name)) errors.push(`manifest 缺少 catalog 对象: ${name}`)
  }
  return { ok: errors.length === 0, errors }
}

/**
 * 读取对象当前磁盘文件并校验：realpath 必须落在允许的源目录内（public/content 或 outDir），
 * 且 size / sha256 与 manifest 记录一致。返回 { ok, reason?, buffer? }。
 */
export function verifyObjectFile({
  root,
  outDir = 'delivery/r2-content',
  object,
  readFile = fs.readFileSync,
  realpath = fs.realpathSync,
}) {
  if (!object || typeof object.file !== 'string' || !object.file) return { ok: false, reason: 'bad-object' }
  const rootAbs = path.resolve(root ?? process.cwd())
  const abs = path.resolve(rootAbs, object.file)
  let real
  try {
    real = realpath(abs)
  } catch {
    return { ok: false, reason: 'missing-file' }
  }
  const allowedRoots = []
  try {
    allowedRoots.push(realpath(path.join(rootAbs, 'public', 'content')))
  } catch {
    // 源目录不存在时不计入允许根
  }
  try {
    allowedRoots.push(realpath(path.resolve(rootAbs, outDir)))
  } catch {
    // outDir 不存在时不计入允许根
  }
  if (!allowedRoots.some((allowed) => isPathInside(allowed, real))) {
    return { ok: false, reason: 'realpath-escape' }
  }
  let buffer
  try {
    buffer = readFile(abs)
  } catch {
    return { ok: false, reason: 'read-failed' }
  }
  if (buffer.length !== object.size) return { ok: false, reason: 'size-mismatch' }
  if (sha256Hex(buffer) !== object.sha256) return { ok: false, reason: 'sha256-mismatch' }
  return { ok: true, buffer }
}
