import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { PackManifest, PoolData, PoolManifest, WordPack } from '@/core/pack'
import { closeDatabase, count, deleteDatabase, get, openDatabase, put } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { submitReading, type SubmitReadingInput } from './reading'

const poolRef = { ver: '2026.12.5.1', sha256: 'b'.repeat(64) }
const pool = {
  ver: '2026.12.5.1',
  count: 2,
  entries: [
    { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
    { eid: 'e_aaaaaaab', slug: 'pear', w: 'pear', senses: [{ sid: 's_aaab', zh: '梨' }] },
  ],
}
const pack = {
  packId: 'reading-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Reading Test',
  modules: ['words'],
  poolRef,
  words: [
    { eid: 'e_aaaaaaaa', order: 1 },
    { eid: 'e_aaaaaaab', order: 2 },
  ],
}
const packManifest = {
  packId: 'reading-test',
  version: '1.0.0',
  schemaVersion: 1,
  count: 2,
  sha256: 'a'.repeat(64),
  rawBytes: 1,
  path: 'pack.json',
  poolRef,
  pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
}
const poolManifest = { ver: '2026.12.5.1', count: 2, sha256: 'b'.repeat(64), rawBytes: 1 }

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-reading-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, {
    pack: pack as WordPack,
    packManifest: packManifest as PackManifest,
    pool: pool as PoolData,
    poolManifest: poolManifest as PoolManifest,
  })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

function input(overrides: Partial<SubmitReadingInput> = {}): SubmitReadingInput {
  return {
    packId: 'reading-test',
    eid: 'e_aaaaaaaa',
    outcome: {
      ok: true,
      result: {
        score: 90,
        accuracy: 84,
        fluency: 94,
        completeness: 80,
        standard: 86,
        words: [{ word: 'apple', score: 90, dpMessage: 0 }],
      },
    },
    opId: 'op_read_0001',
    deviceId: 'dev-test',
    now: 1000,
    ...overrides,
  }
}

describe('reading service', () => {
  it('writes only a words/read event with the scored result', async () => {
    const result = await submitReading(db, input())

    expect(result).toMatchObject({ duplicate: false, scored: true, degraded: false, score: 90 })
    expect(await count(db, 'events')).toBe(1)
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)
    expect(await get<Record<string, unknown>>(db, 'events', 'op_read_0001')).toMatchObject({
      module: 'words',
      type: 'read',
      stage: 'reading',
      itemId: 'e_aaaaaaaa',
      score: 90,
      deviceId: 'dev-test',
      payload: {
        packId: 'reading-test',
        eid: 'e_aaaaaaaa',
        scored: true,
        accuracy: 84,
        fluency: 94,
      },
    })
  })

  it('records a degraded read without inventing a score', async () => {
    const result = await submitReading(
      db,
      input({ outcome: { ok: false, reason: '48195' }, opId: 'op_read_0002' }),
    )

    expect(result).toMatchObject({
      duplicate: false,
      scored: false,
      degraded: true,
      reason: '48195',
    })
    const event = await get<Record<string, unknown>>(db, 'events', 'op_read_0002')
    expect(event).toMatchObject({
      type: 'read',
      payload: { scored: false, reason: '48195' },
    })
    expect(event?.score).toBeUndefined()
  })

  it('is idempotent per opId', async () => {
    await submitReading(db, input())
    const again = await submitReading(db, input({ outcome: { ok: false, reason: 'offline' } }))

    expect(again).toMatchObject({ duplicate: true, scored: true })
    expect(await count(db, 'events')).toBe(1)
  })

  it('never changes existing card or FSRS fields', async () => {
    await put(db, 'cards', {
      key: 'w:reading-test:e_aaaaaaaa',
      seen: 1,
      due: 123,
      state: 2,
      reps: 4,
    })
    await submitReading(db, input())

    expect(await get<Record<string, unknown>>(db, 'cards', 'w:reading-test:e_aaaaaaaa')).toEqual({
      key: 'w:reading-test:e_aaaaaaaa',
      seen: 1,
      due: 123,
      state: 2,
      reps: 4,
    })
    expect(await count(db, 'reviews')).toBe(0)
  })
})
