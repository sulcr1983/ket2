/**
 * ONE-OFF (validation pool rebuild): enrich fallback Chinese senses in place,
 * fix duplicate display forms, and optionally fill missing zhMore from ECDICT
 * (MIT, Chinese translations only; no English definitions).
 *
 * Usage:
 *   node content/scripts/clean-pool-zh.mjs [--pool=...] [--convert-report=...]
 *     [--ecdict=D:/test/_refs/ECDICT/ecdict.csv] [--report=...]
 */
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))

const poolPath = arg('pool', 'content/pool/2026.12.5.1.json')
const manifestPath = arg('manifest', 'content/pool/2026.12.5.1.manifest.json')
const convertReport = readJson(arg('convert-report', 'content/reports/convert-2026.12.5.1.json'))
const ecdictPath = arg('ecdict', 'D:/test/_refs/ECDICT/ecdict.csv')
const reportPath = arg('report', 'content/reports/pool-zh-clean-2026.12.5.1.json')

const W_FIXES = {
  abit: 'abit',
  alot: 'alot',
  as_well_as: 'as well as',
  big_bigger: 'bigger（比较级）',
  centre_center: 'centre / center',
  deep_deeper_deepest: 'deeper / deepest',
  easy_easier_easiest: 'easier / easiest',
  kilogramme_kg: 'kg',
  kilometer_km: 'km',
  make_made: 'make / made',
  make_sure_that: 'make sure that',
  sell_sold_sold: 'sold',
  wide_wider_widest: 'wider / widest',
}
const WARN_REVIEW = new Set(['big_bigger'])

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"'
          index += 1
        } else quoted = false
      } else field += char
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      field = ''
      rows.push(row)
      row = []
    } else if (char !== '\r') {
      field += char
    }
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function loadEcdict(path) {
  if (!existsSync(path)) return new Map()
  const rows = parseCsv(readFileSync(path, 'utf8'))
  const header = rows[0]
  const index = {
    word: header.indexOf('word'),
    translation: header.indexOf('translation'),
    pos: header.indexOf('pos'),
  }
  const map = new Map()
  for (const row of rows.slice(1)) {
    const word = String(row[index.word] ?? '').trim().toLowerCase()
    if (!word) continue
    map.set(word, {
      translation: row[index.translation] ?? '',
      pos: row[index.pos] ?? '',
    })
  }
  return map
}

const POS_MAP = {
  n: 'n.',
  v: 'v.',
  a: 'adj.',
  j: 'adj.',
  r: 'adv.',
  d: 'adv.',
  p: 'prep.',
  c: 'conj.',
  m: 'num.',
  u: 'int.',
}

function splitPos(text) {
  const match = /^\s*([a-z]{1,4}\.)\s*/i.exec(text)
  if (!match) return { pos: '', text: text.trim() }
  return { pos: match[1].toLowerCase(), text: text.slice(match[0].length).trim() }
}

function cleanTranslation(translation) {
  return String(translation ?? '')
    .split('\n')
    .map((line) => line.replace(/\r/g, '').trim())
    .filter((line) => line && !line.startsWith('[网络]') && !line.startsWith('['))
    .map((line) => splitPos(line).text)
    .filter(Boolean)
}

const pool = readJson(poolPath)
const fallbackSlugs = new Set((convertReport.entriesWithNoSenses ?? []).map((entry) => entry.slug))
const ecdict = loadEcdict(ecdictPath)

const report = {
  poolVer: pool.ver,
  fallbackTotal: fallbackSlugs.size,
  enrichedPos: 0,
  enrichedKid: 0,
  enrichedExample: 0,
  zhMoreFromEcdict: 0,
  ecdictHits: 0,
  fallbackStillSingle: 0,
  wFixed: [],
  warnings: [],
  ecdictSource: ecdictPath,
}

