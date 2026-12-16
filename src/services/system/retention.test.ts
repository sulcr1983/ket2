import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, getAll, get, openDatabase, put } from '@/platform/idb'
import { RETENTION_DAYS, retentionCutoff, runRetentionCleanup } from './retention'

let name: string
let db: IDBDatabase

const NOW = new Date(2026, 11, 16, 12).getTime()
const OLD = NOW - (RETENTION_DAYS + 10) * 24 * 60 * 60 * 1000
const RECENT = NOW - 30 * 24 * 60 * 60 * 1000

beforeEach(async () => {
  name = `ket2-retention-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('retention cleanup (spec 09 AC-T05 / D-219)', () => {
  it('deletes expired detail events while keeping summaries and current state', async () => {
    await put(db, 'events', { opId: 'old-answer', ts: OLD, module: 'quiz', type: 'answer', itemId: 'q1' })
    await put(db, 'events', { opId: 'old-start', ts: OLD, module: 'speaking', type: 'start' })
    await put(db, 'events', { opId: 'old-lookup', ts: OLD, module: 'passage', type: 'lookup' })
    await put(db, 'events', { opId: 'old-drill', ts: OLD, module: 'words', type: 'drill' })
    await put(db, 'events', { opId: 'old-submit', ts: OLD, module: 'quiz', type: 'submit', payload: { score: 8, total: 10, answered: 9 } })
    await put(db, 'events', { opId: 'old-complete', ts: OLD, module: 'passage', type: 'complete', itemId: 'p1' })
    await put(db, 'events', { opId: 'old-settle', ts: OLD, module: 'pet', type: 'settlement', payload: { kind: 'new' } })
    await put(db, 'events', { opId: 'recent-answer', ts: RECENT, module: 'quiz', type: 'answer', itemId: 'q2' })
    await put(db, 'cards', { key: 'w:ket-core:e1', state: 2, updatedAt: OLD })
    await put(db, 'reviews', { opId: 'old-review', cardKey: 'w:ket-core:e1', ts: OLD, module: 'words', rating: 'good' })

    const result = await runRetentionCleanup(db, NOW)
    expect(result.skipped).toBe(false)
    expect(result.cutoff).toBe(retentionCutoff(NOW))
    expect(result.deleted).toBe(4)

    const events = await getAll<{ opId: string }>(db, 'events')
    expect(events.map((e) => e.opId).sort()).toEqual(
      ['old-complete', 'old-settle', 'old-submit', 'recent-answer'].sort(),
    )
    expect(await getAll(db, 'cards')).toHaveLength(1)
    expect(await getAll(db, 'reviews')).toHaveLength(1)
    expect(await get<{ day?: string }>(db, 'meta', 'retention')).toMatchObject({
      day: '2026-12-16',
      deleted: 4,
    })
  })

  it('runs at most once per local day and can run again next day', async () => {
    await put(db, 'events', { opId: 'old-answer', ts: OLD, module: 'quiz', type: 'answer' })
    const first = await runRetentionCleanup(db, NOW)
    expect(first.skipped).toBe(false)
    expect(first.deleted).toBe(1)

    await put(db, 'events', { opId: 'old-answer-2', ts: OLD, module: 'quiz', type: 'answer' })
    const second = await runRetentionCleanup(db, NOW + 60_000)
    expect(second.skipped).toBe(true)
    expect(second.deleted).toBe(0)
    expect(await getAll(db, 'events')).toHaveLength(1)

    const nextDay = NOW + 24 * 60 * 60 * 1000
    const third = await runRetentionCleanup(db, nextDay)
    expect(third.skipped).toBe(false)
    expect(third.deleted).toBe(1)
    expect(await getAll(db, 'events')).toHaveLength(0)
  })
})
