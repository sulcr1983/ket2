import { describe, expect, it } from 'vitest'
import {
  PET_ITEMS,
  evaluateUnlocks,
  isUnlocked,
  itemById,
  missingFor,
  normalizeUnlocks,
  sameUnlocks,
} from './pet-unlocks'

describe('pet unlocks (D-209)', () => {
  it('has four decorations and four actions with distinct ids', () => {
    expect(PET_ITEMS.filter((item) => item.kind === 'deco')).toHaveLength(4)
    expect(PET_ITEMS.filter((item) => item.kind === 'act')).toHaveLength(4)
    expect(new Set(PET_ITEMS.map((item) => item.id)).size).toBe(PET_ITEMS.length)
    expect(PET_ITEMS.every((item) => item.icon.startsWith('i-ph-'))).toBe(true)
    expect(PET_ITEMS.filter((item) => item.kind === 'act').every((item) => Boolean(item.phrase))).toBe(true)
  })

  it('unlocks decorations by total stars and actions by current energy', () => {
    const none = evaluateUnlocks({ totalStars: 0, energy: 0 })
    expect(none).toEqual({ deco: [], acts: [] })

    const some = evaluateUnlocks({ totalStars: 25, energy: 50 })
    expect(some.deco).toEqual(['deco-star', 'deco-crown'])
    expect(some.acts).toEqual(['act-wave', 'act-cheer'])

    const all = evaluateUnlocks({ totalStars: 100, energy: 100 })
    expect(all.deco).toHaveLength(4)
    expect(all.acts).toHaveLength(4)
  })

  it('never takes an unlock back when energy drops', () => {
    const earned = evaluateUnlocks({ totalStars: 10, energy: 90 })
    const dropped = evaluateUnlocks({ totalStars: 10, energy: 0, unlocked: earned })
    expect(dropped).toEqual(earned)
    expect(sameUnlocks(dropped, earned)).toBe(true)
  })

  it('normalizes unknown, duplicated and wrong-kind ids', () => {
    expect(
      normalizeUnlocks({ deco: ['deco-star', 'deco-star', 'act-wave', 'nope', 7], acts: ['deco-crown'] }),
    ).toEqual({ deco: ['deco-star'], acts: [] })
    expect(normalizeUnlocks(null)).toEqual({ deco: [], acts: [] })
    expect(normalizeUnlocks({ deco: 'deco-star' })).toEqual({ deco: [], acts: [] })
  })

  it('reports thresholds and remaining distance', () => {
    const star = itemById('deco-star')!
    const wave = itemById('act-wave')!
    expect(itemById('missing')).toBeUndefined()
    expect(isUnlocked(star, { totalStars: 10, energy: 0 })).toBe(true)
    expect(isUnlocked(star, { totalStars: 9, energy: 0 })).toBe(false)
    expect(missingFor(star, { totalStars: 4, energy: 0 })).toBe(6)
    expect(missingFor(wave, { totalStars: 0, energy: 30 })).toBe(0)
    expect(missingFor(wave, { totalStars: 0, energy: 12 })).toBe(18)
  })
})