for (const entry of pool.entries) {
  if (W_FIXES[entry.slug]) {
    const next = W_FIXES[entry.slug]
    if (entry.w !== next) {
      const aliases = new Set(entry.aliases ?? [])
      aliases.add(entry.w)
      entry.aliases = [...aliases].filter(Boolean)
      entry.w = next
      report.wFixed.push({ slug: entry.slug, w: next })
      if (WARN_REVIEW.has(entry.slug)) {
        report.warnings.push({ slug: entry.slug, reason: 'zh 与词形可能不匹配，需人工复核' })
      }
    }
  }

  if (!fallbackSlugs.has(entry.slug)) continue
  const sense = entry.senses?.[0]
  if (!sense || !sense.synthesizedFrom) continue

  const dictEntry = ecdict.get(String(entry.w ?? '').trim().toLowerCase())
  if (dictEntry) report.ecdictHits += 1

  const zhSource = String(entry.zh ?? entry.kidZh ?? '').trim()
  const parsed = splitPos(zhSource)
  let pos = sense.pos || parsed.pos
  if (!pos && dictEntry?.pos) {
    const first = String(dictEntry.pos).split('/')[0].split(':')[0]
    pos = POS_MAP[first] ?? ''
  }
  if (pos) report.enrichedPos += 1

  const { synthesizedFrom, ...rest } = sense
  rest.pos = pos
  rest.zh = parsed.text || rest.zh
  if (entry.kidZh) {
    rest.kidZh = entry.kidZh
    report.enrichedKid += 1
  }
  if (entry.tip && entry.tipZh) {
    rest.ex = { en: entry.tip, zh: entry.tipZh }
    report.enrichedExample += 1
  }
  entry.senses = [rest]

  if (!(entry.zhMore ?? []).length && dictEntry) {
    const lines = cleanTranslation(dictEntry.translation)
    if (lines.length) {
      entry.zhMore = lines.slice(0, 2)
      report.zhMoreFromEcdict += 1
    }
  }
  if (!(entry.zhMore ?? []).length) report.fallbackStillSingle += 1
}

const duplicates = new Map()
for (const entry of pool.entries) {
  const word = String(entry.w ?? '').trim().toLowerCase()
  const group = duplicates.get(word) ?? []
  group.push(entry.slug)
  duplicates.set(word, group)
}
report.duplicateWordGroupsRemaining = [...duplicates.values()].filter((group) => group.length > 1).length

const bigVariant = pool.entries.find((entry) => entry.slug === 'big_bigger')
const bigCanonical = pool.entries.find((entry) => entry.slug === 'bigger')
if (bigVariant && bigCanonical) {
  bigVariant.zh = bigCanonical.zh
  if (bigCanonical.kidZh) bigVariant.kidZh = bigCanonical.kidZh
  if (bigVariant.senses?.[0]) {
    bigVariant.senses[0].zh = splitPos(String(bigCanonical.zh ?? '')).text
    if (bigCanonical.kidZh) bigVariant.senses[0].kidZh = bigCanonical.kidZh
  }
  report.warnings = report.warnings.filter((item) => item.slug !== 'big_bigger')
  report.variantFixed = [{ slug: 'big_bigger', from: 'bigger', fields: ['zh', 'kidZh'] }]
}

if (!existsSync(resolve(root, 'content/pool/2026.12.5.1.before-zh-clean.json'))) {
  copyFileSync(resolve(root, poolPath), resolve(root, 'content/pool/2026.12.5.1.before-zh-clean.json'))
}

const body = JSON.stringify(pool)
const bytes = Buffer.from(body, 'utf8')
const sha = createHash('sha256').update(bytes).digest('hex')
const gzipBytes = gzipSync(bytes).byteLength
writeFileSync(resolve(root, poolPath), body)
const manifest = {
  ...readJson(manifestPath),
  sha256: sha,
  rawBytes: bytes.length,
  gzipBytes,
  generatedAt: new Date().toISOString(),
}
writeFileSync(resolve(root, manifestPath), JSON.stringify(manifest, null, 2) + '\n')

// Keep the public copy in sync for local dev/tests.
copyFileSync(resolve(root, poolPath), resolve(root, 'public/content/pool/2026.12.5.1.json'))
copyFileSync(resolve(root, manifestPath), resolve(root, 'public/content/pool/2026.12.5.1.manifest.json'))

report.poolSha256 = sha
report.poolRawBytes = bytes.length
report.poolGzipBytes = gzipBytes
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
