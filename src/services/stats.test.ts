import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { localDayKey } from '@/kernel/day'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { getMinimalStats } from './stats'

let name: string
let db: IDBDatabase

const noon = new Date(2026, 11, 7, 12).getTime()
const yesterday = new Date(2026, 11, 6, 12).getTime()

beforeEach(async () => {
  name = `ket2-stats-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('minimal statistics', () => {
  it('counts today reviews split by mode and rating', async () => {
    await put(db, 'reviews', { opId: 'r1', ts: noon, mode: 'new', rating: 'good' })
    await put(db, 'reviews', { opId: 'r2', ts: noon + 1, mode: 'new', rating: 'again' })
    await put(db, 'reviews', { opId: 'r3', ts: noon + 2, mode: 'review', rating: 'good' })
    await put(db, 'reviews', { opId: 'r4', ts: noon + 3, mode: 'review', rating: 'again' })
    await put(db, 'reviews', { opId: 'r5', ts: yesterday, mode: 'new', rating: 'good' })
    await put(db, 'pet', { k: 'state', dayStreak: 3 })

    const stats = await getMinimalStats(db, noon)
    expect(stats.today).toEqual({
      dayKey: localDayKey(new Date(noon)),
      newLearned: 2,
      reviewed: 2,
      correct: 2,
      total: 4,
      accuracy: 0.5,
    })
    expect(stats.dayStreak).toBe(3)
  })

  it('ignores drill/browse events and other days', async () => {
    await put(db, 'reviews', { opId: 'r1', ts: yesterday, mode: 'review', rating: 'good' })
    await put(db, 'events', { opId: 'e1', ts: noon, module: 'words', type: 'drill' })
    await put(db, 'events', { opId: 'e2', ts: noon, module: 'words', type: 'session', kind: 'browse' })

    const stats = await getMinimalStats(db, noon)
    expect(stats.today).toMatchObject({ newLearned: 0, reviewed: 0, total: 0, accuracy: null })
    expect(stats.dayStreak).toBe(0)
  })

  it('returns honest zeros on an empty database', async () => {
    const stats = await getMinimalStats(db, noon)
    expect(stats.today.total).toBe(0)
    expect(stats.today.accuracy).toBeNull()
    expect(stats.dayStreak).toBe(0)
  })
})
