export interface AttemptFact {
  eid: string
  correct?: boolean
  skipped?: boolean
  spellingErrors?: number
  hints?: number
}

export interface WeakWord {
  eid: string
  score: number
}

export interface SessionSummary {
  completed: number
  correct: number
  accuracy: number
  skipped: number
  durationMs: number
  weakWords: WeakWord[]
}

export function summarizeSession(attempts: Iterable<AttemptFact>, durationMs: number): SessionSummary {
  const facts = [...attempts]
  const answered = facts.filter((fact) => !fact.skipped && fact.correct !== undefined)
  const correct = answered.filter((fact) => fact.correct === true).length
  const skipped = facts.filter((fact) => fact.skipped === true).length

  const weakWords = facts
    .filter((fact) => !fact.skipped)
    .map((fact) => ({
      eid: fact.eid,
      score: (fact.correct === false ? 2 : 0) + Number(fact.spellingErrors ?? 0) + Number(fact.hints ?? 0),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.eid.localeCompare(b.eid))

  return {
    completed: answered.length,
    correct,
    accuracy: answered.length ? correct / answered.length : 0,
    skipped,
    durationMs: Number.isFinite(durationMs) ? Math.max(0, Math.round(durationMs)) : 0,
    weakWords,
  }
}
