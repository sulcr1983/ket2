/**
 * RECURRING: build the V3 reading pack (课文包) from the source passages.
 *
 * 真源：content/source/data/passages/*.json（348 篇 / 1739 句；index.json 不是课文）
 * 标题：content/source/data/passages-titles.json（人工维护；只有 review=confirmed 的篇入包，docs/spec/04 §10.2）
 * 重点词：content/source/data/passages-keywords.json（人工确认入口；未确认的候选带 review=pending，不高亮，§10.4）
 * 词池：content/pool/<ver>.json（候选按「词池命中且出现在本句」生成）
 * 逐句音频：content/source/audio/passage/<passageId>/<i>.mp3（本地保留，D-068）；
 *           句数与音频数不一致的篇降级纯文本（D-176 第 5 条）
 *
 * Usage:
 *   node content/scripts/build-reading-pack.mjs [--source=content/source/data/passages]
 *     [--titles=content/source/data/passages-titles.json] [--keywords=content/source/data/passages-keywords.json]
 *     [--pool=content/pool/2026.12.11.3.json] [--pool-manifest=content/pool/2026.12.11.3.manifest.json]
 *     [--audio-source=content/source/audio/passage] [--audio-out=public/content/audio]
 *     [--package-id=ket-passages-2026] [--version=2026.12.15.1] [--title=A2–B1 阅读课文]
 *     [--out=public/content/reading] [--report=content/reports/reading-pack-build-<version>.json]
 *     [--align-report=content/reports/reading-audio-alignment-<version>.json] [--validate-only]
 *
 * Output: <out>/<packageId>/<version>/pack.json + manifest.json；音频落 <audio-out>/passage/<passageId>/<i>.mp3
 * `--validate-only` 只做全量校验与报告，不发布；没有任何已确认标题时不发布（退出码 1）。
 */
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const relPath = (path) => relative(root, path).replace(/\\/g, '/')

const sourceDir = resolve(root, arg('source', 'content/source/data/passages'))
const titlesPath = resolve(root, arg('titles', 'content/source/data/passages-titles.json'))
const keywordsPath = resolve(root, arg('keywords', 'content/source/data/passages-keywords.json'))
const poolPath = resolve(root, arg('pool', 'content/pool/2026.12.11.3.json'))
const poolManifestPath = resolve(root, arg('pool-manifest', 'content/pool/2026.12.11.3.manifest.json'))
const audioSourceDir = resolve(root, arg('audio-source', 'content/source/audio/passage'))
const audioOutRoot = resolve(root, arg('audio-out', 'public/content/audio'))
const packageId = arg('package-id', 'ket-passages-2026')
const version = arg('version', '2026.12.15.1')
const packTitle = arg('title', 'A2–B1 阅读课文')
const outRoot = resolve(root, arg('out', 'public/content/reading'))
const reportPath = resolve(root, arg('report', `content/reports/reading-pack-build-${version}.json`))
const alignReportPath = resolve(root, arg('align-report', `content/reports/reading-audio-alignment-${version}.json`))
const validateOnly = process.argv.includes('--validate-only')
/** D-268：按 level/topic 切子包。留空=整包；多个子包用不同 --filter-level/--filter-topic + --package-id 分别构建。 */
const filterLevel = arg('filter-level', '')
const filterTopic = arg('filter-topic', '')

const PACK_ID = /^[a-z][a-z0-9-]{2,39}$/
const VERSION = /^\d+(?:\.\d+)*$/
const SHA256 = /^[a-f0-9]{64}$/
const EID = /^e_[a-z2-7]{8}$/
const PASSAGE_ID = /^[a-z0-9][a-z0-9-]{1,63}$/
const LEVEL = /^[A-C][12]$/
const AUDIO_PATH = /^passage\/[a-z0-9][a-z0-9-]{1,63}\/\d+\.mp3$/
const REVIEW_STATES = new Set(['pending', 'confirmed'])
const QUOTE_MAP = { '\u2018': "'", '\u2019': "'", '\u201C': '"', '\u201D': '"' }

const errors = []
const warnings = []

function fail(message) {
  throw new Error(`reading pack: ${message}`)
}

if (!PACK_ID.test(packageId)) fail(`invalid packageId: ${packageId}`)
if (!VERSION.test(version)) fail(`invalid version: ${version}`)

/* ---------- 1. 源课文 ---------- */

const quoteStats = {
  enStringsChanged: 0,
  titleStringsChanged: 0,
  replaced: { '\u2018': 0, '\u2019': 0, '\u201C': 0, '\u201D': 0 },
  zhStringsWithCurlyQuotes: 0,
}

