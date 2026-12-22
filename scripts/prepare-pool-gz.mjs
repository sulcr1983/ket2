// D-242：把 dist 里的基础词池 JSON 预压缩成 .json.gz，绕开 Cloudflare Pages 单文件 25MiB 上限。
//
// 前端（install.ts / content.worker.ts）按 pool manifest 的 `encoding:"gzip"` 下载 `.json.gz`
// 并透明解压，校验仍对「解压后的原始字节」——rawBytes / sha256 语义完全不变。
// public 目录保留原始 .json（无 encoding），dev server 与测试走原路径，不受影响。
//
// 预留 R2 迁移：当任一 .gz 接近上限时告警，提示原始池已大到需要换分发方式。
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'

const root = process.cwd()
const poolDir = path.join(root, 'dist', 'content', 'pool')

if (!fs.existsSync(poolDir)) {
  console.log('[prepare-pool-gz] no dist/content/pool, skip')
  process.exit(0)
}

const PAGES_LIMIT = 25 * 1024 * 1024 // Cloudflare Pages 单文件上限
const WARN_BYTES = 20 * 1024 * 1024 // 预留迁移告警线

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

if (maxGz > WARN_BYTES) {
  console.warn(
    `[prepare-pool-gz] WARN 最大 .gz = ${maxGz} B，已接近 Pages ${PAGES_LIMIT} B 单文件上限；` +
      '原始池接近 ~250MiB，应考虑迁移到 R2 + Pages Function 代理。',
  )
}

console.log(
  JSON.stringify({ converted, maxGzBytes: maxGz, pagesLimitBytes: PAGES_LIMIT, warnBytes: WARN_BYTES }),
)
