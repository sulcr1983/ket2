import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { SpeakingPack, SpeakingPackManifest } from '@/core/pack'
import { closeDatabase, deleteDatabase, getAll, openDatabase } from '@/platform/idb'
import type { IseOutcome } from '@/platform/ise'
import type { RecorderFailure, RecordingSession } from '@/platform/recorder'
import { installSpeakingPackData } from '@/services/content/speaking'
import { beginSpokenTurn, recordSpokenTurn } from './record'
import { getSpeakingSession, startSpeakingSession } from './session'

const DEVICE = 'dev-test'
const PACK_ID = 'ket-speaking-2026'
const SCENE_ID = 'sp-p1-01'
const T1 = 'sp-p1-01-t1'
const PCM = new ArrayBuffer(6400)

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
          tip: '',
          tipErr: null,
          audio: 's/p1-01.mp3',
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
let sessionId: string

beforeEach(async () => {
  name = `ket2-speaking-record-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installSpeakingPackData(db, { pack: speakingPack, packManifest: speakingManifest, now: 1_000 })
  const started = await startSpeakingSession(db, {
    packId: PACK_ID,
    sceneId: SCENE_ID,
    opId: 'op_speaking_start',
    deviceId: DEVICE,
    now: 2_000,
  })
  sessionId = started.session.sessionId
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

function recorder(
  outcome: Awaited<ReturnType<RecordingSession['stop']>>,
): () => Promise<RecordingSession> {
  return async () => ({
    stop: async () => outcome,
    cancel() {},
    elapsedMs: () => 1_200,
    spoke: () => true,
  })
}

const denied = (reason: RecorderFailure) => async () => ({ ok: false as const, reason })

const scored: IseOutcome = {
  ok: true,
  result: {
    score: 86,
    accuracy: 88,
    fluency: null,
    completeness: null,
    standard: null,
    words: [
      { word: 'My', score: 90, dpMessage: 0 },
      { word: 'Xinxin', score: 42, dpMessage: 1 },
      { word: 'is', score: null, dpMessage: 0 },
    ],
  },
}

function record(input: Partial<Parameters<typeof recordSpokenTurn>[1]> = {}) {
  return recordSpokenTurn(db, {
    sessionId,
    turnId: T1,
    refText: 'My name is Xinxin.',
    opId: 'op_speaking_t1',
    deviceId: DEVICE,
    now: 3_000,
    ...input,
  })
}

function begin(input: Partial<Parameters<typeof beginSpokenTurn>[1]> = {}) {
  return beginSpokenTurn(db, {
    sessionId,
    turnId: T1,
    refText: 'My name is Xinxin.',
    opId: 'op_speaking_t1',
    deviceId: DEVICE,
    now: 3_000,
    ...input,
  })
}

async function eventTypes(): Promise<string[]> {
  const events = await getAll<{ module: string; type: string }>(db, 'events')
  return events.filter((event) => event.module === 'speaking').map((event) => event.type)
}

describe('record spoken turn', () => {
  it('submits the recording automatically and stores only the score summary', async () => {
    const outcome = await record({
      record: recorder({ ok: true, pcm: PCM, durationMs: 1_200, spoke: true }),
      evaluate: async () => scored,
    })
    expect(outcome).toMatchObject({
      status: 'scored',
      score: 86,
      weakWords: [{ word: 'Xinxin', score: 42 }],
      durationMs: 1_200,
    })
    expect(outcome.status === 'scored' && outcome.pcm).toBe(PCM)

    const stored = await getSpeakingSession(db, sessionId)
    expect(stored?.answers[0]).toMatchObject({
      turnId: T1,
      kind: 'speech',
      scored: true,
      score: 86,
      weakWords: [{ word: 'Xinxin', score: 42 }],
    })
    expect(stored?.turnIndex).toBe(1)
    expect(await eventTypes()).toEqual(['start', 'turn'])
  })

  it('degrades without blocking when the microphone is denied (AC-S02 / AC-S03)', async () => {
    const outcome = await record({ record: denied('denied') })
    expect(outcome).toEqual({ status: 'unscored', reason: 'mic-denied' })
    expect((await getSpeakingSession(db, sessionId))?.answers).toHaveLength(0)
    expect(await eventTypes()).toEqual(['start', 'degrade'])
  })

  it('degrades when nothing was recorded', async () => {
    const outcome = await record({ record: recorder({ ok: false, reason: 'empty' }) })
    expect(outcome).toEqual({ status: 'unscored', reason: 'recording-empty' })
    expect(await eventTypes()).toEqual(['start', 'degrade'])
  })

  it('keeps the recording for replay but does not answer when the evaluator fails', async () => {
    const outcome = await record({
      record: recorder({ ok: true, pcm: PCM, durationMs: 900, spoke: true }),
      evaluate: async () => ({ ok: false, reason: 'network' }),
    })
    expect(outcome).toEqual({ status: 'unscored', reason: 'ise-unavailable', pcm: PCM })
    expect((await getSpeakingSession(db, sessionId))?.turnIndex).toBe(0)
    expect(await eventTypes()).toEqual(['start', 'degrade'])
  })

  it('reports a missing key without pretending there is a score', async () => {
    const outcome = await record({
      record: recorder({ ok: true, pcm: PCM, durationMs: 900, spoke: true }),
      keys: null,
      evaluate: async () => ({ ok: false, reason: 'no-key' }),
    })
    expect(outcome).toMatchObject({ status: 'unscored', reason: 'ise-no-key' })
  })

  it('refuses unknown sessions', async () => {
    await expect(record({ sessionId: 'sp_nope' })).rejects.toThrow(/session not found/)
  })
})

describe('begin spoken turn (two-phase recording)', () => {
  function trackingRecorder(): {
    record: () => Promise<RecordingSession>
    stops: number
    cancels: number
  } {
    const state = { stops: 0, cancels: 0 }
    const record = async (): Promise<RecordingSession> => ({
      stop: async () => {
        state.stops += 1
        return { ok: true, pcm: PCM, durationMs: 1_200, spoke: true }
      },
      cancel() {
        state.cancels += 1
      },
      elapsedMs: () => 700,
      spoke: () => true,
    })
    return {
      record,
      get stops() {
        return state.stops
      },
      get cancels() {
        return state.cancels
      },
    }
  }

  it('keeps the turn open until stop(), then scores and answers it', async () => {
    const started = await begin({
      record: recorder({ ok: true, pcm: PCM, durationMs: 1_200, spoke: true }),
      evaluate: async () => scored,
    })
    expect(started.status).toBe('recording')
    expect((await getSpeakingSession(db, sessionId))?.answers).toHaveLength(0)
    expect(await eventTypes()).toEqual(['start'])

    if (started.status !== 'recording') throw new Error('expected a recording')
    expect(started.recording.elapsedMs()).toBe(1_200)
    const outcome = await started.recording.stop()
    expect(outcome).toMatchObject({ status: 'scored', score: 86 })
    expect((await getSpeakingSession(db, sessionId))?.turnIndex).toBe(1)
    expect(await eventTypes()).toEqual(['start', 'turn'])
  })

  it('stops and evaluates only once when stop() is called twice', async () => {
    const tracker = trackingRecorder()
    let evaluations = 0
    const started = await begin({
      record: tracker.record,
      evaluate: async () => {
        evaluations += 1
        return scored
      },
    })
    if (started.status !== 'recording') throw new Error('expected a recording')
    const first = await started.recording.stop()
    const second = await started.recording.stop()
    expect(second).toBe(first)
    expect(tracker.stops).toBe(1)
    expect(evaluations).toBe(1)
    expect(await eventTypes()).toEqual(['start', 'turn'])
  })

  it('writes nothing when the child leaves mid-recording (cancel)', async () => {
    const tracker = trackingRecorder()
    const started = await begin({ record: tracker.record })
    if (started.status !== 'recording') throw new Error('expected a recording')
    started.recording.cancel()
    expect(tracker.cancels).toBe(1)
    expect((await getSpeakingSession(db, sessionId))?.answers).toHaveLength(0)
    expect(await eventTypes()).toEqual(['start'])
  })

  it('reports a denied microphone before any recording starts', async () => {
    expect(await begin({ record: denied('denied') })).toEqual({
      status: 'unscored',
      reason: 'mic-denied',
    })
    expect((await getSpeakingSession(db, sessionId))?.answers).toHaveLength(0)
    expect(await eventTypes()).toEqual(['start', 'degrade'])
  })
})
