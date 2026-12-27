import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, count, deleteDatabase, get, openDatabase } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { submitFirstAnswer } from '@/services/learning/answer'
import { listWrongBook } from '@/services/learning/library'
import { recordListeningMatchAttempt } from '@/services/learning/listening-match'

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
  packId: 'listening-match-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Listening Match Test',
  modules: ['words'],
  poolRef,
  words: [
    { eid: 'e_aaaaaaaa', order: 1 },
    { eid: 'e_aaaaaaab', order: 2 },
  ],
}
const packManifest = {
  packId: 'listening-match-test',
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
  name = `ket2-listening-match-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, { pack, packManifest, pool, poolManifest })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

function input(overrides: Partial<Parameters<typeof recordListeningMatchAttempt>[1]> = {}) {
  return {
    packId: 'listening-match-test',
    eid: 'e_aaaaaaaa',
    correct: false,
    opId: 'op_dev_0200_aaaaaa',
    deviceId: 'dev-test',
    now: 1000,
    ...overrides,
  }
}

describe('listening-match learning service', () => {
  it('records an error on cards.wrong* + events only, without reviews or FSRS fields', async () => {
    const result = await recordListeningMatchAttempt(db, input())
    expect(result).toMatchObject({ duplicate: false, correct: false, wrongBookChanged: false })
    expect(await count(db, 'cards')).toBe(1)
    expect(await count(db, 'reviews')).toBe(0)
    expect(await count(db, 'events')).toBe(1)
    const card = await get<Record<string, unknown>>(db, 'cards', 'w:listening-match-test:e_aaaaaaaa')
    expect(card).toMatchObject({
      wrong: false,
      wrongCount: 1,
      wrongStreak: 0,
      wrongUpdatedAt: 1000,
      seen: 0,
    })
    expect(card?.state).toBeUndefined()
    expect(card?.due).toBeUndefined()
    const event = await get<Record<string, unknown>>(db, 'events', 'op_dev_0200_aaaaaa')
    expect(event).toMatchObject({
      module: 'words',
      type: 'listening-match',
      stage: 'listening-match',
      itemId: 'e_aaaaaaaa',
      correct: false,
      mode: 'game',
    })
  })

  it('is idempotent by opId', async () => {
    const first = await recordListeningMatchAttempt(db, input())
    const second = await recordListeningMatchAttempt(db, input())
    expect(first.duplicate).toBe(false)
    expect(second.duplicate).toBe(true)
    expect(await count(db, 'cards')).toBe(1)
    expect(await count(db, 'events')).toBe(1)
    const card = await get<Record<string, unknown>>(db, 'cards', 'w:listening-match-test:e_aaaaaaaa')
    expect(card?.wrongCount).toBe(1)
  })

  it('enters the wrong book at 3 errors and exits after 2 correct pairings', async () => {
    for (let index = 0; index < 2; index += 1) {
      const result = await recordListeningMatchAttempt(
        db,
        input({ opId: `op_dev_021${index}_aaaaaa`, now: 1000 + index }),
      )
      expect(result.card).toMatchObject({ wrong: false, wrongCount: index + 1 })
      expect(result.wrongBookChanged).toBe(false)
    }
    const third = await recordListeningMatchAttempt(
      db,
      input({ opId: 'op_dev_0212_aaaaaa', now: 1002 }),
    )
    expect(third.card).toMatchObject({ wrong: true, wrongCount: 3, wrongStreak: 0 })
    expect(third.wrongBookChanged).toBe(true)
    expect(await listWrongBook(db, { packId: 'listening-match-test' })).toHaveLength(1)

    const firstCorrect = await recordListeningMatchAttempt(
      db,
      input({ correct: true, opId: 'op_dev_0213_aaaaaa', now: 1003 }),
    )
    expect(firstCorrect.card).toMatchObject({ wrong: true, wrongStreak: 1, wrongCount: 3 })
    expect(firstCorrect.wrongBookChanged).toBe(false)

    const secondCorrect = await recordListeningMatchAttempt(
      db,
      input({ correct: true, opId: 'op_dev_0214_aaaaaa', now: 1004 }),
    )
    expect(secondCorrect.card).toMatchObject({ wrong: false, wrongStreak: 0, wrongCount: 3 })
    expect(secondCorrect.wrongBookChanged).toBe(true)
    expect(await listWrongBook(db, { packId: 'listening-match-test' })).toHaveLength(0)
  })

  it('does not change FSRS fields of an already answered card', async () => {
    await submitFirstAnswer(db, {
      packId: 'listening-match-test',
      eid: 'e_aaaaaaaa',
      correct: true,
      opId: 'op_dev_0220_aaaaaa',
      deviceId: 'dev-test',
      now: 3000,
    })
    const before = await get<Record<string, unknown>>(db, 'cards', 'w:listening-match-test:e_aaaaaaaa')
    const result = await recordListeningMatchAttempt(
      db,
      input({ opId: 'op_dev_0221_aaaaaa', now: 4000 }),
    )
    expect(result.duplicate).toBe(false)
    const after = await get<Record<string, unknown>>(db, 'cards', 'w:listening-match-test:e_aaaaaaaa')
    expect(after?.due).toBe(before?.due)
    expect(after?.state).toBe(before?.state)
    expect(after?.reps).toBe(before?.reps)
    expect(after).toMatchObject({ seen: 1, wrong: false, wrongCount: 1 })
    expect(await count(db, 'reviews')).toBe(1)
  })

  it('writes mode=drill for the drill entry and rejects unknown eid/pack', async () => {
    const drill = await recordListeningMatchAttempt(
      db,
      input({ mode: 'drill', opId: 'op_dev_0230_aaaaaa', now: 5000 }),
    )
    expect(drill.duplicate).toBe(false)
    const event = await get<Record<string, unknown>>(db, 'events', 'op_dev_0230_aaaaaa')
    expect(event).toMatchObject({ type: 'listening-match', mode: 'drill', correct: false })

    await expect(
      recordListeningMatchAttempt(
        db,
        input({ eid: 'e_unknown', opId: 'op_dev_0231_aaaaaa', now: 5001 }),
      ),
    ).rejects.toThrow(/not covered by pack/)
    await expect(
      recordListeningMatchAttempt(
        db,
        input({ packId: 'missing-pack', opId: 'op_dev_0232_aaaaaa', now: 5002 }),
      ),
    ).rejects.toThrow(/pack not installed/)
  })
})
