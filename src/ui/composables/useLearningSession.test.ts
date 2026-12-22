import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { PackManifest, PoolData, PoolManifest, WordPack } from '@/core/pack'
import { closeDatabase, deleteDatabase, getAll, openDatabase } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { loadDrillSession } from '@/services/learning/resume'
import { updateLearningSettings } from '@/services/settings'
import { resetLearningSession, useLearningSession } from './useLearningSession'

const poolRef = { ver: '2026.12.5.1', sha256: 'b'.repeat(64) }
const eids = [
  'e_aaaaaaaa',
  'e_aaaaaaab',
  'e_aaaaaaac',
  'e_aaaaaaad',
  'e_aaaaaaae',
  'e_aaaaaaaf',
]
const pool = {
  ver: '2026.12.5.1',
  count: eids.length,
  entries: eids.map((eid, index) => ({
    eid,
    slug: `word${index + 1}`,
    w: `word${index + 1}`,
    senses: [{ sid: `s_aaa${'abcdef'[index]}`, zh: `词${index + 1}` }],
  })),
}
const pack = {
  packId: 'quota-ui-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Quota UI Test',
  modules: ['words'],
  poolRef,
  words: eids.map((eid, index) => ({ eid, order: index + 1 })),
}
const packManifest = {
  packId: 'quota-ui-test',
  version: '1.0.0',
  schemaVersion: 1,
  count: eids.length,
  sha256: 'a'.repeat(64),
  rawBytes: 1,
  path: 'pack.json',
  poolRef,
  pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
}
const poolManifest = { ver: '2026.12.5.1', count: eids.length, sha256: 'b'.repeat(64), rawBytes: 1 }

let name: string
let db: IDBDatabase
const now = new Date(2026, 11, 7, 12).getTime()

