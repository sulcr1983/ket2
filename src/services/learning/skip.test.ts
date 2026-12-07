import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, count, deleteDatabase, get, openDatabase } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { submitFirstAnswer } from '@/services/learning/answer'
import { skipWord } from '@/services/learning/skip'

const poolRef = { ver: '2026.12.5.1', sha256: 'b'.repeat(64) }
const pool = {
  ver: '2026.12.5.1',
  count: 2,
  entries: [
    { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
    { eid: 'e_aaaaaaab', slug: 'book', w: 'book', senses: [{ sid: 's_aaab', zh: '书' }] },
  ],
}
const pack = {
  packId: 'skip-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Skip Test',
  modules: ['words'],
  poolRef,
  words: [
    { eid: 'e_aaaaaaaa', order: 1 },
    { eid: 'e_aaaaaaab', order: 2 },
  ],
}
const packManifest = {
  packId: 'skip-test',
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
  name = `ket2-skip-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, { pack, packManifest, pool, poolManifest })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('skip word service', () => {
  it('writes a wrong-book card and a skip event without a review', async () => {
    const result = await skipWord(db, {
      packId: 'skip-test',
      eid: 'e_aaaaaaaa',
      stage: 'recognition',
      opId: 'op_dev_0001_aaaaaa',
      deviceId: 'dev-test',
      now: 1000,
    })
    expect(result.duplicate).toBe(false)
    expect(await count(db, 'cards')).toBe(1)
    expect(await count(db, 'reviews')).toBe(0)
    expect(await count(db, 'events')).toBe(1)
    const card = await get<Record<string, unknown>>(db, 'cards', 'w:skip-test:e_aaaaaaaa')
    expect(card).toMatchObject({ wrong: true, wrongCount: 0, wrongStreak: 0, seen: 0, wrongUpdatedAt: 1000 })
    expect(card?.state).toBeUndefined()
    const event = await get<Record<string, unknown>>(db, 'events', 'op_dev_0001_aaaaaa')
    expect(event).toMatchObject({ module: 'words', type: 'skip', stage: 'recognition', itemId: 'e_aaaaaaaa' })
  })

  it('is idempotent by opId', async () => {
    const input = {
      packId: 'skip-test',
      eid: 'e_aaaaaaaa',
      stage: 'spelling' as const,
      opId: 'op_dev_0002_bbbbbb',
      deviceId: 'dev-test',
      now: 2000,
    }
    const first = await skipWord(db, input)
    const second = await skipWord(db, input)
    expect(first.duplicate).toBe(false)
    expect(second.duplicate).toBe(true)
    expect(await count(db, 'cards')).toBe(1)
    expect(await count(db, 'events')).toBe(1)
  })

  it('does not change FSRS fields when skipping an already answered card', async () => {
    await submitFirstAnswer(db, {
      packId: 'skip-test',
      eid: 'e_aaaaaaaa',
      correct: true,
      opId: 'op_dev_0003_cccccc',
      deviceId: 'dev-test',
      now: 3000,
    })
    const before = await get<Record<string, unknown>>(db, 'cards', 'w:skip-test:e_aaaaaaaa')
    const result = await skipWord(db, {
      packId: 'skip-test',
      eid: 'e_aaaaaaaa',
      stage: 'spelling',
      opId: 'op_dev_0004_dddddd',
      deviceId: 'dev-test',
      now: 4000,
    })
    expect(result.duplicate).toBe(false)
    const after = await get<Record<string, unknown>>(db, 'cards', 'w:skip-test:e_aaaaaaaa')
    expect(after?.due).toBe(before?.due)
    expect(after?.state).toBe(before?.state)
    expect(after?.reps).toBe(before?.reps)
    expect(after).toMatchObject({ seen: 1, wrong: true, wrongCount: 0 })
    expect(await count(db, 'reviews')).toBe(1)
  })
})
