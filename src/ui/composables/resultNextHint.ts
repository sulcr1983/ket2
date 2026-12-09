/**
 * 结果页的下一步提示（T-065 / 意图驱动）
 *
 * 原则：一次只给一个方向，且必须与页面上真实可点的按钮一致——
 * 提示"去看收获"时，页面必须确实渲染了「查看收获」按钮（即已结算）。
 *
 * 抽成纯函数的原因：这是产品语义（什么状态该引导什么），
 * 写死在模板三元里既不可测，也容易在改按钮时忘记同步。
 */

export interface ResultNextHintInput {
  /** 本次薄弱词数量（跳过词不计入） */
  weakCount: number
  /** 是否已结算：只有结算后才有「查看收获」入口 */
  settled: boolean
}

export function resultNextHint({ weakCount, settled }: ResultNextHintInput): string {
  if (weakCount > 0) return '想再稳一点，可以专项复习下面选中的词。'
  if (settled) return '全部答对，去看看这轮的收获吧。'
  return '全部答对，继续保持。'
}
