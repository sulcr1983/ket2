/**
 * RECURRING: 缺词按需补池（D-242 第 1/7 条）。
 *
 * 当某个词库包/阅读材料引用了基础池里不存在的词时，本脚本把这些词补进池：
 *   - 从 ECDICT 取中文释义、音标、词频、考纲标签（能拿到就用，拿不到留空，不编造）；
 *   - 用 identity-registry 发新 eid（e_+8）与 sid（s_+4），保证全局唯一、不冲突；
 *   - 追加为新池版本（不可变），旧池保留可回退。
 *
 * 默认 dry-run（只报告将补哪些词、命中多少 ECDICT），加 --apply 才写 registry 与新池。
 *
 * Usage:
 *   node content/scripts/pool-add-words.mjs --words=<file> [--pool=content/pool/2026.12.22.5.json]
 *     [--ecdict=D:/test/_refs/ECDICT/ecdict.csv] [--ver=2026.12.22.6] [--apply]
 *   --words 支持：每行一个词，或 JSON 数组 / {words:[...]} / {entries:[{w}]}。
 */
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { createHash } from 'node:crypto'

const root = 'D:/test/ket2'
const arg = (name, fallback) =>
  process.argv.find((v) => v.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? fallback
const wordsPath = arg('words', '')
const poolPath = path.join(root, arg('pool', 'content/pool/2026.12.22.5.json'))
const ecdictPath = arg('ecdict', 'D:/test/_refs/ECDICT/ecdict.csv')
const registryPath = path.join(root, 'content/registry/identity-registry.json')
const apply = process.argv.includes('--apply')

const stripR = (s) => String(s ?? '').replace(/\r/g, '').trim()
const slugify = (w) =>
  stripR(w)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')

function randomId(prefix, len) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let s = ''
  for (let i = 0; i < len; i += 1) s += chars[Math.floor(Math.random() * chars.length)]
  return prefix + s
}
function nextUnique(used, registry, kind, prefix, len) {
  for (let i = 0; i < 200; i += 1) {
    const id = randomId(prefix, len)
    if (!used.has(id)) { used.add(id); registry.counters[kind] = (registry.counters[kind] || 0) + 1; return id }
  }
  throw new Error(`cannot allocate unique ${kind}`)
}

function parseCsvLine(line) {
  const out = []
  let cur = ''
  let q = false
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i]
    if (q) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i += 1 } else q = false }
      else cur += c
    } else if (c === '"') q = true
    else if (c === ',') { out.push(cur); cur = '' }
    else cur += c
  }
  out.push(cur)
  return out
}
function translationLines(t) {
  return String(t || '').split('\\n').map((x) => stripR(x)).filter(Boolean)
}
function mapTags(tag) {
  const MAP = { zk: '中考', gk: '高考', cet4: 'CET4', cet6: 'CET6', ky: '考研', toefl: '托福', ielts: '雅思', gre: 'GRE' }
  return String(tag || '').split(' ').map((t) => MAP[t]).filter(Boolean)
}

async function loadEcdict(p) {
  const map = new Map()
  if (!fs.existsSync(p)) return map
  await new Promise((resolve, reject) => {
    const rl = readline.createInterface({ input: fs.createReadStream(p, { encoding: 'utf8' }) })
    let header = null
    rl.on('line', (line) => {
      if (!header) { header = parseCsvLine(line); return }
      const cols = parseCsvLine(line)
      const idx = (n) => header.indexOf(n)
      const first = stripR(cols[0]).toLowerCase()
      if (!first) return
      map.set(first, {
        phonetic: cols[idx('phonetic')] || '', translation: cols[idx('translation')] || '',
        definition: cols[idx('definition')] || '', collins: cols[idx('collins')] || '',
        tag: cols[idx('tag')] || '', bnc: cols[idx('bnc')] || '', frq: cols[idx('frq')] || '',
      })
    })
    rl.on('close', resolve)
    rl.on('error', reject)
  })
  return map
}

