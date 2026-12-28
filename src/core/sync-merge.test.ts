import { describe, expect, it } from 'vitest'
import { FSRS_VERSION, grade } from './fsrs'
import {
  canonicalJson,
  diffSettings,
  isTerminalSession,
  mergeCard,
  mergeImmutable,
  mergePartProgress,
  mergePet,
  mergeReadingProgress,
  mergeWordDay,
  packMissingConflicts,
  replayCard,
  sortReviews,
  unionByOpId,
  type ReviewLike,
} from './sync-merge'

type Rec = Record<string, unknown>

const KEY = 'w:ket-core:e_aaaaaaaa'

function review(
  opId: string,
  ts: number,
  rating: 'good' | 'again',
  extra: Rec = {},
): ReviewLike {
  return {
    opId,
    cardKey: KEY,
    ts,
    rating,
    module: 'words',
    fsrsVersion: FSRS_VERSION,
    baseRef: 'empty',
    ...extra,
  }
}

describe('canonicalJson', () => {
  it('is stable across key order and drops undefined', () => {
    expect(canonicalJson({ b: 1, a: 2 })).toBe(canonicalJson({ a: 2, b: 1 }))
    expect(canonicalJson({ a: 1, b: undefined })).toBe('{"a":1}')
    expect(canonicalJson([1, { y: 2, x: 3 }])).toBe('[1,{"x":3,"y":2}]')
    expect(canonicalJson(new Date(0))).toBe('"1970-01-01T00:00:00.000Z"')
  })

  it('orders by code point, not locale', () => {
    expect(canonicalJson({ a: 1, B: 2 })).toBe('{"B":2,"a":1}')
  })
})

describe('unionByOpId', () => {
  const local = [{ opId: 'op_1', ts: 1, module: 'words', type: 'skip' }]

  it('inserts unknown opIds and ignores identical content', () => {
    const result = unionByOpId('event', local, [
      { opId: 'op_1', ts: 1, module: 'words', type: 'skip' },
      { opId: 'op_2', ts: 2, module: 'words', type: 'spelling' },
    ])
    expect(result.inserted.map((record) => record.opId)).toEqual(['op_2'])
    expect(result.replaced).toEqual([])
    expect(result.conflicts).toEqual([])
  })

  it('keeps the lexicographically smaller canonical JSON on same-opId conflicts', () => {
    const a = { opId: 'op_1', ts: 1, module: 'words', type: 'skip', stage: 'recognition' }
    const b = { opId: 'op_1', ts: 1, module: 'words', type: 'skip', stage: 'spelling' }
    const forward = unionByOpId('event', [a], [b])
    const backward = unionByOpId('event', [b], [a])
    expect(forward.conflicts).toHaveLength(1)
    expect(forward.conflicts[0]).toMatchObject({ kind: 'event', id: 'op_1', reason: 'opid-content' })
    // 两端都收敛到同一条（canonical 较小者 a），与哪边是本地无关。
    expect(forward.replaced).toEqual([])
    expect(backward.replaced).toEqual([a])
    expect(backward.conflicts).toHaveLength(1)
    expect(canonicalJson(backward.replaced[0])).toBe(canonicalJson(a))
  })
})

describe('sortReviews / replayCard', () => {
  it('sorts by (ts, opId) and replays deterministically regardless of input order', () => {
    const reviews = [
      review('op_c', 3000, 'again'),
      review('op_a', 1000, 'good'),
      review('op_b', 2000, 'good'),
    ]
    expect(sortReviews(reviews).map((item) => item.opId)).toEqual(['op_a', 'op_b', 'op_c'])

    const expected = grade(grade(grade(undefined, true, 1000), true, 2000), false, 3000)
    const forward = replayCard(reviews)
    const shuffled = replayCard([reviews[1], reviews[2], reviews[0]])
    expect(forward.ok && shuffled.ok).toBe(true)
    if (forward.ok && shuffled.ok) {
      expect(forward.card).toEqual(expected)
      expect(shuffled.card).toEqual(expected)
    }
  })

  it('breaks ties on equal ts by opId', () => {
    const same = [review('op_b', 1000, 'again'), review('op_a', 1000, 'good')]
    const expected = grade(grade(undefined, true, 1000), false, 1000)
    const result = replayCard(same)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.card).toEqual(expected)
  })

  it('refuses to replay on fsrs version or base ref mismatch', () => {
    expect(replayCard([review('op_a', 1, 'good', { fsrsVersion: 'other' })])).toEqual({
      ok: false,
      reason: 'fsrs-version-mismatch',
    })
    expect(
      replayCard([review('op_a', 1, 'good'), review('op_b', 2, 'good', { baseRef: 'sha256:abc' })]),
    ).toEqual({ ok: false, reason: 'base-ref-mismatch' })
    expect(replayCard([review('op_a', 1, 'good', { baseRef: 'sha256:abc' })])).toEqual({
      ok: false,
      reason: 'legacy-base-mismatch',
    })
  })
})

