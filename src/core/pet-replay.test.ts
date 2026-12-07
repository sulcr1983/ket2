import { describe, expect, it } from 'vitest'
import { replayPetSettlements } from './pet-replay'

describe('pet settlement replay', () => {
  it('replays settlement events in order and clamps energy', () => {
    const replayed = replayPetSettlements([
      {
        opId: 'op_b',
        ts: 2000,
        module: 'pet',
        type: 'settlement',
        payload: { stars: 1, energyDelta: -8, dayStreak: 2 },
      },
      {
        opId: 'op_a',
        ts: 1000,
        module: 'pet',
        type: 'settlement',
        payload: { stars: 3, energyDelta: 12, dayStreak: 1 },
      },
      { opId: 'op_c', ts: 3000, module: 'words', type: 'session' },
    ])

    expect(replayed).toMatchObject({
      energy: 4,
      dayStreak: 2,
      totalStars: 4,
      totalSettlements: 2,
      lastSettlementOpId: 'op_b',
      lastSettledAt: 2000,
    })
    expect(replayed?.lastPlayDay).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('returns null when there are no settlement events', () => {
    expect(replayPetSettlements([])).toBeNull()
    expect(replayPetSettlements([{ opId: 'x', ts: 1, module: 'words', type: 'skip' }])).toBeNull()
  })
})
