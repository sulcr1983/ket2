/**
 * ONE-OFF: build the "imageable word" allow-list for 听音辨图 (D-283).
 *
 * 规则：词条在池内、media 同时有 image+wordAudio、单词（不含空格）、
 * 词性为可绘实词、Brysbaert concreteness Conc.M >= 阈值（默认 4.0）。
 * 输出 public/content/image-choice-words.json（应用运行时读取）与报告。
 *
 * 用途/来源：Brysbaert et al. 2014 concreteness ratings（1–5）。
 * CSV 例：https://github.com/nykolai-d/concreteness-score-of-word
 * 用法：
 *   node content/scripts/build-image-choice-words.mjs \
 *     [--pool=content/pool/2026.12.22.6.json] \
 *     [--media=public/content/media-index.json] \
 *     [--concreteness=<path-to-CSV>] [--min=4] \
 *     [--out=public/content/image-choice-words.json] \
 *     [--report=content/reports/image-choice-words.json]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const arg = (n, d) => process.argv.find((v) => v.startsWith(`--${n}=`))?.split('=').slice(1).join('=') ?? d

const poolPath = resolve(root, arg('pool', 'content/pool/2026.12.22.6.json'))
const mediaPath = resolve(root, arg('media', 'public/content/media-index.json'))
const concPath = arg('concreteness', 'D:/test/_refs/concreteness/concreteness.csv')
const minConc = Number(arg('min', '4'))
const outPath = resolve(root, arg('out', 'public/content/image-choice-words.json'))
const reportPath = resolve(root, arg('report', 'content/reports/image-choice-words.json'))

const pool = JSON.parse(readFileSync(poolPath, 'utf8'))
const media = JSON.parse(readFileSync(mediaPath, 'utf8')).entries || {}

const conc = new Map()
if (existsSync(concPath)) {
  const lines = readFileSync(concPath, 'utf8').split(/\r?\n/)
  const header = lines[0]?.split(',') ?? []
  const wi = header.indexOf('Word')
  const mi = header.indexOf('Conc.M')
  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',')
    if (cols.length <= Math.max(wi, mi)) continue
    const w = (cols[wi] || '').trim().toLowerCase()
    const m = Number(cols[mi])
    if (w && Number.isFinite(m)) conc.set(w, m)
  }
}

const FUNCTION_POS = /^(prep|conj|pron|det|art|num|int|aux|modal|particle)\.?/i
const IMAGEABLE_POS = /^(n\.|v\.|vt\.|vi\.)/i
const imageable = (p) => !!p && !FUNCTION_POS.test(p) && IMAGEABLE_POS.test(p)

function score(word) {
  const w = String(word || '').trim().toLowerCase()
  for (const k of [w, w.replace(/\s+/g, ''), w.replace(/-/g, ''), w.replace(/-/g, ' ')]) {
    if (conc.has(k)) return conc.get(k)
  }
  return null
}

const entries = []
const skipped = { noMedia: 0, multiWord: 0, proper: 0, noConc: 0, lowConc: 0, pos: 0 }
for (const e of pool.entries || []) {
  const m = media[e.slug] || {}
  if (!m.image || !m.wordAudio) { skipped.noMedia += 1; continue }
  const w = String(e.w || '').trim()
  if (w.includes(' ')) { skipped.multiWord += 1; continue }
  // 排除大写专名（August / English 等，多非具象普通词）
  if (/^[A-Z]/.test(w)) { skipped.proper += 1; continue }
  const s = score(w)
  if (s == null) { skipped.noConc += 1; continue }
  if (s < minConc) { skipped.lowConc += 1; continue }
  const senses = Array.isArray(e.senses) ? e.senses : []
  // 词性优先取「中文释义前缀」（如 "n. 苹果" / "a. 缺席的" / "adv. ..."），更贴近真实义项；否则退回 senses。
  const zhPos = (String(e.zh || '').match(/^([a-z]+\.)/i) || [])[1]?.toLowerCase() || ''
  const sensesPos = senses.map((x) => String(x?.pos || '').trim().toLowerCase()).find(Boolean) || ''
  const pos = zhPos || sensesPos || ''
  if (!imageable(pos)) { skipped.pos += 1; continue }
  entries.push({
    slug: e.slug,
    eid: e.eid,
    w,
    zh: String(e.zh || ''),
    pos,
    conc: Math.round(s * 100) / 100,
    senses: Math.max(1, senses.length),
    image: m.image,
    wordAudio: m.wordAudio,
  })
}

const out = {
  schemaVersion: 1,
  updatedAt: new Date().toISOString(),
  source: 'word-atlas images + project word audio + Brysbaert concreteness ratings',
  license: 'Images CC BY 4.0 (Word Atlas contributors); concreteness data Brysbaert et al. 2014',
  minConcreteness: minConc,
  count: entries.length,
  entries,
}
mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, JSON.stringify(out), 'utf8')

const report = {
  generatedAt: out.updatedAt,
  poolVer: pool.ver,
  minConcreteness: minConc,
  selected: entries.length,
  skipped,
  sample: entries.slice(0, 30).map((x) => ({ w: x.w, pos: x.pos, conc: x.conc, zh: x.zh })),
}
mkdirSync(dirname(reportPath), { recursive: true })
writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8')
console.log(JSON.stringify(report, null, 2))
