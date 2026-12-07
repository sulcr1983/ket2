/**
 * RECURRING: match pool words to OpenMoji tags and copy matched 72x72 PNGs as
 * word images (only when no local image exists). OpenMoji is CC BY-SA 4.0.
 *
 * Usage:
 *   node content/scripts/enrich-word-images.mjs [--pool=...]
 *     [--openmoji=D:/test/_refs/openmoji]
 *     [--out=public/content/images/w]
 *     [--report=content/reports/openmoji-images-2026.12.7.json]
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))

const pool = readJson(arg('pool', 'content/pool/2026.12.5.1.json'))
const openmojiDir = resolve(arg('openmoji', 'D:/test/_refs/openmoji'))
const outDir = resolve(root, arg('out', 'public/content/images/w'))
const reportPath = arg('report', 'content/reports/openmoji-images-2026.12.7.json')

const normalize = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')

const emojis = readJson(join(openmojiDir, 'data/openmoji.json'))
const index = new Map()
for (const emoji of emojis) {
  const word = normalize(emoji.annotation)
  if (!word || !/^[a-z][a-z '-]*$/.test(word)) continue
  if (!index.has(word)) {
    index.set(word, { hexcode: emoji.hexcode, annotation: emoji.annotation })
  }
}

mkdirSync(outDir, { recursive: true })
const report = {
  generatedAt: new Date().toISOString(),
  openmoji: { source: 'https://github.com/hfg-gmuend/openmoji', license: 'CC BY-SA 4.0' },
  pool: { ver: pool.ver, entries: pool.entries.length },
  matched: 0,
  added: 0,
  skippedExisting: 0,
  missingFile: 0,
  addedSample: [],
}

for (const entry of pool.entries) {
  const keys = new Set([
    normalize(entry.w),
    normalize(String(entry.slug ?? '').replace(/_/g, ' ')),
    ...(entry.aliases ?? []).map(normalize),
  ])
  for (const key of keys) {
    const match = index.get(key)
    if (!match) continue
    report.matched += 1
    const target = join(outDir, `${entry.slug}.png`)
    if (existsSync(target)) {
      report.skippedExisting += 1
      break
    }
    const source = join(openmojiDir, 'color/72x72', `${match.hexcode}.png`)
    if (!existsSync(source)) {
      report.missingFile += 1
      break
    }
    copyFileSync(source, target)
    report.added += 1
    if (report.addedSample.length < 30) {
      report.addedSample.push({ slug: entry.slug, w: entry.w, emoji: match.annotation })
    }
    break
  }
}

writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(
  JSON.stringify(
    {
      matched: report.matched,
      added: report.added,
      skippedExisting: report.skippedExisting,
      missingFile: report.missingFile,
      sample: report.addedSample.slice(0, 10),
    },
    null,
    2,
  ),
)
