import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { SpeakingPack, SpeakingPackManifest } from '@/core/pack'
import { closeDatabase, count, deleteDatabase, getAll, openDatabase, STORES } from '@/platform/idb'
import {
  installSpeakingPackData,
  listSpeakingScenes,
  uninstallSpeakingPack,
} from '@/services/content/speaking'
import {
  answerSpeakingTurn,
  completeSpeakingSession,
  getLatestActiveSpeakingSession,
  getSpeakingReport,
  getSpeakingSession,
  listActiveSpeakingSessions,
  listSpeakingResults,
  recordSpeakingDegrade,
  startSpeakingSession,
} from './session'

const DEVICE = 'dev-test'
const PACK_ID = 'ket-speaking-2026'
const SCENE_ID = 'sp-p1-01'
const T1 = 'sp-p1-01-t1'
const T2 = 'sp-p1-01-t2'

const speakingPack: SpeakingPack = {
  schemaVersion: 1,
  packageId: PACK_ID,
  version: '2026.12.15.1',
  title: 'KET 口语场景',
  level: 'A2',
  modules: ['speaking'],
  scenes: [
    {
      sceneId: SCENE_ID,
      mode: 'part1',
      topic: '自我介绍',
      roles: ['examiner', 'child'],
      img: '',
      points: [],
      turns: [
        {
          turnId: T1,
          itemId: 'p1-01',
          role: 'examiner',
          prompt: "What's your name?",
          sample: 'My name is Xinxin.',
          tip: '只答名字。',
          tipErr: null,
          audio: 's/p1-01.mp3',
          sampleAudio: 's/p1-01-a.mp3',
        },
        {
          turnId: T2,
          itemId: 'p1-02',
          role: 'examiner',
          prompt: 'Where do you live?',
          sample: 'I live in Shanghai.',
          tip: '说城市。',
          tipErr: '没听清城市',
          audio: '',
          sampleAudio: '',
        },
      ],
    },
  ],
}

const speakingManifest: SpeakingPackManifest = {
  packId: PACK_ID,
  version: '2026.12.15.1',
  schemaVersion: 1,
  name: 'KET 口语场景',
  count: 1,
  sha256: 'd'.repeat(64),
  rawBytes: 100,
  path: 'pack.json',
}

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-speaking-session-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installSpeakingPackData(db, { pack: speakingPack, packManifest: speakingManifest, now: 1_000 })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

function start(opId = 'op_speaking_start') {
  return startSpeakingSession(db, { packId: PACK_ID, sceneId: SCENE_ID, opId, deviceId: DEVICE, now: 2_000 })
}

