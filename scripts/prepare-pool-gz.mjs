// D-242 / D-322：把基础词池 JSON 预压缩成 .json.gz，绕开 Cloudflare Pages 单文件 25MiB 上限。
//
// D-322：不再先把整个 public/content/pool（222MB / 11 个历史版本）复制进 dist 再压缩裁剪；
// 改为**直接从 public/content/pool 读取，只压缩「被引用」的池版本并写入 dist/content/pool**。
// （vite build 已设 copyPublicDir: false，其余 public 文件由 scripts/copy-public.mjs 复制。）
//
// 前端（install.ts / content.worker.ts）按 pool manifest 的 `encoding:"gzip"` 下载 `.json.gz`
// 并透明解压，校验仍对「解压后的原始字节」——rawBytes / sha256 语义完全不变。
// public 目录保留原始 .json（无 encoding），dev server 与测试走原路径，不受影响。
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'

const root = process.cwd()
const srcPoolDir = path.join(root, 'public', 'content', 'pool')
const outPoolDir = path.join(root, 'dist', 'content', 'pool')
const distContent = path.join(root, 'dist', 'content')

if (!fs.existsSync(srcPoolDir)) {
  console.log('[prepare-pool-gz] no public/content/pool, skip')
  process.exit(0)
}

const PAGES_LIMIT = 25 * 1024 * 1024 // Cloudflare Pages 单文件上限
const WARN_BYTES = 20 * 1024 * 1024 // 预留迁移告警线

const versionOf = (fileName) =>
  fileName.replace(/\.manifest\.json$/, '').replace(/\.json\.gz$/, '').replace(/\.json$/, '')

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

const keep = collectReferencedVersions()
if (keep.size === 0) {
  console.error('[prepare-pool-gz] 无法确定被引用词池版本（pack-catalog / DEFAULT_POOL_MANIFEST 缺失）')
  process.exit(1)
}

fs.mkdirSync(outPoolDir, { recursive: true })

const srcFiles = fs.readdirSync(srcPoolDir)
let converted = 0
let maxGz = 0
const keptVersions = []
let prunedVersions = 0
for (const file of srcFiles) {
  if (!file.endsWith('.json') || file.endsWith('.manifest.json')) continue
  const ver = versionOf(file)
  if (!keep.has(ver)) {
    prunedVersions += 1
    continue
  }
  const raw = fs.readFileSync(path.join(srcPoolDir, file))
  const gz = gzipSync(raw, { level: 9 })
  fs.writeFileSync(path.join(outPoolDir, `${file}.gz`), gz)
  maxGz = Math.max(maxGz, gz.length)

  const manifestFile = file.replace(/\.json$/, '.manifest.json')
  const manifestSrc = path.join(srcPoolDir, manifestFile)
  if (fs.existsSync(manifestSrc)) {
    const manifest = JSON.parse(fs.readFileSync(manifestSrc, 'utf8'))
    manifest.encoding = 'gzip'
    manifest.gzipBytes = gz.length
    fs.writeFileSync(path.join(outPoolDir, manifestFile), `${JSON.stringify(manifest, null, 2)}\n`)
  }
  converted += 1
  keptVersions.push(ver)
}

if (converted === 0) {
  console.error(`[prepare-pool-gz] 被引用词池未找到源文件：${[...keep].join(', ')}`)
  process.exit(1)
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
    keptPoolVersions: keptVersions.sort(),
    prunedPoolVersions: prunedVersions,
  }),
)
