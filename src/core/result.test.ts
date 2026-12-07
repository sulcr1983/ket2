import { describe, expect, it } from 'vitest'
import { summarizeSession } from './result'

describe('session result summary', () => {
  it('counts completed/correct/skipped and builds weak words without skipped items', () => {
    const summary = summarizeSession(
      [
        { eid: 'e_aaaaaaaa', correct: true },
        { eid: 'e_aaaaaaab', correct: false },
        { eid: 'e_aaaaaaac', skipped: true },
        { eid: 'e_aaaaaaad', correct: true, spellingErrors: 2 },
        { eid: 'e_aaaaaaae', correct: true, hints: 1 },
        { eid: 'e_aaaaaaaf', correct: true, spellingErrors: 1, hints: 1 },
      ],
      1234.6,
    )
    expect(summary).toMatchObject({ completed: 5, correct: 4, skipped: 1, durationMs: 1235 })
    expect(summary.accuracy).toBeCloseTo(0.8)
    expect(summary.weakWords).toEqual([
      { eid: 'e_aaaaaaab', score: 2 },
      { eid: 'e_aaaaaaad', score: 2 },
      { eid: 'e_aaaaaaaf', score: 2 },
      { eid: 'e_aaaaaaae', score: 1 },
    ])
  })

  it('handles empty and invalid duration safely', () => {
    expect(summarizeSession([], Number.NaN)).toEqual({
      completed: 0,
      correct: 0,
      accuracy: 0,
      skipped: 0,
      durationMs: 0,
      weakWords: [],
    })
    expect(summarizeSession([], -10).durationMs).toBe(0)
  })
})
