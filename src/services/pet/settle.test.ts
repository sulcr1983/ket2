import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, count, deleteDatabase, get, openDatabase, put } from '@/platform/idb'
import { settleSession } from './settle'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-settle-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

function day(year: number, month: number, date: number): number {
  return new Date(year, month - 1, date, 12).getTime()
}

function input(overrides: Partial<Parameters<typeof settleSession>[1]> = {}) {
  return {
    kind: 'new' as const,
    summary: { completed: 2, accuracy: 0.8, durationMs: 1200 },
    opId: 'op_dev_settle_0001',
    deviceId: 'dev-test',
    now: day(2026, 12, 7),
    ...overrides,
  }
}

describe('pet settlement service', () => {
  it('awards 3 stars, energy and first streak in one transaction', async () => {
    const result = await settleSession(db, input())

    expect(result).toMatchObject({
      settled: true,
      enabled: true,
      stars: 3,
      energyDelta: 12,
      dayStreak: 1,
      energy: 12,
      totalStars: 3,
      totalSettlements: 1,
    })
    const pet = await get<Record<string, unknown>>(db, 'pet', 'state')
    expect(pet).toMatchObject({
      k: 'state',
      energy: 12,
      dayStreak: 1,
      lastPlayDay: '2026-12-07',
      lastSettlementOpId: 'op_dev_settle_0001',
      totalStars: 3,
      totalSettlements: 1,
    })
    const event = await get<Record<string, unknown>>(db, 'events', 'op_dev_settle_0001')
    expect(event).toMatchObject({ module: 'pet', type: 'settlement', deviceId: 'dev-test', dur: 1200 })
    expect(event?.payload).toMatchObject({
      kind: 'new',
      stars: 3,
      energyDelta: 12,
      dayStreak: 1,
      clockRollback: false,
    })
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)
  })

  it('applies 2/1 star rules and clamps energy to 0..100', async () => {
    await settleSession(db, input({ summary: { completed: 2, accuracy: 0.6 } }))
    const partial = await settleSession(
      db,
      input({ opId: 'op_dev_settle_0002', summary: { completed: 3, accuracy: 0.59 } }),
    )
    expect(partial).toMatchObject({ stars: 1, energyDelta: -8, energy: 0, dayStreak: 1 })

    await put(db, 'pet', {
      k: 'state',
      energy: 95,
      dayStreak: 1,
      lastPlayDay: '2026-12-07',
      totalStars: 2,
      totalSettlements: 2,
    })
    const capped = await settleSession(db, input({ opId: 'op_dev_settle_0003' }))
    expect(capped).toMatchObject({ stars: 3, energyDelta: 12, energy: 100 })
  })

  it('is idempotent for a repeated settlement opId', async () => {
    const first = await settleSession(db, input())
    const again = await settleSession(db, input({ now: day(2026, 12, 8) }))

    expect(first.duplicate).toBeUndefined()
    expect(again).toMatchObject({ duplicate: true, settled: true, stars: 3, energyDelta: 12 })
    expect(await count(db, 'events')).toBe(1)
    expect(await get<Record<string, unknown>>(db, 'pet', 'state')).toMatchObject({
      energy: 12,
      dayStreak: 1,
      lastPlayDay: '2026-12-07',
      totalSettlements: 1,
    })
  })

  it('advances once per day, resets after a gap and protects clock rollback', async () => {
    await settleSession(db, input({ opId: 'op_dev_settle_0101', now: day(2026, 12, 7) }))
    const sameDay = await settleSession(
      db,
      input({ opId: 'op_dev_settle_0102', now: day(2026, 12, 7) }),
    )
    expect(sameDay.dayStreak).toBe(1)

    const nextDay = await settleSession(
      db,
      input({ opId: 'op_dev_settle_0103', now: day(2026, 12, 8) }),
    )
    expect(nextDay.dayStreak).toBe(2)

    const gap = await settleSession(db, input({ opId: 'op_dev_settle_0104', now: day(2026, 12, 10) }))
    expect(gap.dayStreak).toBe(1)

    const rollback = await settleSession(
      db,
      input({ opId: 'op_dev_settle_0105', now: day(2026, 12, 9) }),
    )
    expect(rollback).toMatchObject({ dayStreak: 1, clockRollback: true })
    expect(await get<Record<string, unknown>>(db, 'pet', 'state')).toMatchObject({
      dayStreak: 1,
      lastPlayDay: '2026-12-10',
    })
  })

  it('shows rewards without writing pet when the pet switch is off', async () => {
    await put(db, 'settings', { k: 'pet', petEnabled: false })
    const result = await settleSession(db, input())

    expect(result).toMatchObject({
      settled: false,
      enabled: false,
      reason: 'disabled',
      stars: 3,
      energyDelta: 12,
    })
    expect(await count(db, 'pet')).toBe(0)
    expect(await count(db, 'events')).toBe(0)
  })

  it('does not settle drill, browse or empty sessions', async () => {
    expect((await settleSession(db, input({ kind: 'drill' }))).reason).toBe('kind')
    expect((await settleSession(db, input({ kind: 'browse' }))).reason).toBe('kind')
    expect(
      (await settleSession(db, input({ summary: { completed: 0, accuracy: 0 } }))).reason,
    ).toBe('empty')
    expect(await count(db, 'events')).toBe(0)
    expect(await count(db, 'pet')).toBe(0)
  })

  it('leaves learning records untouched and rejects a conflicting opId', async () => {
    await put(db, 'cards', { key: 'w:ket-core:e_aaaaaaaa', seen: 1, due: 123, state: 2 })
    await put(db, 'events', {
      opId: 'op_dev_conflict',
      ts: 1,
      module: 'words',
      type: 'session',
      deviceId: 'dev-test',
    })

    await expect(
      settleSession(db, input({ opId: 'op_dev_conflict' })),
    ).rejects.toThrow('opId conflict')
    expect(await get<Record<string, unknown>>(db, 'cards', 'w:ket-core:e_aaaaaaaa')).toMatchObject({
      seen: 1,
      due: 123,
      state: 2,
    })
    expect(await count(db, 'pet')).toBe(0)
  })
})
