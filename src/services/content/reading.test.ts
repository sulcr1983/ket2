import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ReadingPack, ReadingPackManifest } from '@/core/pack'
import { sha256Hex } from '@/platform/http'
import { closeDatabase, count, deleteDatabase, get, openDatabase, put } from '@/platform/idb'
import { listAvailablePacks } from '@/services/content/catalog-source'
import { getPack, listPacks } from '@/services/content/catalog'
import { getPackMeta } from '@/services/content/read'
import {
  getInstalledReadingPack,
  getReadingPackMeta,
  getReadingPassage,
  installReadingPackData,
  installReadingPackFromUrl,
  listReadingPacks,
  listReadingPassages,
  readingAudioUrl,
  uninstallReadingPack,
} from './reading'

const readingPack: ReadingPack = {
  schemaVersion: 1,
  packageId: 'ket-passages-2026',
  version: '2026.12.15.1',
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
          keyWords: [{ eid: 'e_aaaaaaaa', w: 'book', review: 'pending' }],
        },
        {
          sid: 'cefr-a2-1-s1-s1',
          i: 1,
          en: 'This is a story.',
          zh: '这是一个故事。',
          audio: 'passage/cefr-a2-1-s1/1.mp3',
          keyWords: [],
        },
      ],
    },
    {
      passageId: 'cefr-a2-2-s1',
      title: 'A day at the park',
      titleSource: 'manual',
      level: 'A2',
      topic: 'reference',
      words: 60,
      audio: { status: 'none', reason: '句数 2 ≠ 音频数 3' },
      sentences: [
        { sid: 'cefr-a2-2-s1-s0', i: 0, en: 'A day at the park.', zh: '公园的一天。', audio: '', keyWords: [] },
        { sid: 'cefr-a2-2-s1-s1', i: 1, en: 'It was sunny.', zh: '天气晴朗。', audio: '', keyWords: [] },
      ],
    },
  ],
}

