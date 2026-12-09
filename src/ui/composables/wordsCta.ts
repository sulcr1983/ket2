/**
 * 背词页主行动决策（T-065 / 意图驱动）
 *
 * 新词额度用完但还有到期词时，主按钮应直接变成「去复习」，
 * 而不是让用户自己在下方的复习卡里找入口。
 *
 * 抽成纯函数的原因：这是产品语义（什么时候算"该复习了"），
 * 写在模板三元里既不可测，也容易在改文案时被误改。
 */

export interface WordsPrimaryInput {
  /** 今日剩余新词额度；null 表示尚未读出 */
  remaining: number | null
  /** 到期复习词数；null 表示尚未读出 */
  due: number | null
}

export type WordsPrimaryAction = 'new' | 'review'

/**
 * 只有"明确知道额度用完了"且"明确知道有到期词"时才切到复习。
 * 任一未知（null）都保守回落到新词，避免把用户挡在无内容的主按钮后面。
 */
export function wordsPrimaryAction({ remaining, due }: WordsPrimaryInput): WordsPrimaryAction {
  if (remaining === null || due === null) return 'new'
  if (remaining > 0) return 'new'
  return due > 0 ? 'review' : 'new'
}

/** 主按钮文案（与 wordsPrimaryAction 保持同步） */
export function wordsPrimaryLabel(action: WordsPrimaryAction): string {
  return action === 'review' ? '去复习' : '开始学习新词'
}
