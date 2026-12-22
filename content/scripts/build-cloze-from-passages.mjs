/**
 * RECURRING: 从课文（content/source/data/passages/*.json）自动生成 KET 阅读专项练习：
 *   - Part 4（multiple-choice cloze / 选词填空）：抽 6 个实词挖空，配 3 选 1（同词性干扰项，取自词池 pos/frq）。
 *   - Part 5（open cloze / 完形填空）：抽功能词挖空，答案即原词。
 *
 * 设计原则：
 *   - 只借原文，不改原文；答案 = 原文词，机械正确。
 *   - 干扰项取自词池同词性、词频接近、词长接近的真实单词，确定性挑选（FNV 哈希）。
 *   - 产物是「源数据 JSON」（同 questions.json 题目对象口径），再交 build-quiz-pack.mjs 生成内容包。
 *   - 自动生成、可复现；正式使用前建议人工抽检（D-244）。
 *
 * Usage:
 *   node content/scripts/build-cloze-from-passages.mjs [--limit=24] [--level=A2]
 *     [--passages=content/source/data/passages] [--pool=public/content/pool/2026.12.22.1.json]
 *     [--out=content/source/data/questions-cloze-passages.json]
 *     [--report=content/reports/cloze-passages-build.json]
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((v) => v.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}
const readJson = (p) => JSON.parse(readFileSync(resolve(root, p), 'utf8'))

const passagesDir = resolve(root, arg('passages', 'content/source/data/passages'))
const poolPath = resolve(root, arg('pool', 'public/content/pool/2026.12.22.6.json'))
const outPath = resolve(root, arg('out', 'content/source/data/questions-cloze-passages.json'))
const reportPath = resolve(root, arg('report', 'content/reports/cloze-passages-build.json'))
const limit = Number(arg('limit', '24'))
const wantLevel = arg('level', 'A2')

/* ---------- 词池索引（pos / frq） ---------- */
const pool = readJson(poolPath)
const wordInfo = new Map() // lw -> { pos, frq }
const byPos = { n: new Map(), v: new Map(), a: new Map() } // lw -> frq
function posClass(pos) {
  if (!pos) return null
  const p = String(pos).toLowerCase().trim().replace(/\.$/, '')
  if (p === 'n' || p === 'noun') return 'n'
  if (p === 'v' || p === 'vi' || p === 'vt' || p === 'verb') return 'v'
  if (p === 'a' || p === 'adj' || p === 'adjective') return 'a'
  return null
}
/** 词池 senses[].pos 推断唯一词性（歧义词返回 null，不用于 Part 4 挖空）。 */
function entryPos(e) {
  const set = new Set()
  for (const s of Array.isArray(e.senses) ? e.senses : []) {
    const pc = posClass(s?.pos)
    if (pc) set.add(pc)
  }
  if (set.size === 0) {
    const pc = posClass(String(e.zh ?? '').trim().split(/\s/)[0])
    if (pc) set.add(pc)
  }
  if (set.size !== 1) return null
  return [...set][0]
}
for (const e of pool.entries ?? []) {
  const lw = String(e.w ?? '').toLowerCase()
  if (!/^[a-z]{3,15}$/.test(lw)) continue
  const pc = entryPos(e)
  if (!pc) continue
  const frq = Number.isFinite(e.frq) ? e.frq : 999999
  if (!wordInfo.has(lw) || frq < wordInfo.get(lw).frq) wordInfo.set(lw, { pos: pc, frq })
  const bucket = byPos[pc]
  if (!bucket.has(lw) || frq < bucket.get(lw)) bucket.set(lw, frq)
}
// 排序数组（词频升序，越前越常见）
const posArrays = {}
for (const pc of ['n', 'v', 'a']) {
  posArrays[pc] = [...byPos[pc].entries()].map(([w, frq]) => ({ w, frq })).sort((x, y) => x.frq - y.frq)
}

