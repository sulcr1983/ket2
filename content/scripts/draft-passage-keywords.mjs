/**
 * RECURRING: 生成重点词确认清单（content/source/data/passages-keywords.json）。
 *
 * 真源：已发布课文包里的候选（`keyWords`，规则 = 词池命中且出现在本句），
 *       词池 `content/pool/<ver>.json`（带 ECDICT 词频 `frq` 与来源词包 `src`），
 *       目标词库 `public/content/packs/ket-1500/<ver>/pack.json`（KET 官方词库）。
 *
 * 确认规则（T-165 / D-195，全部来自数据，不手写停用词表）：
 *   1. eid 在目标词库（ket-1500）里 —— 「加入背词」在 KET 词库下才真的加得进去；
 *   2. `frq`（ECDICT 词频排名，越小越常见）≥ `--min-frq` —— 排掉 the / and / to / a / in 这类
 *      最高频功能词（实测候选里 71% 落在这个区间）；
 *   3. 每句最多 `--max-per-sentence` 个、每篇最多 `--max-per-passage` 个，
 *      句内按 `frq` 降序（越不常见越优先）再按词长降序，保证结果确定。
 *
 * Usage:
 *   node content/scripts/draft-passage-keywords.mjs [--pack=public/content/packs/ket-passages-2026/2026.12.15.1]
 *     [--pool=content/pool/2026.12.11.3.json] [--target=public/content/packs/ket-1500/2026.12.11.3/pack.json]
 *     [--min-frq=1000] [--max-per-sentence=3] [--max-per-passage=8]
 *     [--out=content/source/data/passages-keywords.json] [--report=content/reports/reading-keywords-draft.json]
 *     [--dry-run]
 *
 * `--dry-run` 只打印统计与抽样，不写文件。写入的清单仍需人工抽检后再发布新版本。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))

const packPath = arg('pack', 'public/content/packs/ket-passages-2026/2026.12.15.1/pack.json')
const poolPath = arg('pool', 'content/pool/2026.12.11.3.json')
const targetPath = arg('target', 'public/content/packs/ket-1500/2026.12.11.3/pack.json')
const minFrq = Number(arg('min-frq', '1000'))
const maxPerSentence = Number(arg('max-per-sentence', '3'))
const maxPerPassage = Number(arg('max-per-passage', '8'))
const outPath = resolve(root, arg('out', 'content/source/data/passages-keywords.json'))
const reportPath = resolve(root, arg('report', 'content/reports/reading-keywords-draft.json'))
const dryRun = process.argv.includes('--dry-run')

const pack = readJson(packPath)
const pool = readJson(poolPath)
const target = readJson(targetPath)

const entryByEid = new Map(pool.entries.map((entry) => [entry.eid, entry]))
const targetEids = new Set((target.words ?? []).map((word) => word.eid))

const stats = {
  candidates: 0,
  notInTarget: 0,
  tooCommon: 0,
  unknownFrequency: 0,
  kept: 0,
  droppedBySentenceCap: 0,
  droppedByPassageCap: 0,
  sentencesWithKeywords: 0,
  passagesWithKeywords: 0,
}
const confirmations = {}
const samples = []
const dropped = { notInTarget: new Map(), tooCommon: new Map(), unknownFrequency: new Map() }
const bump = (map, word) => map.set(word, (map.get(word) ?? 0) + 1)

for (const passage of pack.passages) {
  const perPassage = []
  for (const sentence of passage.sentences) {
    const scored = []
    for (const kw of sentence.keyWords ?? []) {
      stats.candidates += 1
      const entry = entryByEid.get(kw.eid)
      if (!entry || !targetEids.has(kw.eid)) {
        stats.notInTarget += 1
        bump(dropped.notInTarget, kw.w)
        continue
      }
      if (typeof entry.frq !== 'number') {
        stats.unknownFrequency += 1
        bump(dropped.unknownFrequency, kw.w)
        continue
      }
      if (entry.frq < minFrq) {
        stats.tooCommon += 1
        bump(dropped.tooCommon, kw.w)
        continue
      }
      scored.push({ eid: kw.eid, w: kw.w, frq: entry.frq })
    }
    // 越不常见越优先；同频按词长（更长的短语 / 词优先），再按词头保证确定
    scored.sort((a, b) => b.frq - a.frq || b.w.length - a.w.length || a.w.localeCompare(b.w))
    const picked = scored.slice(0, maxPerSentence)
    stats.droppedBySentenceCap += scored.length - picked.length
    for (const item of picked) perPassage.push({ ...item, sid: sentence.sid })
  }
  const kept = perPassage
    .sort((a, b) => b.frq - a.frq || b.w.length - a.w.length || a.w.localeCompare(b.w))
    .slice(0, maxPerPassage)
  stats.droppedByPassageCap += perPassage.length - kept.length

  if (kept.length) {
    stats.passagesWithKeywords += 1
    const bySid = new Map()
    for (const item of kept) {
      const list = bySid.get(item.sid) ?? []
      list.push(item.eid)
      bySid.set(item.sid, list)
      stats.kept += 1
    }
    for (const [sid, eids] of bySid) confirmations[sid] = eids
    stats.sentencesWithKeywords += bySid.size
    if (samples.length < 12) {
      samples.push({
        passageId: passage.passageId,
        title: passage.title,
        words: kept.map((item) => `${item.w}(${item.frq})`),
      })
    }
  }
}

const top = (map, n = 15) =>
  [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([word, count]) => ({ word, count }))

const report = {
  generatedAt: new Date().toISOString(),
  inputs: { pack: packPath, pool: poolPath, target: targetPath },
  rule: {
    inTargetPack: target.packId ?? 'ket-1500',
    minFrq,
    maxPerSentence,
    maxPerPassage,
    note: 'frq 来自词池的 ECDICT 词频排名（越小越常见）；规则只认数据，不手写停用词表。',
  },
  stats,
  droppedTop: {
    notInTarget: top(dropped.notInTarget),
    tooCommon: top(dropped.tooCommon),
    unknownFrequency: top(dropped.unknownFrequency),
  },
  samples,
  output: dryRun ? null : outPath.replace(`${root}/`, '').replace(/\\/g, '/'),
}

console.log(JSON.stringify({ stats, rule: report.rule, samples }, null, 2))

if (!dryRun) {
  mkdirSync(dirname(outPath), { recursive: true })
  writeFileSync(outPath, `${JSON.stringify(confirmations, null, 2)}\n`)
  mkdirSync(dirname(reportPath), { recursive: true })
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`\n写入 ${report.output}（${Object.keys(confirmations).length} 句 / ${stats.kept} 个重点词）`)
  console.log(`报告 ${reportPath.replace(`${root}/`, '').replace(/\\/g, '/')}`)
}
