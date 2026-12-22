/**
 * 阅读生词状态机（LUTE 范式，D-248）——纯函数，不碰 DOM / IDB。
 *
 * 状态（仿 LUTE 的 known/learning/ignored 精简为三档）：
 * - `learning` 学习中：正文里高亮，继续认；
 * - `known` 已知：不再高亮；
 * - `ignored` 忽略：不关心（弱化显示，不进任何统计）。
 * 没有记录 = 未标注（默认不高亮）。
 */

export type ReadingWordState = 'learning' | 'known' | 'ignored'

export const READING_WORD_STATES: readonly ReadingWordState[] = ['learning', 'known', 'ignored']

export interface ReadingWordStatusItem {
  state: ReadingWordState
  /** 最近一次标记时间（ms）。 */
  at: number
}

/** 词形键 → 状态项。键为规范化的词头（小写、去首尾空白、弯撇号折成 ASCII）。 */
export type ReadingWordStatusMap = Record<string, ReadingWordStatusItem>

export function readingWordKey(text: string): string {
  return text
    .trim()
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .toLowerCase()
}

export function isReadingWordState(value: unknown): value is ReadingWordState {
  return value === 'learning' || value === 'known' || value === 'ignored'
}

export function readingWordStateOf(
  map: ReadingWordStatusMap | undefined,
  text: string,
): ReadingWordState | undefined {
  if (!map) return undefined
  const key = readingWordKey(text)
  return key ? map[key]?.state : undefined
}