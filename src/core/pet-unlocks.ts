/**
 * 宠物解锁目录与门槛判定（D-209 / spec 09 §3.4）。
 *
 * 门槛式解锁，**不扣减**任何数值：累计星星达标解锁装饰，当前能量达标解锁动作/表情；
 * 解锁后永久保留（能量回落不收回）。纯函数，不碰 IDB。
 */
export type PetItemKind = 'deco' | 'act'
export type PetTone = 'mint' | 'sky' | 'amber' | 'violet'

export interface PetItem {
  id: string
  kind: PetItemKind
  label: string
  /** Phosphor 图标名（装饰徽章 / 动作图标）。 */
  icon: string
  /** 门槛：`deco` 看累计星星 `totalStars`，`act` 看当前能量 `energy`。 */
  threshold: number
  /** 动作/表情触发时的一句台词。 */
  phrase?: string
  /** 装饰配色（宠物卡色调）。 */
  tone?: PetTone
}

export const PET_ITEMS: readonly PetItem[] = [
  { id: 'deco-star', kind: 'deco', label: '星星徽章', icon: 'i-ph-star-fill', threshold: 10, tone: 'amber' },
  { id: 'deco-crown', kind: 'deco', label: '小皇冠', icon: 'i-ph-crown-fill', threshold: 25, tone: 'violet' },
  { id: 'deco-scarf', kind: 'deco', label: '薄荷围巾', icon: 'i-ph-t-shirt-fill', threshold: 50, tone: 'mint' },
  { id: 'deco-sunglasses', kind: 'deco', label: '太阳镜', icon: 'i-ph-sunglasses-fill', threshold: 100, tone: 'sky' },
  { id: 'act-wave', kind: 'act', label: '挥手', icon: 'i-ph-hand-waving-fill', threshold: 30, phrase: '嗨！今天也一起加油。' },
  { id: 'act-cheer', kind: 'act', label: '欢呼', icon: 'i-ph-confetti-fill', threshold: 50, phrase: '太棒啦，继续保持！' },
  { id: 'act-dance', kind: 'act', label: '跳舞', icon: 'i-ph-music-notes-fill', threshold: 70, phrase: '一起跳个舞吧！' },
  { id: 'act-sleep', kind: 'act', label: '打盹', icon: 'i-ph-moon-stars-fill', threshold: 90, phrase: '学得够多了，休息一下。' },
]

export interface PetUnlocks {
  deco: string[]
  acts: string[]
}

export interface PetProgress {
  totalStars: number
  energy: number
  unlocked?: unknown
}

function knownIds(kind: PetItemKind, value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const ids = new Set<string>()
  for (const id of value) {
    if (typeof id !== 'string') continue
    if (PET_ITEMS.some((item) => item.id === id && item.kind === kind)) ids.add(id)
  }
  return PET_ITEMS.filter((item) => item.kind === kind && ids.has(item.id)).map((item) => item.id)
}

/** 只保留目录里存在的 id，并按目录顺序去重。 */
export function normalizeUnlocks(value: unknown): PetUnlocks {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return { deco: knownIds('deco', raw.deco), acts: knownIds('act', raw.acts) }
}

export function itemById(id: string | null | undefined): PetItem | undefined {
  return typeof id === 'string' ? PET_ITEMS.find((item) => item.id === id) : undefined
}

export function isUnlocked(item: PetItem, pet: PetProgress): boolean {
  const value = item.kind === 'deco' ? pet.totalStars : pet.energy
  return Number.isFinite(value) && value >= item.threshold
}

/** 已解锁集合 = 已记录的 ∪ 当前达标项（单调：解锁后不再收回）。 */
export function evaluateUnlocks(pet: PetProgress): PetUnlocks {
  const current = normalizeUnlocks(pet.unlocked)
  const deco = new Set(current.deco)
  const acts = new Set(current.acts)
  for (const item of PET_ITEMS) {
    if (!isUnlocked(item, pet)) continue
    if (item.kind === 'deco') deco.add(item.id)
    else acts.add(item.id)
  }
  return {
    deco: PET_ITEMS.filter((item) => item.kind === 'deco' && deco.has(item.id)).map((item) => item.id),
    acts: PET_ITEMS.filter((item) => item.kind === 'act' && acts.has(item.id)).map((item) => item.id),
  }
}

export function sameUnlocks(a: PetUnlocks, b: PetUnlocks): boolean {
  return a.deco.join() === b.deco.join() && a.acts.join() === b.acts.join()
}

/** 距离解锁还差多少（已解锁返回 0）；用于页面提示「还差 N 颗星 / 能量到 N」。 */
export function missingFor(item: PetItem, pet: PetProgress): number {
  const value = item.kind === 'deco' ? pet.totalStars : pet.energy
  const current = Number.isFinite(value) ? value : 0
  return Math.max(0, item.threshold - current)
}
