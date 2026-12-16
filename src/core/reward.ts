import type { SessionKind } from './session'

/** 可结算的任务种类：背词 new / review、课文完成（D-190）、真题与口语完成（D-209）。 */
export type SettleKind = SessionKind | 'passage' | 'quiz' | 'speaking'

export interface RewardResult {
  stars: number
  energyDelta: number
}

export interface StreakResult {
  dayStreak: number
  clockRollback: boolean
}

export function canSettle(kind: SettleKind): boolean {
  return (
    kind === 'new' ||
    kind === 'review' ||
    kind === 'passage' ||
    kind === 'quiz' ||
    kind === 'speaking'
  )
}

/**
 * 课文与口语完成没有「正确率」（读完 / 说完即完成，评分不影响星级）：固定 2 星，
 * 与背词 60–79% 正确率同档；能量仍走统一数值表（D-190 / D-209）。
 */
export const COMPLETION_STARS = 2

export function rewardForCompletion(): RewardResult {
  return { stars: COMPLETION_STARS, energyDelta: energyDeltaForStars(COMPLETION_STARS) }
}

export function starsForAccuracy(accuracy: number): number {
  if (!Number.isFinite(accuracy)) return 1
  if (accuracy >= 0.8) return 3
  if (accuracy >= 0.6) return 2
  return 1
}

export function energyDeltaForStars(stars: number): number {
  if (stars >= 3) return 12
  if (stars === 2) return 6
  return -8
}

export function clampEnergy(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(100, Math.max(0, Math.round(value)))
}

export function rewardFor(completed: number, accuracy: number): RewardResult | null {
  if (!Number.isFinite(completed) || completed <= 0) return null
  const stars = starsForAccuracy(accuracy)
  return { stars, energyDelta: energyDeltaForStars(stars) }
}

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/

function dayNumber(day: string): number | null {
  const match = DAY_KEY.exec(day)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const date = Number(match[3])
  const time = Date.UTC(year, month - 1, date)
  return Number.isFinite(time) ? Math.round(time / 86_400_000) : null
}

export function nextDayStreak(
  current: number,
  lastPlayDay: string | undefined,
  today: string,
): StreakResult {
  const streak = Number.isFinite(current) ? Math.max(0, Math.floor(current)) : 0
  const todayNumber = dayNumber(today)
  const lastNumber = lastPlayDay ? dayNumber(lastPlayDay) : null
  if (todayNumber === null || lastNumber === null) {
    return { dayStreak: lastPlayDay ? streak : Math.max(1, streak), clockRollback: false }
  }
  if (today === lastPlayDay) return { dayStreak: streak, clockRollback: false }
  const diff = todayNumber - lastNumber
  if (diff < 0) return { dayStreak: streak, clockRollback: true }
  if (diff === 1) return { dayStreak: Math.max(1, streak + 1), clockRollback: false }
  return { dayStreak: 1, clockRollback: false }
}