function toAsciiQuotes(value, kind) {
  let next = value
  for (const [from, to] of Object.entries(QUOTE_MAP)) {
    const count = next.split(from).length - 1
    if (count > 0) {
      quoteStats.replaced[from] += count
      next = next.split(from).join(to)
    }
  }
  if (next !== value) quoteStats[`${kind}StringsChanged`] += 1
  return next
}

/** 不计入内容统计的 ASCII 引号规范化（包名等脚本参数）。 */
function asciiQuotes(value) {
  let next = value
  for (const [from, to] of Object.entries(QUOTE_MAP)) next = next.split(from).join(to)
  return next
}

const files = readdirSync(sourceDir)
  .filter((file) => file.endsWith('.json') && file !== 'index.json')
  .sort()

const sources = []
const seenIds = new Set()
for (const file of files) {
  const raw = readJson(join(sourceDir, file))
  const id = raw?.id
  if (typeof id !== 'string' || !id) {
    errors.push(`${file}: passage has no id`)
    continue
  }
  if (`${id}.json` !== file) errors.push(`${file}: id ${id} does not match the file name`)
  if (!PASSAGE_ID.test(id)) errors.push(`${id}: invalid passageId`)
  if (seenIds.has(id)) errors.push(`${id}: duplicate passageId`)
  seenIds.add(id)
  if (typeof raw.title !== 'string' || !raw.title.trim()) errors.push(`${id}: source title is empty`)
  if (typeof raw.level !== 'string' || !LEVEL.test(raw.level)) errors.push(`${id}: invalid level ${raw.level}`)
  if (typeof raw.topic !== 'string' || !raw.topic) errors.push(`${id}: topic is empty`)
  if (!Number.isInteger(raw.words) || raw.words <= 0) errors.push(`${id}: words must be a positive integer`)
  const sentences = raw.sentences
  if (!Array.isArray(sentences) || sentences.length === 0) {
    errors.push(`${id}: sentences must be a non-empty array`)
    continue
  }
  sentences.forEach((sentence, index) => {
    if (sentence?.i !== index) errors.push(`${id}: sentence ${index} has i=${sentence?.i}`)
    if (typeof sentence?.en !== 'string' || !sentence.en.trim()) errors.push(`${id}: sentence ${index} has no en`)
    if (typeof sentence?.zh !== 'string' || !sentence.zh.trim()) errors.push(`${id}: sentence ${index} has no zh`)
    if (/[\u2018\u2019\u201C\u201D]/.test(String(sentence?.zh ?? ''))) quoteStats.zhStringsWithCurlyQuotes += 1
  })
  sources.push({ id, raw, sentences })
}

/* ---------- 2. 人工标题清单 ---------- */

if (!existsSync(titlesPath)) fail(`titles file not found: ${relPath(titlesPath)}（先跑 draft-passage-titles.mjs）`)
const titles = readJson(titlesPath)
if (!titles || typeof titles !== 'object' || Array.isArray(titles)) fail('titles file must be an object')

const titleDrafts = { 'source-title': 0, 'first-sentence': 0 }
const SEGMENT_SUFFIX = /\s*(?:（\d+\/\d+）|\(\d+\/\d+\))\s*$/
const NUMERIC_TITLE = /^\d+(?:\s*\([A-Za-z]\d\))?$/
const confirmedIds = []
for (const source of sources) {
  const entry = titles[source.id]
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    errors.push(`${source.id}: titles file has no entry`)
    continue
  }
  if (typeof entry.title !== 'string' || !entry.title.trim()) errors.push(`${source.id}: title must be a non-empty string`)
  if (!REVIEW_STATES.has(entry.review)) errors.push(`${source.id}: review must be pending or confirmed`)
  if (Object.keys(entry).some((key) => key !== 'title' && key !== 'review')) {
    errors.push(`${source.id}: title entry has unexpected keys: ${Object.keys(entry).join(', ')}`)
  }
  const stripped = String(source.raw.title ?? '').replace(SEGMENT_SUFFIX, '').trim()
  titleDrafts[NUMERIC_TITLE.test(stripped) ? 'first-sentence' : 'source-title'] += 1
  if (entry.review === 'confirmed') confirmedIds.push(source.id)
}
for (const id of Object.keys(titles)) {
  if (!seenIds.has(id)) errors.push(`titles file has an entry without a source passage: ${id}`)
}

/* ---------- 3. 重点词人工确认入口 ---------- */

