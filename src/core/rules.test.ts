import { describe, expect, it } from 'vitest'
import {
  applySpellingAttempt,
  shouldRevealSpellingAnswer,
  skipWrongState,
  spellingCorrectState,
  spellingErrorState,
  type WrongBookState,
} from './rules'

describe('skip and wrong-book rules', () => {
  it('skip forces wrong book without incrementing wrongCount or changing FSRS fields', () => {
    const next = skipWrongState({ wrong: false, wrongCount: 2, wrongStreak: 1, state: 2, due: 'x' }, 1000)
    expect(next).toMatchObject({ wrong: true, wrongCount: 2, wrongStreak: 0, wrongUpdatedAt: 1000, state: 2, due: 'x' })
  })

  it('spelling errors accumulate and enter the wrong book at 5', () => {
    let state: WrongBookState = { wrong: false, wrongCount: 0, wrongStreak: 1, wrongUpdatedAt: 0 }
    for (let index = 1; index <= 4; index += 1) {
      state = spellingErrorState(state, index)
      expect(state.wrong).toBe(false)
      expect(state.wrongCount).toBe(index)
      expect(state.wrongStreak).toBe(0)
    }
    state = spellingErrorState(state, 5)
    expect(state.wrong).toBe(true)
    expect(state.wrongCount).toBe(5)
  })

  it('two correct spellings move a word out of the wrong book', () => {
    const first = spellingCorrectState({ wrong: true, wrongStreak: 0 })
    expect(first).toMatchObject({ wrong: true, wrongStreak: 1 })
    const second = spellingCorrectState(first)
    expect(second).toMatchObject({ wrong: false, wrongStreak: 0 })
    expect(spellingCorrectState({ wrong: false, wrongStreak: 4 })).toMatchObject({ wrong: false, wrongStreak: 0 })
  })

  it('reveals the answer on the 4th consecutive spelling error and resets on correct', () => {
    let state: WrongBookState = { wrong: false, wrongCount: 0 }
    let errors = 0
    for (let index = 1; index <= 4; index += 1) {
      const attempt = applySpellingAttempt(state, errors, false, index)
      state = attempt.state
      errors = attempt.sessionErrors
      expect(attempt.revealAnswer).toBe(index >= 4)
    }
    expect(shouldRevealSpellingAnswer(errors)).toBe(true)
    const correct = applySpellingAttempt(state, errors, true, 5)
    expect(correct).toMatchObject({ sessionErrors: 0, revealAnswer: false })
    expect(correct.state.wrongCount).toBe(4)
  })
})