describe('speaking session', () => {
  it('loads the scene turns from the pack and is idempotent / resumable (AC-S01)', async () => {
    const first = await start()
    expect(first).toMatchObject({ duplicate: false, resumed: false })
    expect(first.session).toMatchObject({
      sessionId: 'sp_speaking_start',
      packId: PACK_ID,
      packVersion: '2026.12.15.1',
      sceneId: SCENE_ID,
      turnIds: [T1, T2],
      turnIndex: 0,
      status: 'active',
    })

    const again = await start()
    expect(again.duplicate).toBe(true)
    expect(again.session.sessionId).toBe(first.session.sessionId)

    await answerSpeakingTurn(db, {
      sessionId: first.session.sessionId,
      turnId: T1,
      kind: 'speech',
      score: 88,
      opId: 'op_speaking_t1',
      deviceId: DEVICE,
      now: 3_000,
    })
    const resumed = await start('op_speaking_start_2')
    expect(resumed).toMatchObject({ duplicate: false, resumed: true })
    expect(resumed.session.turnIndex).toBe(1)
    expect(await listActiveSpeakingSessions(db, PACK_ID)).toHaveLength(1)
    expect(await getLatestActiveSpeakingSession(db, SCENE_ID)).toMatchObject({ turnIndex: 1 })
  })

  it('refuses packs or scenes that are not installed', async () => {
    await expect(
      startSpeakingSession(db, {
        packId: 'nope',
        sceneId: SCENE_ID,
        opId: 'op_x',
        deviceId: DEVICE,
      }),
    ).rejects.toThrow(/pack not installed/)
    await expect(
      startSpeakingSession(db, {
        packId: PACK_ID,
        sceneId: 'sp-p1-99',
        opId: 'op_y',
        deviceId: DEVICE,
      }),
    ).rejects.toThrow(/scene not found/)
  })

  it('answers by speech, text and skip, keeps one answer per turn (AC-S02 / AC-S06)', async () => {
    const { session } = await start()
    const speech = await answerSpeakingTurn(db, {
      sessionId: session.sessionId,
      turnId: T1,
      kind: 'speech',
      score: 72,
      weakWords: [{ word: 'Xinxin', score: 40 }],
      opId: 'op_speaking_t1',
      deviceId: DEVICE,
      now: 3_000,
    })
    expect(speech.duplicate).toBe(false)
    expect(speech.session.turnIndex).toBe(1)
    expect(speech.session.answers[0]).toMatchObject({
      turnId: T1,
      kind: 'speech',
      scored: true,
      score: 72,
      weakWords: [{ word: 'Xinxin', score: 40 }],
    })

    // 同 opId 幂等：不再追加第二条答案
    const repeated = await answerSpeakingTurn(db, {
      sessionId: session.sessionId,
      turnId: T1,
      kind: 'speech',
      score: 72,
      opId: 'op_speaking_t1',
      deviceId: DEVICE,
      now: 3_500,
    })
    expect(repeated.duplicate).toBe(true)
    expect(repeated.session.answers).toHaveLength(1)

    // 重试覆盖：同一轮保留最后一条
    const retried = await answerSpeakingTurn(db, {
      sessionId: session.sessionId,
      turnId: T1,
      kind: 'speech',
      score: 95,
      opId: 'op_speaking_t1_retry',
      deviceId: DEVICE,
      now: 4_000,
    })
    expect(retried.session.answers).toHaveLength(1)
    expect(retried.session.answers[0]?.score).toBe(95)

    const text = await answerSpeakingTurn(db, {
      sessionId: session.sessionId,
      turnId: T2,
      kind: 'text',
      text: '  I live in Beijing.  ',
      opId: 'op_speaking_t2_text',
      deviceId: DEVICE,
      now: 5_000,
    })
    expect(text.session.turnIndex).toBe(2)
    expect(text.session.answers[1]).toMatchObject({
      kind: 'text',
      text: 'I live in Beijing.',
      scored: false,
      reason: 'text',
    })

    await expect(
      answerSpeakingTurn(db, {
        sessionId: session.sessionId,
        turnId: 'sp-p1-01-t9',
        kind: 'skip',
        opId: 'op_speaking_bad',
        deviceId: DEVICE,
      }),
    ).rejects.toThrow(/turn not in session/)
  })

  it('records a degrade event without answering the turn (AC-S03)', async () => {
    const { session } = await start()
    const degraded = await recordSpeakingDegrade(db, {
      sessionId: session.sessionId,
      turnId: T1,
      reason: 'ise-unavailable',
      opId: 'op_speaking_t1_degrade',
      deviceId: DEVICE,
      now: 3_000,
    })
    expect(degraded.duplicate).toBe(false)
    expect(await recordSpeakingDegrade(db, {
      sessionId: session.sessionId,
      turnId: T1,
      reason: 'ise-unavailable',
      opId: 'op_speaking_t1_degrade',
      deviceId: DEVICE,
    })).toEqual({ duplicate: true })

    const stored = await getSpeakingSession(db, session.sessionId)
    expect(stored?.answers).toHaveLength(0)
    expect(stored?.turnIndex).toBe(0)
    const events = await getAll<{ type: string; module: string }>(db, 'events')
    expect(events.filter((event) => event.module === 'speaking').map((event) => event.type)).toEqual([
      'start',
      'degrade',
    ])
  })

  it('completes once all preset turns are answered and is idempotent (AC-S01 / AC-S07)', async () => {
    const { session } = await start()
    await expect(
      completeSpeakingSession(db, {
        sessionId: session.sessionId,
        opId: 'op_speaking_complete',
        deviceId: DEVICE,
      }),
    ).rejects.toThrow(/unanswered turns/)

    await answerSpeakingTurn(db, {
      sessionId: session.sessionId,
      turnId: T1,
      kind: 'speech',
      score: 80,
      opId: 'op_speaking_t1',
      deviceId: DEVICE,
      now: 3_000,
    })
    await answerSpeakingTurn(db, {
      sessionId: session.sessionId,
      turnId: T2,
      kind: 'skip',
      reason: 'ise-unavailable',
      opId: 'op_speaking_t2_skip',
      deviceId: DEVICE,
      now: 4_000,
    })

    const done = await completeSpeakingSession(db, {
      sessionId: session.sessionId,
      opId: 'op_speaking_complete',
      deviceId: DEVICE,
      now: 5_000,
    })
    expect(done.duplicate).toBe(false)
    expect(done.session.status).toBe('completed')
    expect(done.result).toMatchObject({
      sessionId: session.sessionId,
      sceneId: SCENE_ID,
      topic: '自我介绍',
      mode: 'part1',
      total: 2,
      scoredCount: 1,
      score: 80,
      unscored: [T2],
      completedAt: 5_000,
    })
    expect(done.result.rounds[1]).toMatchObject({ kind: 'skip', scored: false, reason: 'ise-unavailable' })

    const again = await completeSpeakingSession(db, {
      sessionId: session.sessionId,
      opId: 'op_speaking_complete',
      deviceId: DEVICE,
      now: 6_000,
    })
    expect(again.duplicate).toBe(true)
    expect(again.result.completedAt).toBe(5_000)

    // `events` 按 opId 主键排序，读出来不是时间顺序；按 ts 排回时间顺序再断言
    const events = await getAll<{ type: string; module: string; opId: string; ts: number }>(db, 'events')
    const speaking = events
      .filter((event) => event.module === 'speaking')
      .sort((a, b) => a.ts - b.ts)
    expect(speaking.map((event) => event.type)).toEqual(['start', 'turn', 'skip', 'complete'])
    expect(new Set(speaking.map((event) => event.opId)).size).toBe(speaking.length)

    expect(await listSpeakingResults(db, { packId: PACK_ID })).toHaveLength(1)
    expect(await listActiveSpeakingSessions(db)).toHaveLength(0)
    expect(await getSpeakingReport(db, session.sessionId)).toMatchObject({ result: { score: 80 } })
  })

  it('never writes cards, reviews or audio (AC-S04 / AC-S05)', async () => {
    const { session } = await start()
    await answerSpeakingTurn(db, {
      sessionId: session.sessionId,
      turnId: T1,
      kind: 'speech',
      score: 90,
      opId: 'op_speaking_t1',
      deviceId: DEVICE,
    })
    await answerSpeakingTurn(db, {
      sessionId: session.sessionId,
      turnId: T2,
      kind: 'text',
      text: 'I live in Shanghai.',
      opId: 'op_speaking_t2',
      deviceId: DEVICE,
    })
    await completeSpeakingSession(db, {
      sessionId: session.sessionId,
      opId: 'op_speaking_complete',
      deviceId: DEVICE,
    })

    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)

    const binary = (value: unknown): boolean =>
      value instanceof Blob ||
      value instanceof ArrayBuffer ||
      ArrayBuffer.isView(value) ||
      (typeof value === 'object' && value !== null && binary((value as { buffer?: unknown }).buffer))
    for (const store of Object.keys(STORES) as Array<keyof typeof STORES>) {
      const rows = await getAll<Record<string, unknown>>(db, store)
      for (const row of rows) {
        expect(binary(row)).toBe(false)
        expect(JSON.stringify(row)).not.toMatch(/base64|audioData|pcm/i)
      }
    }
  })

  it('keeps results but drops scenes and sessions on uninstall', async () => {
    const { session } = await start()
    await answerSpeakingTurn(db, {
      sessionId: session.sessionId,
      turnId: T1,
      kind: 'speech',
      score: 90,
      opId: 'op_speaking_t1',
      deviceId: DEVICE,
    })
    await answerSpeakingTurn(db, {
      sessionId: session.sessionId,
      turnId: T2,
      kind: 'skip',
      opId: 'op_speaking_t2',
      deviceId: DEVICE,
    })
    await completeSpeakingSession(db, {
      sessionId: session.sessionId,
      opId: 'op_speaking_complete',
      deviceId: DEVICE,
    })
    const unfinished = await start('op_speaking_start_again')

    const removed = await uninstallSpeakingPack(db, PACK_ID)
    expect(removed).toMatchObject({ uninstalled: true, packId: PACK_ID, scenes: 1 })
    expect(await listSpeakingScenes(db, PACK_ID)).toHaveLength(0)
    expect(await getSpeakingSession(db, unfinished.session.sessionId)).toBeUndefined()
    expect(await listSpeakingResults(db, { packId: PACK_ID })).toHaveLength(1)
    expect(await getSpeakingReport(db, session.sessionId)).toMatchObject({ result: { score: 90 } })
    expect(await getSpeakingReport(db, session.sessionId)).not.toHaveProperty('session')
  })
})
