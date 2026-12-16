import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { sha256Hex } from '@/platform/http'
import { closeDatabase, count, deleteDatabase, get, openDatabase, put } from '@/platform/idb'
import { listAvailablePacks } from '@/services/content/catalog-source'
import { getPack, listPacks } from '@/services/content/catalog'
import { getPackMeta } from '@/services/content/read'
import type { QuizPack, QuizPackManifest } from '@/core/pack'
import {
  getInstalledQuizPack,
  getQuizPackMeta,
  getQuizQuestions,
  installQuizPackData,
  installQuizPackFromUrl,
  listQuizPacks,
  quizMediaUrl,
  quizQuestionKey,
  uninstallQuizPack,
} from './quiz'

const quizPack: QuizPack = {
  schemaVersion: 1,
  bankId: 'ket-reading-2026',
  version: '2026.12.14.1',
  title: 'KET 阅读 Part 1–5',
  level: 'A2',
  modules: ['quiz'],
  parts: [
    { partId: 'p1', name: 'Part 1 · 告示与标识', type: 'mc3', count: 1 },
    { partId: 'p2', name: 'Part 2 · 匹配', type: 'set-stem', count: 2 },
    { partId: 'p5', name: 'Part 5 · 完形填空', type: 'cloze', count: 1 },
  ],
  questions: [
    {
      id: 'q001',
      part: 1,
      type: 'mc3',
      text: 'Join the Chess Club!',
      options: ['A', 'B', 'C'],
      answer: 1,
      image: 'chess',
      vocab: [{ w: 'club' }],
    },
    {
      id: 'r2s1',
      part: 2,
      type: 'set-stem',
      blocks: [
        { label: 'A', text: 'Tickets cost £6.' },
        { label: 'B', text: 'It is free.' },
      ],
    },
    {
      id: 'r2s1q1',
      part: 2,
      type: 'mc3',
      setId: 'r2s1',
      subLabel: '1',
      prompt: "Children don't have to pay.",
      options: ['Text A', 'Text B'],
      answer: 1,
    },
    {
      id: 'r5s1',
      part: 5,
      type: 'cloze',
      text: 'We travelled [[1]] bus.',
      gaps: [{ n: 1, answer: 'by', accept: ['by'] }],
    },
  ],
  media: { img_chess: 'media/img_chess.png' },
}

