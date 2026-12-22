/**
 * RECURRING: enrich the V3 pool with the full content layer (D-242).
 *
 * Inputs:
 *   --pool=content/pool/2026.12.11.3.json
 *   --ecdict=D:/test/_refs/ECDICT/ecdict.csv
 *   --word-atlas-index=content/source/examples/word-atlas.json
 *   --tatoeba-index=content/source/examples/tatoeba.json
 * Outputs new immutable pool version + manifest + public copy + report.
 *
 * Rules: keep existing `zh`; merge (not replace) zhMore/defEn/examples etc.
 * Missing source examples are left absent; never fabricated.
 */
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import zlib from 'node:zlib'
import { createHash } from 'node:crypto'

const root = 'D:/test/ket2'
const arg = (name, fallback) =>
  process.argv.find((v) => v.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? fallback
const poolPath = arg('pool', path.join(root, 'content/pool/2026.12.11.3.json'))
const ecdictPath = arg('ecdict', 'D:/test/_refs/ECDICT/ecdict.csv')
const waIndexPath = arg('word-atlas-index', path.join(root, 'content/source/examples/word-atlas.json'))
const tatoebaIndexPath = arg('tatoeba-index', path.join(root, 'content/source/examples/tatoeba.json'))
const ver = arg('ver', '2026.12.22.1')
const outPath = arg('out', path.join(root, `content/pool/${ver}.json`))
const manifestPath = arg('manifest', path.join(root, `content/pool/${ver}.manifest.json`))
const publicPath = arg('public-out', path.join(root, `public/content/pool/${ver}.json`))
const publicManifestPath = arg('public-manifest', path.join(root, `public/content/pool/${ver}.manifest.json`))
const reportPath = arg('report', path.join(root, `content/reports/pool-full-${ver}.json`))

const stripR = (s) => String(s ?? '').replace(/\r/g, '').trim()
const parseCsvLine = (line) => {
  const out = []
  let field = ''
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i]
    if (quoted) {
      if (c === '"') {
        if (line[i + 1] === '"') { field += '"'; i += 1 } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { out.push(field); field = '' }
    else field += c
  }
  out.push(field)
  return out
}
const splitLines = (text) => String(text ?? '').split(/\\n|\n/).map(stripR).filter(Boolean)
const translationLines = (text) => splitLines(text).filter((l) => !l.startsWith('['))
const definitionLines = (text) => splitLines(text).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
const parsePosLine = (line) => {
  const m = /^\s*([a-z]{1,4}\.)\s*/i.exec(line)
  return m ? { pos: m[1].toLowerCase(), zh: stripR(line.slice(m[0].length)) } : { pos: '', zh: stripR(line) }
}
const normalizePos = (pos) => {
  const p = String(pos || '').toLowerCase().trim()
  if (p === 'a.' || p === 'adj.' || p === 'j.') return 'adj.'
  if (p === 'v.' || p === 'vt.' || p === 'vi.') return 'v.'
  if (p === 'ad.' || p === 'adv.' || p === 'r.') return 'adv.'
  return p
}
const ZH_SYNONYMS = [
  [/不存在/g, '不存在'],
  [/不在场|不在某处|未到场|未到/g, '不在'],
  [/缺少|不足/g, '缺乏'],
  [/心不在焉|走神|茫然/g, '漫不经心'],
  [/学校[（(]院[）)]|学院|学校|院校/g, '学校（院）'],
  [/纯理论/g, '理论'],
  [/不现实|不实际/g, '不切实际'],
  [/缺席的时间|缺席时间/g, '缺席'],
]
function canonicalZh(part) {
  let s = stripR(part).replace(/[的地得]$/, '')
  for (const [re, rep] of ZH_SYNONYMS) s = s.replace(re, rep)
  return s.replace(/\s+/g, ' ').trim()
}
const canonKey = (part) => canonicalZh(part).replace(/[\s，,、;；.。:：'"（）()]/g, '').toLowerCase()
function collectZhGroups(lines) {
  const groups = new Map()
  for (const line of lines) {
    const { pos, zh } = parsePosLine(line)
    if (!zh) continue
    const p = normalizePos(pos)
    const set = groups.get(p) || new Set()
    for (const rawPart of zh.split(/[，,、;；/]+/)) {
      const part = rawPart.replace(/\s+/g, ' ').trim()
      if (!part || /[A-Za-z]/.test(part) || part.length < 2 || /[[\]]/.test(part)) continue
      set.add(canonicalZh(part))
    }
    if (set.size) groups.set(p, set)
  }
  return groups
}
function mergeZhByPos(lines, primaryZh) {
  const groups = collectZhGroups(lines)
  const primaryGroups = collectZhGroups([primaryZh])
  const out = []
  for (const [pos, set] of groups) {
    const covered = [...(primaryGroups.get(pos) || [])].map(canonKey)
    const parts = []
    const seen = new Set()
    for (const part of set) {
      const key = canonKey(part)
      if (!key || seen.has(key) || covered.some((p) => p === key || p.includes(key) || key.includes(p))) continue
      seen.add(key)
      parts.push(part)
      if (parts.length >= 5) break
    }
    const finalParts = parts.filter((part, index) => {
      const key = canonKey(part)
      return !parts.some((other, j) => j !== index && canonKey(other).length > key.length && canonKey(other).includes(key))
    })
    if (finalParts.length) out.push(`${pos ? `${pos} ` : ''}${finalParts.join('、')}`)
  }
  return out
}
const uniqStrings = (list) => {
  const out = []
  const seen = new Set()
  for (const raw of list) {
    const v = stripR(raw)
    if (!v) continue
    const k = v.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push(v)
  }
  return out
}
const FORMS_LABEL = { s: '复数', p: '过去式', d: '过去分词', i: '现在分词', '3': '三单', r: '比较级', t: '最高级' }
function formatExchange(exchange) {
  const parts = []
  for (const token of stripR(exchange).split('/')) {
    const i = token.indexOf(':')
    if (i < 1) continue
    const key = token.slice(0, i)
    const value = token.slice(i + 1).trim()
    if (value) parts.push(`${FORMS_LABEL[key] || key} ${value}`)
  }
  return parts.join(' · ')
}
const TAG_MAP = { zk: '中考', gk: '高考', cet4: 'CET4', cet6: 'CET6', ky: '考研', toefl: '托福', ielts: '雅思', gre: 'GRE', gmat: 'GMAT', sat: 'SAT', bec: 'BEC', level4: '专四', level8: '专八', tem4: '专四', tem8: '专八' }
function mapTags(tag) {
  return uniqStrings(stripR(tag).split(/\s+/).filter(Boolean).map((t) => TAG_MAP[t.toLowerCase()] || t.toUpperCase()))
}
function uniqExamples(list) {
  const out = []
  const seen = new Set()
  for (const x of list) {
    const en = stripR(x?.en)
    const zh = stripR(x?.zh)
    if (!en || /^Look at the\b/i.test(en) || /^看看这个/.test(en)) continue
    const k = en.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push({ en, zh, src: x.src || 'unknown', license: x.license || '', attribution: x.attribution || '', ...(x.aiGenerated ? { aiGenerated: true } : {}) })
    if (out.length >= 4) break
  }
  return out
}
function trustedExistingExamples(e) {
  const out = []
  const src = typeof e.kidSrc === 'string' ? e.kidSrc : ''
  if (e.kidEx?.en && ['hand', '', 'v1-tip', 'gloss'].includes(src)) out.push({ en: e.kidEx.en, zh: e.kidEx.zh || '', src: src || 'v1', license: '家庭自用' })
  if (e.tip && e.tipZh) out.push({ en: e.tip, zh: e.tipZh, src: 'v1-tip', license: '家庭自用' })
  return out
}

const pool = JSON.parse(fs.readFileSync(poolPath, 'utf8'))
const entries = pool.entries || []
const byKey = new Map()
for (const e of entries) {
  for (const k of [e.slug, e.w, ...(e.aliases || [])]) {
    const n = stripR(k).toLowerCase()
    if (n && !byKey.has(n)) byKey.set(n, e)
  }
}

// ECDICT
function loadEcdict(path) {
  return new Promise((resolve, reject) => {
    const map = new Map()
    const rl = readline.createInterface({ input: fs.createReadStream(path, { encoding: 'utf8' }) })
    let header = null
    rl.on('line', (line) => {
      if (!header) { header = parseCsvLine(line); return }
      const first = line.slice(0, line.indexOf(',')).trim().toLowerCase()
      if (!first) return
      const cols = parseCsvLine(line)
      const idx = (n) => header.indexOf(n)
      map.set(first, {
        phonetic: cols[idx('phonetic')] || '',
        definition: cols[idx('definition')] || '',
        translation: cols[idx('translation')] || '',
        collins: cols[idx('collins')] || '',
        tag: cols[idx('tag')] || '',
        bnc: cols[idx('bnc')] || '',
        frq: cols[idx('frq')] || '',
        exchange: cols[idx('exchange')] || '',
      })
    })
    rl.on('close', () => resolve(map))
    rl.on('error', reject)
  })
}
const ecdict = await loadEcdict(ecdictPath)

// V1 source packs (for zh/zhMore/defEn union)
const sourceByEid = new Map()
const catalogPath = path.join(root, 'content/source/packs-v1/catalog.json')
if (fs.existsSync(catalogPath)) {
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'))
  for (const meta of catalog.packs || []) {
    const bodyPath = path.join(root, 'content/source/packs-v1', meta.path)
    if (!fs.existsSync(bodyPath)) continue
    let body
    try { body = JSON.parse(fs.readFileSync(bodyPath, 'utf8')) } catch { continue }
    if (body.type && body.type !== 'words') continue
    for (const word of body.words || []) {
      const e = byKey.get(stripR(word.slug || word.w).toLowerCase()) || byKey.get(stripR(word.w).toLowerCase())
      if (!e) continue
      const s = sourceByEid.get(e.eid) || { zh: new Set(), zhMore: new Set(), defEn: new Set() }
      if (stripR(word.zh)) s.zh.add(stripR(word.zh))
      for (const z of word.zhMore || []) if (stripR(z)) s.zhMore.add(stripR(z))
      for (const d of word.defEn || []) if (stripR(d)) s.defEn.add(stripR(d))
      sourceByEid.set(e.eid, s)
    }
  }
}

// word-atlas / tatoeba indexes
const waIndex = fs.existsSync(waIndexPath) ? JSON.parse(fs.readFileSync(waIndexPath, 'utf8')).entries || {} : {}
const tatoebaIndex = fs.existsSync(tatoebaIndexPath) ? JSON.parse(fs.readFileSync(tatoebaIndexPath, 'utf8')).entries || {} : {}

const before = { total: entries.length, zhMore: 0, defEn: 0, forms: 0, ph: 0, examTags: 0, examples: 0, collocations: 0, cefr: 0 }
const after = { total: entries.length, zhMore: 0, defEn: 0, forms: 0, ph: 0, examTags: 0, examples: 0, collocations: 0, cefr: 0 }
const report = {
  ver,
  sourceVer: pool.ver,
  poolPath,
  ecdictPath,
  wordAtlasIndex: waIndexPath,
  tatoebaIndex: tatoebaIndexPath,
  wordAtlasMatched: Object.keys(waIndex).length,
  tatoebaEntries: Object.keys(tatoebaIndex).length,
  samples: [],
}
const afterEntries = entries.map((e) => {
  const eid = e.eid
  const ec = ecdict.get(stripR(e.w).toLowerCase())
  const src = sourceByEid.get(eid)
  const wa = waIndex[eid]
  const tatoeba = tatoebaIndex[eid] || []
  const a = { ...e }
  const waSenses = wa?.wordAtlas?.senses || []
  const waZh = waSenses.map((s) => `${s.pos || ''} ${s.zh || ''}`.trim()).filter(Boolean)
  const waEn = waSenses.map((s) => s.en).filter(Boolean)
  const zhMore = mergeZhByPos([
    ...((e.zhMore || []).flatMap(splitLines)),
    ...(src?.zh ? [...src.zh].flatMap(splitLines) : []),
    ...(src?.zhMore ? [...src.zhMore].flatMap(splitLines) : []),
    ...(ec ? translationLines(ec.translation) : []),
    ...waZh,
  ], e.zh)
  if (zhMore.length) a.zhMore = zhMore
  const defEn = uniqStrings([
    ...((e.defEn || []).flatMap(definitionLines)),
    ...(src?.defEn ? [...src.defEn].flatMap(definitionLines) : []),
    ...(ec ? definitionLines(ec.definition) : []),
    ...waEn,
  ]).slice(0, 6)
  if (defEn.length) a.defEn = defEn
  const forms = stripR(e.forms) || (ec ? formatExchange(ec.exchange) : '')
  if (forms) a.forms = forms
  const ph = stripR(e.ph) || (ec ? stripR(ec.phonetic) : '')
  if (ph) a.ph = ph
  if (wa?.wordAtlas?.uk && !stripR(e.phUk)) a.phUk = wa.wordAtlas.uk
  if (wa?.wordAtlas?.us && !stripR(e.phUs)) a.phUs = wa.wordAtlas.us
  const examTags = uniqStrings([...(e.examTags || []), ...(ec ? mapTags(ec.tag) : [])])
  if (examTags.length) a.examTags = examTags
  for (const [field, val] of [['collins', ec?.collins], ['frq', ec?.frq], ['bnc', ec?.bnc]]) {
    if ((e[field] === undefined || e[field] === null || e[field] === '') && stripR(val)) a[field] = stripR(val)
  }
  const examples = uniqExamples([...trustedExistingExamples(e), ...(wa?.examples || []), ...tatoeba])
  if (examples.length) a.examples = examples
  if (wa?.wordAtlas) {
    const w = wa.wordAtlas
    if (w.cefr) a.cefr = w.cefr
    if (w.col?.length) a.collocations = w.col
    if (w.fam?.length) a.wordFamily = w.fam
    if (w.syn?.length) a.synonyms = w.syn
    if (w.ant?.length) a.antonyms = w.ant
    if (w.topic) a.waTopic = w.topic
    if (w.tip) a.waTip = w.tip
  }
  // counts
  for (const key of ['zhMore', 'defEn', 'forms', 'ph', 'examTags', 'examples', 'collocations', 'cefr']) {
    if ((e[key] || []).length || stripR(e[key])) before[key] += 1
    if ((a[key] || []).length || stripR(a[key])) after[key] += 1
  }
  if (report.samples.length < 12 && (examples.length || zhMore.length > (e.zhMore || []).length || wa)) {
    report.samples.push({ w: e.w, eid, zhMore: a.zhMore, examples: examples.length, wa: Boolean(wa), cefr: a.cefr })
  }
  return a
})

const body = { ...pool, ver, sourceVer: pool.ver, count: afterEntries.length, entries: afterEntries }
const raw = Buffer.from(JSON.stringify(body), 'utf8')
const sha = createHash('sha256').update(raw).digest('hex')
const gz = zlib.gzipSync(raw, { level: 9 }).byteLength
const manifest = { ver, count: afterEntries.length, sourceVer: pool.ver, sourceSha256: pool.sourceSha256 || '', sha256: sha, rawBytes: raw.length, gzipBytes: gz, generatedAt: new Date().toISOString() }
fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, raw)
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
fs.mkdirSync(path.dirname(publicPath), { recursive: true })
fs.writeFileSync(publicPath, raw)
fs.writeFileSync(publicManifestPath, JSON.stringify(manifest, null, 2) + '\n')
report.output = { path: outPath, manifestPath, publicPath, sha256: sha, rawBytes: raw.length, gzipBytes: gz, count: afterEntries.length }
report.before = before
report.after = after
report.gzipOver12MB = gz > 12 * 1024 * 1024
fs.mkdirSync(path.dirname(reportPath), { recursive: true })
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ ver, count: afterEntries.length, gzipBytes: gz, before, after, wordAtlasMatched: report.wordAtlasMatched, tatoebaEntries: report.tatoebaEntries, report: reportPath }, null, 2))