describe('mergeCard', () => {
  const reviews = [review('op_a', 1000, 'good')]

  it('takes FSRS fields from replay and merges business fields', () => {
    const local: Rec = {
      key: KEY,
      packId: 'ket-core',
      eid: 'e_aaaaaaaa',
      seen: 2,
      wrong: true,
      wrongCount: 3,
      wrongStreak: 0,
      wrongUpdatedAt: 500,
      fav: false,
      favUpdatedAt: 100,
      wrongSrcs: ['s1', 's2'],
      createdAt: 100,
      updatedAt: 900,
      stability: 999,
    }
    const remote: Rec = {
      key: KEY,
      packId: 'ket-core',
      eid: 'e_aaaaaaaa',
      seen: 1,
      wrong: false,
      wrongCount: 1,
      wrongStreak: 2,
      wrongUpdatedAt: 800,
      fav: true,
      favUpdatedAt: 700,
      wrongSrcs: ['s2', 's3'],
      createdAt: 200,
      updatedAt: 950,
    }

    const merged = mergeCard({ key: KEY, local, remote, reviews })
    expect(merged.replayed).toBe(true)
    expect(merged.conflicts).toEqual([])
    expect(merged.card).toMatchObject({
      key: KEY,
      packId: 'ket-core',
      eid: 'e_aaaaaaaa',
      seen: 2,
      wrongCount: 3,
      wrong: false, // wrongUpdatedAt 较新的一方（远端 800）
      wrongStreak: 2,
      wrongUpdatedAt: 800,
      fav: true,
      favUpdatedAt: 700,
      wrongSrcs: ['s1', 's2', 's3'],
      createdAt: 100,
      updatedAt: 950,
    })
    expect(merged.card.stability).toBe(grade(undefined, true, 1000).stability)
  })

  it('is symmetric: swapping local/remote yields the same card', () => {
    const a: Rec = { key: KEY, seen: 1, wrong: true, wrongCount: 1, wrongUpdatedAt: 10, updatedAt: 10, fav: false, favUpdatedAt: 1 }
    const b: Rec = { key: KEY, seen: 4, wrong: false, wrongCount: 2, wrongUpdatedAt: 20, updatedAt: 20, fav: true, favUpdatedAt: 2 }
    const forward = mergeCard({ key: KEY, local: a, remote: b, reviews })
    const backward = mergeCard({ key: KEY, local: b, remote: a, reviews })
    expect(canonicalJson(forward.card)).toBe(canonicalJson(backward.card))
  })

  it('falls back to the newer card when there are no reviews (legacy LWW)', () => {
    const local: Rec = { key: KEY, updatedAt: 100, stability: 1, reps: 1 }
    const remote: Rec = { key: KEY, updatedAt: 200, stability: 2, reps: 2 }
    const merged = mergeCard({ key: KEY, local, remote, reviews: [] })
    expect(merged.replayed).toBe(false)
    expect(merged.card.stability).toBe(2)
    expect(merged.conflicts).toEqual([])
  })

  it('reports a conflict and keeps both sides when replay is refused', () => {
    const merged = mergeCard({
      key: KEY,
      local: { key: KEY, updatedAt: 100, stability: 1 },
      remote: { key: KEY, updatedAt: 200, stability: 2 },
      reviews: [review('op_a', 1000, 'good', { fsrsVersion: 'other' })],
    })
    expect(merged.replayed).toBe(false)
    expect(merged.conflicts[0]).toMatchObject({ kind: 'card', id: KEY, reason: 'fsrs-version-mismatch' })
    expect(merged.card.stability).toBe(2)
  })

  it('creates the card from the key when only reviews exist', () => {
    const merged = mergeCard({ key: 'w:ket-core:e_bbbbbbbb:task1', reviews })
    expect(merged.card).toMatchObject({
      key: 'w:ket-core:e_bbbbbbbb:task1',
      packId: 'ket-core',
      eid: 'e_bbbbbbbb',
      task: 'task1',
      seen: 0,
    })
  })

  it('archives only without newer reviews and reports cancellation otherwise', () => {
    const archived: Rec = { key: KEY, archived: true, updatedAt: 500 }
    expect(mergeCard({ key: KEY, local: archived, remote: { key: KEY, updatedAt: 100 }, reviews: [] }).card.archived).toBe(true)
    const cancelled = mergeCard({ key: KEY, local: archived, remote: { key: KEY, updatedAt: 100 }, reviews })
    expect(cancelled.card.archived).toBe(false)
    expect(cancelled.conflicts[0]).toMatchObject({ reason: 'archived-cancelled' })
  })

  it('caps wrongSrcs at five unique ids', () => {
    const merged = mergeCard({
      key: KEY,
      local: { key: KEY, wrongSrcs: ['a', 'b', 'c'] },
      remote: { key: KEY, wrongSrcs: ['c', 'd', 'e', 'f'] },
      reviews: [],
    })
    expect(merged.card.wrongSrcs).toEqual(['a', 'b', 'c', 'd', 'e'])
  })
})

