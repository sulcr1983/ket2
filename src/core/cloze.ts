/**
 * 例句挖空（Cloze）关卡纯逻辑（D-271，借鉴 Clozemaster）：不碰 DOM / IDB。
 *
 * 从词条例句（`examples[].en`）里找含目标词的一句，把目标词挖成空格，让孩子在语境里填词。
 * 与拼写关同一套「填目标词」判分口径（大小写/空白/弯引号规范化），不写 FSRS。
 */
import { spellTarget } from './spelling'

export interface ClozeExample {
  en?: string
  zh?: string
}

export interface ClozePrompt {
  /** 挖空后的例句（目标词位置用 `＿＿＿` 占位）。 */
  sentence: string
  /** 例句中文翻译（有则给）。 */
  zh: string
  /** 目标词原文。 */
  target: string
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * 生成挖空提示：取第一条「含目标词（词边界、忽略大小写）」的例句，把目标词替换成空格。
 * 目标词为空或无此类例句时返回 undefined（调用方据此优雅跳过本词）。
 */
export function buildClozePrompt(
  target: string,
  examples: ReadonlyArray<ClozeExample> | undefined,
): ClozePrompt | undefined {
  const w = String(target ?? '').trim()
  if (!w || !Array.isArray(examples)) return undefined
  const re = new RegExp(`\\b${escapeRegExp(w)}\\b`, 'i')
  for (const example of examples) {
    const en = String(example?.en ?? '').trim()
    if (!en || !re.test(en)) continue
    return {
      sentence: en.replace(re, '＿＿＿'),
      zh: String(example?.zh ?? '').trim(),
      target: w,
    }
  }
  return undefined
}

/** 判分：与拼写/完形同口径——去首尾空白、弯撇号折 ASCII、大小写不敏感。 */
export function isClozeCorrect(input: string, target: string): boolean {
  const fold = (value: string): string =>
    spellTarget(String(value ?? '').replace(/[\u2018\u2019\u02BC]/g, "'"))
  const typed = fold(input)
  const expected = fold(target)
  return Boolean(expected) && typed === expected
}
