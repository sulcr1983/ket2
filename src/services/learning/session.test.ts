import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, count, deleteDatabase, get, openDatabase } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { submitFirstAnswer } from '@/services/learning/answer'
import { completeSession } from '@/services/learning/session'

const poolRef = { ver: '2026.12.5.1', sha256: 'b'.repeat(64) }
const pool = {
  ver: '2026.12.5.1',
  count: 4,
  entries: [
    { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
    { eid: 'e_aaaaaaab', slug: 'book', w: 'book', senses: [{ sid: 's_aaab', zh: '书' }] },
    { eid: 'e_aaaaaaac', slug: 'cat', w: 'cat', senses: [{ sid: 's_aaac', zh: '猫' }] },
    { eid: 'e_aaaaaaad', slug: 'dog', w: 'dog', senses: [{ sid: 's_aaad', zh: '狗' }] },
  ],
}
const pack = {
  packId: 'parts-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Parts Test',
  modules: ['words'],
  poolRef,
  parts: [
    { partId: 'p1', name: 'Part 1', order: 1 },
    { partId: 'p2', name: 'Part 2', order: 2 },
  ],
  words: [
    { eid: 'e_aaaaaaaa', order: 1, partId: 'p1' },
    { eid: 'e_aaaaaaab', order: 2, partId: 'p1' },
    { eid: 'e_aaaaaaac', order: 3, partId: 'p2' },
    { eid: 'e_aaaaaaad', order: 4, partId: 'p2' },
  ],
}
const packManifest = {
  packId: 'parts-test',
  version: '1.0.0',
  schemaVersion: 1,
  count: 4,
  sha256: 'a'.repeat(64),
  rawBytes: 1,
  path: 'pack.json',
  poolRef,
  pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
}
const poolManifest = { ver: '2026.12.5.1', count: 4, sha256: 'b'.repeat(64), rawBytes: 1 }

const summary = {
  completed: 2,
  correct: 2,
  accuracy: 1,
  skipped: 0,
  durationMs: 1234,
  weakWords: [],
}

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-session-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, { pack, packManifest, pool, poolManifest })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

async function learnPart1() {
  for (const [index, eid] of ['e_aaaaaaaa', 'e_aaaaaaab'].entries()) {
    await submitFirstAnswer(db, {
      packId: 'parts-test',
      eid,
      correct: true,
      opId: `op_dev_000${index}_aaaaaa`,
      deviceId: 'dev-test',
      now: 1000 + index,
    })
  }
}

describe('complete session service', () => {
  it('writes a session event and marks the part done when all words were seen', async () => {
    const installed = await get<Record<string, unknown>>(db, 'packs', 'parts-test')
    expect(installed).toMatchObject({ schemaVersion: 1 })
    expect(installed?.parts).toHaveLength(2)

    await learnPart1()
    const result = await completeSession(db, {
      packId: 'parts-test',
      partId: 'p1',
      kind: 'new',
      summary,
      opId: 'op_dev_0010_bbbbbb',
      deviceId: 'dev-test',
      now: 5000,
    })
    expect(result).toMatchObject({ duplicate: false, partCompleted: true })
    expect(await count(db, 'events')).toBe(1)
    const event = await get<Record<string, unknown>>(db, 'events', 'op_dev_0010_bbbbbb')
    expect(event).toMatchObject({ module: 'words', type: 'session', kind: 'new', itemId: 'p1', dur: 1234 })
    expect(event?.payload).toMatchObject({ partId: 'p1', completed: 2, correct: 2, partCompleted: true })

    const progress = await get<Record<string, unknown>>(db, 'meta', 'partProgress:parts-test')
    const parts = progress?.parts as Record<string, { doneAt?: number; lastAt: number }>
    expect(parts.p1).toMatchObject({ doneAt: 5000, lastAt: 5000 })
    expect(parts.p2).toBeUndefined()
  })

  it('records lastAt but not doneAt for an incomplete part, and stays idempotent', async () => {
    const result = await completeSession(db, {
      packId: 'parts-test',
      partId: 'p2',
      kind: 'new',
      summary,
      opId: 'op_dev_0011_cccccc',
      deviceId: 'dev-test',
      now: 6000,
    })
    expect(result).toMatchObject({ duplicate: false, partCompleted: false })

    const duplicate = await completeSession(db, {
      packId: 'parts-test',
      partId: 'p2',
      kind: 'new',
      summary,
      opId: 'op_dev_0011_cccccc',
      deviceId: 'dev-test',
      now: 7000,
    })
    expect(duplicate.duplicate).toBe(true)
    expect(await count(db, 'events')).toBe(1)

    const progress = await get<Record<string, unknown>>(db, 'meta', 'partProgress:parts-test')
    const parts = progress?.parts as Record<string, { doneAt?: number; lastAt: number }>
    expect(parts.p2).toEqual({ lastAt: 6000 })
  })

  it('records lastReviewedAt/reviewCount for part-scoped review and drill sessions (D-333)', async () => {
    await completeSession(db, {
      packId: 'parts-test',
      partId: 'p1',
      kind: 'review',
      summary,
      opId: 'op_dev_0012_dddddd',
      deviceId: 'dev-test',
      now: 8000,
    })
    let progress = await get<Record<string, unknown>>(db, 'meta', 'partProgress:parts-test')
    let parts = progress?.parts as Record<string, { lastReviewedAt?: number; reviewCount?: number; doneAt?: number }>
    expect(parts.p1.lastReviewedAt).toBe(8000)
    expect(parts.p1.reviewCount).toBe(1)
    expect(parts.p1.doneAt).toBeUndefined()

    await completeSession(db, {
      packId: 'parts-test',
      partId: 'p1',
      kind: 'drill',
      summary,
      opId: 'op_dev_0013_eeeeee',
      deviceId: 'dev-test',
      now: 9000,
    })
    progress = await get<Record<string, unknown>>(db, 'meta', 'partProgress:parts-test')
    parts = progress?.parts as Record<string, { lastReviewedAt?: number; reviewCount?: number }>
    expect(parts.p1.lastReviewedAt).toBe(9000)
    expect(parts.p1.reviewCount).toBe(2)
    // review / drill 均不写 reviews（零 FSRS）
    expect(await count(db, 'reviews')).toBe(0)
  })
})
