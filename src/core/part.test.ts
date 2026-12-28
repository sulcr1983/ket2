import { describe, expect, it } from 'vitest'
import type { WordPack } from './pack'
import { overallProgress, partGapReason, partProgress, partReviewSummary, partRoundState, partWords, pickFocusPartId } from './part'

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

describe('part progress', () => {
  it('returns words and partial progress for a part', () => {
    expect(partWords(pack, 'p1').map((word) => word.eid)).toEqual(['e_aaaaaaaa', 'e_aaaaaaab'])
    const progress = partProgress(pack, ['e_aaaaaaaa'])
    expect(progress[0]).toMatchObject({ partId: 'p1', total: 2, seen: 1, unseen: 1, ratio: 0.5, done: false })
    expect(progress[1]).toMatchObject({ partId: 'p2', total: 2, seen: 0, unseen: 2, ratio: 0, done: false })
  })

  it('explains why a part is not at 100% yet (D-202)', () => {
    expect(partGapReason({ total: 2, seen: 2 }, 0)).toBe('done')
    expect(partGapReason({ total: 2, seen: 1 }, 0)).toBe('quota')
    expect(partGapReason({ total: 2, seen: 1 }, 5)).toBe('left')
    expect(partGapReason({ total: 2, seen: 1 }, null)).toBe('left')
  })

  it('marks a part done only when all its words have been seen', () => {
    const progress = partProgress(pack, ['e_aaaaaaaa', 'e_aaaaaaab', 'e_aaaaaaac'])
    expect(progress[0]).toMatchObject({ done: true, ratio: 1 })
    expect(progress[1]).toMatchObject({ done: false, ratio: 0.5 })
  })

  it('computes overall seen progress across the pack', () => {
    expect(overallProgress(pack, ['e_aaaaaaaa', 'e_aaaaaaac'])).toEqual({ total: 4, seen: 2, ratio: 0.5 })
  })

  it('returns no parts for a pack without parts', () => {
    expect(partProgress({ ...pack, parts: undefined, words: [] }, [])).toEqual([])
  })

  it('uses part.eids and allows one word in several parts', () => {
    const eidsPack: WordPack = {
      ...pack,
      parts: [
        { partId: 'p1', name: 'Part 1', order: 1, eids: ['e_aaaaaaaa', 'e_aaaaaaab'] },
        { partId: 'p2', name: 'Part 2', order: 2, eids: ['e_aaaaaaab', 'e_aaaaaaac'] },
      ],
      words: pack.words.map(({ partId: _partId, ...word }) => word),
    }
    expect(partWords(eidsPack, 'p1').map((word) => word.eid)).toEqual(['e_aaaaaaaa', 'e_aaaaaaab'])
    expect(partWords(eidsPack, 'p2').map((word) => word.eid)).toEqual(['e_aaaaaaab', 'e_aaaaaaac'])
    const progress = partProgress(eidsPack, ['e_aaaaaaab'])
    expect(progress.map((item) => ({ partId: item.partId, seen: item.seen, total: item.total }))).toEqual([
      { partId: 'p1', seen: 1, total: 2 },
      { partId: 'p2', seen: 1, total: 2 },
    ])
  })
})

describe('part review summary / round state (D-333)', () => {
  const now = Date.parse('2026-12-27T08:00:00.000Z')

  it('aggregates due and mastered per part with the review-queue rule', () => {
    const cards = new Map<string, { state?: number | null; due?: string | number | null; stability?: number | null; seen?: number | boolean }>([
      ['e_aaaaaaaa', { state: 2, due: now - 1, seen: 1 }],
      ['e_aaaaaaab', { state: 1, due: new Date(now - 1000).toISOString(), seen: 1 }],
      ['e_aaaaaaac', { state: 2, due: now + 60_000, seen: 1 }],
      ['e_aaaaaaad', { state: 0, due: now - 1, seen: 0 }],
    ])
    expect(partReviewSummary(pack, cards, now)).toEqual({
      p1: { due: 2, mastered: 1 },
      p2: { due: 0, mastered: 1 },
    })
  })

  it('ignores invalid due values and missing cards', () => {
    const cards = new Map<string, { state?: number | null; due?: string | number | null; seen?: number | boolean }>([
      ['e_aaaaaaaa', { state: 2, due: 'not-a-date', seen: 1 }],
      ['e_aaaaaaab', { state: 2, due: Number.NaN, seen: 1 }],
    ])
    expect(partReviewSummary(pack, cards, now)).toEqual({
      p1: { due: 0, mastered: 2 },
      p2: { due: 0, mastered: 0 },
    })
  })

  it('derives round state from lastReviewedAt vs roundStartedAt', () => {
    expect(partRoundState(500, undefined)).toBe('idle')
    expect(partRoundState(500, 400)).toBe('reviewed')
    expect(partRoundState(400, 500)).toBe('pending')
    expect(partRoundState(undefined, 500)).toBe('pending')
  })

  it('picks focus: in-progress → first undone → most due → first (all 100% does not fall back to parts[0] if another has due)', () => {
    expect(pickFocusPartId([{ partId: 'p1', done: true, seen: 2, due: 0 }, { partId: 'p2', done: true, seen: 2, due: 3 }])).toBe('p2')
    expect(pickFocusPartId([{ partId: 'p1', done: false, seen: 0 }, { partId: 'p2', done: false, seen: 1 }])).toBe('p2')
    expect(pickFocusPartId([{ partId: 'p1', done: false, seen: 0 }, { partId: 'p2', done: false, seen: 0, due: 5 }])).toBe('p1')
    expect(pickFocusPartId([{ partId: 'p1', done: true, seen: 2 }, { partId: 'p2', done: true, seen: 2 }])).toBe('p1')
    expect(pickFocusPartId([])).toBeUndefined()
  })
})
