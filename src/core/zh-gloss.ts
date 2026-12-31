/**
 * 游戏内中文释义清洗（D-355）。
 *
 * 词池 `zh` 形如 `"n. 选择"`、`"v. 改善；提高"`、`"art. 一（个）"`、`"adj. 感兴趣的"`；
 * 游戏卡面/按钮空间有限，只显示清洗后的第一个义项：去词性前缀 → 去括号补充 → 取首义项 → 去首尾标点。
 * 不碰 DOM / IDB / 网络：只做纯文本处理，不影响学习页面使用的原始释义。
 */

import { wordZhOf } from './word-connect'

/** 词性前缀词表（覆盖词池实际出现的 n./v./vt./vi./adj./adv./a./ad./abbr./prep./pron./num./conj./int./interj./exclam./pl./aux./vbl./art./det./na./modal./phr.）。 */
const POS_WORDS =
  'n|v|vt|vi|adj|adv|a|ad|abbr|prep|pron|num|conj|int|interj|interjection|inter|exclam|pl|aux|vbl|art|det|na|modal|phr'

/**
 * 开头词性标记：`n. `、`adj.`，也容忍被括号包住的 `(n.)`、`[adj.]`。
 * 词池还有复合写法，必须整体剥掉，否则卡面只剩半个标记（如 `phr v. 出故障` → `phr`）：
 * - 空格分隔：`phr v.`、`n pl.`
 * - `&` / `/` 连接：`n&a.`、`vt&vi.`、`a&ad.`、`n & v.`、`n v&n.`
 */
const POS_PREFIX_RE = new RegExp(
  `^\\s*(?:[（(\\[【]\\s*)?(?:(?:${POS_WORDS})\\s*(?:[&/,]\\s*)?)+?\\.(?:\\s*[）)\\]】])?\\s*`,
  'i',
)

/** 括号补充：`一（个）`、`[计] 累加器`、`【口】` 等，整段去掉。 */
const BRACKET_RE = /[（(\[【][^）)\]】]*[）)\]】]/g

/** 义项分隔符：取第一个义项（空白也常见于并列义项，如 `苹果 [植] 果实` 去掉括号后的剩余部分）。 */
const GLOSS_SEP_RE = /[；;，,、/|\s]/

/** 首尾无意义标点 / 省略号 / 分隔符。 */
const EDGE_PUNCT_RE =
  /^[\s.。…!！?？:：;；,，、~·\-—_/|]+|[\s.。…!！?？:：;；,，、~·\-—_/|]+$/g

/** 游戏卡面最多保留的释义字数（超过 6 字在牌面上会挤到缩字）。 */
export const ZH_GLOSS_MAX_CHARS = 6

function trimEdgePunct(text: string): string {
  return text.replace(EDGE_PUNCT_RE, '').trim()
}

function truncateGloss(text: string): string {
  const chars = Array.from(text)
  return chars.length > ZH_GLOSS_MAX_CHARS ? chars.slice(0, ZH_GLOSS_MAX_CHARS).join('') : text
}

/** 去掉词性前缀（可循环，处理 `n. v.`、`n./v.` 这类写法）。 */
function stripPosPrefix(raw: string): string {
  let text = raw
  for (let i = 0; i < 8; i += 1) {
    const noSep = text.replace(/^[\s/&,，]+/, '')
    if (noSep !== text) {
      text = noSep
      continue
    }
    const noPos = text.replace(POS_PREFIX_RE, '')
    if (noPos === text) break
    text = noPos
  }
  return text
}

/**
 * 清洗词池中文释义，返回适合游戏卡面显示的短释义。
 * - `"n. 选择"` → `"选择"`
 * - `"v. 改善；提高"` → `"改善"`
 * - `"adj. 感兴趣的"` → `"感兴趣的"`
 * - `"art. 一（个）"` → `"一"`
 * - 清洗后为空时依次回退「去词性原文」→ 去括号原文 → 原文，保证有内容可显示。
 */
export function cleanZhGloss(raw: string): string {
  const original = String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!original) return ''

  const stripped = stripPosPrefix(original)
  const withoutBrackets = stripped.replace(BRACKET_RE, '')
  const firstGloss = withoutBrackets.split(GLOSS_SEP_RE)[0] ?? ''

  const cleaned =
    trimEdgePunct(firstGloss) ||
    trimEdgePunct(stripped) ||
    trimEdgePunct(withoutBrackets) ||
    original

  return truncateGloss(cleaned)
}

/** 词条的游戏短释义：取 `zh`（缺则 `kidZh`）后按 `cleanZhGloss` 清洗。 */
export function shortZhOf(entry: Record<string, unknown>): string {
  const raw = wordZhOf(entry)
  return raw ? cleanZhGloss(raw) : ''
}
