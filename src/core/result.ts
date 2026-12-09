export interface AttemptFact {
  eid: string
  /** 最后一次点击是否正确（用于即时反馈/可选展示） */
  correct?: boolean
  /** 首答是否正确（不可变）；结果页正确率与薄弱词必须以它为准 */
  firstCorrect?: boolean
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

/** 首答口径：新代码用 firstCorrect；旧调用/导入数据没有该字段时回退 correct。 */
function firstAnswerCorrect(fact: AttemptFact): boolean | undefined {
  return fact.firstCorrect ?? fact.correct
}

export function summarizeSession(attempts: Iterable<AttemptFact>, durationMs: number): SessionSummary {
  const facts = [...attempts]
  const answered = facts.filter((fact) => !fact.skipped && firstAnswerCorrect(fact) !== undefined)
  const correct = answered.filter((fact) => firstAnswerCorrect(fact) === true).length
  const skipped = facts.filter((fact) => fact.skipped === true).length

  const weakWords = facts
    .filter((fact) => !fact.skipped)
    .map((fact) => ({
      eid: fact.eid,
      score:
        (firstAnswerCorrect(fact) === false ? 2 : 0) +
        Number(fact.spellingErrors ?? 0) +
        Number(fact.hints ?? 0),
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