const readingManifest: ReadingPackManifest = {
  packId: 'ket-passages-2026',
  version: '2026.12.15.1',
  schemaVersion: 1,
  name: 'A2–B1 阅读课文',
  count: 2,
  sha256: 'd'.repeat(64),
  rawBytes: 100,
  path: 'pack.json',
}

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-reading-content-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('reading pack content service', () => {
  it('installs passages and a pack record without touching the word pool or learning settings', async () => {
    const result = await installReadingPackData(db, {
      pack: readingPack,
      packManifest: readingManifest,
      now: 1_000,
    })
    expect(result).toEqual({
      installed: true,
      duplicate: false,
      packId: 'ket-passages-2026',
      version: '2026.12.15.1',
      passages: 2,
    })
    expect(await count(db, 'readingPassages')).toBe(2)
    expect(await count(db, 'entries')).toBe(0)
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)
    expect(await get(db, 'meta', 'pool')).toBeUndefined()
    expect(await get(db, 'settings', 'learning')).toBeUndefined()

    const record = await getInstalledReadingPack(db, 'ket-passages-2026')
    expect(record).toMatchObject({
      packId: 'ket-passages-2026',
      version: '2026.12.15.1',
      name: 'A2–B1 阅读课文',
      status: 'installed',
      installedAt: 1_000,
      passageCount: 2,
      sentenceCount: 4,
      audioOkCount: 1,
      poolRef: { ver: '2026.12.11.3', sha256: 'a'.repeat(64) },
    })
    expect(await getReadingPackMeta(db, 'ket-passages-2026')).toMatchObject({
      passageCount: 2,
      sentenceCount: 4,
      audioOkCount: 1,
      poolVer: '2026.12.11.3',
    })
    expect(await listReadingPacks(db)).toHaveLength(1)

    const passages = await listReadingPassages(db, 'ket-passages-2026')
    expect(passages.map((passage) => passage.passageId)).toEqual(['cefr-a2-1-s1', 'cefr-a2-2-s1'])
    expect(passages[0]?.sentences[0]).toMatchObject({
      sid: 'cefr-a2-1-s1-s0',
      audio: 'passage/cefr-a2-1-s1/0.mp3',
    })
    expect((await getReadingPassage(db, 'cefr-a2-2-s1'))?.audio).toEqual({
      status: 'none',
      reason: '句数 2 ≠ 音频数 3',
    })
    expect(await getReadingPassage(db, 'nope')).toBeUndefined()
    expect(await listReadingPassages(db, 'other-pack')).toEqual([])
  })

  it('is idempotent for a repeated install', async () => {
    await installReadingPackData(db, { pack: readingPack, packManifest: readingManifest })
    const second = await installReadingPackData(db, { pack: readingPack, packManifest: readingManifest })
    expect(second).toMatchObject({ installed: true, duplicate: true })
    expect(await count(db, 'readingPassages')).toBe(2)
  })

  it('rejects a manifest mismatch before writing anything', async () => {
    await expect(
      installReadingPackData(db, { pack: readingPack, packManifest: { ...readingManifest, count: 3 } }),
    ).rejects.toThrow(/count mismatch/)
    expect(await count(db, 'readingPassages')).toBe(0)
    expect(await get(db, 'packs', 'ket-passages-2026')).toBeUndefined()
  })

  it('rolls back every passage if installation is interrupted', async () => {
    const result = await installReadingPackData(db, {
      pack: readingPack,
      packManifest: readingManifest,
      faultAfterPassages: true,
    })
    expect(result).toMatchObject({ installed: false, duplicate: false, aborted: true })
    expect(await count(db, 'readingPassages')).toBe(0)
    expect(await get(db, 'packs', 'ket-passages-2026')).toBeUndefined()
  })

  it('replaces the previous version, drops passages that are gone and keeps progress', async () => {
    await installReadingPackData(db, { pack: readingPack, packManifest: readingManifest })
    await put(db, 'readingProgress', {
      key: 'ket-passages-2026:cefr-a2-1-s1',
      packId: 'ket-passages-2026',
      passageId: 'cefr-a2-1-s1',
      sentenceIndex: 1,
      updatedAt: 5,
    })

    const next: ReadingPack = {
      ...readingPack,
      version: '2026.12.16.1',
      passages: [
        {
          ...readingPack.passages[0]!,
          title: 'New books this month (revised)',
          sentences: readingPack.passages[0]!.sentences.map((sentence) => ({ ...sentence })),
        },
      ],
    }
    await installReadingPackData(db, {
      pack: next,
      packManifest: { ...readingManifest, version: '2026.12.16.1', count: 1 },
    })

    expect((await getInstalledReadingPack(db, 'ket-passages-2026'))?.version).toBe('2026.12.16.1')
    expect(await count(db, 'readingPassages')).toBe(1)
    expect((await getReadingPassage(db, 'cefr-a2-1-s1'))?.title).toBe('New books this month (revised)')
    expect(await getReadingPassage(db, 'cefr-a2-2-s1')).toBeUndefined()
    expect(await get(db, 'readingProgress', 'ket-passages-2026:cefr-a2-1-s1')).toMatchObject({
      sentenceIndex: 1,
    })
  })

  it('refuses a pack id used by another module and a passage owned by another pack', async () => {
    await put(db, 'packs', { packId: 'ket-passages-2026', name: '词库', modules: ['words'], status: 'installed' })
    await expect(
      installReadingPackData(db, { pack: readingPack, packManifest: readingManifest }),
    ).rejects.toThrow('pack id is already used by another module: ket-passages-2026')
    expect(await count(db, 'readingPassages')).toBe(0)

    // 同名课文包已存在（别的版本），但有一篇课文已被另一个课文包占用
    await put(db, 'packs', {
      packId: 'ket-passages-2026',
      name: 'A2–B1 阅读课文',
      modules: ['reading'],
      status: 'installed',
      version: '2026.12.1.1',
    })
    await put(db, 'readingPassages', {
      passageId: 'cefr-a2-1-s1',
      packId: 'other-reading',
      version: '1.0.0',
      order: 1,
      passage: readingPack.passages[0],
    })
    await expect(
      installReadingPackData(db, { pack: readingPack, packManifest: readingManifest }),
    ).rejects.toThrow('reading passage belongs to another pack: cefr-a2-1-s1')
    expect(await get(db, 'readingPassages', 'cefr-a2-2-s1')).toBeUndefined()
  })

  it('keeps reading packs out of the word-side catalog', async () => {
    await installReadingPackData(db, { pack: readingPack, packManifest: readingManifest })
    expect(await listPacks(db)).toEqual([])
    expect(await getPack(db, 'ket-passages-2026')).toBeUndefined()
    expect(await getPackMeta(db, 'ket-passages-2026')).toBeUndefined()
    expect(await listAvailablePacks(db, { loadCatalog: async () => undefined })).toEqual([])
  })

  it('builds sentence audio urls under the audio root', () => {
    expect(readingAudioUrl('passage/cefr-a2-1-s1/0.mp3')).toBe('/content/audio/passage/cefr-a2-1-s1/0.mp3')
    expect(readingAudioUrl('/passage/cefr-a2-1-s1/0.mp3', '/content/audio/')).toBe(
      '/content/audio/passage/cefr-a2-1-s1/0.mp3',
    )
  })
})