/* ---------- 停用词 / 功能词 ---------- */
const STOP = new Set(
  ('the a an and or but if of to in on at by for with from as is are was were be been being am do does did have has had ' +
    'he she it they we you i me him her them us my your his its their our this that these those there here ' +
    'not no so than then too very can could will would shall should may might must about into over under up down out off ' +
    'one two three some any all each every more most much many few little other another such same own just only also than')
    .split(/\s+/),
)
const FUNC = new Set(
  ('a an the in on at of to for with from by and but or so because when while if than as into over under about after before during ' +
    'is are was were be been am do does did have has had not no can could will would shall should may might must this that these those it its he she they we you i his her their our your')
    .split(/\s+/),
)

const fnv = (s) => {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}
const hashSort = (arr, seed) => [...arr].sort((a, b) => fnv(seed + a) - fnv(seed + b))

/** 粗略词尾形态（-ing / -ed / -s / 原形），让干扰项与原词屈折形态一致。 */
function suffixClass(w) {
  if (w.endsWith('ing')) return 'ing'
  if (w.endsWith('ed') && w.length > 4) return 'ed'
  if (w.endsWith('s') && !w.endsWith('ss')) return 's'
  return ''
}

function pickDistractors(pos, frq, correctLw, need, avoid = new Set()) {
  const arr = posArrays[pos]
  const L = correctLw.length
  const sc = suffixClass(correctLw)
  const near = arr.filter(
    (x) =>
      x.w !== correctLw &&
      !avoid.has(x.w) &&
      suffixClass(x.w) === sc &&
      Math.abs(x.w.length - L) <= 3 &&
      !STOP.has(x.w),
  )
  near.sort((x, y) => Math.abs(x.frq - frq) - Math.abs(y.frq - frq) || x.w.localeCompare(y.w))
  const out = []
  for (const cand of near) {
    if (out.length >= need) break
    if (out.includes(cand.w)) continue
    out.push(cand.w)
  }
  return out
}

/* ---------- 组装 ---------- */
function buildGappedText(text, picks) {
  // picks: [{start,end,word}] 按 start 升序；返回 {gapped, order:[word]}
  let out = ''
  let cursor = 0
  const order = []
  picks.forEach((p, idx) => {
    out += text.slice(cursor, p.start) + `[[${idx + 1}]]`
    cursor = p.end
    order.push(p.word)
  })
  out += text.slice(cursor)
  return { gapped: out, order }
}

const questions = []
const report = { generatedAt: new Date().toISOString(), level: wantLevel, limit, passages: [], skipped: [] }

const files = readdirSync(passagesDir)
  .filter((n) => n.endsWith('.json'))
  .sort()

