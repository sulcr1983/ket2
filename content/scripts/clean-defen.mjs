/**
 * RECURRING: 清洗英文释义（defEn）格式脏数据（D-163）
 *
 * 审计发现的问题（不是编码乱码，是采集时混入的格式污染）：
 *   1. 结尾残留未闭合括号：`...or to help someone do this（`
 *   2. 全角标点混入英文：`：` `（` `）` `，` `。`
 *   3. 中英文混排：`(of a liquid 液体) thick and sticky`
 *   4. 采集造成的连续空格：`make  balloons  float`
 *
 * 只做保守清洗：不改写语义、不删释义、不合并条目。
 * 清洗后为空的释义行会被丢弃；若整条 defEn 清空，则移除该字段。
 *
 * 用法：
 *   node content/scripts/clean-defen.mjs
 *     [--source=content/source/pool/lex/2026.12.5.json]
 *     [--report=content/reports/defen-clean-2026-12-11.json]
 */
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const arg = (name, fallback) =>
  args.find((v) => v.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? fallback

const sourcePath = arg('source', 'content/source/pool/lex/2026.12.5.json')
const reportPath = arg('report', 'content/reports/defen-clean-2026-12-11.json')

/** 全角标点 → 半角等价物 */
const FULLWIDTH_MAP = [
  [/：/g, ': '],
  [/（/g, '('],
  [/）/g, ')'],
  [/，/g, ', '],
  [/。/g, '. '],
  [/；/g, '; '],
  [/！/g, '!'],
  [/？/g, '?'],
  [/【/g, '['],
  [/】/g, ']'],
  [/「/g, '"'],
  [/」/g, '"'],
  [/《/g, '"'],
  [/》/g, '"'],
]

/** 功能词黑名单：它们后面跟孤立 s 不是复数断裂，不能合并 */
const FUNCTION_WORDS = new Set([
  'the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'is', 'was', 'are', 'were',
  'be', 'been', 'has', 'had', 'do', 'does', 'did', 'he', 'she', 'it', 'we',
  'they', 'you', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'this',
  'that', 'these', 'those', 'and', 'or', 'but', 'if', 'so', 'as', 'by', 'for',
  'with', 'from', 'not', 'no', 'all', 'any', 'some', 'each', 'every', 'both',
  'few', 'many', 'much', 'more', 'most', 'other', 'such', 'own', 'same',
  'than', 'too', 'very', 'just', 'can', 'will', 'would', 'could', 'should',
  'may', 'might', 'must', 'shall', 'one', 'two', 'three', 'etc', 'eg', 'ie',
])

/**
 * 修复被空格拆开的复数：`monk s` → `monks`、`arch es` → `arches`。
 *
 * 采集时复数词干被切成了「词干 + 空格 + 后缀」，肉眼看着像乱码。
 * 只在该词干确实存在时才合并，避免误改正常短语：
 * - 词干在词表（slug/w）里；或
 * - 合并后整体在词表里；或
 * - 词干长度 ≥ 4 且全小写字母（覆盖词表未收录的专业名词）。
 * 功能词（the/a/of/is…）一律跳过。
 */
function fixBrokenPlurals(text, vocab) {
  return text.replace(/\b([a-z]{2,})\s+(s|es)\b/gi, (match, stem, suffix) => {
    const base = stem.toLowerCase()
    const joined = base + suffix.toLowerCase()
    if (FUNCTION_WORDS.has(base)) return match
    const trusted = vocab.has(base) || vocab.has(joined) || (base.length >= 4 && /^[a-z]+$/.test(base))
    return trusted ? joined : match
  })
}

/**
 * 清洗单条释义。
 * 返回空串表示该行清洗后无有效内容，应丢弃。
 */
function cleanDefinition(raw, vocab) {
  let s = String(raw ?? '').trim()
  if (!s) return ''

  // 1. 全角标点转半角
  for (const [pattern, replacement] of FULLWIDTH_MAP) s = s.replace(pattern, replacement)

  // 2. 修复被空格拆开的复数（必须在去掉中文之前，否则词表校验会受干扰）
  s = fixBrokenPlurals(s, vocab)

  // 3. 去掉中文字符（英文释义里混入中文是采集污染）
  s = s.replace(/[\u4e00-\u9fff]+/g, ' ')

  // 4. 收敛连续空格
  s = s.replace(/\s+/g, ' ').trim()

  // 5. 去掉结尾未闭合的括号（以及括号前多余空格）
  s = s.replace(/\s*[（(]\s*$/g, '').trim()

  // 6. 括号内只剩空白时，清掉空括号
  s = s.replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim()

  // 7. 去掉结尾多余的标点与空格
  s = s.replace(/[\s,;:.]+$/g, '').trim()

  return s
}

const pool = JSON.parse(fs.readFileSync(sourcePath, 'utf8'))
if (!Array.isArray(pool.entries)) throw new Error('source pool has no entries array')

/** 词表：用于判断「词干 + s」是不是被拆开的复数 */
const vocab = new Set()
for (const entry of pool.entries) {
  for (const key of [entry.slug, entry.w]) {
    const value = String(key ?? '').trim().toLowerCase()
    if (!value) continue
    vocab.add(value)
    vocab.add(value.replace(/\s+/g, '_'))
  }
}

const changed = []
const emptied = []
let scanned = 0

for (const entry of pool.entries) {
  if (!Array.isArray(entry.defEn) || !entry.defEn.length) continue
  scanned += 1

  const before = entry.defEn.map((d) => String(d ?? ''))
  const after = before.map((d) => cleanDefinition(d, vocab)).filter(Boolean)

  const beforeJoined = before.join('\u0001')
  const afterJoined = after.join('\u0001')

  if (beforeJoined === afterJoined) continue

  if (!after.length) {
    delete entry.defEn
    emptied.push(entry.slug)
    continue
  }
  entry.defEn = after
  if (changed.length < 40) {
    changed.push({ slug: entry.slug, before: before[0]?.slice(0, 90), after: after[0]?.slice(0, 90) })
  }
}

fs.writeFileSync(sourcePath, JSON.stringify(pool) + '\n')

const report = {
  generatedAt: new Date().toISOString(),
  source: sourcePath,
  entriesScanned: scanned,
  entriesChanged: changed.length ? changed.length : 0,
  entriesEmptied: emptied.length,
  emptiedSlugs: emptied,
  samples: changed.slice(0, 20),
}
fs.mkdirSync(path.dirname(reportPath), { recursive: true })
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')

console.log(
  JSON.stringify(
    {
      entriesScanned: scanned,
      entriesEmptied: emptied.length,
      report: reportPath,
      samples: changed.slice(0, 8),
    },
    null,
    2,
  ),
)
