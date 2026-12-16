import { describe, expect, it } from 'vitest'
import type { WordPack } from './pack'
import { overallProgress, partGapReason, partProgress, partWords } from './part'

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
