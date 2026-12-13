/** D-170：儿童反复拼错 2–3 次即可在错题本看到，阈值由 5 降为 3。 */
export const WRONG_BOOK_ENTER_COUNT = 3
export const WRONG_BOOK_EXIT_STREAK = 2
export const SPELLING_REVEAL_AFTER = 4

export interface WrongBookState {
  wrong?: boolean
  wrongCount?: number
  wrongStreak?: number
  wrongUpdatedAt?: number
  [key: string]: unknown
}

export function skipWrongState(state: WrongBookState, now: number): WrongBookState {
  return {
    ...state,
    wrong: true,
    wrongStreak: 0,
    wrongUpdatedAt: now,
  }
}

export function spellingErrorState(state: WrongBookState, now: number): WrongBookState {
  const wrongCount = Number(state.wrongCount ?? 0) + 1
  return {
    ...state,
    wrong: state.wrong === true || wrongCount >= WRONG_BOOK_ENTER_COUNT,
    wrongCount,
    wrongStreak: 0,
    wrongUpdatedAt: now,
  }
}

export function spellingCorrectState(state: WrongBookState): WrongBookState {
  if (!state.wrong) return { ...state, wrongStreak: 0 }
  const wrongStreak = Number(state.wrongStreak ?? 0) + 1
  if (wrongStreak >= WRONG_BOOK_EXIT_STREAK) return { ...state, wrong: false, wrongStreak: 0 }
  return { ...state, wrongStreak }
}

export function shouldRevealSpellingAnswer(sessionErrors: number): boolean {
  return sessionErrors >= SPELLING_REVEAL_AFTER
}

export interface SpellingAttempt {
  state: WrongBookState
  sessionErrors: number
  revealAnswer: boolean
}

export function applySpellingAttempt(
  state: WrongBookState,
  sessionErrors: number,
  correct: boolean,
  now: number,
): SpellingAttempt {
  if (correct) {
    return {
      state: spellingCorrectState(state),
      sessionErrors: 0,
      revealAnswer: false,
    }
  }
  const nextErrors = Math.max(0, Math.floor(sessionErrors)) + 1
  return {
    state: spellingErrorState(state, now),
    sessionErrors: nextErrors,
    revealAnswer: shouldRevealSpellingAnswer(nextErrors),
  }
}
