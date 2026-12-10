/**
 * RECURRING: 用 ket 的 ai-gloss 例句做交叉校验与替换（D-147）
 *
 * 只做两类替换，其余一律保留 V1 原句：
 *   1. 现有例句仍是 `Look at the XXX.` 模板；
 *   2. 现有例句里**没有出现**目标词的任何规则变形（句子跑题）。
 *
 * 替换前还有一道护栏：候选句必须自己命中目标词的规则变形，且长度 4–12 词。
 * 同一词条有多个候选时，按文件名序 + 词条序确定性取第一条合格的。
 *
 * 用法：
 *   node content/scripts/merge-gloss-examples.mjs
 *     [--source=content/source/pool/lex/2026.12.5.json]
 *     [--gloss=D:/test/ket/data/pool-enrich/ai-gloss]
 *     [--report=content/reports/gloss-merge-2026-12-11.json]
 */
import fs from 'node:fs'
import path from 'node:path'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((v) => v.startsWith(`--${name}=`))?.split('=')[1] ?? fallback

const sourcePath = arg('source', 'content/source/pool/lex/2026.12.5.json')
const glossDir = arg('gloss', 'D:/test/ket/data/pool-enrich/ai-gloss')
const reportPath = arg('report', 'content/reports/gloss-merge-2026-12-11.json')

const text = (v) => (typeof v === 'string' ? v.trim() : '')
const isTemplate = (s) => /^Look at the\b/i.test(s) || /^看看这个[「"]/i.test(s)

/** 目标词的可能变形（只做规则变形，不做词形还原词典） */
function forms(w) {
  const base = String(w ?? '').trim().toLowerCase()
  if (!base) return []
  const out = new Set([base])
  if (!/\s/.test(base)) {
    out.add(`${base}s`)
    out.add(`${base}es`)
    out.add(`${base}ed`)
    out.add(`${base}ing`)
    out.add(`${base}d`)
    if (/[^aeiou]y$/.test(base)) out.add(`${base.slice(0, -1)}ies`)
    if (/e$/.test(base)) out.add(`${base.slice(0, -1)}ing`)
  } else {
    const first = base.split(' ')[0]
    out.add(`${first}s`)
    out.add(`${first}ed`)
    out.add(`${first}ing`)
    out.add(first)
  }
  return [...out]
}

/** 整词匹配，避免 in 命中 into */
function containsWord(sentence, form) {
  const s = sentence.toLowerCase()
  let from = 0
  for (;;) {
    const at = s.indexOf(form, from)
    if (at < 0) return false
    const before = at === 0 ? ' ' : s[at - 1]
    const after = s[at + form.length] ?? ' '
    const boundary = (c) => !/[a-z0-9]/.test(c)
    if (boundary(before) && boundary(after)) return true
    from = at + 1
  }
}

function hitsTarget(sentence, word) {
  return forms(word).some((f) => containsWord(sentence, f))
}

const pool = JSON.parse(fs.readFileSync(resolve(root, sourcePath), 'utf8'))
if (!Array.isArray(pool.entries)) throw new Error('source pool has no entries array')

const byKey = new Map()
for (const e of pool.entries) {
  for (const k of [e.slug, e.w, ...(e.aliases ?? [])]) {
    const key = String(k ?? '').trim().toLowerCase()
    if (key && !byKey.has(key)) byKey.set(key, e)
  }
}

// 收集候选：按文件名排序 + 文件内条目顺序，保证确定性
const candidates = new Map() // entry -> [{en, zh, file}]
if (fs.existsSync(glossDir)) {
  const files = fs.readdirSync(glossDir).filter((f) => f.endsWith('.json')).sort()
  for (const f of files) {
    let json
    try {
      json = JSON.parse(fs.readFileSync(path.join(glossDir, f), 'utf8'))
    } catch {
      continue
    }
    for (const [slug, v] of Object.entries(json.items || {})) {
      const ex = (v.senses || []).map((s) => s.ex).find((x) => x && text(x.en))
      if (!ex) continue
      const entry = byKey.get(String(slug).trim().toLowerCase())
      if (!entry) continue
      const list = candidates.get(entry) ?? []
      list.push({ en: text(ex.en), zh: text(ex.zh), file: f })
      candidates.set(entry, list)
    }
  }
}

const replacedTemplate = []
const replacedOffTarget = []
const kept = { v1: 0, noCandidate: 0, candidateRejected: 0 }
const rejectedSamples = []

for (const entry of pool.entries) {
  const current = text(entry.kidEx?.en)
  if (!current) continue

  const template = isTemplate(current)
  const offTarget = !hitsTarget(current, entry.w)
  if (!template && !offTarget) {
    kept.v1 += 1
    continue
  }

  const list = candidates.get(entry) ?? []
  if (!list.length) {
    kept.noCandidate += 1
    continue
  }

  // 候选必须自己合格：命中目标词 + 4–12 词
  const pick = list.find((c) => {
    const words = c.en.split(/\s+/).length
    return words >= 4 && words <= 12 && hitsTarget(c.en, entry.w)
  })

  if (!pick) {
    kept.candidateRejected += 1
    if (rejectedSamples.length < 8) {
      rejectedSamples.push({ slug: entry.slug, current, candidates: list.slice(0, 2).map((c) => c.en) })
    }
    continue
  }

  entry.kidEx = { en: pick.en, zh: pick.zh || entry.kidEx?.zh || '' }
  entry.kidSrc = 'gloss'

  if (template) replacedTemplate.push({ slug: entry.slug, from: current, to: pick.en })
  else replacedOffTarget.push({ slug: entry.slug, from: current, to: pick.en })
}

fs.writeFileSync(resolve(root, sourcePath), JSON.stringify(pool) + '\n')

const report = {
  generatedAt: new Date().toISOString(),
  source: sourcePath,
  glossDir,
  replacedTemplateCount: replacedTemplate.length,
  replacedOffTargetCount: replacedOffTarget.length,
  keptV1: kept.v1,
  keptNoCandidate: kept.noCandidate,
  candidateRejected: kept.candidateRejected,
  replacedTemplate: replacedTemplate.slice(0, 10),
  replacedOffTarget: replacedOffTarget.slice(0, 10),
  rejectedSamples,
}
fs.mkdirSync(dirname(resolve(root, reportPath)), { recursive: true })
fs.writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')

console.log(
  JSON.stringify(
    {
      replacedTemplate: replacedTemplate.length,
      replacedOffTarget: replacedOffTarget.length,
      keptV1: kept.v1,
      keptNoCandidate: kept.noCandidate,
      candidateRejected: kept.candidateRejected,
      report: reportPath,
    },
    null,
    2,
  ),
)
