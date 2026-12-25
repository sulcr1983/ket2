/** 听音辨图可用词（D-283）：高具体性、可绘、单词语义稳定的词。 */
export interface ImageChoiceWord {
  slug: string
  eid: string
  w: string
  zh: string
  pos: string
  conc: number
  senses: number
  image: string
  wordAudio: string
}

const FUNCTION_POS = /^(prep|conj|pron|det|art|num|int|aux|modal|particle)\.?/i
const IMAGEABLE_POS = /^(n\.|v\.|vt\.|vi\.)/i

/** 词性是否可能可绘：只认定名词/动词（听音辨图最稳的具象类别）。 */
export function isImageablePos(pos: string): boolean {
  const p = String(pos || '').trim()
  if (!p) return false
  if (FUNCTION_POS.test(p)) return false
  return IMAGEABLE_POS.test(p)
}

/** 从清单中按 eid 白名单过滤（保持顺序）。 */
export function filterImageChoiceWords(
  words: readonly ImageChoiceWord[],
  eidSet: ReadonlySet<string>,
): ImageChoiceWord[] {
  return words.filter((w) => eidSet.has(w.eid) && Boolean(w.image) && Boolean(w.wordAudio))
}
