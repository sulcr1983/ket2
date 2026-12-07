/**
 * RECURRING: fetch ARASAAC pictograms for teaching-pack words missing images.
 * Local use only; results go to public/content/images/w (Git ignored).
 * Cache lives in delivery/arasaac-cache (ignored) so reruns are resumable.
 *
 * Usage:
 *   node content/scripts/fetch-arasaac-images.mjs [--pool=...]
 *     [--packs=ket-1500,pet-b1,...] [--out=public/content/images/w]
 *     [--report=content/reports/arasaac-images-2026.12.7.json]
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
const normalize = (value) => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

const pool = readJson(arg('pool', 'content/pool/2026.12.5.1.json'))
const outDir = resolve(root, arg('out', 'public/content/images/w'))
const reportPath = arg('report', 'content/reports/arasaac-images-2026.12.7.json')
const blacklistPath = resolve(root, 'content/source/image-blacklist.json')
const blacklist = existsSync(blacklistPath) ? readJson(blacklistPath) : { arasaacFallback: [] }
const cacheDir = resolve(root, 'delivery/arasaac-cache')
const workers = Math.max(1, Number(arg('workers', '8')))
const packIds = arg(
  'packs',
  'ket-1500,ket-core,ket-topic-all,pet-b1,px-ket-listen,px-ket-read,sight-dolch,sight-fry,sight-preschool,vocab,yle-flyers,yle-movers,yle-starters',
)
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean)

const EXT = ['png', 'jpg', 'jpeg', 'webp', 'svg']
const hasImage = (slug) => EXT.some((ext) => existsSync(join(outDir, `${slug}.${ext}`)))
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

const byEid = new Map(pool.entries.map((entry) => [entry.eid, entry]))
const missing = new Map()
for (const packId of packIds) {
  const path = resolve(root, `public/content/packs/${packId}/2026.12.7.1/pack.json`)
  if (!existsSync(path)) continue
  const pack = JSON.parse(readFileSync(path, 'utf8'))
  for (const word of pack.words ?? []) {
    const entry = byEid.get(word.eid)
    if (!entry?.slug || hasImage(entry.slug)) continue
    if (blacklist.arasaacFallback?.includes(entry.slug)) continue
    missing.set(entry.slug, entry)
  }
}

mkdirSync(outDir, { recursive: true })
mkdirSync(cacheDir, { recursive: true })

async function cachedSearch(term) {
  const file = join(cacheDir, `${encodeURIComponent(term)}.json`)
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(
        `https://api.arasaac.org/api/pictograms/en/search/${encodeURIComponent(term)}`,
      )
      if (response.status === 429 || response.status >= 500) {
        await sleep(500 * (attempt + 1))
        continue
      }
      if (!response.ok) {
        writeFileSync(file, '[]')
        return []
      }
      const data = await response.json()
      const list = Array.isArray(data) ? data : []
      writeFileSync(file, JSON.stringify(list))
      return list
    } catch {
      await sleep(500 * (attempt + 1))
    }
  }
  return null
}

const report = {
  startedAt: new Date().toISOString(),
  packs: packIds,
  workers,
  missingAtStart: missing.size,
  requested: 0,
  exactKeyword: 0,
  fallbackFirst: 0,
  downloaded: 0,
  noResult: 0,
  downloadFailed: 0,
  sample: [],
}

const queue = [...missing.values()]
async function worker() {
  for (;;) {
    const entry = queue.shift()
    if (!entry) return
    if (hasImage(entry.slug)) continue
    if (blacklist.arasaacFallback?.includes(entry.slug)) continue
    const terms = [
      normalize(entry.w),
      normalize(String(entry.slug ?? '').replace(/_/g, ' ')),
      ...(entry.aliases ?? []).map(normalize),
    ].filter((term, index, list) => term && list.indexOf(term) === index)
    let picked = null
    let usedTerm = ''
    for (const term of terms) {
      const results = await cachedSearch(term)
      report.requested += 1
      if (!results || !results.length) continue
      const exact = results.find((item) =>
        (item.keywords ?? []).some((keyword) => normalize(keyword.keyword) === term),
      )
      if (exact) {
        picked = exact
        usedTerm = term
        break
      }
    }
    if (!picked) {
      report.noExact = (report.noExact ?? 0) + 1
      continue
    }
    report.exactKeyword += 1
    const url = `https://static.arasaac.org/pictograms/${picked._id}/${picked._id}_300.png`
    try {
      const response = await fetch(url)
      if (!response.ok) {
        report.downloadFailed += 1
        continue
      }
      const bytes = Buffer.from(await response.arrayBuffer())
      writeFileSync(join(outDir, `${entry.slug}.png`), bytes)
      report.downloaded += 1
      if (report.sample.length < 30) {
        report.sample.push({
          slug: entry.slug,
          w: entry.w,
          id: picked._id,
          keyword: picked.keywords?.[0]?.keyword,
        })
      }
    } catch {
      report.downloadFailed += 1
    }
    await sleep(25)
  }
}

await Promise.all(Array.from({ length: workers }, () => worker()))
report.finishedAt = new Date().toISOString()
report.imagesNow = [...missing.keys()].filter(hasImage).length
report.totalImages = (() => {
  try {
    return readdirCount(outDir)
  } catch {
    return 0
  }
})()
function readdirCount(dir) {
  return readdirSync(dir).length
}
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
