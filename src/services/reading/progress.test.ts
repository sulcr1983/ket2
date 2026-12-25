import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ReadingPack, ReadingPackManifest } from '@/core/pack'
import { closeDatabase, count, deleteDatabase, getAll, openDatabase, put } from '@/platform/idb'
import { installReadingPackData } from '@/services/content/reading'
import {
  completeReading,
  getReadingProgress,
  listReadingProgress,
  recordLookup,
  recordPlayFailure,
  recordReadAloud,
  saveReadingPosition,
  startReading,
} from './progress'

const DEVICE = 'dev-test'
const PACK_ID = 'ket-passages-2026'
const PASSAGE_ID = 'cefr-a2-1-s1'

const readingPack: ReadingPack = {
  schemaVersion: 1,
  packageId: PACK_ID,
  version: '2026.12.15.1',
  title: 'A2–B1 阅读课文',
  modules: ['reading'],
  poolRef: { ver: '2026.12.11.3', sha256: 'a'.repeat(64) },
  passages: [
    {
      passageId: PASSAGE_ID,
      title: 'New books this month',
      titleSource: 'manual',
      level: 'A2',
      topic: 'reference',
      words: 77,
      audio: { status: 'ok' },
      sentences: [0, 1, 2].map((index) => ({
        sid: `${PASSAGE_ID}-s${index}`,
        i: index,
        en: `Sentence ${index}.`,
        zh: `第 ${index} 句。`,
        audio: `passage/${PASSAGE_ID}/${index}.mp3`,
        keyWords: [],
      })),
    },
  ],
}

