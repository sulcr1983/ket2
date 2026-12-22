/**
 * RECURRING: import Tatoeba sentence exports into per-eid examples.
 *
 * Expected inputs (weekly exports):
 *   --en=...sentences.tsv (id \t lang \t text)      English sentences
 *   --zh=...sentences.tsv (id \t lang \t text)      Chinese sentences（建议传简体版 cmn_simplified.tsv）
 *   --links=...links.tsv (id \t translated_id)
 *
 * 清洗规则（D-242 第 3/9 条）：
 *   - 词形匹配：句子 token 先精确命中池词头，未命中再按 lemma 还原候选（恰好一个命中才采用）；
 *   - 目标词必须命中：句子不含任何池词头/词形则丢弃；
 *   - 长度过滤：4–14 词；
 *   - 同译文去重：同一词下英文重复或中文译文重复只留一条；
 *   - 模板/无效过滤：`Look at the...` / `看看这个...` 等教学模板句、无中文、纯标点丢弃。
 *
 * If files are absent, this script reports skipped (does not fabricate examples).
 * Usage:
 *   node content/scripts/import-tatoeba.mjs [--pool=...] [--en=...] [--zh=...] [--links=...]
 *     [--out=content/source/examples/tatoeba.json] [--report=...] [--max-examples=2]
 */
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const root = 'D:/test/ket2'
const arg = (name, fallback) =>
  process.argv.find((v) => v.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? fallback
const poolPath = arg('pool', path.join(root, 'content/pool/2026.12.11.3.json'))
const enPath = arg('en', '')
const zhPath = arg('zh', '')
const linksPath = arg('links', '')
const outPath = arg('out', path.join(root, 'content/source/examples/tatoeba.json'))
const reportPath = arg('report', path.join(root, 'content/reports/examples-tatoeba-2026.12.22.json'))
const maxExamples = Number(arg('max-examples', '2'))
const limitLines = Number(arg('limit-lines', '0'))
const MIN_WORDS = Number(arg('min-words', '4'))
const MAX_WORDS = Number(arg('max-words', '14'))

// —— 词形还原候选（移植 src/core/lemma.ts 的 SUFFIX_RULES，保持口径一致）——
const VOWELS = 'aeiou'
const SUFFIX_RULES = [
  ['ies', 'y'], ['ves', 'f'], ['ves', 'fe'], ['ses', 's'], ['xes', 'x'], ['zes', 'z'],
  ['ches', 'ch'], ['shes', 'sh'], ['oes', 'o'], ['es', ''], ['s', ''], ['ied', 'y'],
  ['ed', ''], ['ed', 'e'], ['ing', ''], ['ing', 'e'], ['ier', 'y'], ['iest', 'y'],
  ['er', ''], ['er', 'e'], ['est', ''], ['est', 'e'], ['ily', 'y'], ['ly', ''], ['ally', 'al'],
]
function lemmaCandidates(token) {
  const out = []
  const push = (v) => { if (v && v !== token && !out.includes(v)) out.push(v) }
  const bases = [token]
  if (token.includes('-')) bases.push(token.replace(/-/g, ' ').replace(/\s+/g, ' ').trim())
  for (const base of bases) {
    push(base)
    if (base.endsWith("'s")) push(base.slice(0, -2))
    for (const [suffix, replacement] of SUFFIX_RULES) {
      if (base.length < suffix.length + 2 || !base.endsWith(suffix)) continue
      const stem = base.slice(0, -suffix.length)
      push(stem + replacement)
      const last = stem.at(-1)
      if (stem.length >= 3 && last && last === stem.at(-2) && !VOWELS.includes(last)) {
        push(stem.slice(0, -1) + replacement)
      }
    }
  }
  return out
}

const TEMPLATE_EN = [/^look at (the|these|those|this|that)\b/i, /^this is (a|an|the)\b/i, /^that is (a|an|the)\b/i, /^these are\b/i, /^those are\b/i]
const TEMPLATE_ZH = [/^看看这/, /^这是一个/, /^那是/]
const isTemplate = (en, zh) =>
  TEMPLATE_EN.some((re) => re.test(en.trim())) || TEMPLATE_ZH.some((re) => re.test(zh.trim()))

const report = {
  generatedAt: new Date().toISOString(),
  source: 'Tatoeba',
  license: 'CC BY 2.0 FR',
  poolVer: JSON.parse(fs.readFileSync(poolPath, 'utf8')).ver,
  inputs: { en: enPath, zh: zhPath, links: linksPath },
  skipped: true,
  enSentences: 0,
  zhSentences: 0,
  links: 0,
  pairs: 0,
  matchedWords: 0,
  examples: 0,
  dropped: { noTarget: 0, tooShort: 0, tooLong: 0, template: 0, dupZh: 0 },
  samples: [],
  reason: '',
}
const entries = {}
if (!enPath || !zhPath || !linksPath || !fs.existsSync(enPath) || !fs.existsSync(zhPath) || !fs.existsSync(linksPath)) {
  report.reason = '缺少 Tatoeba 导出文件（--en/--zh/--links）；未生成例句。'
} else {
  const readTsv = (p, max) => {
    const map = new Map()
    let n = 0
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      if (!line.trim()) continue
      const cols = line.split('\t')
      if (cols.length < 2) continue
      const id = cols[0]
      const text = cols[cols.length - 1]
      if (id && text) map.set(id, text)
      n += 1
      if (max && n >= max) break
    }
    return map
  }
  const en = readTsv(enPath, limitLines)
  const zh = readTsv(zhPath, limitLines)
  report.enSentences = en.size
  report.zhSentences = zh.size
  const pool = JSON.parse(fs.readFileSync(poolPath, 'utf8'))
  const byWord = new Map()
  for (const e of pool.entries || []) {
    for (const k of [e.w, e.slug, ...(e.aliases || [])]) {
      const n = String(k || '').trim().toLowerCase()
      if (n && !byWord.has(n)) byWord.set(n, e.eid)
    }
  }
  const add = (eid, enText, zhText, id) => {
    const arr = entries[eid] || (entries[eid] = [])
    if (arr.length >= maxExamples) return
    if (arr.some((x) => x.en === enText || x.zh === zhText)) { report.dropped.dupZh += 1; return }
    arr.push({ en: enText, zh: zhText, src: 'tatoeba', license: 'CC BY 2.0 FR', attribution: `Tatoeba sentence #${id}` })
  }
  let linkCount = 0
  await new Promise((resolve, reject) => {
    const rl = readline.createInterface({ input: fs.createReadStream(linksPath, { encoding: 'utf8' }) })
    rl.on('line', (line) => {
      if (!line.trim()) return
      const [a, b] = line.split('\t')
      if (!a || !b) return
      linkCount += 1
      if (limitLines && linkCount > limitLines) return
      const enText = en.get(a) || en.get(b)
      const zhText = zh.get(b) || zh.get(a)
      if (!enText || !zhText) return
      report.pairs += 1
      const tokens = String(enText).toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || []
      if (tokens.length < MIN_WORDS) { report.dropped.tooShort += 1; return }
      if (tokens.length > MAX_WORDS) { report.dropped.tooLong += 1; return }
      if (isTemplate(enText, zhText)) { report.dropped.template += 1; return }
      const hitEids = new Set()
      for (const tok of tokens) {
        if (byWord.has(tok)) { hitEids.add(byWord.get(tok)); continue }
        const cands = lemmaCandidates(tok).filter((c) => byWord.has(c))
        if (cands.length === 1) hitEids.add(byWord.get(cands[0]))
      }
      if (!hitEids.size) { report.dropped.noTarget += 1; return }
      for (const eid of hitEids) add(eid, enText, zhText, a)
      if (report.samples.length < 5) report.samples.push({ en: enText, zh: zhText })
    })
    rl.on('close', resolve)
    rl.on('error', reject)
  })
  report.links = linkCount
  report.matchedWords = Object.keys(entries).length
  report.examples = Object.values(entries).reduce((sum, arr) => sum + arr.length, 0)
  report.skipped = false
}
fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, JSON.stringify({ schemaVersion: 1, source: 'Tatoeba', license: 'CC BY 2.0 FR', generatedAt: report.generatedAt, entries }, null, 0) + '\n')
fs.mkdirSync(path.dirname(reportPath), { recursive: true })
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
