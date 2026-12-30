import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { QuizPack, QuizPackManifest } from '@/core/pack'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { installQuizPackData } from './quiz'
import { QUIZ_PACK_SOURCES, listAvailableQuizPacks } from './quiz-source'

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

beforeEach(async () => {
  name = `ket2-quiz-source-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('available quiz packs', () => {
  it('lists the constant sources as available before anything is installed', async () => {
    const list = await listAvailableQuizPacks(db)
    expect(list).toHaveLength(QUIZ_PACK_SOURCES.length)
    expect(list[0]).toMatchObject({
      packId: 'ket-reading-2026',
      state: 'available',
      baseUrl: '/content/packs/ket-reading-2026/2026.12.24.1',
    })
    expect(list[0]?.installed).toBeUndefined()
  })

  it('marks an installed pack and exposes its local meta', async () => {
    await installQuizPackData(db, { pack: quizPack, packManifest: quizManifest, now: 1_000 })
    const [pack] = await listAvailableQuizPacks(db)
    expect(pack).toMatchObject({ state: 'installed', version: '2026.12.24.1' })
    expect(pack?.installed).toMatchObject({ questionCount: 1, partCount: 1 })
  })

  it('marks a newer source version as needing an update', async () => {
    const older: QuizPack = { ...quizPack, version: '2026.12.1.1' }
    await installQuizPackData(db, {
      pack: older,
      packManifest: { ...quizManifest, version: '2026.12.1.1' },
      now: 1_000,
    })
    const [pack] = await listAvailableQuizPacks(db)
    expect(pack).toMatchObject({ state: 'needsUpdate', version: '2026.12.24.1' })
    expect(pack?.installed?.version).toBe('2026.12.1.1')
  })

  it('keeps locally installed packs that are not in the constant list and ignores word packs', async () => {
    await installQuizPackData(db, {
      pack: { ...quizPack, bankId: 'ket-reading-2025', version: '2025.12.1.1' },
      packManifest: { ...quizManifest, packId: 'ket-reading-2025', version: '2025.12.1.1' },
      now: 1_000,
    })
    await put(db, 'packs', {
      packId: 'ket-core-parts',
      version: '2026.12.7.1',
      status: 'installed',
      modules: ['words'],
      words: [{ eid: 'e_aaaaaaaa' }],
    })

    const list = await listAvailableQuizPacks(db)
    expect(list.map((pack) => pack.packId)).toEqual([
      'ket-reading-2026',
      'a2key-2022-sample',
      'cloze-passages-a2',
      'a2-mocktest',
      'ket-reading-2025',
    ])
    expect(list[4]).toMatchObject({
      state: 'installed',
      baseUrl: '/content/packs/ket-reading-2025/2025.12.1.1',
    })
    expect(list[4]?.installed).toMatchObject({ questionCount: 1 })
  })
})

describe('quiz catalog source', () => {
  it('loads quiz packs from quiz-catalog.json when available (4 packs, highest versions)', async () => {
    vi.resetModules()
    const cat = JSON.parse(readFileSync(resolve(process.cwd(), 'public/content/quiz-catalog.json'), 'utf8'))
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => cat })))
    try {
      const mod = await import('./quiz-source')
      const sources = await mod.loadQuizPackSourcesFromPublic()
      expect(sources.map((s) => s.packId).sort()).toEqual([
        'a2-mocktest',
        'a2key-2022-sample',
        'cloze-passages-a2',
        'ket-reading-2026',
      ])
      expect(sources.every((s) => s.version === '2026.12.24.1')).toBe(true)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('falls back to constants when quiz-catalog is unavailable', async () => {
    vi.resetModules()
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('offline')
    }))
    try {
      const mod = await import('./quiz-source')
      const sources = await mod.loadQuizPackSourcesFromPublic()
      expect(sources.map((s) => s.packId)).toEqual(QUIZ_PACK_SOURCES.map((s) => s.packId))
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