if (!wordsPath || !fs.existsSync(wordsPath)) {
  console.error('需要 --words=<文件>（每行一个词或 JSON 词表）')
  process.exit(1)
}
const rawWords = fs.readFileSync(wordsPath, 'utf8')
let list
try {
  const j = JSON.parse(rawWords)
  list = Array.isArray(j) ? j.map((x) => (typeof x === 'string' ? x : x.w)) : (j.words || j.entries || []).map((x) => (typeof x === 'string' ? x : x.w))
} catch {
  list = rawWords.split(/\r?\n/).map((x) => stripR(x)).filter(Boolean)
}

const pool = JSON.parse(fs.readFileSync(poolPath, 'utf8'))
const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'))
const usedEids = new Set(Object.values(registry.eids))
const usedSids = new Set(Object.values(registry.sids))
const existing = new Set()
for (const e of pool.entries) for (const k of [e.w, e.slug, ...(e.aliases || [])]) if (k) existing.add(stripR(k).toLowerCase())
const ecdict = await loadEcdict(ecdictPath)

const report = { sourcePoolVer: pool.ver, requested: list.length, alreadyPresent: 0, added: 0, addedWithEcdict: 0, addedNoData: 0, newSlugs: [], ver: null, apply }
const newEntries = []
for (const w of list) {
  const lw = stripR(w).toLowerCase()
  if (!lw || existing.has(lw)) { report.alreadyPresent += 1; continue }
  const slug = slugify(w)
  if (!slug || existing.has(slug)) { report.alreadyPresent += 1; continue }
  const ec = ecdict.get(lw)
  const eid = nextUnique(usedEids, registry, 'eid', 'e_', 8)
  const lines = ec ? translationLines(ec.translation) : []
  const zh = lines[0] || ''
  const entry = { slug, w: stripR(w), zh: zh || undefined, aliases: [], eid, senses: zh ? [{ sid: nextUnique(usedSids, registry, 'sid', 's_', 4), pos: '', zh, synthesizedFrom: 'pool-add-words' }] : [] }
  if (zh && lines.length > 1) entry.zhMore = lines.slice(1, 6)
  if (ec) {
    report.addedWithEcdict += 1
    if (ec.phonetic) entry.ph = stripR(ec.phonetic)
    if (ec.definition) entry.defEn = String(ec.definition).split('\\n').map(stripR).filter(Boolean).slice(0, 4)
    if (ec.collins) entry.collins = stripR(ec.collins)
    if (ec.frq) entry.frq = stripR(ec.frq)
    if (ec.bnc) entry.bnc = stripR(ec.bnc)
    const tags = mapTags(ec.tag)
    if (tags.length) entry.examTags = tags
  } else {
    report.addedNoData += 1
  }
  registry.eids[slug] = eid
  newEntries.push(entry)
  existing.add(lw)
  existing.add(slug)
  if (report.newSlugs.length < 40) report.newSlugs.push(slug)
  report.added += 1
}

const outVer = arg('ver', '')
if (apply && report.added > 0) {
  const entries = [...pool.entries, ...newEntries]
  const body = { ...pool, ver: outVer || pool.ver, sourceVer: pool.ver, count: entries.length, entries }
  const raw = Buffer.from(JSON.stringify(body), 'utf8')
  const sha = createHash('sha256').update(raw).digest('hex')
  const outPool = path.join(root, `content/pool/${body.ver}.json`)
  fs.writeFileSync(outPool, raw)
  const gzip = createHash('sha1').update(raw).digest('hex') // placeholder, real gzip size computed by caller
  fs.writeFileSync(
    path.join(root, `content/pool/${body.ver}.manifest.json`),
    JSON.stringify({ ver: body.ver, count: entries.length, sha256: sha, rawBytes: raw.length, sourceVer: pool.ver, generatedAt: new Date().toISOString() }, null, 2) + '\n',
  )
  fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n')
  report.ver = body.ver
  report.sha256 = sha
  report.rawBytes = raw.length
  report.gzipPlaceholder = gzip
  report.outPool = outPool
}
report.newTotal = pool.entries.length + report.added
fs.writeFileSync(path.join(root, 'content/reports/pool-add-words.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
