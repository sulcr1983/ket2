/**
 * ONE-OFF: plan word-atlas image coverage for the current pool (D-277 / D-280).
 *
 * 读取本地词池 + media-index + word-atlas 数据集，按 `w` 规范化匹配，
 * 产出「替换 / 补图 / 保留 / 无」四类清单与统计，写入 content/reports/。
 * 本脚本只读数据、不下载图片、不改 media-index；用于批量转存前的核对。
 *
 * Usage:
 *   node content/scripts/plan-word-atlas-images.mjs \
 *     [--pool=content/pool/2026.12.22.6.json] \
 *     [--media=public/content/media-index.json] \
 *     [--atlas=D:/test/_refs/word-atlas/word-atlas.json] \
 *     [--out=content/reports/word-atlas-image-plan.json]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((v) => v.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? fallback

const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[-_]/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const poolPath = resolve(root, arg('pool', 'content/pool/2026.12.22.6.json'))
const mediaPath = resolve(root, arg('media', 'public/content/media-index.json'))
const atlasPath = arg('atlas', 'D:/test/_refs/word-atlas/word-atlas.json')
const outPath = resolve(root, arg('out', 'content/reports/word-atlas-image-plan.json'))

const pool = JSON.parse(readFileSync(poolPath, 'utf8'))
const media = JSON.parse(readFileSync(mediaPath, 'utf8'))
const entries = media.entries || {}

const waByNorm = new Map()
let sourceEntries = 0
if (existsSync(atlasPath)) {
  const atlas = JSON.parse(readFileSync(atlasPath, 'utf8'))
  const list = Array.isArray(atlas) ? atlas : Object.values(atlas)
  sourceEntries = list.length
  for (const item of list) {
    const key = norm(item.w || item.id)
    if (key && !waByNorm.has(key)) waByNorm.set(key, { id: String(item.id), w: String(item.w ?? '') })
  }
}

const stats = { replace: 0, fill: 0, keep: 0, none: 0, matchedNoImage: 0 }
const items = []
for (const e of pool.entries || []) {
  const slug = e.slug
  const hasImage = Boolean(entries[slug]?.image)
  const wa = waByNorm.get(norm(e.w))
  let action
  if (wa && hasImage) action = 'replace'
  else if (wa && !hasImage) action = 'fill'
  else if (!wa && hasImage) action = 'keep'
  else action = 'none'
  stats[action] += 1
  if (wa) stats.matchedNoImage += 0
  items.push({
    slug,
    eid: e.eid,
    w: e.w,
    waId: wa?.id ?? null,
    hasImage,
    action,
  })
}

const report = {
  generatedAt: new Date().toISOString(),
  decision: 'D-280 word-atlas 优先覆盖（有则替换、无则保留、无图则补）',
  license: 'CC BY 4.0 — Word Atlas contributors',
  poolPath,
  poolVer: pool.ver,
  poolCount: (pool.entries || []).length,
  atlasPath,
  atlasAvailable: existsSync(atlasPath),
  sourceEntries,
  matchedWords: waByNorm.size,
  stats,
  samples: {
    replace: items.filter((i) => i.action === 'replace').slice(0, 20),
    fill: items.filter((i) => i.action === 'fill').slice(0, 20),
    keep: items.filter((i) => i.action === 'keep').slice(0, 20),
  },
}

mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8')
console.log(JSON.stringify({ out: outPath, atlasAvailable: report.atlasAvailable, sourceEntries, matchedWords: report.matchedWords, stats }, null, 2))
