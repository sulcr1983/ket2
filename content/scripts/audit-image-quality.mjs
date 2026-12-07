/**
 * ONE-OFF: image quality audit. Removes visually/rule-confirmed mismatches and
 * writes a source-scoped blacklist so reruns do not re-add them.
 *
 * Usage: node content/scripts/audit-image-quality.mjs
 */
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
const pool = readJson('content/pool/2026.12.5.1.json')
const bySlug = new Map(pool.entries.map((entry) => [entry.slug, entry]))
const normalize = (value) => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

const imagesDir = resolve(root, 'public/content/images/w')
const cacheDir = resolve(root, 'delivery/arasaac-cache')
const blacklistPath = resolve(root, 'content/source/image-blacklist.json')
const reportPath = resolve(root, 'content/reports/image-quality-audit-2026.12.7.json')

const nativeBlacklist = ['available']
const mulberryPrefixBlacklist = [
  'aerial',
  'brazil',
  'catherine',
  'chip',
  'cottage',
  'craft',
  'drown',
  'felt',
  'guinea',
  'inside',
  'is',
  'jungle',
  'lie',
  'make',
  'merry',
  'miss',
  'my',
  'passion',
  'pet',
  'pine',
  'pop',
  'rattle',
  'refuse',
  'roman',
  'standard',
  'stroke',
  'swiss',
  'theme',
  'this',
  'yorkshire',
]

function dims(file) {
  const bytes = readFileSync(join(imagesDir, file))
  if (bytes.toString('ascii', 1, 4) !== 'PNG') return ''
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`
}

const removed = []
const arasaacFallback = []
for (const file of readdirSync(imagesDir)) {
  const slug = file.replace(/\.[^.]+$/, '')
  const ext = file.split('.').pop()
  const dim = ext === 'png' ? dims(file) : ''
  const isNative = dim === '500x500'
  const isArasaac = dim === '298x298' || dim === '299x299'
  const entry = bySlug.get(slug)

  if (isNative && nativeBlacklist.includes(slug)) {
    unlinkSync(join(imagesDir, file))
    removed.push({ slug, source: 'native', reason: '人工复核：图文不符' })
    continue
  }
  if (ext === 'svg' && mulberryPrefixBlacklist.includes(slug)) {
    unlinkSync(join(imagesDir, file))
    removed.push({ slug, source: 'mulberry-prefix', reason: '人工复核：变体图语义不符' })
    continue
  }
  if (isArasaac && entry) {
    const term = normalize(entry.w)
    const cacheFile = join(cacheDir, `${encodeURIComponent(term)}.json`)
    if (existsSync(cacheFile)) {
      const list = JSON.parse(readFileSync(cacheFile, 'utf8'))
      const exact = list.some((item) =>
        (item.keywords ?? []).some((keyword) => normalize(keyword.keyword) === term),
      )
      if (!exact) {
        unlinkSync(join(imagesDir, file))
        arasaacFallback.push(slug)
        removed.push({ slug, source: 'arasaac', reason: '无精确关键词，兜底搜索结果' })
      }
    }
  }
}

const blacklist = {
  native: nativeBlacklist,
  mulberryPrefix: mulberryPrefixBlacklist,
  arasaacFallback,
  notes: {
    native: '人工逐张复核 240 张原生词图，移除明显错配。',
    mulberryPrefix: '人工逐张复核 364 张 Mulberry 变体图，移除明显错配。',
    arasaacFallback: '按缓存检索结果剔除无精确关键词命中的兜底图。',
  },
}
writeFileSync(blacklistPath, JSON.stringify(blacklist, null, 2) + '\n')
const remaining = readdirSync(imagesDir).length
const report = {
  generatedAt: new Date().toISOString(),
  reviewed: { native: 240, mulberryPrefix: 364, arasaac: 574 },
  removed: removed.length,
  removedBySource: removed.reduce((accumulator, item) => {
    accumulator[item.source] = (accumulator[item.source] ?? 0) + 1
    return accumulator
  }, {}),
  removedItems: removed,
  remainingImages: remaining,
}
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
