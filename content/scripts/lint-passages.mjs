/**
 * RECURRING: 课文源数据体检（只报告，不改数据）。
 *
 * 背景（T-165）：上游语料按句界切成 60~90 词小段时留下三类问题，本脚本把它们显式列出来，
 * 便于下一轮内容更新时逐条处理：
 *   1. `mixed-text`：篇中疑似开始另一篇课文（标题式短句 + 作者署名 / 导语）；
 *   2. `title-prefix`：句首带上游占位「No Title」；
 *   3. `fragment`：句级碎片（≤2 词 / 小写开头 / 句末无终止标点）——多为时间、缩写被按句号切开。
 *
 * 为什么只报告不改：逐句音频是按句号对齐的（`passage/<id>/<i>.mp3`），改句子文本或合并句子
 * 都要重配音频；已发布版本的音频目录按 passageId 共享，改动会破坏旧版本（内容版本不可变）。
 *
 * Usage:
 *   node content/scripts/lint-passages.mjs [--source=content/source/data/passages]
 *     [--report=content/reports/passages-lint.json] [--strict]
 *
 * `--strict` 时只要有问题就退出码 1（用于内容更新流水线）；默认只写报告、退出码 0。
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}
const sourceDir = resolve(root, arg('source', 'content/source/data/passages'))
const reportPath = resolve(root, arg('report', 'content/reports/passages-lint.json'))
const strict = process.argv.includes('--strict')

const HEADING = (text) => {
  const words = text.trim().split(/\s+/).filter(Boolean)
  return words.length <= 8 && /[?!:]$/.test(text.trim()) && !/\.\.\.$/.test(text.trim())
}
const INTRO = /^[A-Z][a-z]+ [A-Z][a-z]+, who |\bwrote this (story|article)\b/

const files = readdirSync(sourceDir).filter((file) => file.endsWith('.json') && file !== 'index.json').sort()
const issues = { mixedText: [], titlePrefix: [], fragment: [] }
let sentences = 0

for (const file of files) {
  const raw = JSON.parse(readFileSync(join(sourceDir, file), 'utf8'))
  const list = raw.sentences ?? []
  sentences += list.length

  list.forEach((sentence, index) => {
    const en = String(sentence.en ?? '').trim()
    if (/^No Title\b/.test(en)) {
      issues.titlePrefix.push({ passageId: raw.id, i: index, en: en.slice(0, 80) })
    }
    const words = en.split(/\s+/).filter(Boolean)
    const why = []
    if (words.length <= 2) why.push('≤2 词')
    if (/^[a-z]/.test(en)) why.push('小写开头')
    if (!/[.?!…"')\]]$/.test(en)) why.push('句末无终止标点')
    if (why.length) issues.fragment.push({ passageId: raw.id, i: index, why: why.join(' / '), en: en.slice(0, 80) })

    // 篇中开始新课文：标题式短句之后紧跟作者署名 / 导语
    if (index > 0 && HEADING(en)) {
      const next = list.slice(index + 1, index + 3).map((item) => String(item.en ?? ''))
      if (next.some((text) => INTRO.test(text.trim()))) {
        issues.mixedText.push({ passageId: raw.id, i: index, en: en.slice(0, 80), next: next.map((t) => t.slice(0, 60)) })
      }
    }
  })
}

const report = {
  generatedAt: new Date().toISOString(),
  source: sourceDir.replace(`${root}/`, '').replace(/\\/g, '/'),
  passages: files.length,
  sentences,
  counts: {
    mixedText: issues.mixedText.length,
    titlePrefix: issues.titlePrefix.length,
    fragment: issues.fragment.length,
  },
  issues,
  notes: [
    'mixed-text 需人工复核后拆分篇目（音频随句迁移，且会影响已发布版本的音频目录，需发新版本并接受旧版本降级）。',
    'fragment 多来自上游把时间 / 缩写按句号切开（如「2 p.m.」→「m.」），修它要重新切段并重配逐句音频。',
  ],
}

mkdirSync(dirname(reportPath), { recursive: true })
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`)

console.log(
  `课文体检：${files.length} 篇 / ${sentences} 句 · 疑似串篇 ${issues.mixedText.length} · No Title 前缀 ${issues.titlePrefix.length} · 句级碎片 ${issues.fragment.length}`,
)
for (const item of issues.mixedText) console.log(`  [mixed-text] ${item.passageId} s${item.i}: ${item.en}`)
console.log(`报告 ${reportPath.replace(`${root}/`, '').replace(/\\/g, '/')}`)

if (strict && (issues.mixedText.length || issues.titlePrefix.length || issues.fragment.length)) {
  process.exitCode = 1
}