const readingManifest: ReadingPackManifest = {
  packId: PACK_ID,
  version: '2026.12.15.1',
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
  name = `ket2-reading-progress-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installReadingPackData(db, { pack: readingPack, packManifest: readingManifest, now: 1_000 })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('reading progress', () => {
  it('starts, saves the sentence position and restores it (AC-R01 / AC-R06)', async () => {
    const started = await startReading(db, {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      opId: 'op_dev_0001_aaaaaa',
      deviceId: DEVICE,
      now: 2_000,
    })
    expect(started).toMatchObject({ duplicate: false })
    expect(started.progress).toMatchObject({ key: `${PACK_ID}:${PASSAGE_ID}`, sentenceIndex: 0 })

    const saved = await saveReadingPosition(db, {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      sentenceIndex: 2,
      now: 2_100,
    })
    expect(saved).toMatchObject({ sentenceIndex: 2, updatedAt: 2_100 })
    expect(await getReadingProgress(db, PACK_ID, PASSAGE_ID)).toMatchObject({ sentenceIndex: 2 })

    // 越界位置夹到最后一问；重进不丢位置
    expect(
      (await saveReadingPosition(db, { packId: PACK_ID, passageId: PASSAGE_ID, sentenceIndex: 9 })).sentenceIndex,
    ).toBe(2)
    const again = await startReading(db, {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      opId: 'op_dev_0002_bbbbbb',
      deviceId: DEVICE,
    })
    expect(again.progress.sentenceIndex).toBe(2)

    const events = await getAll<Record<string, unknown>>(db, 'events')
    expect(events.map((event) => event.type)).toEqual(['start', 'start'])
    expect(events[0]).toMatchObject({ module: 'passage', itemId: PASSAGE_ID, deviceId: DEVICE })
  })

  it('replays the same start opId without writing again (AC-R07)', async () => {
    const input = {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      opId: 'op_dev_0003_cccccc',
      deviceId: DEVICE,
      now: 2_000,
    }
    const first = await startReading(db, input)
    const second = await startReading(db, input)
    expect(second).toEqual({ duplicate: true, progress: first.progress })
    expect(await count(db, 'events')).toBe(1)
  })

  it('completes a passage once and never writes cards or reviews (AC-R02 / AC-R07)', async () => {
    await startReading(db, {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      opId: 'op_dev_0004_dddddd',
      deviceId: DEVICE,
      now: 2_000,
    })
    const completed = await completeReading(db, {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      opId: 'op_dev_0005_eeeeee',
      deviceId: DEVICE,
      now: 3_000,
    })
    expect(completed).toMatchObject({ duplicate: false, alreadyCompleted: false })
    expect(completed.progress.completedAt).toBe(3_000)
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)

    // 重读：已完成不重复计，不写第二条 complete
    const again = await completeReading(db, {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      opId: 'op_dev_0006_ffffff',
      deviceId: DEVICE,
      now: 4_000,
    })
    expect(again).toMatchObject({ duplicate: false, alreadyCompleted: true })
    expect(again.progress.completedAt).toBe(3_000)
    const events = await getAll<Record<string, unknown>>(db, 'events')
    expect(events.filter((event) => event.type === 'complete')).toHaveLength(1)

    const replay = await completeReading(db, {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      opId: 'op_dev_0005_eeeeee',
      deviceId: DEVICE,
      now: 5_000,
    })
    expect(replay).toMatchObject({ duplicate: true, alreadyCompleted: true })
    expect((await getAll<Record<string, unknown>>(db, 'events')).filter((e) => e.type === 'complete')).toHaveLength(1)
  })

  it('records read-aloud summaries without touching FSRS (AC-R05)', async () => {
    const first = await recordReadAloud(db, {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      sid: `${PASSAGE_ID}-s1`,
      scored: true,
      score: 80,
      opId: 'op_dev_0007_gggggg',
      deviceId: DEVICE,
      now: 2_000,
    })
    expect(first).toMatchObject({ duplicate: false })
    expect(first.progress.readAloud).toEqual({
      count: 1,
      lastScore: 80,
      updatedAt: 2_000,
      history: [{ sid: `${PASSAGE_ID}-s1`, scored: true, score: 80, at: 2_000 }],
    })

    // 未评到分（讯飞不可用 / 拒权）：只记一次尝试，保留上一次评分
    const unscored = await recordReadAloud(db, {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      sid: `${PASSAGE_ID}-s1`,
      scored: false,
      reason: 'no-key',
      opId: 'op_dev_0008_hhhhhh',
      deviceId: DEVICE,
      now: 2_100,
    })
    expect(unscored.progress.readAloud).toEqual({
      count: 2,
      lastScore: 80,
      updatedAt: 2_100,
      history: [
        { sid: `${PASSAGE_ID}-s1`, scored: true, score: 80, at: 2_000 },
        { sid: `${PASSAGE_ID}-s1`, scored: false, at: 2_100 },
      ],
    })

    const replay = await recordReadAloud(db, {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      sid: `${PASSAGE_ID}-s1`,
      scored: true,
      score: 10,
      opId: 'op_dev_0007_gggggg',
      deviceId: DEVICE,
      now: 2_200,
    })
    expect(replay).toMatchObject({ duplicate: true })
    // 重放同一 opId：返回当前进度，不改摘要、不写事件
    expect(replay.progress.readAloud).toEqual({
      count: 2,
      lastScore: 80,
      updatedAt: 2_100,
      history: [
        { sid: `${PASSAGE_ID}-s1`, scored: true, score: 80, at: 2_000 },
        { sid: `${PASSAGE_ID}-s1`, scored: false, at: 2_100 },
      ],
    })

    const events = await getAll<Record<string, unknown>>(db, 'events')
    expect(events).toHaveLength(2)
    expect(events[0]).toMatchObject({ module: 'passage', type: 'read-aloud', sid: `${PASSAGE_ID}-s1` })
    expect(events[0]?.payload).toMatchObject({ scored: true, score: 80 })
    expect(events[1]?.payload).toMatchObject({ scored: false, score: null, reason: 'no-key' })
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)
  })

  it('keeps at most 20 read-aloud history entries (D-302)', async () => {
    for (let i = 0; i < 22; i += 1) {
      await recordReadAloud(db, {
        packId: PACK_ID,
        passageId: PASSAGE_ID,
        sid: `${PASSAGE_ID}-s1`,
        scored: true,
        score: 60 + i,
        opId: `op_dev_${String(1000 + i)}_hhhhhh`,
        deviceId: DEVICE,
        now: 3_000 + i,
      })
    }
    const progress = await getReadingProgress(db, PACK_ID, PASSAGE_ID)
    expect(progress?.readAloud?.count).toBe(22)
    expect(progress?.readAloud?.history).toHaveLength(20)
    expect(progress?.readAloud?.history?.[0]).toMatchObject({ score: 62, at: 3_002 })
    expect(progress?.readAloud?.history?.[19]).toMatchObject({ score: 81, at: 3_021 })
  })

  it('rejects read-aloud for an unknown sentence and a scored attempt without a score', async () => {
    const base = { packId: PACK_ID, passageId: PASSAGE_ID, deviceId: DEVICE }
    await expect(
      recordReadAloud(db, { ...base, sid: `${PASSAGE_ID}-s9`, scored: false, opId: 'op_dev_0009_iiiiii' }),
    ).rejects.toThrow(`reading sentence not found: ${PASSAGE_ID}-s9`)
    await expect(
      recordReadAloud(db, { ...base, sid: `${PASSAGE_ID}-s0`, scored: true, opId: 'op_dev_0010_jjjjjj' }),
    ).rejects.toThrow('read-aloud score must be a finite number')
    expect(await count(db, 'events')).toBe(0)
  })

  it('records play failures and lookups as idempotent facts', async () => {
    const failure = { packId: PACK_ID, passageId: PASSAGE_ID, deviceId: DEVICE }
    expect(
      await recordPlayFailure(db, { ...failure, sid: `${PASSAGE_ID}-s0`, reason: 'missing', opId: 'op_dev_0011_kkkkkk' }),
    ).toEqual({ duplicate: false })
    expect(await recordPlayFailure(db, { ...failure, opId: 'op_dev_0011_kkkkkk' })).toEqual({ duplicate: true })

    expect(
      await recordLookup(db, {
        passageId: PASSAGE_ID,
        sid: `${PASSAGE_ID}-s0`,
        word: 'books',
        eid: 'e_aaaaaaaa',
        opId: 'op_dev_0012_llllll',
        deviceId: DEVICE,
      }),
    ).toEqual({ duplicate: false })
    expect(
      await recordLookup(db, { passageId: PASSAGE_ID, word: 'books', opId: 'op_dev_0012_llllll', deviceId: DEVICE }),
    ).toEqual({ duplicate: true })
    await expect(
      recordLookup(db, { passageId: PASSAGE_ID, word: '  ', opId: 'op_dev_0013_mmmmmm', deviceId: DEVICE }),
    ).rejects.toThrow('lookup word is required')

    const events = await getAll<Record<string, unknown>>(db, 'events')
    expect(events.map((event) => event.type)).toEqual(['play-fail', 'lookup'])
    expect(events[1]?.payload).toMatchObject({ word: 'books', eid: 'e_aaaaaaaa' })
    expect(await count(db, 'cards')).toBe(0)
  })

  it('lists the progress of one pack, newest first', async () => {
    expect(await listReadingProgress(db, PACK_ID)).toEqual([])

    await startReading(db, {
      packId: PACK_ID,
      passageId: PASSAGE_ID,
      opId: 'op_dev_0018_rrrrrr',
      deviceId: DEVICE,
      now: 2_000,
    })
    await saveReadingPosition(db, { packId: PACK_ID, passageId: PASSAGE_ID, sentenceIndex: 1, now: 2_500 })
    // 别的包的进度不串进来
    await put(db, 'readingProgress', {
      key: 'other-pack:other-passage',
      packId: 'other-pack',
      passageId: 'other-passage',
      sentenceIndex: 0,
      updatedAt: 9_000,
    })

    const rows = await listReadingProgress(db, PACK_ID)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ passageId: PASSAGE_ID, sentenceIndex: 1, updatedAt: 2_500 })
  })

  it('refuses a pack or passage that is not installed', async () => {
    await put(db, 'packs', { packId: 'ket-core', name: '词库', modules: ['words'], status: 'installed' })
    const base = { passageId: PASSAGE_ID, deviceId: DEVICE, now: 2_000 }
    await expect(
      startReading(db, { ...base, packId: 'nope', opId: 'op_dev_0014_nnnnnn' }),
    ).rejects.toThrow('reading pack not installed: nope')
    await expect(
      startReading(db, { ...base, packId: 'ket-core', opId: 'op_dev_0015_oooooo' }),
    ).rejects.toThrow('reading pack not installed: ket-core')
    await expect(
      startReading(db, { ...base, packId: PACK_ID, passageId: 'gone', opId: 'op_dev_0016_pppppp' }),
    ).rejects.toThrow('reading passage not found: gone')
    await expect(
      recordPlayFailure(db, {
        packId: PACK_ID,
        passageId: 'gone',
        opId: 'op_dev_0017_qqqqqq',
        deviceId: DEVICE,
      }),
    ).rejects.toThrow('reading passage not found: gone')
    expect(await count(db, 'events')).toBe(0)
    expect(await count(db, 'readingProgress')).toBe(0)
  })
})