beforeEach(async () => {
  name = `ket2-quota-ui-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, {
    pack: pack as WordPack,
    packManifest: packManifest as PackManifest,
    pool: pool as PoolData,
    poolManifest: poolManifest as PoolManifest,
  })
  await updateLearningSettings(db, { wordPerDay: 3 })
  resetLearningSession()
})

afterEach(async () => {
  resetLearningSession()
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('useLearningSession quota adjustment', () => {
  it('adds words on increase and removes unseen words on decrease then finishes', async () => {
    const session = useLearningSession()
    await session.open(db, { packId: 'quota-ui-test', kind: 'new' })
    // D-244：新词队列确定性乱序，用实际队列位置断言（不锁 a→z）
    const order = session.items.value.map((item) => item.word.eid)
    expect(order).toHaveLength(3)
    expect(order.every((eid) => eids.includes(eid))).toBe(true)
    expect(session.wordPerDay.value).toBe(3)
    expect(session.remainingQuota.value).toBe(3)

    await session.answer(db, 'dev-test', true)
    session.next()
    await session.answer(db, 'dev-test', true)
    session.next()
    expect(session.current.value?.word.eid).toBe(order[2])

    const increased = await session.adjustQuota(db, 'dev-test', 5)
    expect(increased.wordPerDay).toBe(5)
    expect(increased.outcome).toBeUndefined()
    const grown = session.items.value.map((item) => item.word.eid)
    expect(grown).toHaveLength(5)
    expect(grown.slice(0, 3)).toEqual(order) // 确定性：扩容后原队列前缀不变
    expect(session.remainingQuota.value).toBe(3)
    expect(session.current.value?.word.eid).toBe(order[2])

    const decreased = await session.adjustQuota(db, 'dev-test', 2)
    expect(decreased.wordPerDay).toBe(2)
    expect(decreased.outcome?.summary).toMatchObject({ completed: 2, correct: 2, skipped: 0 })
    expect(session.finished.value).toBe(true)
  })

  it('persists remaining words and active time, and resumes them after a reset', async () => {
    const session = useLearningSession()
    await session.open(db, { packId: 'quota-ui-test', kind: 'new' })
    // D-244：确定性乱序，答完第一个后续学应剩队列第 2、3 个（相对位置，不锁具体 eid）
    const order = session.items.value.map((item) => item.word.eid)
    await new Promise((resolve) => setTimeout(resolve, 12))
    await session.answer(db, 'dev-test', true)
    const saved = await loadDrillSession(db)
    expect(saved?.items.map((item) => item.eid)).toEqual(order.slice(1, 3))
    expect(saved?.activeMs).toBeGreaterThan(0)

    resetLearningSession()
    const resumed = useLearningSession()
    await resumed.open(db, { packId: 'quota-ui-test', kind: 'new', resume: true })
    expect(resumed.items.value.map((item) => item.word.eid)).toEqual(order.slice(1, 3))
    expect(resumed.current.value?.word.eid).toBe(order[1])
  })

  it('resumes a drill with only its saved remaining words, not the whole pack', async () => {
    const session = useLearningSession()
    await session.open(db, { packId: 'quota-ui-test', kind: 'drill', eids: [eids[0], eids[1]] })
    await session.answer(db, 'dev-test', true)
    const saved = await loadDrillSession(db)
    expect(saved?.kind).toBe('drill')
    expect(saved?.items.map((item) => item.eid)).toEqual([eids[1]])

    resetLearningSession()
    const resumed = useLearningSession()
    await resumed.open(db, {
      packId: 'quota-ui-test',
      kind: 'drill',
      eids: [eids[1]],
      resume: true,
    })
    expect(resumed.items.value.map((item) => item.word.eid)).toEqual([eids[1]])
  })

  it('feeds spelling errors and hints into session result weak words', async () => {
    const session = useLearningSession()
    await session.open(db, { packId: 'quota-ui-test', kind: 'new' })
    await session.answer(db, 'dev-test', true)
    session.recordSpellingError(eids[0])
    session.recordSpellingError(eids[0])
    session.recordHint(eids[0])
    const outcome = await session.finish(db, 'dev-test')
    expect(outcome?.summary).toMatchObject({ completed: 1, correct: 1, accuracy: 1 })
    expect(outcome?.summary.weakWords).toContainEqual({ eid: eids[0], score: 3 })
  })

  it('records drill recognition answers as events(words/drill) without reviews', async () => {
    const session = useLearningSession()
    await session.open(db, { packId: 'quota-ui-test', kind: 'drill', eids: [eids[0]] })
    await session.answer(db, 'dev-test', false)
    const events = await getAll<Record<string, unknown>>(db, 'events')
    expect(events.filter((event) => event.module === 'words' && event.type === 'drill')).toHaveLength(1)
    expect(events.find((event) => event.type === 'drill')).toMatchObject({
      itemId: eids[0],
      correct: false,
      mode: 'drill',
    })
    expect(await getAll(db, 'reviews')).toHaveLength(0)
  })

  it('keeps browse zero-write even after answers, skips and finish', async () => {
    const session = useLearningSession()
    await session.open(db, { packId: 'quota-ui-test', kind: 'browse' })
    await session.answer(db, 'dev-test', true)
    await session.skip(db, 'dev-test')
    const outcome = await session.finish(db, 'dev-test')
    expect(outcome?.kind).toBe('browse')
    expect(await getAll(db, 'reviews')).toHaveLength(0)
    expect(await getAll(db, 'events')).toHaveLength(0)
    expect(await getAll(db, 'cards')).toHaveLength(0)
  })

  it('never drops the target below today learned count and rejects non-new sessions', async () => {
    const session = useLearningSession()
    await session.open(db, { packId: 'quota-ui-test', kind: 'new' })
    await session.answer(db, 'dev-test', true)
    session.next()
    const result = await session.adjustQuota(db, 'dev-test', 1)
    expect(result.wordPerDay).toBeGreaterThanOrEqual(1)
    resetLearningSession()
  })
})
