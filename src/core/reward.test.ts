import { describe, expect, it } from 'vitest'
import {
  COMPLETION_STARS,
  canSettle,
  clampEnergy,
  energyDeltaForStars,
  nextDayStreak,
  rewardFor,
  rewardForCompletion,
  starsForAccuracy,
} from './reward'

describe('reward rules', () => {
  it('maps accuracy to 3/2/1 stars with D-022 thresholds', () => {
    expect(starsForAccuracy(1)).toBe(3)
    expect(starsForAccuracy(0.8)).toBe(3)
    expect(starsForAccuracy(0.7999)).toBe(2)
    expect(starsForAccuracy(0.6)).toBe(2)
    expect(starsForAccuracy(0.5999)).toBe(1)
    expect(starsForAccuracy(Number.NaN)).toBe(1)
  })

  it('maps stars to energy deltas and clamps energy to 0..100', () => {
    expect(energyDeltaForStars(3)).toBe(12)
    expect(energyDeltaForStars(2)).toBe(6)
    expect(energyDeltaForStars(1)).toBe(-8)
    expect(clampEnergy(95 + 12)).toBe(100)
    expect(clampEnergy(0 - 8)).toBe(0)
    expect(clampEnergy(55.4)).toBe(55)
    expect(clampEnergy(Number.NaN)).toBe(0)
  })

  it('settles new/review/quiz by accuracy and passage/speaking at a fixed 2 stars (D-190 / D-209)', () => {
    expect(canSettle('new')).toBe(true)
    expect(canSettle('review')).toBe(true)
    expect(canSettle('passage')).toBe(true)
    expect(canSettle('quiz')).toBe(true)
    expect(canSettle('speaking')).toBe(true)
    expect(canSettle('drill')).toBe(false)
    expect(canSettle('browse')).toBe(false)
    expect(rewardFor(0, 0.9)).toBeNull()
    expect(rewardFor(2, 0.9)).toEqual({ stars: 3, energyDelta: 12 })
    expect(rewardFor(9, 0.8)).toEqual({ stars: 3, energyDelta: 12 })
    expect(COMPLETION_STARS).toBe(2)
    expect(rewardForCompletion()).toEqual({ stars: 2, energyDelta: 6 })
  })

  it('advances streak by local day and protects against clock rollback', () => {
    expect(nextDayStreak(0, undefined, '2026-12-07')).toEqual({
      dayStreak: 1,
      clockRollback: false,
    })
    expect(nextDayStreak(3, '2026-12-07', '2026-12-07')).toEqual({
      dayStreak: 3,
      clockRollback: false,
    })
    expect(nextDayStreak(3, '2026-12-06', '2026-12-07')).toEqual({
      dayStreak: 4,
      clockRollback: false,
    })
    expect(nextDayStreak(1, '2026-12-31', '2027-01-01')).toEqual({
      dayStreak: 2,
      clockRollback: false,
    })
    expect(nextDayStreak(3, '2026-12-04', '2026-12-07')).toEqual({
      dayStreak: 1,
      clockRollback: false,
    })
    expect(nextDayStreak(3, '2026-12-08', '2026-12-07')).toEqual({
      dayStreak: 3,
      clockRollback: true,
    })
  })
})
