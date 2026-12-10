/**
 * RECURRING: 例句回填（D-143）
 *
 * 只从同一词条自带的 tip/tipZh 回填 kidEx，
 * 不生成、不润色、不跨词移植例句。找不到可靠来源就保持 auto。
 *
 * Usage:
 *   node content/scripts/backfill-examples.mjs
 *     [--source=content/source/pool/lex/2026.12.5.json]
 *     [--out=content/source/pool/lex/2026.12.5.json]
 *     [--report=content/reports/example-backfill-2026-12-10.json]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback

const sourcePath = arg('source', 'content/source/pool/lex/2026.12.5.json')
const outPath = arg('out', sourcePath)
const reportPath = arg('report', 'content/reports/example-backfill-2026-12-10.json')

const text = (value) => (typeof value === 'string' ? value.trim() : '')
const isTemplate = (value) => /^Look at the\b/i.test(value) || /^看看这个[「"]/i.test(value)

const pool = JSON.parse(readFileSync(resolve(root, sourcePath), 'utf8'))
if (!Array.isArray(pool.entries)) throw new Error('source pool has no entries array')

const samples = []
let scanned = 0
let filled = 0
let skippedNoTip = 0
let skippedTemplate = 0

for (const entry of pool.entries) {
  if (entry?.kidSrc !== 'auto') continue
  scanned += 1

  const en = text(entry.tip)
  const zh = text(entry.tipZh)
  if (!en || !zh) {
    skippedNoTip += 1
    continue
  }
  if (isTemplate(en)) {
    skippedTemplate += 1
    continue
  }

  entry.kidEx = { en, zh }
  entry.kidSrc = 'v1-tip'
  filled += 1
  if (samples.length < 20) {
    samples.push({ slug: entry.slug, source: 'entry.tip', en: en.slice(0, 80) })
  }
}

mkdirSync(dirname(resolve(root, outPath)), { recursive: true })
writeFileSync(resolve(root, outPath), JSON.stringify(pool) + '\n')

const report = {
  generatedAt: new Date().toISOString(),
  source: sourcePath,
  out: outPath,
  scannedAuto: scanned,
  filled,
  skippedNoTip,
  skippedTemplate,
  samples,
}
mkdirSync(dirname(resolve(root, reportPath)), { recursive: true })
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ scanned, filled, skippedNoTip, skippedTemplate, report: reportPath }, null, 2))
