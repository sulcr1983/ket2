/**
 * RECURRING: audit the V3 pool and KET candidate-list coverage.
 * Read-only; writes a JSON report only.
 *
 * Usage:
 *   node content/scripts/audit-v3-pool.mjs [--pool=content/pool/2026.12.5.1.json]
 *     [--ket=content/source/teach/ket-1500.json]
 *     [--pack=public/content/packs/ket-core-parts/2026.12.7.1/pack.json]
 *     [--convert-report=content/reports/convert-2026.12.5.1.json]
 *     [--audio-report=content/reports/word-audio-coverage.json]
 *     [--report=content/reports/pool-audit-2026.12.7.json]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))

const pool = readJson(arg('pool', 'content/pool/2026.12.5.1.json'))
const ket = readJson(arg('ket', 'content/source/teach/ket-1500.json'))
const reportPath = arg('report', 'content/reports/pool-audit-2026.12.7.json')

const normalize = (value) => String(value ?? '').trim().toLowerCase()
const entries = pool.entries ?? []
const byKey = new Map()
for (const entry of entries) {
  for (const key of [entry.slug, entry.w, ...(entry.aliases ?? [])]) {
    const normalized = normalize(key)
    if (normalized && !byKey.has(normalized)) byKey.set(normalized, entry)
  }
}

const wordGroups = new Map()
let missingZh = 0
let deprecated = 0
let missingSenses = 0
for (const entry of entries) {
  if (entry.deprecated) deprecated += 1
  const senses = Array.isArray(entry.senses) ? entry.senses : []
  if (!senses.length) missingSenses += 1
  const hasZh =
    Boolean(normalize(entry.zh)) || senses.some((sense) => normalize(sense?.zh))
  if (!hasZh) missingZh += 1
  const word = normalize(entry.w)
  if (!word) continue
  const group = wordGroups.get(word) ?? []
  group.push(entry.eid ?? entry.slug)
  wordGroups.set(word, group)
}

const duplicates = [...wordGroups.entries()]
  .filter(([, eids]) => eids.length > 1)
  .map(([word, eids]) => ({ word, count: eids.length, eids }))
  .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))

const ketSlugs = Object.keys(ket.words ?? {})
const ketMissing = []
let ketMatched = 0
for (const slug of ketSlugs) {
  if (byKey.has(normalize(slug))) ketMatched += 1
  else ketMissing.push(slug)
}

let packCoverage
const packPath = arg('pack')
if (packPath) {
  const pack = readJson(packPath)
  const covered = (pack.words ?? []).filter((word) => entries.some((entry) => entry.eid === word.eid))
  packCoverage = {
    packId: pack.packId,
    version: pack.version,
    words: (pack.words ?? []).length,
    covered: covered.length,
  }
}

let audioCoverage
const audioReportPath = arg('audio-report', 'content/reports/word-audio-coverage.json')
if (existsSync(resolve(root, audioReportPath))) {
  const audio = readJson(audioReportPath)
  audioCoverage = { total: audio.total, found: audio.found, missing: audio.missing?.length ?? 0 }
}

let conversion
const convertReportPath = arg('convert-report', 'content/reports/convert-2026.12.5.1.json')
if (existsSync(resolve(root, convertReportPath))) {
  const source = readJson(convertReportPath)
  conversion = {
    inputCount: source.inputCount,
    outputCount: source.outputCount,
    synthesizedSenses: source.synthesizedSenses,
    noSenseEntries: source.noSenseEntries,
    duplicateWords: source.duplicateWords,
    duplicateSlugs: source.duplicateSlugs,
    invalidSenses: source.invalidSenses,
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  pool: { ver: pool.ver, count: entries.length },
  quality: {
    deprecated,
    missingSenses,
    missingZh,
    duplicateWordGroups: duplicates.length,
    duplicateEntries: duplicates.reduce((sum, item) => sum + item.count, 0),
    duplicateSample: duplicates.slice(0, 20),
  },
  ketCandidate: {
    source: arg('ket', 'content/source/teach/ket-1500.json'),
    total: ketSlugs.length,
    matched: ketMatched,
    missing: ketMissing.length,
    coverage: ketSlugs.length ? ketMatched / ketSlugs.length : 0,
    missingSample: ketMissing.slice(0, 50),
  },
  pack: packCoverage,
  audio: audioCoverage,
  conversion,
}

mkdirSync(dirname(resolve(root, reportPath)), { recursive: true })
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ ...report, quality: { ...report.quality, duplicateSample: undefined, duplicateSampleCount: report.quality.duplicateSample.length } , ketCandidate: { ...report.ketCandidate, missingSample: undefined, missingSampleCount: report.ketCandidate.missingSample.length } }, null, 2))