describe('reading pack install from url', () => {
  const baseUrl = '/content/reading/ket-passages-2026/2026.12.15.1'
  let originalFetch: typeof fetch

  beforeEach(() => {
    originalFetch = globalThis.fetch
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('verifies bytes and sha before installing, and remembers the source url', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(readingPack))
    const manifest: ReadingPackManifest = {
      ...readingManifest,
      sha256: await sha256Hex(bytes),
      rawBytes: bytes.byteLength,
    }
    globalThis.fetch = (async (url: string) => {
      if (url.endsWith('manifest.json')) {
        return { ok: true, json: async () => manifest } as unknown as Response
      }
      return { ok: true, arrayBuffer: async () => bytes.buffer } as unknown as Response
    }) as typeof fetch

    const result = await installReadingPackFromUrl(db, { baseUrl: `${baseUrl}/` })
    expect(result).toMatchObject({ installed: true, duplicate: false, passages: 2 })
    const record = await getInstalledReadingPack(db, 'ket-passages-2026')
    expect(record?.baseUrl).toBe(baseUrl)
    expect(await count(db, 'readingPassages')).toBe(2)
  })

  it('refuses a pack whose sha or size does not match the manifest', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(readingPack))
    const serve = (manifest: ReadingPackManifest): void => {
      globalThis.fetch = (async (url: string) => {
        if (url.endsWith('manifest.json')) {
          return { ok: true, json: async () => manifest } as unknown as Response
        }
        return { ok: true, arrayBuffer: async () => bytes.buffer } as unknown as Response
      }) as typeof fetch
    }
    serve({ ...readingManifest, sha256: 'e'.repeat(64), rawBytes: bytes.byteLength })
    await expect(installReadingPackFromUrl(db, { baseUrl })).rejects.toThrow('pack sha256 mismatch')
    serve({ ...readingManifest, sha256: await sha256Hex(bytes), rawBytes: 12 })
    await expect(installReadingPackFromUrl(db, { baseUrl })).rejects.toThrow('pack rawBytes mismatch')
    expect(await count(db, 'readingPassages')).toBe(0)
  })
})

describe('reading pack uninstall (D-194)', () => {
  it('removes the pack and its passages but keeps reading progress', async () => {
    await installReadingPackData(db, { pack: readingPack, packManifest: readingManifest, now: 1_000 })
    await put(db, 'readingProgress', {
      key: 'ket-passages-2026:cefr-a2-1-s1',
      packId: 'ket-passages-2026',
      passageId: 'cefr-a2-1-s1',
      sentenceIndex: 1,
      updatedAt: 2_000,
    })

    const result = await uninstallReadingPack(db, 'ket-passages-2026')
    expect(result).toEqual({ uninstalled: true, packId: 'ket-passages-2026', passages: 2 })
    expect(await getInstalledReadingPack(db, 'ket-passages-2026')).toBeUndefined()
    expect(await count(db, 'readingPassages')).toBe(0)
    expect(await count(db, 'readingProgress')).toBe(1)
  })

  it('reports not-installed and refuses a pack that is not a reading pack', async () => {
    expect(await uninstallReadingPack(db, 'nope')).toMatchObject({
      uninstalled: false,
      reason: 'not-installed',
    })
    await put(db, 'packs', {
      packId: 'ket-core',
      name: 'KET 核心',
      modules: ['words'],
      status: 'installed',
      words: [],
    })
    expect(await uninstallReadingPack(db, 'ket-core')).toMatchObject({
      uninstalled: false,
      reason: 'not-a-reading-pack',
    })
    expect(await get(db, 'packs', 'ket-core')).toBeTruthy()
  })
})
