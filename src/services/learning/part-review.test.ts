import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, get, openDatabase, put } from '@/platform/idb'
import { startReviewRound } from '@/services/learning/part-review'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-part-review-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('startReviewRound (D-333)', () => {
  it('writes roundStartedAt into partProgress and preserves existing parts', async () => {
    await put(db, 'meta', {
      k: 'partProgress:p1',
      packId: 'p1',
      parts: { p1: { lastAt: 100, doneAt: 100, lastReviewedAt: 50, reviewCount: 2 } },
      updatedAt: 100,
    })
    const meta = await startReviewRound(db, 'p1', 5000)
    expect(meta.roundStartedAt).toBe(5000)
    expect(meta.updatedAt).toBe(5000)
    expect(meta.parts.p1).toMatchObject({ lastAt: 100, lastReviewedAt: 50, reviewCount: 2 })
    const stored = await get<Record<string, unknown>>(db, 'meta', 'partProgress:p1')
    expect(stored?.roundStartedAt).toBe(5000)
  })

  it('creates the record when none exists yet (does not delete any data)', async () => {
    const meta = await startReviewRound(db, 'new-pack', 7000)
    expect(meta).toMatchObject({ k: 'partProgress:new-pack', packId: 'new-pack', roundStartedAt: 7000 })
    expect(meta.parts).toEqual({})
  })

  it('rejects an empty packId', async () => {
    await expect(startReviewRound(db, '')).rejects.toThrow('packId is required')
  })
})
