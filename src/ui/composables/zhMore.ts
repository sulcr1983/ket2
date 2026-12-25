/**
 * 「中文多义项」展示归一化。
 *
 * 词条池的 zhMore 是多个词典来源的拼接：同一批释义会重复出现在不同词性条目和
 * 无词性条目里（如 return 的「返回」「归还」）。这里统一做：
 * - 解析词性前缀并合并同词性条目；
 * - 去掉与主释义（`zh`）重复的义项；
 * - 跨词性去重，同一义项只在首次出现的词性下展示；
 * - 有带词性条目时丢弃无词性条目（它们只是重复来源）。
 */
const POS_RE = /^\s*([a-z]{1,6})\.\s*/i
const ITEM_SPLIT_RE = /[、，,;；/]+/

function splitItems(text: string): string[] {
  return text
    .split(ITEM_SPLIT_RE)
    .map((s) => s.trim())
    .filter(Boolean)
}

function stripPos(text: string): string {
  return text.replace(POS_RE, '')
}

export interface ZhMoreLineOptions {
  /** 最多返回多少行（每个词性一行） */
  maxLines?: number
}

export function buildZhMoreLines(
  primaryZh: string | undefined,
  zhMore: string[] | undefined,
  options: ZhMoreLineOptions = {},
): string[] {
  const raw = (zhMore ?? []).filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
  if (!raw.length) return []

  const seen = new Set(splitItems(stripPos(primaryZh ?? '')))

  const parsed: Array<{ pos: string; items: string[] }> = raw.map((line) => {
    const m = line.match(POS_RE)
    const pos = m ? m[1].toLowerCase() : ''
    const body = m ? line.slice(m[0].length) : line
    return { pos, items: splitItems(body) }
  })

  const hasPos = parsed.some((g) => g.pos)
  const grouped = new Map<string, string[]>()
  for (const g of parsed) {
    if (hasPos && !g.pos) continue
    const arr = grouped.get(g.pos) ?? []
    arr.push(...g.items)
    grouped.set(g.pos, arr)
  }

  const out: string[] = []
  for (const [pos, items] of grouped) {
    const kept: string[] = []
    for (const item of items) {
      if (!item || seen.has(item)) continue
      seen.add(item)
      kept.push(item)
    }
    if (!kept.length) continue
    out.push(pos ? `${pos}. ${kept.join('、')}` : kept.join('、'))
  }

  const max = options.maxLines ?? 6
  return out.slice(0, max)
}
