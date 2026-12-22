import { describe, expect, it } from 'vitest'
import type { WordPack } from './pack'
import {
  buildBrowseQueue,
  buildDrillQueue,
  buildNewQueue,
  buildReviewQueue,
  cardKeyFor,
  isNewWord,
  isScoringKind,
  isSettlingKind,
  type SessionCard,
} from './session'

const pack: WordPack = {
  packId: 'demo-pack',
  version: '1.0.0',
  name: 'Demo',
  modules: ['words'],
  poolRef: { ver: '2026.12.5.1', sha256: 'a'.repeat(64) },
  parts: [
    { partId: 'p1', name: 'Part 1', order: 1 },
    { partId: 'p2', name: 'Part 2', order: 2 },
  ],
  words: [
    { eid: 'e_aaaaaaaa', order: 1, partId: 'p1' },
    { eid: 'e_aaaaaaab', order: 2, partId: 'p1' },
    { eid: 'e_aaaaaaac', order: 3, partId: 'p2' },
    { eid: 'e_aaaaaaad', order: 4, partId: 'p2' },
  ],
}

function card(eid: string, overrides: Partial<SessionCard> = {}): SessionCard {
  return { key: `w:demo-pack:${eid}`, packId: 'demo-pack', ...overrides }
}

describe('session queues', () => {
  it('builds a new-word queue in a deterministic shuffled order (not pack order) and respects quota', () => {
    const q = buildNewQueue(pack, [], { quota: 2 }).map((word) => word.eid)
    const again = buildNewQueue(pack, [], { quota: 2 }).map((word) => word.eid)
    const allNew = ['e_aaaaaaaa', 'e_aaaaaaab', 'e_aaaaaaac', 'e_aaaaaaad']
    expect(q).toHaveLength(2)
    expect(q).toEqual(again) // 确定性：同包每次顺序一致，可中断续学
    expect(q.every((eid) => allNew.includes(eid))).toBe(true) // 只取新词
    expect(q).not.toEqual(['e_aaaaaaaa', 'e_aaaaaaab']) // 不再是 a→z 的 pack 原序
  })

  it('excludes seen/review cards and filters by part (shuffled, stable set)', () => {
    const cards = [
      card('e_aaaaaaaa', { state: 0, seen: 1 }),
      card('e_aaaaaaab', { state: 0, seen: 0 }),
      card('e_aaaaaaac', { state: 2, seen: 1 }),
    ]
    const q = buildNewQueue(pack, cards, { quota: 10 }).map((word) => word.eid)
    expect([...q].sort()).toEqual(['e_aaaaaaab', 'e_aaaaaaad']) // 新词集合不变
    expect(q).not.toEqual(['e_aaaaaaab', 'e_aaaaaaad']) // 乱序后非原顺序
    const p2 = buildNewQueue(pack, cards, { quota: 10, partId: 'p2' }).map((word) => word.eid)
    expect(p2).toEqual(['e_aaaaaaad']) // 单元素 part 不受乱序影响
  })

  it('builds a due review queue with stable sort, limit and more count', () => {
    const cards = [
      card('e_aaaaaaaa', { state: 2, due: '2026-12-06T00:00:01.000Z' }),
      card('e_aaaaaaab', { state: 2, due: '2026-12-06T00:00:00.000Z' }),
      card('e_aaaaaaac', { state: 0, due: '2026-12-06T00:00:00.000Z' }),
      card('e_aaaaaaad', { state: 2, due: '2026-12-07T00:00:00.000Z' }),
      { key: 'w:other-pack:e_aaaaaaae', packId: 'other-pack', state: 2, due: '2026-12-06T00:00:00.000Z' },
    ]
    const result = buildReviewQueue(pack, cards, { now: Date.parse('2026-12-06T12:00:00.000Z'), limit: 1 })
    expect(result.queue.map((item) => item.key)).toEqual(['w:demo-pack:e_aaaaaaab'])
    expect(result.more).toBe(1)
  })

  it('builds drill/browse queues and separates scoring kinds', () => {
    expect(buildDrillQueue(pack, ['e_aaaaaaac', 'e_aaaaaaaa']).map((word) => word.eid)).toEqual([
      'e_aaaaaaaa',
      'e_aaaaaaac',
    ])
    expect(buildBrowseQueue(pack)).toHaveLength(4)
    expect(isScoringKind('new')).toBe(true)
    expect(isScoringKind('review')).toBe(true)
    expect(isScoringKind('drill')).toBe(false)
    expect(isScoringKind('browse')).toBe(false)
    expect(isSettlingKind('drill')).toBe(false)
    expect(isNewWord(undefined)).toBe(true)
    expect(isNewWord(card('e_aaaaaaaa', { state: 0, seen: 0 }))).toBe(true)
    expect(isNewWord(card('e_aaaaaaaa', { state: 0, seen: 1 }))).toBe(false)
    expect(cardKeyFor('demo-pack', { eid: 'e_aaaaaaaa', task: 'daily' })).toBe(
      'w:demo-pack:e_aaaaaaaa:daily',
    )
  })
})
