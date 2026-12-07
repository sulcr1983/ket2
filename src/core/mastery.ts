export type MasteryBucket = 'new' | 'learning' | 'mastered'

export interface MasteryCardInput {
  state?: number | null
  seen?: number | boolean
  stability?: number | null
}

export interface MasteryOptions {
  masteredMinStability?: number
}

export function masteryBucket(
  card: MasteryCardInput | undefined,
  options: MasteryOptions = {},
): MasteryBucket {
  const seen = Number(card?.seen ?? 0)
  if (!card || ((card.state == null || card.state === 0) && seen === 0)) return 'new'
  if (card.state === 2) {
    const minimum = options.masteredMinStability
    if (minimum === undefined) return 'mastered'
    return Number(card.stability ?? 0) >= minimum ? 'mastered' : 'learning'
  }
  return 'learning'
}
