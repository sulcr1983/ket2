/**
 * RECURRING: 把开源题库 ehames/a2-mocktest（MIT）的 A2 Key 阅读 Part 1–5
 * 转成小S英语题库源数据 `content/source/data/questions-a2mocktest.json`。
 *
 * 源：https://github.com/ehames/a2-mocktest （MIT，Copyright (c) 2026 Edgardo Hames）
 * 输入目录（默认本地下载物，不进 Git）：delivery/research/2026-12-23-github-ket-sources/ehames__a2-mocktest
 *   - public/questions/schools/part{1..5}.json
 *   - docs/question-banks/general/part{1..5}.json
 *
 * 转换口径（docs/spec/02 §10.2）：
 *   Part 1  items[]   → mc3（text=告示原文，prompt=问题，options=opts，answer 下标，explain=rationale）
 *   Part 2  sets[]    → set-stem（blocks=people，label/title/text）+ 7 个 mc3（options=Text A/B/C）
 *   Part 3  sets[]    → set-stem（blocks=title+paragraphs）+ 5 个 mc3
 *   Part 4  sets[]    → set-stem（paragraphs 的 `(n) ___` → `[[n]]`）+ 6 个 mc3（prompt 自造）
 *   Part 5  sets[]    → cloze（`(n) ___` → `[[n]]`，gaps={n, answer: accept[0], accept}）
 *
 * Usage:
 *   node content/scripts/build-quiz-source-a2mocktest.mjs [--src=delivery/.../ehames__a2-mocktest]
 *     [--out=content/source/data/questions-a2mocktest.json]
 *     [--report=content/reports/quiz-source-a2mocktest.json]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((v) => v.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))

const SRC_DIR = resolve(root, arg('src', 'delivery/research/2026-12-23-github-ket-sources/ehames__a2-mocktest'))
const OUT = resolve(root, arg('out', 'content/source/data/questions-a2mocktest.json'))
const REPORT = resolve(root, arg('report', 'content/reports/quiz-source-a2mocktest.json'))

const SOURCE_NAME = 'a2-mocktest (MIT)'
const SOURCE_URL = 'https://github.com/ehames/a2-mocktest'

const P1_KIND = {
  Notice: ['notice', '告示'],
  'Text message': ['message', '短信'],
  Sign: ['sign', '标识'],
  Email: ['email', '邮件'],
  Website: ['website', '网站'],
  Advertisement: ['ad', '广告'],
  Note: ['note', '便条'],
  Postcard: ['postcard', '明信片'],
  Label: ['label', '标签'],
  Poster: ['poster', '海报'],
  Announcement: ['announcement', '通知'],
  Invitation: ['invitation', '邀请'],
}

const pad = (n, width) => String(n).padStart(width, '0')

function gapped(paragraphs, expected) {
  const text = paragraphs.join('\n\n').replace(/\((\d+)\)\s*_+/g, '[[$1]]')
  const found = [...text.matchAll(/\[\[(\d+)\]\]/g)].map((m) => m[1])
  const want = Array.from({ length: expected }, (_, i) => String(i + 1))
  if (found.length !== want.length || found.some((n, i) => n !== want[i])) {
    throw new Error(`placeholder mismatch: found [${found.join(',')}] want [${want.join(',')}]`)
  }
  return text
}

const ids = new Set()
function claimId(id) {
  if (ids.has(id)) throw new Error(`duplicate id ${id}`)
  ids.add(id)
  return id
}

const questions = []
const counts = { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 }
const sets = { p2: 0, p3: 0, p4: 0, p5: 0 }

const folders = [
  ['schools', resolve(SRC_DIR, 'public/questions/schools')],
  ['general', resolve(SRC_DIR, 'docs/question-banks/general')],
]

/* ---------- Part 1 ---------- */
let p1No = 0
for (const [label, dir] of folders) {
  for (const item of readJson(resolve(dir, 'part1.json')).items) {
    p1No += 1
    const [kind, kindZh] = P1_KIND[item.tag] ?? ['notice', '告示']
    const options = item.opts
    if (!Array.isArray(options) || options.length !== 3) throw new Error(`p1 bad opts #${p1No}`)
    if (!Number.isInteger(item.answer) || item.answer < 0 || item.answer >= 3) throw new Error(`p1 bad answer #${p1No}`)
    questions.push({
      id: claimId(`a2mt-p1-${pad(p1No, 3)}`),
      part: 1,
      type: 'mc3',
      kind,
      kindZh,
      prompt: item.prompt ?? '',
      text: item.text,
      options,
      answer: item.answer,
      answerText: options[item.answer],
      explain: item.rationale ?? '',
      answerVerified: true,
      src: `${SOURCE_NAME} · ${label}`,
      sourceUrl: SOURCE_URL,
    })
    counts.p1 += 1
  }
}

/* ---------- Part 2 ---------- */
let p2No = 0
for (const [label, dir] of folders) {
  for (const set of readJson(resolve(dir, 'part2.json')).sets) {
    p2No += 1
    const setId = claimId(`a2mt-p2-s${pad(p2No, 2)}`)
    sets.p2 += 1
    questions.push({
      id: setId,
      part: 2,
      type: 'set-stem',
      kind: 'matching',
      kindZh: '匹配',
      prompt: 'For each question, choose the correct answer.',
      blocks: set.people.map((p) => ({ label: p.letter, title: p.name, text: p.text })),
    })
    set.questions.forEach((q, i) => {
      const options = ['Text A', 'Text B', 'Text C']
      questions.push({
        id: claimId(`${setId}q${i + 1}`),
        part: 2,
        type: 'mc3',
        kind: 'matching',
        kindZh: '匹配',
        setId,
        subLabel: String(i + 1),
        prompt: q.prompt,
        options,
        answer: q.answer,
        answerText: options[q.answer],
        explain: q.rationale ?? '',
        answerVerified: true,
        src: `${SOURCE_NAME} · ${label}`,
        sourceUrl: SOURCE_URL,
      })
      counts.p2 += 1
    })
  }
}