let confirmations = {}
if (existsSync(keywordsPath)) {
  const parsed = readJson(keywordsPath)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) fail('keywords file must be an object')
  for (const [sid, eids] of Object.entries(parsed)) {
    if (!Array.isArray(eids) || eids.some((eid) => typeof eid !== 'string' || !EID.test(eid))) {
      errors.push(`keywords file: ${sid} must map to an array of eids`)
      continue
    }
    confirmations[sid] = new Set(eids)
  }
}

/* ---------- 4. 词池命中索引 ---------- */

if (!existsSync(poolPath)) fail(`pool not found: ${relPath(poolPath)}`)
if (!existsSync(poolManifestPath)) fail(`pool manifest not found: ${relPath(poolManifestPath)}`)
const poolBytes = readFileSync(poolPath)
const poolManifest = readJson(poolManifestPath)
if (!SHA256.test(String(poolManifest.sha256 ?? ''))) fail('pool manifest sha256 must be hex')
if (sha256(poolBytes) !== poolManifest.sha256) fail('pool bytes do not match the pool manifest sha256')
const pool = JSON.parse(poolBytes.toString('utf8'))
if (pool.ver !== poolManifest.ver) fail('pool ver does not match the pool manifest')
if (!Array.isArray(pool.entries)) fail('pool has no entries')

function matchKey(text) {
  return String(text)
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/-/g, ' ')
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const entryByEid = new Map()
const keyIndex = new Map()
const ambiguousKeys = new Set()
let deprecatedSkipped = 0
for (const entry of pool.entries) {
  if (entry?.deprecated === true) {
    deprecatedSkipped += 1
    continue
  }
  if (typeof entry?.eid !== 'string' || !EID.test(entry.eid) || typeof entry.w !== 'string' || !entry.w) {
    errors.push(`pool entry with invalid eid/w: ${JSON.stringify(entry?.eid)}`)
    continue
  }
  entryByEid.set(entry.eid, entry)
  const keys = new Set([matchKey(entry.w), ...(Array.isArray(entry.aliases) ? entry.aliases : []).map(matchKey)])
  for (const key of keys) {
    if (!key || ambiguousKeys.has(key)) continue
    const current = keyIndex.get(key)
    if (current === undefined) keyIndex.set(key, entry.eid)
    else if (current !== entry.eid) {
      keyIndex.delete(key)
      ambiguousKeys.add(key)
    }
  }
}
const maxPhrase = [...keyIndex.keys()].reduce((max, key) => Math.max(max, key.split(' ').length), 1)

