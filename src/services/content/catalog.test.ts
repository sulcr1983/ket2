import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase } from '@/platform/idb'
import { getPackDetail, listPacks } from '@/services/content/catalog'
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
  packId: 'catalog-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Catalog Test',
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
  packId: 'catalog-test',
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

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-catalog-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, { pack, packManifest, pool, poolManifest })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('content catalog service', () => {
  it('lists installed packs with part metadata', async () => {
    await expect(listPacks(db)).resolves.toEqual([
      expect.objectContaining({ packId: 'catalog-test', status: 'installed', wordCount: 4, partCount: 2 }),
    ])
  })

  it('reads pack detail and part progress from seen cards', async () => {
    for (const [index, eid] of ['e_aaaaaaaa', 'e_aaaaaaab'].entries()) {
      await submitFirstAnswer(db, {
        packId: 'catalog-test',
        eid,
        correct: true,
        opId: `op_dev_000${index}_aaaaaa`,
        deviceId: 'dev-test',
        now: 1000 + index,
      })
    }
    const detail = await getPackDetail(db, 'catalog-test')
    expect(detail?.overall).toMatchObject({ total: 4, seen: 2, ratio: 0.5 })
    expect(detail?.parts[0]).toMatchObject({ partId: 'p1', total: 2, seen: 2, ratio: 1, done: true })
    expect(detail?.parts[1]).toMatchObject({ partId: 'p2', total: 2, seen: 0, done: false })
  })

  it('exposes partProgress meta written by session completion', async () => {
    await submitFirstAnswer(db, {
      packId: 'catalog-test',
      eid: 'e_aaaaaaaa',
      correct: true,
      opId: 'op_dev_0010_bbbbbb',
      deviceId: 'dev-test',
      now: 2000,
    })
    await submitFirstAnswer(db, {
      packId: 'catalog-test',
      eid: 'e_aaaaaaab',
      correct: true,
      opId: 'op_dev_0011_cccccc',
      deviceId: 'dev-test',
      now: 2001,
    })
    await completeSession(db, {
      packId: 'catalog-test',
      partId: 'p1',
      kind: 'new',
      summary: { completed: 2, correct: 2, accuracy: 1, skipped: 0, durationMs: 100, weakWords: [] },
      opId: 'op_dev_0012_dddddd',
      deviceId: 'dev-test',
      now: 3000,
    })
    const detail = await getPackDetail(db, 'catalog-test')
    expect(detail?.progressMeta?.parts.p1).toMatchObject({ doneAt: 3000, lastAt: 3000 })
  })
})
