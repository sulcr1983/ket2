import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { getPackMeta, packMetaOf, type PackRecord } from '@/services/content/read'

const poolRef = { ver: '2026.12.8.1', sha256: 'c'.repeat(64) }
const pool = {
  ver: '2026.12.8.1',
  count: 4,
  entries: [
    { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
    { eid: 'e_aaaaaaab', slug: 'banana', w: 'banana', senses: [{ sid: 's_aaab', zh: '香蕉' }] },
    { eid: 'e_aaaaaaac', slug: 'cherry', w: 'cherry', senses: [{ sid: 's_aaac', zh: '樱桃' }] },
    { eid: 'e_aaaaaaad', slug: 'durian', w: 'durian', senses: [{ sid: 's_aaad', zh: '榴莲' }] },
  ],
}
const pack = {
  packId: 'meta-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Meta Test',
  modules: ['words'],
  poolRef,
  parts: [
    { partId: 'p-one', name: 'Part One', theme: 'Fruit', order: 1 },
    { partId: 'p-two', name: 'Part Two', order: 2 },
  ],
  words: [
    { eid: 'e_aaaaaaaa', order: 1, partId: 'p-one' },
    { eid: 'e_aaaaaaab', order: 2, partId: 'p-one' },
    { eid: 'e_aaaaaaac', order: 3, partId: 'p-one' },
    { eid: 'e_aaaaaaad', order: 4, partId: 'p-two' },
  ],
}
const packManifest = {
  packId: 'meta-test',
  version: '1.0.0',
  schemaVersion: 1,
  count: 4,
  sha256: 'a'.repeat(64),
  rawBytes: 1,
  path: 'pack.json',
  poolRef,
  pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
}
const poolManifest = { ver: '2026.12.8.1', count: 4, sha256: 'c'.repeat(64), rawBytes: 1 }

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-read-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('pack meta', () => {
  it('reports word count, part count and per-part word count from the installed pack', async () => {
    await installPackData(db, { pack, packManifest, pool, poolManifest })
    const meta = await getPackMeta(db, 'meta-test')
    expect(meta).toBeDefined()
    expect(meta).toMatchObject({
      packId: 'meta-test',
      version: '1.0.0',
      name: 'Meta Test',
      status: 'installed',
      wordCount: 4,
      partCount: 2,
      unassignedWordCount: 0,
    })
    expect(meta?.parts).toEqual([
      { partId: 'p-one', name: 'Part One', theme: 'Fruit', order: 1, wordCount: 3 },
      { partId: 'p-two', name: 'Part Two', order: 2, wordCount: 1 },
    ])
    const total = meta!.parts.reduce((sum, part) => sum + part.wordCount, 0)
    expect(total + meta!.unassignedWordCount).toBe(meta!.wordCount)
  })

  it('returns undefined for a pack that is not installed', async () => {
    expect(await getPackMeta(db, 'missing-pack')).toBeUndefined()
  })

  it('handles a pack without parts by reporting zero parts and all words unassigned', () => {
    const flat: PackRecord = {
      packId: 'flat',
      version: '1.0.0',
      name: 'Flat',
      modules: ['words'],
      poolRef,
      status: 'installed',
      installedAt: 1,
      words: [
        { eid: 'e_aaaaaaaa', order: 1 },
        { eid: 'e_aaaaaaab', order: 2 },
      ],
    }
    expect(packMetaOf(flat)).toMatchObject({
      wordCount: 2,
      partCount: 0,
      parts: [],
      unassignedWordCount: 2,
    })
  })
})
