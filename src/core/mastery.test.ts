import { describe, expect, it } from 'vitest'
import { masteryBucket } from './mastery'

describe('mastery buckets', () => {
  it('treats missing or unseen New cards as new', () => {
    expect(masteryBucket(undefined)).toBe('new')
    expect(masteryBucket({ state: 0, seen: 0 })).toBe('new')
    expect(masteryBucket({ state: 2, seen: 1 })).toBe('mastered')
  })

  it('maps learning/relearning and applies an optional stability threshold', () => {
    expect(masteryBucket({ state: 1, seen: 2 })).toBe('learning')
    expect(masteryBucket({ state: 3, seen: 4 })).toBe('learning')
    expect(masteryBucket({ state: 2, stability: 30, seen: 3 })).toBe('mastered')
    expect(
      masteryBucket({ state: 2, stability: 10, seen: 3 }, { masteredMinStability: 21 }),
    ).toBe('learning')
    expect(
      masteryBucket({ state: 2, stability: 30, seen: 3 }, { masteredMinStability: 21 }),
    ).toBe('mastered')
  })
})
