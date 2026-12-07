/**
 * RECURRING: audit content sources (V1 catalog packs, V2 teaching packs, V3 pool).
 * Read-only; writes a JSON report.
 *
 * Usage:
 *   node content/scripts/audit-content-sources.mjs [--catalog=...] [--pool=...]
 *     [--teach=content/source/teach] [--convert-report=...] [--report=...]
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
const normalize = (value) => String(value ?? '').trim().toLowerCase()
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

const catalog = readJson(arg('catalog', 'content/source/packs-v1/catalog.json'))
const pool = readJson(arg('pool', 'content/pool/2026.12.5.1.json'))
const teachDir = arg('teach', 'content/source/teach')
const convertReport = readJson(arg('convert-report', 'content/reports/convert-2026.12.5.1.json'))
const reportPath = arg('report', 'content/reports/content-sources-audit-2026.12.7.json')

const fallbackSlugs = new Set(
  (pool.entries ?? [])
    .filter((entry) => entry.senses?.[0]?.synthesized || entry.senses?.[0]?.synthesizedFrom)
    .map((entry) => entry.slug),
)
const byKey = new Map()
const bySlug = new Map()
for (const entry of pool.entries ?? []) {
  bySlug.set(entry.slug, entry)
  for (const key of [entry.slug, entry.w, ...(entry.aliases ?? [])]) {
    const normalized = normalize(key)
    if (normalized && !byKey.has(normalized)) byKey.set(normalized, entry)
  }
}

const packReports = []
const shaGroups = new Map()
const wordSetGroups = new Map()
const packSets = []

const wordGroups = new Map()
let missingZh = 0
let missingSenses = 0
let deprecated = 0
for (const entry of pool.entries ?? []) {
  if (entry.deprecated) deprecated += 1
  const senses = Array.isArray(entry.senses) ? entry.senses : []
  if (!senses.length) missingSenses += 1
  const hasZh = Boolean(normalize(entry.zh)) || senses.some((sense) => normalize(sense?.zh))
  if (!hasZh) missingZh += 1
  const word = normalize(entry.w)
  if (!word) continue
  const group = wordGroups.get(word) ?? []
  group.push(entry.eid ?? entry.slug)
  wordGroups.set(word, group)
}
const duplicateGroups = [...wordGroups.entries()]
  .filter(([, eids]) => eids.length > 1)
  .map(([word, eids]) => ({
    word,
    count: eids.length,
    entries: eids.map((eid) => {
      const entry = pool.entries.find((item) => item.eid === eid) ?? {}
      return { eid, slug: entry.slug, zh: entry.zh }
    }),
  }))
  .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))

for (const pack of catalog.packs ?? []) {
  const file = resolve(root, 'content/source/packs-v1', pack.path)
  const item = {
    id: pack.id,
    name: pack.name,
    version: pack.version,
    declaredCount: pack.count,
    exists: existsSync(file),
  }
  if (item.exists) {
    const bytes = readFileSync(file)
    item.shaMatches = sha256(bytes) === pack.sha256
    const body = JSON.parse(bytes.toString('utf8'))
    const words = Array.isArray(body.words) ? body.words : []
    item.type = body.type ?? 'words'
    item.bodyCount = body.count
    item.words = words.length
    item.isWordPack = item.type === 'words' && words.length > 0
    if (!item.isWordPack) {
      item.nonWord = true
      packReports.push(item)
      continue
    }
    const shaGroup = shaGroups.get(pack.sha256) ?? []
    shaGroup.push(pack.id)
    shaGroups.set(pack.sha256, shaGroup)

    const slugs = []
    const eids = new Set()
    let missing = 0
    const missingSample = []
    let duplicateEids = 0
    for (const word of words) {
      const slug = normalize(word.slug ?? word.w)
      if (slug) slugs.push(slug)
      const entry =
        (slug && byKey.get(slug)) || (normalize(word.w) && byKey.get(normalize(word.w))) || undefined
      if (!entry) {
        missing += 1
        if (missingSample.length < 10) missingSample.push(word.slug ?? word.w ?? '')
        continue
      }
      if (eids.has(entry.eid)) duplicateEids += 1
      eids.add(entry.eid)
    }
    item.matched = eids.size
    item.missing = missing
    item.missingSample = missingSample
    item.duplicateEids = duplicateEids
    item.coverage = words.length ? (words.length - missing) / words.length : 0
    const setKey = createHash('sha256').update([...slugs].sort().join('\n')).digest('hex')
    const setGroup = wordSetGroups.get(setKey) ?? []
    setGroup.push(pack.id)
    wordSetGroups.set(setKey, setGroup)
    packSets.push({ id: pack.id, slugs: new Set(slugs) })
  }
  packReports.push(item)
}

const duplicateSha = [...shaGroups.entries()]
  .filter(([, ids]) => ids.length > 1)
  .map(([sha, ids]) => ({ sha, ids }))
const duplicateWordSets = [...wordSetGroups.entries()]
  .filter(([, ids]) => ids.length > 1)
  .map(([, ids]) => ids)
const overlaps = []
for (let i = 0; i < packSets.length; i += 1) {
  for (let j = i + 1; j < packSets.length; j += 1) {
    const a = packSets[i]
    const b = packSets[j]
    const [small, large] = a.slugs.size <= b.slugs.size ? [a, b] : [b, a]
    let shared = 0
    for (const slug of small.slugs) if (large.slugs.has(slug)) shared += 1
    if (shared > 0) {
      overlaps.push({
        a: a.id,
        b: b.id,
        shared,
        jaccard: shared / (a.slugs.size + b.slugs.size - shared),
      })
    }
  }
}
overlaps.sort((x, y) => y.shared - x.shared)

const teachReports = []
const teachFiles = existsSync(resolve(root, teachDir))
  ? readdirSync(resolve(root, teachDir)).filter((file) => file.endsWith('.json'))
  : []
for (const file of teachFiles) {
  const body = readJson(join(teachDir, file))
  const keys = Object.keys(body.words ?? {})
  let matched = 0
  let fallback = 0
  let withKidZh = 0
  let withKidScene = 0
  let withSenseKid = 0
  const missing = []
  const fallbackWords = []
  const eids = new Set()
  let duplicateEids = 0
  for (const slug of keys) {
    const entry = bySlug.get(slug) ?? byKey.get(normalize(slug))
    if (!entry) {
      missing.push(slug)
      continue
    }
    matched += 1
    if (eids.has(entry.eid)) duplicateEids += 1
    eids.add(entry.eid)
    if (fallbackSlugs.has(slug)) {
      fallback += 1
      fallbackWords.push(slug)
    }
    const value = body.words[slug] ?? {}
    if (normalize(value.kidZh)) withKidZh += 1
    if (normalize(value.kidScene)) withKidScene += 1
    if ((value.senses ?? []).some((sense) => normalize(sense?.kid))) withSenseKid += 1
  }
  teachReports.push({
    file,
    packId: body.packId ?? file.replace(/\.json$/, ''),
    declaredCount: body.count,
    words: keys.length,
    matched,
    missing: missing.length,
    missingSample: missing.slice(0, 20),
    duplicateEids,
    fallbackSenses: fallback,
    fallbackWords,
    withKidZh,
    withKidScene,
    withSenseKid,
  })
}

const kidCoverage = {
  total: pool.entries.length,
  withKidZh: pool.entries.filter((entry) => normalize(entry.kidZh)).length,
  withKidEx: pool.entries.filter((entry) => normalize(entry.kidEx?.en)).length,
  withDefEn: pool.entries.filter((entry) => (entry.defEn ?? []).length).length,
  fallbackSenses: fallbackSlugs.size,
}
const ket = readJson('content/source/teach/ket-1500.json')
let ketFallback = 0
for (const slug of Object.keys(ket.words ?? {})) if (fallbackSlugs.has(slug)) ketFallback += 1

const wordPacks = packReports.filter((pack) => pack.isWordPack)
const nonWordPacks = packReports.filter((pack) => pack.nonWord)

const report = {
  generatedAt: new Date().toISOString(),
  pool: { ver: pool.ver, count: pool.entries.length, kidCoverage, ketFallback },
  quality: {
    deprecated,
    missingSenses,
    missingZh,
    duplicateWordGroups: duplicateGroups.length,
    duplicateEntries: duplicateGroups.reduce((sum, item) => sum + item.count, 0),
    duplicateGroups,
  },
  v1Catalog: {
    packs: packReports.length,
    wordPacks: wordPacks.length,
    nonWordPacks: nonWordPacks.map((pack) => ({
      id: pack.id,
      name: pack.name,
      type: pack.type,
      count: pack.declaredCount,
    })),
    missingFiles: packReports.filter((pack) => !pack.exists).length,
    shaMismatch: packReports.filter((pack) => pack.exists && !pack.shaMatches).length,
    countMismatch: wordPacks.filter(
      (pack) => pack.bodyCount !== pack.declaredCount || pack.words !== pack.declaredCount,
    ).length,
    fullCoveragePacks: wordPacks.filter((pack) => pack.coverage === 1).length,
    packsWithMissing: wordPacks.filter((pack) => pack.missing > 0).length,
    duplicateSha,
    duplicateWordSets,
    topOverlaps: overlaps.slice(0, 15),
    packs: packReports,
  },
  v2Teach: {
    packs: teachReports.length,
    totalWords: teachReports.reduce((sum, pack) => sum + pack.words, 0),
    fullCoveragePacks: teachReports.filter((pack) => pack.missing === 0).length,
    packsWithFallback: teachReports.filter((pack) => pack.fallbackSenses > 0).length,
    packs: teachReports,
  },
  curation: {
    canonicalTeachingLayer: 'content/source/teach（13 包，全部映射到 V3 eid）',
    v1StorePacks: '仅作源档案；词包 81、题目型 11，未发布到 V3',
    notes: [
      'V1 词包正文不是 V3 格式，发布前必须按 teach 或既有转换脚本重建成 eid 引用包',
      '回退义项已在 pool-zh-clean 中补充中文结构（pos/kid/多义项），当前回退 0',
      'topOverlaps 中 Jaccard > 0.95 的包视为重复候选，保留一个即可',
    ],
  },
  review: {
    duplicateWordGroups: duplicateGroups,
    teachFallbackWords: teachReports
      .filter((pack) => pack.fallbackWords.length)
      .map((pack) => ({ packId: pack.packId, words: pack.fallbackWords })),
  },
}

mkdirSync(dirname(resolve(root, reportPath)), { recursive: true })
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(
  JSON.stringify(
    {
      pool: report.pool,
      v1: {
        packs: report.v1Catalog.packs,
        wordPacks: report.v1Catalog.wordPacks,
        nonWordPacks: report.v1Catalog.nonWordPacks.length,
        missingFiles: report.v1Catalog.missingFiles,
        shaMismatch: report.v1Catalog.shaMismatch,
        countMismatch: report.v1Catalog.countMismatch,
        fullCoveragePacks: report.v1Catalog.fullCoveragePacks,
        packsWithMissing: report.v1Catalog.packsWithMissing,
        duplicateShaGroups: duplicateSha.length,
        duplicateWordSetGroups: duplicateWordSets.length,
        topOverlaps: report.v1Catalog.topOverlaps.slice(0, 5),
      },
      v2: {
        packs: report.v2Teach.packs,
        totalWords: report.v2Teach.totalWords,
        fullCoveragePacks: report.v2Teach.fullCoveragePacks,
        packsWithFallback: report.v2Teach.packsWithFallback,
      },
    },
    null,
    2,
  ),
)