function tokenize(text) {
  return String(text)
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .split(/[^a-z0-9']+/)
    .map((token) => token.replace(/^'+|'+$/g, ''))
    .filter(Boolean)
}

/** 贪心最长匹配：命中短语后不再拆成单词，避免同一句里出现重叠候选。 */
function candidatesFor(text) {
  const tokens = tokenize(text)
  const hits = []
  const seen = new Set()
  let ambiguous = 0
  for (let index = 0; index < tokens.length; ) {
    let matched = 0
    for (let length = Math.min(maxPhrase, tokens.length - index); length >= 1; length -= 1) {
      const phrase = tokens.slice(index, index + length).join(' ')
      const keys = length === 1 && /'s$/.test(phrase) ? [phrase, phrase.slice(0, -2)] : [phrase]
      const eid = keys.map((key) => keyIndex.get(key)).find((value) => value !== undefined)
      if (eid === undefined) {
        if (keys.some((key) => ambiguousKeys.has(key))) ambiguous += 1
        continue
      }
      if (!seen.has(eid)) {
        seen.add(eid)
        hits.push(eid)
      }
      matched = length
      break
    }
    index += matched > 0 ? matched : 1
  }
  return { hits, ambiguous }
}

/* ---------- 5. 逐篇转换（音频对齐 + 重点词候选） ---------- */

if (!existsSync(audioSourceDir)) {
  fail(`audio source not found: ${relPath(audioSourceDir)}（音频本地保留，D-068；缺它无法判定逐句对齐）`)
}
const audioSourceDirs = new Set(readdirSync(audioSourceDir))

const alignment = []
const converted = []
const candidateStats = { total: 0, confirmed: 0, ambiguousHits: 0 }
const candidateWords = new Map()
const perPassageCandidates = []
let audioFiles = 0
let audioBytes = 0

for (const source of sources) {
  const { id, raw, sentences } = source
  const expected = sentences.map((sentence) => `${sentence.i}.mp3`)
  const hasDir = audioSourceDirs.has(id)
  const names = hasDir
    ? readdirSync(join(audioSourceDir, id)).filter((name) => name.endsWith('.mp3')).sort()
    : []
  const aligned = hasDir && names.length === expected.length && expected.every((name) => names.includes(name))
  const reason = aligned
    ? undefined
    : !hasDir
      ? '音频源缺该篇目录'
      : names.length !== expected.length
        ? `句数 ${expected.length} ≠ 音频数 ${names.length}`
        : '音频文件序号与句子不对应'
  alignment.push({
    passageId: id,
    sentences: expected.length,
    audio: names.length,
    status: aligned ? 'ok' : 'none',
    ...(reason ? { reason } : {}),
  })
  if (aligned) {
    for (const name of names) {
      const size = statSync(join(audioSourceDir, id, name)).size
      if (size === 0) errors.push(`${id}: ${name} is empty`)
      audioFiles += 1
      audioBytes += size
    }
  }

  const title = toAsciiQuotes(String(titles[id]?.title ?? '').trim(), 'title')
  const built = {
    passageId: id,
    title,
    titleSource: 'manual',
    level: raw.level,
    topic: raw.topic,
    words: raw.words,
    audio: aligned ? { status: 'ok' } : { status: 'none', reason },
    sentences: [],
  }
  let passageCandidates = 0
  for (const sentence of sentences) {
    const sid = `${id}-s${sentence.i}`
    const en = toAsciiQuotes(sentence.en, 'en')
    const { hits, ambiguous } = candidatesFor(en)
    candidateStats.ambiguousHits += ambiguous
    const confirmed = confirmations[sid]
    const keyWords = hits.map((eid) => {
      const review = confirmed?.has(eid) ? 'confirmed' : 'pending'
      if (review === 'confirmed') candidateStats.confirmed += 1
      const word = entryByEid.get(eid).w
      candidateWords.set(word, (candidateWords.get(word) ?? 0) + 1)
      return { eid, w: word, review }
    })
    if (confirmed) {
      for (const eid of confirmed) {
        if (!hits.includes(eid)) warnings.push(`${sid}: confirmed eid ${eid} is not a candidate in this sentence`)
      }
    }
    candidateStats.total += keyWords.length
    passageCandidates += keyWords.length
    built.sentences.push({
      sid,
      i: sentence.i,
      en,
      zh: sentence.zh,
      audio: aligned ? `passage/${id}/${sentence.i}.mp3` : '',
      keyWords,
    })
  }
  perPassageCandidates.push(passageCandidates)
  converted.push({ id, built, aligned, audioNames: names })
}

for (const sid of Object.keys(confirmations)) {
  if (!converted.some((item) => item.built.sentences.some((sentence) => sentence.sid === sid))) {
    warnings.push(`keywords file: ${sid} has no matching sentence`)
  }
}

/* ---------- 6. 校验（与 check-reading-pack.mjs 同口径） ---------- */

function validatePassage(passage) {
  const id = passage.passageId
  if (!PASSAGE_ID.test(id)) errors.push(`${id}: invalid passageId`)
  if (typeof passage.title !== 'string' || !passage.title.trim()) errors.push(`${id}: title is empty`)
  if (passage.titleSource !== 'manual') errors.push(`${id}: titleSource must be manual`)
  if (!LEVEL.test(String(passage.level ?? ''))) errors.push(`${id}: invalid level`)
  if (typeof passage.topic !== 'string' || !passage.topic) errors.push(`${id}: topic is empty`)
  if (!Number.isInteger(passage.words) || passage.words <= 0) errors.push(`${id}: words must be a positive integer`)
  if (passage.audio?.status !== 'ok' && passage.audio?.status !== 'none') {
    errors.push(`${id}: audio.status must be ok or none`)
  }
  if (passage.audio?.status === 'none' && !passage.audio.reason) errors.push(`${id}: audio none needs a reason`)
  if (!Array.isArray(passage.sentences) || passage.sentences.length === 0) {
    errors.push(`${id}: sentences must be a non-empty array`)
    return
  }
  const seenSids = new Set()
  passage.sentences.forEach((sentence, index) => {
    const sid = sentence?.sid
    if (sid !== `${id}-s${index}`) errors.push(`${id}: sentence ${index} sid ${sid} is not <passageId>-s<i>`)
    if (seenSids.has(sid)) errors.push(`${id}: duplicate sid ${sid}`)
    seenSids.add(sid)
    if (sentence?.i !== index) errors.push(`${id}: sentence ${index} has i=${sentence?.i}`)
    if (typeof sentence?.en !== 'string' || !sentence.en.trim()) errors.push(`${sid}: en is empty`)
    if (typeof sentence?.zh !== 'string' || !sentence.zh.trim()) errors.push(`${sid}: zh is empty`)
    if (passage.audio?.status === 'ok') {
      if (sentence?.audio !== `passage/${id}/${index}.mp3`) errors.push(`${sid}: audio path is wrong`)
      if (!AUDIO_PATH.test(String(sentence?.audio ?? ''))) errors.push(`${sid}: audio path shape is wrong`)
    } else if (sentence?.audio !== '') {
      errors.push(`${sid}: audio must be empty when the passage has no audio`)
    }
    if (!Array.isArray(sentence?.keyWords)) {
      errors.push(`${sid}: keyWords must be an array`)
      return
    }
    const seenEids = new Set()
    for (const word of sentence.keyWords) {
      if (!EID.test(String(word?.eid ?? ''))) errors.push(`${sid}: keyWord eid is invalid`)
      if (typeof word?.w !== 'string' || !word.w) errors.push(`${sid}: keyWord w is empty`)
      if (!REVIEW_STATES.has(word?.review)) errors.push(`${sid}: keyWord review must be pending or confirmed`)
      if (seenEids.has(word?.eid)) errors.push(`${sid}: duplicate keyWord eid ${word?.eid}`)
      seenEids.add(word?.eid)
    }
  })
}

let published = converted.filter((item) => confirmedIds.includes(item.id))
if (filterLevel) published = published.filter((item) => item.built.level === filterLevel)
if (filterTopic) published = published.filter((item) => item.built.topic === filterTopic)
// 全量校验：未确认的篇不入包，但转换结果同样要过包内规则（348 篇全部通过校验）。
for (const item of converted) validatePassage(item.built)

/* ---------- 7. 报告 ---------- */

const generatedAt = new Date().toISOString()
const sortedCandidates = [...perPassageCandidates].sort((a, b) => a - b)
const topWords = [...candidateWords].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 20)
const byLevel = {}
const byTopic = {}
for (const source of sources) {
  byLevel[source.raw.level] = (byLevel[source.raw.level] ?? 0) + 1
  byTopic[source.raw.topic] = (byTopic[source.raw.topic] ?? 0) + 1
}
const packTitleText = asciiQuotes(packTitle)
const publishReason = validateOnly
  ? 'validate-only'
  : published.length === 0
    ? 'no confirmed titles'
    : `published ${published.length} passage(s)`

const alignReport = {
  generatedAt,
  audioSource: relPath(audioSourceDir),
  counts: {
    passages: alignment.length,
    ok: alignment.filter((item) => item.status === 'ok').length,
    none: alignment.filter((item) => item.status === 'none').length,
    audioFiles,
    audioBytes,
  },
  downgraded: alignment.filter((item) => item.status === 'none'),
  passages: alignment,
  extraAudioDirs: [...audioSourceDirs].filter((name) => !seenIds.has(name)).sort(),
  notes: [
    '句数与音频数不一致的篇降级纯文本（D-176 第 5 条）：正文顶部提示、播放键禁用，读完同样算完成。',
    'extraAudioDirs 是音频源里有、但 content/source/data/passages 没有对应课文的目录；本轮不入包。',
  ],
}

const buildReport = {
  generatedAt,
  packageId,
  version,
  title: packTitleText,
  published: false,
  publishReason,
  inputs: {
    source: { path: relPath(sourceDir), files: files.length, passages: sources.length, sentences: sources.reduce((sum, item) => sum + item.sentences.length, 0) },
    titles: {
      path: relPath(titlesPath),
      sha256: sha256(readFileSync(titlesPath)),
      entries: Object.keys(titles).length,
      confirmed: confirmedIds.length,
      pending: Object.keys(titles).length - confirmedIds.length,
    },
    keywords: { path: relPath(keywordsPath), exists: existsSync(keywordsPath), confirmedSentences: Object.keys(confirmations).length },
    pool: {
      path: relPath(poolPath),
      ver: pool.ver,
      sha256: poolManifest.sha256,
      entries: pool.entries.length,
      indexedKeys: keyIndex.size,
      ambiguousKeys: [...ambiguousKeys].sort(),
      deprecatedSkipped,
    },
    audioSource: { path: relPath(audioSourceDir) },
  },
  counts: {
    passages: sources.length,
    byLevel,
    byTopic,
    audioOk: alignReport.counts.ok,
    audioNone: alignReport.counts.none,
    keyWordCandidates: candidateStats.total,
    keyWordsConfirmed: candidateStats.confirmed,
  },
  titleDrafts,
  quoteNormalization: {
    ...quoteStats,
    note: '只规范化英文（en）与标题；zh 里的中文引号是正确标点，原样保留。',
  },
  keyWords: {
    rule: '词池命中且出现在本句：按词头与 aliases 建索引（忽略大小写、连字符视为空格、去首尾撇号），贪心最长匹配，同句按 eid 去重；歧义词头（多个 eid）不生成候选。',
    review: '候选一律 pending，人工在 passages-keywords.json 里按 sid 确认；未确认的不高亮、不进重点词列表。',
    candidatesPerPassage: {
      min: sortedCandidates[0] ?? 0,
      median: sortedCandidates[Math.floor(sortedCandidates.length / 2)] ?? 0,
      max: sortedCandidates[sortedCandidates.length - 1] ?? 0,
    },
    ambiguousHits: candidateStats.ambiguousHits,
    topWords: topWords.map(([word, count]) => ({ word, sentences: count })),
  },
  output: null,
  warnings,
  errors,
}

mkdirSync(dirname(alignReportPath), { recursive: true })
writeFileSync(alignReportPath, JSON.stringify(alignReport, null, 2) + '\n')
mkdirSync(dirname(reportPath), { recursive: true })
writeFileSync(reportPath, JSON.stringify(buildReport, null, 2) + '\n')

if (errors.length) {
  for (const message of errors) console.error(`FAIL ${message}`)
  fail(`${errors.length} validation error(s)`)
}

/* ---------- 8. 发布 ---------- */

if (validateOnly) {
  console.log(
    JSON.stringify(
      {
        validateOnly: true,
        passages: sources.length,
        sentences: buildReport.inputs.source.sentences,
        confirmedTitles: confirmedIds.length,
        audioOk: alignReport.counts.ok,
        audioNone: alignReport.counts.none,
        keyWordCandidates: candidateStats.total,
        report: relPath(reportPath),
        alignReport: relPath(alignReportPath),
      },
      null,
      2,
    ),
  )
  process.exit(0)
}

if (published.length === 0) {
  console.error(
    `FAIL no confirmed titles: nothing published（先在 ${relPath(titlesPath)} 把要发布的篇改成 review=confirmed）`,
  )
  process.exit(1)
}

const pack = {
  schemaVersion: 1,
  packageId,
  version,
  title: packTitleText,
  modules: ['reading'],
  poolRef: { ver: pool.ver, sha256: poolManifest.sha256 },
  passages: published.map((item) => item.built),
}
const packBytes = Buffer.from(JSON.stringify(pack), 'utf8')
const packSha = sha256(packBytes)
const manifest = {
  packId: packageId,
  version,
  schemaVersion: pack.schemaVersion,
  name: pack.title,
  count: pack.passages.length,
  sha256: packSha,
  rawBytes: packBytes.length,
  path: 'pack.json',
  source: relPath(sourceDir),
  generatedAt,
}

const outDir = join(outRoot, packageId, version)
mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'pack.json'), packBytes)
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

let copiedFiles = 0
for (const item of published) {
  const targetDir = join(audioOutRoot, 'passage', item.id)
  rmSync(targetDir, { recursive: true, force: true })
  if (!item.aligned) continue
  mkdirSync(targetDir, { recursive: true })
  for (const name of item.audioNames) {
    copyFileSync(join(audioSourceDir, item.id, name), join(targetDir, name))
    copiedFiles += 1
  }
}

buildReport.published = true
buildReport.publishReason = `published ${published.length} passage(s)`
buildReport.output = {
  dir: relPath(outDir),
  pack: { path: 'pack.json', sha256: packSha, rawBytes: packBytes.length },
  manifest: { path: 'manifest.json' },
  audio: { root: relPath(audioOutRoot), files: copiedFiles },
}
writeFileSync(reportPath, JSON.stringify(buildReport, null, 2) + '\n')

console.log(
  JSON.stringify(
    {
      packageId,
      version,
      passages: pack.passages.length,
      sentences: pack.passages.reduce((sum, passage) => sum + passage.sentences.length, 0),
      audioFiles: copiedFiles,
      sha256: packSha,
      rawBytes: packBytes.length,
      warnings: warnings.length,
      outDir: relPath(outDir),
    },
    null,
    2,
  ),
)