describe('mergePet', () => {
  it('replays settlement events when present', () => {
    const merged = mergePet(
      { k: 'state', energy: 5, totalStars: 1, name: '小S' },
      { k: 'state', energy: 50, totalStars: 9 },
      [
        { opId: 'op_a', ts: 1000, module: 'pet', type: 'settlement', payload: { stars: 3, energyDelta: 12, dayStreak: 1 } },
      ],
    )
    expect(merged).toMatchObject({ k: 'state', energy: 12, totalStars: 3, totalSettlements: 1, name: '小S' })
  })

  it('falls back to the newer snapshot without settlement events', () => {
    expect(
      mergePet({ k: 'state', lastSettledAt: 100 }, { k: 'state', lastSettledAt: 200 }, []),
    ).toEqual({ k: 'state', lastSettledAt: 200 })
    expect(mergePet(null, { k: 'state' }, [])).toEqual({ k: 'state' })
  })

  it('unions unlocks and keeps the newer equipped decoration (D-209)', () => {
    const local = {
      k: 'state',
      lastSettledAt: 100,
      unlocked: { deco: ['deco-star'], acts: ['act-wave'] },
      equipped: 'deco-star',
      equippedAt: 10,
    }
    const remote = {
      k: 'state',
      lastSettledAt: 200,
      unlocked: { deco: ['deco-crown'], acts: [] },
      equipped: 'deco-crown',
      equippedAt: 20,
    }
    const merged = mergePet(local, remote, [])!
    expect(merged.unlocked).toEqual({ deco: ['deco-star', 'deco-crown'], acts: ['act-wave'] })
    expect(merged).toMatchObject({ equipped: 'deco-crown', equippedAt: 20 })
    // 对称：交换参数得到同一结果
    expect(mergePet(remote, local, [])).toEqual(merged)
  })

  it('keeps unlocks when settlements are replayed and leaves legacy pets untouched', () => {
    const merged = mergePet(
      { k: 'state', unlocked: { deco: ['deco-star'], acts: [] }, equipped: 'deco-star', equippedAt: 5 },
      { k: 'state', unlocked: { deco: [], acts: ['act-cheer'] }, equipped: null, equippedAt: 9 },
      [{ opId: 'op_a', ts: 1000, module: 'pet', type: 'settlement', payload: { stars: 3, energyDelta: 12, dayStreak: 1 } }],
    )!
    expect(merged).toMatchObject({ totalStars: 3, energy: 12 })
    expect(merged.unlocked).toEqual({ deco: ['deco-star'], acts: ['act-cheer'] })
    expect(merged.equipped).toBeNull()

    // 两边都没有解锁字段：不新增字段
    expect(mergePet({ k: 'state' }, { k: 'state' }, [])).toEqual({ k: 'state' })
    // 未解锁的装扮不生效
    const invalid = mergePet(
      { k: 'state', unlocked: { deco: [], acts: [] }, equipped: 'deco-crown', equippedAt: 1 },
      null,
      [],
    )!
    expect(invalid.equipped).toBeNull()
  })
})

