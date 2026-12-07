import { get, getAll } from '@/platform/idb'
import { localDayKey } from '@/kernel/day'

export interface TodayStats {
  dayKey: string
  newLearned: number
  reviewed: number
  correct: number
  total: number
  accuracy: number | null
}

export interface MinimalStats {
  today: TodayStats
  dayStreak: number
}

interface ReviewRecord {
  ts?: number
  mode?: string
  rating?: string
}

function dayStart(now: number): number {
  const date = new Date(now)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export async function getMinimalStats(db: IDBDatabase, now = Date.now()): Promise<MinimalStats> {
  const start = dayStart(now)
  const end = start + 86_400_000
  const reviews = await getAll<ReviewRecord>(
    db,
    'reviews',
    IDBKeyRange.bound(start, end),
    'ts',
  )

  let newLearned = 0
  let reviewed = 0
  let correct = 0
  for (const review of reviews) {
    if (review.mode === 'review') reviewed += 1
    else newLearned += 1
    if (review.rating === 'good') correct += 1
  }
  const total = newLearned + reviewed
  const pet = await get<{ dayStreak?: number }>(db, 'pet', 'state')

  return {
    today: {
      dayKey: localDayKey(new Date(now)),
      newLearned,
      reviewed,
      correct,
      total,
      accuracy: total > 0 ? correct / total : null,
    },
    dayStreak: Math.max(0, Number(pet?.dayStreak ?? 0)),
  }
}