const quizManifest: QuizPackManifest = {
  packId: 'ket-reading-2026',
  version: '2026.12.14.1',
  schemaVersion: 1,
  name: 'KET 阅读 Part 1–5',
  count: 4,
  sha256: 'd'.repeat(64),
  rawBytes: 100,
  path: 'pack.json',
}

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-quiz-content-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('quiz pack content service', () => {
  it('installs questions and a pack record without touching the word pool or learning settings', async () => {
    const result = await installQuizPackData(db, { pack: quizPack, packManifest: quizManifest, now: 1_000 })
    expect(result).toEqual({
      installed: true,
      duplicate: false,
      packId: 'ket-reading-2026',
      version: '2026.12.14.1',
      questions: 4,
    })
    expect(await count(db, 'quizQuestions')).toBe(4)
    expect(await count(db, 'entries')).toBe(0)
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)
    expect(await get(db, 'meta', 'pool')).toBeUndefined()
    expect(await get(db, 'settings', 'learning')).toBeUndefined()

    const record = await getInstalledQuizPack(db, 'ket-reading-2026')
    expect(record).toMatchObject({
      packId: 'ket-reading-2026',
      version: '2026.12.14.1',
      name: 'KET 阅读 Part 1–5',
      level: 'A2',
      status: 'installed',
      installedAt: 1_000,
      questionCount: 3,
    })
    expect(record?.parts.map((part) => [part.partId, part.count, part.questionCount])).toEqual([
      ['p1', 1, 1],
      ['p2', 2, 1],
      ['p5', 1, 1],
    ])
    expect(await getQuizPackMeta(db, 'ket-reading-2026')).toMatchObject({
      questionCount: 3,
      partCount: 3,
      imageCount: 1,
    })
    expect(await listQuizPacks(db)).toHaveLength(1)
  })

  it('is idempotent for a repeated install', async () => {
    await installQuizPackData(db, { pack: quizPack, packManifest: quizManifest })
    const second = await installQuizPackData(db, { pack: quizPack, packManifest: quizManifest })
    expect(second).toMatchObject({ installed: true, duplicate: true })
    expect(await count(db, 'quizQuestions')).toBe(4)
  })

  it('rejects a manifest mismatch before writing anything', async () => {
    await expect(
      installQuizPackData(db, { pack: quizPack, packManifest: { ...quizManifest, count: 5 } }),
    ).rejects.toThrow(/count mismatch/)
    expect(await count(db, 'quizQuestions')).toBe(0)
    expect(await get(db, 'packs', 'ket-reading-2026')).toBeUndefined()
  })

  it('rolls back every question if installation is interrupted', async () => {
    const result = await installQuizPackData(db, {
      pack: quizPack,
      packManifest: quizManifest,
      faultAfterQuestions: true,
    })
    expect(result).toMatchObject({ installed: false, duplicate: false, aborted: true })
    expect(await count(db, 'quizQuestions')).toBe(0)
    expect(await get(db, 'packs', 'ket-reading-2026')).toBeUndefined()
  })

  it('keeps the previous version questions when a newer version is installed (AC-Q05)', async () => {
    await installQuizPackData(db, { pack: quizPack, packManifest: quizManifest })
    const next: QuizPack = {
      ...quizPack,
      version: '2026.12.15.1',
      questions: quizPack.questions.map((question) =>
        question.id === 'q001' ? { ...question, text: 'Join the Drama Club!' } : question,
      ),
    }
    await installQuizPackData(db, {
      pack: next,
      packManifest: { ...quizManifest, version: '2026.12.15.1' },
    })

    expect((await getInstalledQuizPack(db, 'ket-reading-2026'))?.version).toBe('2026.12.15.1')
    const old = await getQuizQuestions(db, { packId: 'ket-reading-2026', version: '2026.12.14.1' })
    const fresh = await getQuizQuestions(db, { packId: 'ket-reading-2026', version: '2026.12.15.1' })
    expect(old.map((question) => question.id)).toEqual(['q001', 'r2s1', 'r2s1q1', 'r5s1'])
    expect(old[0]?.text).toBe('Join the Chess Club!')
    expect(fresh[0]?.text).toBe('Join the Drama Club!')
  })

  it('loads requested questions together with the text blocks they reference', async () => {
    await installQuizPackData(db, { pack: quizPack, packManifest: quizManifest })
    const selected = await getQuizQuestions(db, {
      packId: 'ket-reading-2026',
      version: '2026.12.14.1',
      qids: ['r5s1', 'r2s1q1', 'gone'],
    })
    expect(selected.map((question) => question.id)).toEqual(['r5s1', 'r2s1q1', 'r2s1'])
    expect(selected[2]?.blocks).toHaveLength(2)
    expect(await getQuizQuestions(db, { packId: 'ket-reading-2026', version: '9.9.9' })).toEqual([])
  })

  it('keeps quiz packs out of the word-side catalog', async () => {
    await installQuizPackData(db, { pack: quizPack, packManifest: quizManifest })
    expect(await listPacks(db)).toEqual([])
    expect(await getPack(db, 'ket-reading-2026')).toBeUndefined()
    expect(await getPackMeta(db, 'ket-reading-2026')).toBeUndefined()
    expect(await listAvailablePacks(db, { loadCatalog: async () => undefined })).toEqual([])
  })

  it('builds keys and media urls that stay inside the pack', () => {
    expect(quizQuestionKey('ket-reading-2026', '2026.12.14.1', 'q001')).toBe('ket-reading-2026@2026.12.14.1:q001')
    expect(quizMediaUrl('/content/packs/ket-reading-2026/2026.12.14.1/', 'media/img_chess.png')).toBe(
      '/content/packs/ket-reading-2026/2026.12.14.1/media/img_chess.png',
    )
  })
})

describe('quiz pack install from url', () => {
  const baseUrl = '/content/quiz/ket-reading-2026/2026.12.14.1'

  function serve(pack: QuizPack, overrides: Partial<QuizPackManifest> = {}): void {
    const bytes = new TextEncoder().encode(JSON.stringify(pack))
    const manifest: QuizPackManifest = {
      ...quizManifest,
      sha256: 'e'.repeat(64),
      rawBytes: bytes.byteLength,
      ...overrides,
    }
    globalThis.fetch = (async (url: string) => {
      if (url.endsWith('manifest.json')) {
        return { ok: true, json: async () => manifest } as unknown as Response
      }
      if (url === `${baseUrl}/${manifest.path}`) {
        return { ok: true, arrayBuffer: async () => bytes.buffer } as unknown as Response
      }
      return { ok: false, status: 404 } as unknown as Response
    }) as typeof fetch
  }

  let originalFetch: typeof fetch

  beforeEach(() => {
    originalFetch = globalThis.fetch
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('verifies bytes and sha before installing, and remembers the source url', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(quizPack))
    const manifest: QuizPackManifest = {
      ...quizManifest,
      sha256: await sha256Hex(bytes),
      rawBytes: bytes.byteLength,
    }
    globalThis.fetch = (async (url: string) => {
      if (url.endsWith('manifest.json')) {
        return { ok: true, json: async () => manifest } as unknown as Response
      }
      return { ok: true, arrayBuffer: async () => bytes.buffer } as unknown as Response
    }) as typeof fetch

    const result = await installQuizPackFromUrl(db, { baseUrl: `${baseUrl}/` })
    expect(result).toMatchObject({ installed: true, duplicate: false, questions: 4 })
    const record = await getInstalledQuizPack(db, 'ket-reading-2026')
    expect(record?.baseUrl).toBe(baseUrl)
    expect(await count(db, 'quizQuestions')).toBe(4)
  })

  it('refuses a pack whose sha or size does not match the manifest', async () => {
    serve(quizPack)
    await expect(installQuizPackFromUrl(db, { baseUrl })).rejects.toThrow('pack sha256 mismatch')
    serve(quizPack, { rawBytes: 12 })
    await expect(installQuizPackFromUrl(db, { baseUrl })).rejects.toThrow('pack rawBytes mismatch')
    expect(await count(db, 'quizQuestions')).toBe(0)
  })
})