describe('meta merges', () => {
  it('takes the larger wordDay learned count', () => {
    expect(
      mergeWordDay({ k: 'wordDay:p:2026-12-15', learned: 3, updatedAt: 1 }, { k: 'wordDay:p:2026-12-15', learned: 7, updatedAt: 2 }),
    ).toEqual({ k: 'wordDay:p:2026-12-15', learned: 7, updatedAt: 2 })
  })

  it('merges partProgress per part and reports doneAt conflicts', () => {
    const local: Rec = {
      k: 'partProgress:ket-core',
      packId: 'ket-core',
      parts: { p1: { doneAt: 300, lastAt: 400 }, p2: { lastAt: 100 } },
      updatedAt: 400,
    }
    const remote: Rec = {
      k: 'partProgress:ket-core',
      packId: 'ket-core',
      parts: { p1: { doneAt: 200, lastAt: 500 }, p3: { lastAt: 50 } },
      updatedAt: 500,
    }
    const merged = mergePartProgress(local, remote)
    expect(merged.record.parts).toEqual({
      p1: { doneAt: 200, lastAt: 500 },
      p2: { lastAt: 100 },
      p3: { lastAt: 50 },
    })
    expect(merged.record.updatedAt).toBe(500)
    expect(merged.conflicts).toHaveLength(1)
    expect(merged.conflicts[0]).toMatchObject({ kind: 'partProgress', reason: 'part-progress' })
  })

  it('merges review-round fields (D-333) without losing them', () => {
    const merged = mergePartProgress(
      {
        k: 'partProgress:ket-core',
        packId: 'ket-core',
        roundStartedAt: 100,
        parts: { p1: { lastAt: 400, lastReviewedAt: 200, reviewCount: 1 } },
        updatedAt: 400,
      },
      {
        k: 'partProgress:ket-core',
        packId: 'ket-core',
        roundStartedAt: 300,
        parts: { p1: { lastAt: 500, lastReviewedAt: 350, reviewCount: 2 } },
        updatedAt: 500,
      },
    )
    expect(merged.record.roundStartedAt).toBe(300)
    expect((merged.record.parts as Rec).p1).toMatchObject({ lastReviewedAt: 350, reviewCount: 2 })
  })
})

describe('settings / module records', () => {
  it('reports setting differences without applying them', () => {
    const conflicts = diffSettings(
      [{ k: 'learning', wordPerDay: 15 }],
      [{ k: 'learning', wordPerDay: 30 }, { k: 'ui', lastRoute: '/home' }],
    )
    expect(conflicts.map((item) => item.id).sort()).toEqual(['learning', 'ui'])
    expect(conflicts.every((item) => item.reason === 'setting-diff')).toBe(true)
  })

  it('keeps the earliest completedAt and the newer position for reading progress', () => {
    const merged = mergeReadingProgress(
      { key: 'p:1', sentenceIndex: 3, completedAt: 500, updatedAt: 500 },
      { key: 'p:1', sentenceIndex: 9, completedAt: 200, updatedAt: 900 },
    )
    expect(merged).toMatchObject({ sentenceIndex: 9, completedAt: 200, updatedAt: 900 })
  })

  it('keeps local immutable records and reports differences', () => {
    const local = { sessionId: 'qz_1', score: 5 }
    const remote = { sessionId: 'qz_1', score: 6 }
    expect(mergeImmutable('quizResult', 'qz_1', undefined, remote)).toEqual({ record: remote })
    const conflict = mergeImmutable('quizResult', 'qz_1', local, remote)
    expect(conflict.record).toBe(local)
    expect(conflict.conflict).toMatchObject({ reason: 'result-diff' })
    expect(mergeImmutable('quizResult', 'qz_1', local, { ...local })).toEqual({ record: local })
  })

  it('lets a terminal remote session supersede a local draft', () => {
    const draft = { sessionId: 'qz_1', status: 'draft', answers: {} }
    const submitted = { sessionId: 'qz_1', status: 'submitted', answers: { q1: 1 } }
    expect(mergeImmutable('quizSession', 'qz_1', draft, submitted).record).toBe(submitted)
    expect(isTerminalSession('quizSession', draft)).toBe(false)
    expect(isTerminalSession('speakingSession', { status: 'completed' })).toBe(true)
  })

  it('reports remote packs that are not installed locally', () => {
    expect(
      packMissingConflicts([{ packId: 'ket-core' }], [{ packId: 'ket-core', version: '1' }, { packId: 'ket-1500', version: '2' }]),
    ).toEqual([
      {
        kind: 'pack',
        id: 'ket-1500',
        reason: 'pack-missing',
        detail: '远端已装 2；本机未装，不自动安装',
      },
    ])
  })
})
