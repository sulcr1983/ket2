import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ReadingPack, ReadingPackManifest } from '@/core/pack'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { installReadingPackData } from './reading'
import { READING_PACK_SOURCES, listAvailableReadingPacks } from './reading-source'

/** 夹具跟着常量走：课文包发新版本时测试不会假失败。 */
const SOURCE = READING_PACK_SOURCES[0]

const readingPack: ReadingPack = {
  schemaVersion: 1,
  packageId: 'ket-passages-2026',
  version: SOURCE.version,
  title: 'A2–B1 阅读课文',
  modules: ['reading'],
  poolRef: { ver: '2026.12.11.3', sha256: 'a'.repeat(64) },
  passages: [
    {
      passageId: 'cefr-a2-1-s1',
      title: 'New books this month',
      titleSource: 'manual',
      level: 'A2',
      topic: 'reference',
      words: 77,
      audio: { status: 'ok' },
      sentences: [
        {
          sid: 'cefr-a2-1-s1-s0',
          i: 0,
          en: 'New books this month.',
          zh: '本月新书。',
          audio: 'passage/cefr-a2-1-s1/0.mp3',
          keyWords: [],
        },
      ],
    },
  ],
}

const readingManifest: ReadingPackManifest = {
  packId: 'ket-passages-2026',
  version: SOURCE.version,
  schemaVersion: 1,
  name: 'A2–B1 阅读课文',
  count: 1,
  sha256: 'd'.repeat(64),
  rawBytes: 100,
  path: 'pack.json',
}

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-reading-source-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('available reading packs', () => {
  it('lists the constant sources as available before anything is installed', async () => {
    const list = await listAvailableReadingPacks(db)
    expect(list).toHaveLength(READING_PACK_SOURCES.length)
    expect(list[0]).toMatchObject({
      packId: 'ket-passages-2026',
      state: 'available',
      baseUrl: SOURCE.baseUrl,
    })
    expect(list[0]?.installed).toBeUndefined()
  })

  it('marks an installed pack and exposes its local meta', async () => {
    await installReadingPackData(db, { pack: readingPack, packManifest: readingManifest, now: 1_000 })
    const [pack] = await listAvailableReadingPacks(db)
    expect(pack).toMatchObject({ state: 'installed', version: SOURCE.version })
    expect(pack?.installed).toMatchObject({ passageCount: 1, sentenceCount: 1, audioOkCount: 1 })
  })

  it('marks a newer source version as needing an update', async () => {
    const older: ReadingPack = { ...readingPack, version: '2026.12.1.1' }
    await installReadingPackData(db, {
      pack: older,
      packManifest: { ...readingManifest, version: '2026.12.1.1' },
      now: 1_000,
    })
    const [pack] = await listAvailableReadingPacks(db)
    expect(pack).toMatchObject({ state: 'needsUpdate', version: SOURCE.version })
    expect(pack?.installed?.version).toBe('2026.12.1.1')
  })

  it('keeps locally installed packs that are not in the constant list and ignores word packs', async () => {
    await installReadingPackData(db, {
      pack: { ...readingPack, packageId: 'ket-passages-2025', version: '2025.12.1.1' },
      packManifest: { ...readingManifest, packId: 'ket-passages-2025', version: '2025.12.1.1' },
      now: 1_000,
    })
    await put(db, 'packs', {
      packId: 'ket-core-parts',
      version: '2026.12.7.1',
      status: 'installed',
      modules: ['words'],
      words: [{ eid: 'e_aaaaaaaa' }],
    })

    const list = await listAvailableReadingPacks(db)
    expect(list.map((pack) => pack.packId)).toEqual(['ket-passages-2026', 'ket-passages-2025'])
    expect(list[1]).toMatchObject({
      state: 'installed',
      baseUrl: '/content/packs/ket-passages-2025/2025.12.1.1',
    })
    expect(list[1]?.installed).toMatchObject({ passageCount: 1 })
  })

  it('uses injected catalog sources (multi-pack) and marks them available', async () => {
    const list = await listAvailableReadingPacks(db, {
      loadSources: async () => [
        { packId: 'cat-a', version: '2026.12.1.1', name: 'A', baseUrl: '/content/packs/cat-a/2026.12.1.1' },
        { packId: 'cat-b', version: '2026.12.1.1', name: 'B', baseUrl: '/content/packs/cat-b/2026.12.1.1' },
      ],
    })
    expect(list.map((pack) => pack.packId)).toEqual(['cat-a', 'cat-b'])
    expect(list.every((pack) => pack.state === 'available')).toBe(true)
  })

  it('falls back to constant sources when the catalog loader fails', async () => {
    const list = await listAvailableReadingPacks(db, {
      loadSources: async () => {
        throw new Error('catalog unavailable')
      },
    })
    expect(list.map((pack) => pack.packId)).toEqual(READING_PACK_SOURCES.map((pack) => pack.packId))
  })
})
