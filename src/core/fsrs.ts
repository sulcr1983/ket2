import { createEmptyCard, fsrs, Rating, State } from 'ts-fsrs'
import type { Card, Grade } from 'ts-fsrs'
import type { ISODate } from '@/kernel/types'

export { Rating, State }

export const FSRS_VERSION = 'ts-fsrs-5.4.2-fsrs6'

export interface StoredCard {
  due?: ISODate
  last_review?: ISODate
  stability?: number
  difficulty?: number
  elapsed_days?: number
  scheduled_days?: number
  reps?: number
  lapses?: number
  learning_steps?: number
  state?: number
  [key: string]: unknown
}

/** ts-fsrs 卡字段全集；同步合并按它区分 FSRS 字段与业务字段（D-201）。 */
export const CARD_KEYS = Object.keys(createEmptyCard(new Date(0)))
const CARD_DATE_KEYS = new Set(['due', 'last_review'])
const CARD_NUM_KEYS = CARD_KEYS.filter(
  (key) => !CARD_DATE_KEYS.has(key) && key !== 'state',
)
const CARD_STATES: number[] = [State.New, State.Learning, State.Review, State.Relearning]

const scheduler = fsrs({ enable_fuzz: false, learning_steps: ['1m', '1d'] })

function toDate(value: unknown): Date | null {
  if (value instanceof Date) return value
  if (typeof value === 'string' || typeof value === 'number') return new Date(value)
  return null
}

function isValidDate(value: Date | null): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime())
}

export function ratingFor(correct: boolean): Grade {
  return correct ? Rating.Good : Rating.Again
}

export function fromStored(rec: StoredCard, now: Date | number = new Date()): Card {
  const nowDate = toDate(now) ?? new Date()
  const card: Record<string, unknown> = {}

  for (const key of CARD_KEYS) {
    if (rec[key] !== undefined && rec[key] !== null) card[key] = rec[key]
  }

  const due = toDate(card.due)
  if (isValidDate(due)) card.due = due
  else {
    const lastReview = toDate(card.last_review)
    card.due = isValidDate(lastReview) ? lastReview : nowDate
  }

  if (card.last_review !== undefined) {
    const lastReview = toDate(card.last_review)
    if (isValidDate(lastReview)) card.last_review = lastReview
    else delete card.last_review
  }

  const contractOk =
    CARD_STATES.includes(card.state as number) &&
    CARD_NUM_KEYS.every((key) => Number.isFinite(card[key]))

  if (!contractOk) return createEmptyCard(nowDate)
  return card as unknown as Card
}

export function toStored(card: Card): StoredCard {
  const out: Record<string, unknown> = {}
  for (const key of CARD_KEYS) {
    if (card[key as keyof Card] !== undefined) out[key] = card[key as keyof Card]
  }

  for (const key of CARD_DATE_KEYS) {
    if (out[key] instanceof Date && Number.isNaN(out[key].getTime())) {
      throw new Error(`fsrs.toStored: ${key} is Invalid Date`)
    }
  }

  if (out.due instanceof Date) out.due = out.due.toISOString()
  if (out.last_review instanceof Date) out.last_review = out.last_review.toISOString()
  return out as StoredCard
}

export function grade(
  rec: StoredCard | undefined,
  correct: boolean,
  now: Date | number,
  sched = scheduler,
): StoredCard {
  const nowDate = toDate(now) ?? new Date()
  const card = rec ? fromStored(rec, nowDate) : createEmptyCard(nowDate)
  const next = sched.next(card, nowDate, ratingFor(correct)).card
  return toStored(next)
}
