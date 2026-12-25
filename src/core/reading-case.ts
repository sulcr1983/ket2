/**
 * 课文展示层大小写规范化（D-301）。
 *
 * 源课文里有广告/标题式全大写片段（如 "AUSTRALIA ... OUR PRICE INCLUDES"），
 * 与正常句子混排后阅读很跳。这里只做展示层清理，不改源数据与音频：
 * - 连续 ≥2 个全大写词（OUR PRICE INCLUDES）转小写；
 * - 句首全大写词（BURGLARS / CANADA）转 Title case；
 * - 整句全大写（标题）转 sentence case；
 * - 缩写与品牌白名单（USA / DVD / ICEHOTEL / PS1985）保持原样。
 */
const KEEP = new Set(['USA', 'UK', 'DVD', 'CD', 'TV', 'OK', 'BBC', 'KET', 'PET', 'PS', 'ICEHOTEL'])

const WORD_RE = /[A-Za-z][A-Za-z'’]*/g

interface WordToken {
  text: string
  start: number
  end: number
}

function isAllCaps(word: string): boolean {
  return /^[A-Z][A-Z'’]*$/.test(word) && /[A-Z]{2,}/.test(word) && !KEEP.has(word)
}

function titleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
}

export function normalizePassageCase(text: string): string {
  if (!text) return text
  const tokens: WordToken[] = []
  for (const m of text.matchAll(WORD_RE)) {
    tokens.push({ text: m[0], start: m.index ?? 0, end: (m.index ?? 0) + m[0].length })
  }
  if (!tokens.length) return text

  const replace: Array<{ start: number; end: number; text: string }> = []
  const allCaps = tokens.map((t) => isAllCaps(t.text))
  const capRatio = allCaps.filter(Boolean).length / tokens.length

  if (capRatio >= 0.8 && tokens.length >= 2) {
    tokens.forEach((t, i) => {
      if (!allCaps[i]) return
      replace.push({ start: t.start, end: t.end, text: i === 0 ? titleCase(t.text) : t.text.toLowerCase() })
    })
  } else {
    // 连续 ≥2 个全大写词：视为强调片段，转小写
    let i = 0
    while (i < tokens.length) {
      if (!allCaps[i]) {
        i += 1
        continue
      }
      let j = i
      while (j + 1 < tokens.length && allCaps[j + 1] && tokens[j + 1].start === tokens[j].end + 1) j += 1
      if (j > i) {
        for (let k = i; k <= j; k += 1) {
          replace.push({
            start: tokens[k].start,
            end: tokens[k].end,
            text: k === 0 ? titleCase(tokens[k].text) : tokens[k].text.toLowerCase(),
          })
        }
      }
      i = j + 1
    }
    // 句首全大写词（单个人名/标题词）转 Title
    const first = tokens[0]
    if (first && allCaps[0] && first.start === 0) {
      replace.push({ start: first.start, end: first.end, text: titleCase(first.text) })
    }
  }

  if (!replace.length) return text
  let out = ''
  let cursor = 0
  for (const r of replace.sort((a, b) => a.start - b.start)) {
    if (r.start < cursor) continue
    out += text.slice(cursor, r.start) + r.text
    cursor = r.end
  }
  return out + text.slice(cursor)
}