/* ---------- Part 3 ---------- */
let p3No = 0
for (const [label, dir] of folders) {
  for (const set of readJson(resolve(dir, 'part3.json')).sets) {
    p3No += 1
    const setId = claimId(`a2mt-p3-s${pad(p3No, 2)}`)
    sets.p3 += 1
    questions.push({
      id: setId,
      part: 3,
      type: 'set-stem',
      kind: 'reading',
      kindZh: '长文阅读',
      prompt: 'For each question, choose the correct answer.',
      blocks: [{ label: '', title: set.title ?? '', text: set.paragraphs.join('\n\n') }],
    })
    set.questions.forEach((q, i) => {
      const options = q.opts
      if (!Array.isArray(options) || options.length !== 3) throw new Error(`p3 bad opts ${setId}#${i + 1}`)
      questions.push({
        id: claimId(`${setId}q${i + 1}`),
        part: 3,
        type: 'mc3',
        kind: 'reading',
        kindZh: '长文阅读',
        setId,
        subLabel: String(i + 1),
        prompt: q.prompt,
        options,
        answer: q.answer,
        answerText: options[q.answer],
        explain: q.rationale ?? '',
        answerVerified: true,
        src: `${SOURCE_NAME} · ${label}`,
        sourceUrl: SOURCE_URL,
      })
      counts.p3 += 1
    })
  }
}

/* ---------- Part 4 ---------- */
let p4No = 0
for (const [label, dir] of folders) {
  for (const set of readJson(resolve(dir, 'part4.json')).sets) {
    p4No += 1
    const setId = claimId(`a2mt-p4-s${pad(p4No, 2)}`)
    sets.p4 += 1
    const text = gapped(set.paragraphs, set.questions.length)
    questions.push({
      id: setId,
      part: 4,
      type: 'set-stem',
      kind: 'gapped-text',
      kindZh: '选词填空',
      prompt: 'For each question, choose the correct answer.',
      blocks: [{ label: '', title: set.title ?? '', text }],
    })
    set.questions.forEach((q, i) => {
      const options = q.opts
      if (!Array.isArray(options) || options.length !== 3) throw new Error(`p4 bad opts ${setId}#${i + 1}`)
      questions.push({
        id: claimId(`${setId}q${i + 1}`),
        part: 4,
        type: 'mc3',
        kind: 'gapped-text',
        kindZh: '选词填空',
        setId,
        subLabel: String(i + 1),
        prompt: `Choose the best word for gap ${i + 1}`,
        options,
        answer: q.answer,
        answerText: options[q.answer],
        explain: q.rationale ?? '',
        answerVerified: true,
        src: `${SOURCE_NAME} · ${label}`,
        sourceUrl: SOURCE_URL,
      })
      counts.p4 += 1
    })
  }
}

/* ---------- Part 5 ---------- */
let p5No = 0
for (const [label, dir] of folders) {
  for (const set of readJson(resolve(dir, 'part5.json')).sets) {
    p5No += 1
    const id = claimId(`a2mt-p5-s${pad(p5No, 2)}`)
    sets.p5 += 1
    const text = gapped(set.paragraphs, set.gaps.length)
    const gaps = set.gaps.map((g, i) => {
      if (!Array.isArray(g.accept) || g.accept.length === 0) throw new Error(`p5 bad accept ${id}#${i + 1}`)
      return { n: i + 1, answer: g.accept[0], accept: g.accept }
    })
    const explain = set.gaps
      .map((g, i) => `${i + 1}) ${g.accept.join(' / ')}${g.rationale ? `：${g.rationale}` : ''}`)
      .join('；')
    questions.push({
      id,
      part: 5,
      type: 'cloze',
      kind: 'open-cloze',
      kindZh: '完形填空',
      prompt: 'For each question, write the correct answer. Write one word for each gap.',
      text,
      gaps,
      explain,
      answerVerified: true,
      src: `${SOURCE_NAME} · ${label}`,
      sourceUrl: SOURCE_URL,
    })
    counts.p5 += gaps.length
  }
}

const answerable = counts.p1 + counts.p2 + counts.p3 + counts.p4 + counts.p5
const out = {
  manifestVersion: 1,
  id: 'a2-mocktest',
  type: 'question-bank',
  version: '1.0.0',
  name: 'A2 Key 阅读题库 · a2-mocktest（Part 1–5）',
  scopeLabel: 'KET 阅读 Part 1–5',
  exam: { code: 'KET', level: 'A2' },
  count: questions.length,
  questions,
}
mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n')

const report = {
  generatedAt: new Date().toISOString(),
  source: { name: SOURCE_NAME, url: SOURCE_URL, dir: 'delivery/research/2026-12-23-github-ket-sources/ehames__a2-mocktest' },
  objects: questions.length,
  answerable,
  counts,
  sets,
  byPart: [1, 2, 3, 4, 5].map((part) => ({
    part,
    objects: questions.filter((q) => q.part === part).length,
  })),
  warnings: [],
}
mkdirSync(dirname(REPORT), { recursive: true })
writeFileSync(REPORT, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ objects: questions.length, answerable, counts, sets }, null, 2))