let processed = 0
for (const f of files) {
  if (processed >= limit) break
  let obj
  try {
    obj = JSON.parse(readFileSync(join(passagesDir, f), 'utf8'))
  } catch {
    continue
  }
  if (wantLevel && String(obj.level) !== wantLevel) continue
  const en = (obj.sentences ?? []).map((s) => String(s.en ?? '')).join(' ').trim()
  if (!en) {
    report.skipped.push({ file: f, reason: 'no en' })
    continue
  }
  const title = String(obj.title ?? f.replace(/\.json$/, ''))
  const tokens = []
  for (const m of en.matchAll(/[A-Za-z][A-Za-z']*/g)) {
    tokens.push({ word: m[0], start: m.index, end: m.index + m[0].length })
  }
  const textWords = new Set(tokens.map((t) => t.word.toLowerCase()))
  const counts = new Map()
  for (const t of tokens) {
    const lw = t.word.toLowerCase()
    counts.set(lw, (counts.get(lw) ?? 0) + 1)
  }

  // Part 4：实词挖空
  const chosen4 = []
  const used4 = new Set()
  for (const tk of tokens) {
    const lw = tk.word.toLowerCase()
    if (/^[A-Z]/.test(tk.word)) continue // 跳过标题/专名等大写词
    if ((counts.get(lw) ?? 0) > 1) continue // 同篇重复词已泄露答案
    if (lw.length < 4 || lw.length > 12) continue
    if (STOP.has(lw) || FUNC.has(lw)) continue
    if (used4.has(lw)) continue
    const info = wordInfo.get(lw)
    if (!info) continue
    if (!['n', 'v', 'a'].includes(info.pos)) continue
    chosen4.push({ ...tk, lw, pos: info.pos, frq: info.frq })
    used4.add(lw)
    if (chosen4.length >= 6) break
  }

  const madePart4 = chosen4.length >= 4
  const setId4 = `cz4-${obj.id}`
  if (madePart4) {
    const picks = [...chosen4].sort((a, b) => a.start - b.start)
    const { gapped, order } = buildGappedText(en, picks)
    questions.push({
      id: setId4,
      part: 4,
      type: 'set-stem',
      kind: 'gapped-text',
      kindZh: '选词填空',
      prompt: '从课文中挖出若干词，为每个空选择正确的单词。',
      blocks: [{ label: '', title, text: gapped }],
    })
    picks.forEach((p, i) => {
      const correct = p.lw
      const distractors = pickDistractors(p.pos, p.frq, correct, 2, textWords)
      if (distractors.length < 2) return // 干扰项不足则跳过该空（极端情况）
      const options = hashSort([correct, ...distractors], `${setId4}#${i + 1}#${correct}`)
      const answer = options.indexOf(correct)
      questions.push({
        id: `${setId4}-g${i + 1}`,
        part: 4,
        type: 'mc3',
        kind: 'gapped-text',
        kindZh: '选词填空',
        setId: setId4,
        subLabel: String(i + 1),
        prompt: `Choose the best word for gap ${i + 1}`,
        options,
        answer,
        answerText: correct,
        explain: `原文此处为 “${order[i]}”，故选 ${correct}（其余两项为同词性干扰项）。`,
        answerVerified: true,
        src: `自动完形 · 课文 ${obj.id}`,
      })
    })
  }

  // Part 5：功能词挖空
  const chosen5 = []
  const used5 = new Set()
  for (const tk of tokens) {
    const lw = tk.word.toLowerCase()
    if (/^[A-Z]/.test(tk.word)) continue
    if ((counts.get(lw) ?? 0) > 1) continue
    if (!FUNC.has(lw)) continue
    if (lw.length > 5) continue
    if (used5.has(lw)) continue
    chosen5.push({ ...tk, lw })
    used5.add(lw)
    if (chosen5.length >= 6) break
  }
  const madePart5 = chosen5.length >= 4
  const setId5 = `cz5-${obj.id}`
  if (madePart5) {
    const picks = [...chosen5].sort((a, b) => a.start - b.start)
    const { gapped, order } = buildGappedText(en, picks)
    const gaps = picks.map((p, i) => ({ n: i + 1, answer: p.lw, accept: [p.lw] }))
    questions.push({
      id: setId5,
      part: 5,
      type: 'cloze',
      kind: 'open-cloze',
      kindZh: '完形填空',
      prompt: '用合适的词填空（每空只填一个词）。',
      text: gapped,
      gaps,
      explain: `完形答案依次为：${order.map((w, i) => `${i + 1}) ${w.toLowerCase()}`).join('；')}。均取自课文原文。`,
      answerVerified: true,
      src: `自动完形 · 课文 ${obj.id}`,
    })
  }

  if (madePart4 || madePart5) {
    processed += 1
    report.passages.push({ file: f, id: obj.id, title, part4Gaps: madePart4 ? chosen4.length : 0, part5Gaps: madePart5 ? chosen5.length : 0 })
  } else {
    report.skipped.push({ file: f, reason: 'not enough gap words' })
  }
}

const out = {
  manifestVersion: 1,
  id: 'cloze-passages-a2',
  type: 'question-bank',
  version: '1.0.0',
  name: '课文自动完形 · A2 阅读专项（Part 4/5）',
  scopeLabel: 'KET 阅读 Part 4–5（课文自动生成）',
  exam: { code: 'KET', level: wantLevel },
  count: questions.length,
  questions,
}
mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n')
report.summary = {
  passagesProcessed: processed,
  objects: questions.length,
  part4Sets: report.passages.filter((p) => p.part4Gaps > 0).length,
  part5Sets: report.passages.filter((p) => p.part5Gaps > 0).length,
}
mkdirSync(dirname(reportPath), { recursive: true })
writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report.summary, null, 2))
