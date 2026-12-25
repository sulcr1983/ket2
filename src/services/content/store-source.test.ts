import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { QuizPack, QuizPackManifest } from '@/core/pack'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { resetPackCatalogCache } from './catalog-source'
import { installQuizPackData } from './quiz'
import { listStorePacks } from './store-source'

const quizPack: QuizPack = {
  schemaVersion: 1,
  bankId: 'ket-reading-2026',
  version: '2026.12.24.1',
  title: 'KET 阅读 Part 1–5',
  level: 'A2',
  modules: ['quiz'],
  parts: [{ partId: 'p1', name: 'Part 1 · 告示与标识', type: 'mc3', count: 1 }],
  questions: [
    {
      id: 'q001',
      part: 1,
      type: 'mc3',
      text: 'Join the Chess Club!',
      options: ['A', 'B', 'C'],
      answer: 1,
    },
  ],
  media: {},
}

const quizManifest: QuizPackManifest = {
  packId: 'ket-reading-2026',
  version: '2026.12.24.1',
  schemaVersion: 1,
  name: 'KET 阅读 Part 1–5',
  count: 1,
  sha256: 'd'.repeat(64),
  rawBytes: 100,
  path: 'pack.json',
}

let name: string
let db: IDBDatabase
const originalFetch = globalThis.fetch

beforeEach(async () => {
  name = `ket2-store-source-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  // 目录接口不可用时词包降级为本地已装包，测试不依赖网络。
  globalThis.fetch = (async () => {
    throw new Error('offline')
  }) as typeof fetch
})

afterEach(async () => {
  globalThis.fetch = originalFetch
  resetPackCatalogCache()
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('store packs across modules', () => {
  it('includes word packs and the three module packs in one list', async () => {
    await put(db, 'packs', {
      packId: 'ket-core-parts',
      version: '2026.12.7.1',
      name: '必背核心词 · 多 Part',
      status: 'installed',
      modules: ['words'],
      parts: [{ partId: 'p1' }, { partId: 'p2' }],
      words: [{ eid: 'e_aaaaaaaa' }, { eid: 'e_aaaaaaab' }],
    })

    const list = await listStorePacks(db)
    const word = list.find((pack) => pack.packId === 'ket-core-parts')
    expect(word).toMatchObject({
      state: 'installed',
      count: 2,
      partCount: 2,
      desc: '2 词 · 2 Part',
    })
    expect(word?.module).toBeUndefined()

    const modules = list.filter((pack) => pack.module)
    expect(modules.map((pack) => pack.module).sort()).toEqual([
      'quiz',
      'quiz',
      'quiz',
      'quiz',
      'reading',
      'speaking',
    ])
    expect(modules.every((pack) => pack.group === 'modules')).toBe(true)
    expect(
      modules.filter((pack) => pack.module === 'quiz').map((pack) => pack.packId),
    ).toEqual(['ket-reading-2026', 'a2key-2022-sample', 'cloze-passages-a2', 'a2-mocktest'])
    expect(modules.find((pack) => pack.packId === 'ket-reading-2026')).toMatchObject({
      module: 'quiz',
      state: 'available',
      baseUrl: '/content/packs/ket-reading-2026/2026.12.24.1',
    })
    expect(modules.find((pack) => pack.module === 'reading')).toMatchObject({
      packId: 'ket-passages-2026',
      state: 'available',
    })
    expect(modules.find((pack) => pack.module === 'speaking')).toMatchObject({
      packId: 'ket-speaking-2026',
      state: 'available',
    })
  })

  it('exposes installed module stats and update state from the module sources', async () => {
    await installQuizPackData(db, { pack: quizPack, packManifest: quizManifest, now: 1_000 })
    await put(db, 'packs', {
      packId: 'ket-passages-2026',
      version: '2025.12.1.1',
      name: 'A2–B1 阅读课文',
      status: 'installed',
      modules: ['reading'],
      installedAt: 2_000,
      passageCount: 3,
      sentenceCount: 12,
      audioOkCount: 10,
      poolRef: { ver: '2026.12.11.3', sha256: 'a'.repeat(64) },
    })

    const list = await listStorePacks(db)
    expect(list.find((pack) => pack.module === 'quiz')).toMatchObject({
      state: 'installed',
      desc: '1 题 · 1 个 Part',
      installedAt: 1_000,
    })
    expect(list.find((pack) => pack.module === 'reading')).toMatchObject({
      state: 'needsUpdate',
      desc: '3 篇 · 12 句',
      installedAt: 2_000,
    })
  })
})
