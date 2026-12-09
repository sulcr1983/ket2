/**
 * 学习四关的会话空态文案（T-065 / 契约 §1.4）
 *
 * 契约明确：`items.length === 0` 分三种，**都不是错误**。
 * - new → 今日新词额度用完，引导去复习；
 * - review → 没有到期词，引导去学新词；
 * - drill/browse → 无词可选，引导返回。
 *
 * 四关共用同一套文案，避免每页各写一份后漂移（尤其 kind 判定）。
 */

export type SessionEmptyKind = 'new' | 'review' | 'drill' | 'browse'

export interface SessionEmptyCopy {
  title: string
  hint: string
  /** 页面据此决定跳转目标，避免把路由写死在文案层 */
  action: 'review' | 'new' | 'back'
  actionLabel: string
}

/** 未知 kind 一律按 new 处理：new 是最常见的入口，且引导方向最安全（去复习）。 */
export function emptySessionCopy(kind: unknown): SessionEmptyCopy {
  switch (kind) {
    case 'review':
      return {
        title: '暂时没有到期的词',
        hint: '词到期后会自己出现在这里，先去学几个新词吧。',
        action: 'new',
        actionLabel: '去学新词',
      }
    case 'drill':
    case 'browse':
      return {
        title: '没有可以练习的词',
        hint: '这个词表里暂时没有可练的内容，回上一页换一个试试。',
        action: 'back',
        actionLabel: '返回',
      }
    default:
      return {
        title: '今天的新词学完啦',
        hint: '今日额度已经用完，明天再来；现在可以去复习到期的词。',
        action: 'review',
        actionLabel: '去复习',
      }
  }
}

/**
 * 空态的下一步跳转。
 *
 * @returns 目标路由；`null` 表示"回上一页"，由页面调用自己的 exit/back。
 *
 * 用 `replace` 语义（调用方负责），因为空态不是一次新的导航历史。
 */
export function emptyActionRoute(
  copy: SessionEmptyCopy,
  packId: string,
): { name: 'quiz'; params: { packId: string }; query: { kind: 'new' | 'review' } } | null {
  if (copy.action === 'back') return null
  if (!packId) return null
  return { name: 'quiz', params: { packId }, query: { kind: copy.action } }
}