describe('shipped quiz pack', () => {
  it('installs the published KET reading pack', async () => {    const root = fileURLToPath(new URL('../../../', import.meta.url))
    const dir = `${root}public/content/packs/ket-reading-2026/2026.12.14.1`
    const bytes = readFileSync(`${dir}/pack.json`)
    const manifest = JSON.parse(readFileSync(`${dir}/manifest.json`, 'utf8')) as QuizPackManifest
    expect(await sha256Hex(new Uint8Array(bytes))).toBe(manifest.sha256)

    const result = await installQuizPackData(db, {
      pack: JSON.parse(bytes.toString('utf8')) as QuizPack,
      packManifest: manifest,
      baseUrl: '/content/packs/ket-reading-2026/2026.12.14.1',
    })
    expect(result).toMatchObject({ installed: true, duplicate: false, questions: 214 })
    expect(await count(db, 'quizQuestions')).toBe(214)

    const meta = await getQuizPackMeta(db, 'ket-reading-2026')
    expect(meta).toMatchObject({ level: 'A2', questionCount: 211, partCount: 5, imageCount: 74 })
    expect(meta?.parts.map((part) => [part.partId, part.questionCount])).toEqual([
      ['p1', 192],
      ['p2', 7],
      ['p3', 5],
      ['p4', 6],
      ['p5', 1],
    ])
    const questions = await getQuizQuestions(db, { packId: 'ket-reading-2026', version: '2026.12.14.1' })
    expect(questions[0]?.id).toBe('q001')
    expect(questions.at(-1)?.id).toBe('r5s1')
  })
})

describe('quiz pack uninstall (D-194)', () => {
  it('removes the pack, every version of its questions, and its sessions and results', async () => {
    await installQuizPackData(db, { pack: quizPack, packManifest: quizManifest, now: 1_000 })
    // 旧版本题目（更新前开的会话还要用）也要一起清掉
    await put(db, 'quizQuestions', {
      key: quizQuestionKey('ket-reading-2026', '2026.12.13.1', 'q001'),
      packId: 'ket-reading-2026',
      version: '2026.12.13.1',
      qid: 'q001',
      order: 1,
      question: quizPack.questions[0],
    })
    await put(db, 'quizSessions', { sessionId: 'qs_mine', packId: 'ket-reading-2026', status: 'draft' })
    await put(db, 'quizSessions', { sessionId: 'qs_other', packId: 'other-bank', status: 'draft' })
    await put(db, 'quizResults', { sessionId: 'qs_mine', packId: 'ket-reading-2026', score: 1, total: 2 })
    await put(db, 'quizResults', { sessionId: 'qs_other', packId: 'other-bank', score: 1, total: 2 })

    const result = await uninstallQuizPack(db, 'ket-reading-2026')
    expect(result).toEqual({
      uninstalled: true,
      packId: 'ket-reading-2026',
      questions: 5,
      sessions: 1,
      results: 1,
    })
    expect(await getInstalledQuizPack(db, 'ket-reading-2026')).toBeUndefined()
    expect(await count(db, 'quizQuestions')).toBe(0)
    expect(await get(db, 'quizSessions', 'qs_other')).toBeTruthy()
    expect(await get(db, 'quizResults', 'qs_other')).toBeTruthy()
  })

  it('reports not-installed and refuses a pack that is not a quiz pack', async () => {
    expect(await uninstallQuizPack(db, 'nope')).toMatchObject({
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
    expect(await uninstallQuizPack(db, 'ket-core')).toMatchObject({
      uninstalled: false,
      reason: 'not-a-quiz-pack',
    })
    expect(await get(db, 'packs', 'ket-core')).toBeTruthy()
  })
})
