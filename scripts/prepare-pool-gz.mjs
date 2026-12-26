// D-242：把 dist 里的基础词池 JSON 预压缩成 .json.gz，绕开 Cloudflare Pages 单文件 25MiB 上限。
//
// 前端（install.ts / content.worker.ts）按 pool manifest 的 `encoding:"gzip"` 下载 `.json.gz`
// 并透明解压，校验仍对「解压后的原始字节」——rawBytes / sha256 语义完全不变。
// public 目录保留原始 .json（无 encoding），dev server 与测试走原路径，不受影响。
//
// P1（2026-12-26 性能专项）：只把**被引用**的词池版本留在 dist。
// 历史词池版本（10 个，约 55MB）不会被任何 catalog 选中包引用，却随 `public/` 全量复制进
// dist，白白占部署体积。这里在 gzip 之后按「被引用版本 ∪ DEFAULT_POOL_MANIFEST」裁剪 dist，
// **不动 `public/content/pool` 源生成物**（内容版本发布后不可变）；运行时不改：本就只下载被引用版本。
//
// 预留 R2 迁移：当任一 .gz 接近上限时告警，提示原始池已大到需要换分发方式。
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'

const root = process.cwd()
const poolDir = path.join(root, 'dist', 'content', 'pool')
const distContent = path.join(root, 'dist', 'content')

if (!fs.existsSync(poolDir)) {
  console.log('[prepare-pool-gz] no dist/content/pool, skip')
  process.exit(0)
}

const PAGES_LIMIT = 25 * 1024 * 1024 // Cloudflare Pages 单文件上限
const WARN_BYTES = 20 * 1024 * 1024 // 预留迁移告警线

const versionOf = (fileName) =>
  fileName.replace(/\.manifest\.json$/, '').replace(/\.json\.gz$/, '').replace(/\.json$/, '')

let converted = 0
let maxGz = 0
for (const file of fs.readdirSync(poolDir)) {
  if (!file.endsWith('.json') || file.endsWith('.manifest.json')) continue
  const jsonPath = path.join(poolDir, file)
  const raw = fs.readFileSync(jsonPath)
  const gz = gzipSync(raw, { level: 9 })
  fs.writeFileSync(`${jsonPath}.gz`, gz)
  fs.rmSync(jsonPath)
  maxGz = Math.max(maxGz, gz.length)

  const manifestPath = path.join(poolDir, file.replace(/\.json$/, '.manifest.json'))
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    manifest.encoding = 'gzip'
    manifest.gzipBytes = gz.length
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  }
  converted++
}

// ---- P1：裁剪未被引用的词池版本 ----
function readDefaultPoolVersion() {
  try {
    const src = fs.readFileSync(path.join(root, 'src', 'services', 'content', 'install.ts'), 'utf8')
    const match = src.match(/DEFAULT_POOL_MANIFEST\s*=\s*['"]([^'"]+)['"]/)
    if (!match) return null
    const ver = match[1].match(/([^/]+)\.manifest\.json$/)
    return ver ? ver[1] : null
  } catch {
    return null
  }
}

/** 收集所有「会被安装流程引用」的词池版本：catalog 选中包的 pool 引用 + catalog.poolVer + DEFAULT。 */
function collectReferencedVersions() {
  const keep = new Set()
  const def = readDefaultPoolVersion()
  if (def) keep.add(def)

  const catalogPath = path.join(distContent, 'pack-catalog.json')
  if (!fs.existsSync(catalogPath)) return keep
  let catalog
  try {
    catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'))
  } catch {
    return keep
  }
  const entries = Array.isArray(catalog) ? catalog : catalog.packs || []
  for (const entry of entries) {
    if (typeof entry.poolVer === 'string') {
      const v = versionOf(entry.poolVer)
      if (v) keep.add(v)
    }
    // 以实际选中包 manifest 的 pool.manifestPath 为准（download.ts L160 用它取池）
    if (typeof entry.baseUrl === 'string') {
      const manPath = path.join(root, 'dist', entry.baseUrl.replace(/^\//, ''), 'manifest.json')
      if (fs.existsSync(manPath)) {
        try {
          const man = JSON.parse(fs.readFileSync(manPath, 'utf8'))
          const mp = man?.pool?.manifestPath
          if (typeof mp === 'string') {
            const v = versionOf(mp.split('/').pop() || '')
            if (v) keep.add(v)
          }
        } catch {
          // 单个 manifest 解析失败不影响整体：至少保留 poolVer / DEFAULT
        }
      }
    }
  }
  return keep
}

let pruned = 0
let savedBytes = 0
const keep = collectReferencedVersions()
if (keep.size > 0) {
  for (const file of fs.readdirSync(poolDir)) {
    if (!file.endsWith('.json.gz') && !file.endsWith('.manifest.json')) continue
    const ver = versionOf(file)
    if (keep.has(ver)) continue
    const full = path.join(poolDir, file)
    try {
      savedBytes += fs.statSync(full).size
      fs.rmSync(full)
      if (file.endsWith('.json.gz')) pruned++
    } catch (error) {
      console.warn(`[prepare-pool-gz] 裁剪 ${file} 失败：${error?.message ?? error}`)
    }
  }
}

if (maxGz > WARN_BYTES) {
  console.warn(
    `[prepare-pool-gz] WARN 最大 .gz = ${maxGz} B，已接近 Pages ${PAGES_LIMIT} B 单文件上限；` +
      '原始池接近 ~250MiB，应考虑迁移到 R2 + Pages Function 代理。',
  )
}

console.log(
  JSON.stringify({
    converted,
    maxGzBytes: maxGz,
    pagesLimitBytes: PAGES_LIMIT,
    warnBytes: WARN_BYTES,
    keptPoolVersions: [...keep].sort(),
    prunedPoolVersions: pruned,
    savedBytes,
  }),
)
