/**
 * 查词归一化（纯逻辑）：把点到的词形还原成词池里可能存在的词头候选。
 *
 * 思路同 WordNet morphy / NLTK WordNetLemmatizer：按后缀规则生成候选，
 * 候选必须能在词典（这里是词池）里查到才成立；一个词形命中多个词头时由服务层判为歧义，不猜。
 * 不引入词形还原库（wink-lemmatizer 依赖 12.5MB 的 wink-lexicon，见 D-188）。
 */

const VOWELS = 'aeiou'

/** `[后缀, 替换]`：覆盖名词复数、动词三单 / 过去式 / 现在分词、形容词比较级 / 最高级、-ly 副词。 */
const SUFFIX_RULES: ReadonlyArray<readonly [suffix: string, replacement: string]> = [
  ['ies', 'y'],
  ['ves', 'f'],
  ['ves', 'fe'],
  ['ses', 's'],
  ['xes', 'x'],
  ['zes', 'z'],
  ['ches', 'ch'],
  ['shes', 'sh'],
  ['oes', 'o'],
  ['es', ''],
  ['s', ''],
  ['ied', 'y'],
  ['ed', ''],
  ['ed', 'e'],
  ['ing', ''],
  ['ing', 'e'],
  ['ier', 'y'],
  ['iest', 'y'],
  ['er', ''],
  ['er', 'e'],
  ['est', ''],
  ['est', 'e'],
  ['ily', 'y'],
  ['ly', ''],
  ['ally', 'al'],
]

/** 归一化点到的词：小写、弯引号折成 ASCII、去掉首尾标点与撇号、连续空白压成一个。 */
export function normalizeLookupToken(word: string): string {
  return String(word ?? '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[^a-z0-9'\s-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '')
    .trim()
}

/**
 * 词形候选（不含原词本身）。顺序固定，便于测试与复现；是否成立由服务层按词池判定：
 * 恰好一个候选命中 → 采用；多个命中 → 歧义，不猜。
 */
export function lemmaCandidates(token: string): string[] {
  const out: string[] = []
  const push = (value: string): void => {
    if (value && value !== token && !out.includes(value)) out.push(value)
  }

  const bases = [token]
  if (token.includes('-')) bases.push(token.replace(/-/g, ' ').replace(/\s+/g, ' ').trim())

  for (const base of bases) {
    // 连字符变体本身也是候选（ice-cream → ice cream）。
    push(base)
    if (base.endsWith("'s")) push(base.slice(0, -2))
    for (const [suffix, replacement] of SUFFIX_RULES) {
      // 词干至少两个字母：避免 as → a、is → i 这类把功能词拆碎的结果。
      if (base.length < suffix.length + 2 || !base.endsWith(suffix)) continue
      const stem = base.slice(0, -suffix.length)
      push(stem + replacement)
      // 双写辅音：stopped → stop、running → run、quizzes → quiz。
      const last = stem.at(-1)
      if (stem.length >= 3 && last && last === stem.at(-2) && !VOWELS.includes(last)) {
        push(stem.slice(0, -1) + replacement)
      }
    }
  }
  return out
}
