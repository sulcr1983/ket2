import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { remainingMs, isTimeUp, MOCK_DURATION_MS, type QuizAnswer } from '@/core/quiz'
import type { QuizPack, QuizPackManifest } from '@/core/pack'
import { closeDatabase, count, deleteDatabase, get, getAll, openDatabase } from '@/platform/idb'
import { installQuizPackData } from '@/services/content/quiz'
import {
  getLatestDraftQuizSession,
  getQuizReport,
  getQuizSession,
  listDraftQuizSessions,
  listQuizResults,
  loadQuizSession,
  pauseQuizSession,
  resumeQuizSession,
  saveQuizAnswer,
  setQuizFlag,
  setQuizPosition,
  skipQuizQuestion,
  startMockQuizSession,
  startQuizSession,
  submitQuizSession,
} from './session'
import { listQuizWrongs } from './wrongs'

const PACK_ID = 'ket-reading-2026'
const VERSION = '2026.12.14.1'
const DEVICE = 'dev-test'

const pack: QuizPack = {
  schemaVersion: 1,
  bankId: PACK_ID,
  version: VERSION,
  title: 'KET 阅读 Part 1–5',
  level: 'A2',
  modules: ['quiz'],
  parts: [
    { partId: 'p1', name: 'Part 1 · 告示与标识', type: 'mc3', count: 2 },
    { partId: 'p2', name: 'Part 2 · 匹配', type: 'set-stem', count: 2 },
    { partId: 'p5', name: 'Part 5 · 完形填空', type: 'cloze', count: 1 },
  ],
  questions: [
    {
      id: 'q001',
      part: 1,
      type: 'mc3',
      kindZh: '告示',
      text: 'Join the Chess Club!',
      options: ['A', 'B', 'C'],
      answer: 1,
      explain: '解析 1',
      vocab: [{ w: 'club' }],
      image: 'chess',
    },
    {
      id: 'q002',
      part: 1,
      type: 'mc3',
      kindZh: '邮件',
      prompt: 'Why was this email sent?',
      text: 'The office will be closed.',
      options: ['X', 'Y', 'Z'],
      answer: 0,
      explain: '解析 2',
      vocab: [{ w: 'office' }],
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
      explain: '解析 3',
    },
    {
      id: 'r5s1',
      part: 5,
      type: 'cloze',
      prompt: '用合适的词填空',
      text: 'We travelled [[1]] bus and walked [[2]] two hours.',
      gaps: [
        { n: 1, answer: 'by', accept: ['by'] },
        { n: 2, answer: 'for', accept: ['for'] },
      ],
      explain: '解析 5',
      vocab: [{ w: 'bus' }],
    },
  ],
  media: { img_chess: 'media/img_chess.png' },
}

const manifest: QuizPackManifest = {
  packId: PACK_ID,
  version: VERSION,
  schemaVersion: 1,
  name: 'KET 阅读 Part 1–5',
  count: 5,
  sha256: 'd'.repeat(64),
  rawBytes: 100,
  path: 'pack.json',
}

let name: string
let db: IDBDatabase
let opCounter = 0

function opId(): string {
  opCounter += 1
  return `op_dev_${String(opCounter).padStart(4, '0')}_aaaaaa`
}

async function answer(sessionId: string, qid: string, value: QuizAnswer, now: number, position?: number) {
  return saveQuizAnswer(db, { sessionId, qid, answer: value, position, opId: opId(), deviceId: DEVICE, now })
}

beforeEach(async () => {
  name = `ket2-quiz-session-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installQuizPackData(db, { pack, packManifest: manifest })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('quiz session lifecycle (AC-Q01 / AC-Q03)', () => {
  it('starts a practice session with the answerable questions (shuffled, D-274)', async () => {
    const { duplicate, resumed, session } = await startQuizSession(db, {
      packId: PACK_ID,
      mode: 'practice',
      opId: opId(),
      deviceId: DEVICE,
      now: 1_000,
    })
    expect({ duplicate, resumed }).toEqual({ duplicate: false, resumed: false })
    expect(session).toMatchObject({
      mode: 'practice',
      packId: PACK_ID,
      packVersion: VERSION,
      answers: {},
      flags: {},
      skipped: {},
      position: 0,
      status: 'draft',
      startedAt: 1_000,
      activeMs: 0,
      runningSince: 1_000,
    })
    // D-274：练习开局打乱题目顺序——集合不变、顺序随机
    expect([...session.qids].sort()).toEqual(['q001', 'q002', 'r2s1q1', 'r5s1'])
    expect(session.deadlineAt).toBeUndefined()
    expect(await get(db, 'events', session.sessionId.replace('qs_', 'op_'))).toMatchObject({
      module: 'quiz',
      type: 'start',
      itemId: session.sessionId,
      payload: { mode: 'practice', total: 4, partId: null },
    })
  })

  it('resumes the draft of the same scope, is idempotent per opId and scopes by part', async () => {
    const first = await startQuizSession(db, { packId: PACK_ID, mode: 'practice', opId: 'op_dev_0001_aaaaaa', deviceId: DEVICE, now: 1_000 })
    const again = await startQuizSession(db, { packId: PACK_ID, mode: 'practice', opId: 'op_dev_0002_bbbbbb', deviceId: DEVICE, now: 2_000 })
    expect(again).toMatchObject({ duplicate: false, resumed: true })
    expect(again.session.sessionId).toBe(first.session.sessionId)
    expect(await count(db, 'events')).toBe(1)

    const retry = await startQuizSession(db, { packId: PACK_ID, mode: 'practice', opId: 'op_dev_0001_aaaaaa', deviceId: DEVICE, now: 3_000 })
    expect(retry).toMatchObject({ duplicate: true, resumed: false })
    expect(retry.session.sessionId).toBe(first.session.sessionId)

    const part = await startQuizSession(db, { packId: PACK_ID, mode: 'practice', partId: 'p1', opId: opId(), deviceId: DEVICE, now: 4_000 })
    expect(part).toMatchObject({ resumed: false })
    // D-274：练习开局乱序——同一 Part 的题目集合不变，顺序随机
    expect([...part.session.qids].sort()).toEqual(['q001', 'q002'])
    expect(part.session.partId).toBe('p1')

    const subset = await startQuizSession(db, {
      packId: PACK_ID,
      mode: 'practice',
      qids: ['q001', 'r2s1', 'nope', 'q001'],
      opId: opId(),
      deviceId: DEVICE,
      now: 5_000,
    })
    expect(subset.session.qids).toEqual(['q001'])
  })

  it('refuses impossible starts', async () => {
    const base = { mode: 'practice' as const, deviceId: DEVICE, now: 1_000 }
    await expect(startQuizSession(db, { ...base, packId: 'nope', opId: opId() })).rejects.toThrow(
      'quiz pack not installed: nope',
    )
    await expect(startQuizSession(db, { ...base, packId: PACK_ID, partId: 'p9', opId: opId() })).rejects.toThrow(
      'quiz part not found: p9',
    )
    await expect(startQuizSession(db, { ...base, packId: PACK_ID, qids: ['r2s1'], opId: opId() })).rejects.toThrow(
      'quiz session has no questions',
    )
    await expect(startQuizSession(db, { ...base, packId: PACK_ID, mode: 'mock', opId: opId() })).rejects.toThrow(
      'mock session requires a positive durationMs',
    )
  })

  it('autosaves answers, flags, skips and position, and restores them after exit', async () => {
    const { session } = await startQuizSession(db, { packId: PACK_ID, mode: 'practice', opId: opId(), deviceId: DEVICE, now: 0 })
    const id = session.sessionId

    await answer(id, 'q001', 0, 1_000)
    await answer(id, 'q001', 1, 2_000, 1)
    await setQuizFlag(db, { sessionId: id, qid: 'q002', flagged: true, opId: opId(), deviceId: DEVICE, now: 3_000 })
    await answer(id, 'r2s1q1', 0, 3_500)
    await skipQuizQuestion(db, { sessionId: id, qid: 'r2s1q1', opId: opId(), deviceId: DEVICE, now: 4_000 })
    const moved = await setQuizPosition(db, { sessionId: id, position: 99, now: 5_000 })
    expect(moved.position).toBe(3)

    const restored = await getQuizSession(db, id)
    expect(restored).toMatchObject({
      status: 'draft',
      answers: { q001: 1 },
      flags: { q002: true },
      skipped: { r2s1q1: true },
      position: 3,
      activeMs: 5_000,
      runningSince: 5_000,
      updatedAt: 5_000,
    })
    const loaded = await loadQuizSession(db, id)
    expect([...(loaded?.questions ?? [])].map((question) => question.id).sort()).toEqual([
      'q001',
      'q002',
      'r2s1',
      'r2s1q1',
      'r5s1',
    ])
    expect(await loadQuizSession(db, 'qs_missing')).toBeUndefined()

    const events = await getAll<{ type: string }>(db, 'events')
    expect(events.map((event) => event.type).sort()).toEqual(['answer', 'answer', 'answer', 'flag', 'skip', 'start'])

    // 作答会清掉跳过标记；同 opId 重放不重复写
    const opIdAnswer = opId()
    await saveQuizAnswer(db, { sessionId: id, qid: 'r2s1q1', answer: 1, opId: opIdAnswer, deviceId: DEVICE, now: 6_000 })
    const replay = await saveQuizAnswer(db, { sessionId: id, qid: 'r2s1q1', answer: 0, opId: opIdAnswer, deviceId: DEVICE, now: 6_500 })
    expect(replay).toMatchObject({ duplicate: true })
    expect((await getQuizSession(db, id))?.skipped).toEqual({})
    expect((await getQuizSession(db, id))?.answers.r2s1q1).toBe(1)

    const drafts = await listDraftQuizSessions(db, { packId: PACK_ID })
    expect(drafts).toHaveLength(1)
    expect((await getLatestDraftQuizSession(db, { packId: PACK_ID, partId: 'p1' }))).toBeUndefined()
    expect((await getLatestDraftQuizSession(db, { packId: PACK_ID, mode: 'practice' }))?.sessionId).toBe(id)
  })

  it('rejects answers that do not belong to the session or the question', async () => {
    const { session } = await startQuizSession(db, { packId: PACK_ID, mode: 'practice', opId: opId(), deviceId: DEVICE, now: 0 })
    const id = session.sessionId
    await expect(answer(id, 'q001', 3, 1_000)).rejects.toThrow('quiz answer does not match question: q001')
    await expect(answer(id, 'r5s1', { 9: 'x' }, 1_000)).rejects.toThrow('quiz answer does not match question: r5s1')
    await expect(answer(id, 'r2s1', 0, 1_000)).rejects.toThrow('quiz question not in session: r2s1')
    await expect(answer('qs_nope', 'q001', 0, 1_000)).rejects.toThrow('quiz session not found: qs_nope')
    await expect(
      setQuizFlag(db, { sessionId: id, qid: 'nope', flagged: true, opId: opId(), deviceId: DEVICE }),
    ).rejects.toThrow('quiz question not in session: nope')
    expect((await getQuizSession(db, id))?.answers).toEqual({})
  })
})

describe('mock exam timing (AC-Q02)', () => {
  it('stops the clock while paused and keeps the remaining time', async () => {
    const { session } = await startQuizSession(db, {
      packId: PACK_ID,
      mode: 'mock',
      durationMs: 60_000,
      opId: opId(),
      deviceId: DEVICE,
      now: 0,
    })
    expect(session.deadlineAt).toBe(60_000)
    expect(remainingMs(session, 10_000)).toBe(50_000)

    const paused = await pauseQuizSession(db, { sessionId: session.sessionId, now: 10_000 })
    expect(paused).toMatchObject({ activeMs: 10_000, pausedAt: 10_000 })
    expect(paused.runningSince).toBeUndefined()
    expect(remainingMs(paused, 999_999)).toBe(50_000)
    expect(isTimeUp(paused, 999_999)).toBe(false)
    // 暂停中再暂停、暂停中作答都不计时
    expect(await pauseQuizSession(db, { sessionId: session.sessionId, now: 20_000 })).toMatchObject({
      activeMs: 10_000,
      pausedAt: 10_000,
    })
    const saved = await answer(session.sessionId, 'q001', 1, 30_000)
    expect(saved.session.activeMs).toBe(10_000)

    const resumed = await resumeQuizSession(db, { sessionId: session.sessionId, opId: opId(), deviceId: DEVICE, now: 40_000 })
    expect(resumed.session).toMatchObject({ runningSince: 40_000, deadlineAt: 90_000, activeMs: 10_000 })
    expect(resumed.session.pausedAt).toBeUndefined()
    expect(remainingMs(resumed.session, 45_000)).toBe(45_000)
  })

  it('keeps the absolute deadline when the page is reopened', async () => {
    const { session } = await startQuizSession(db, {
      packId: PACK_ID,
      mode: 'mock',
      durationMs: 60_000,
      opId: opId(),
      deviceId: DEVICE,
      now: 0,
    })
    await answer(session.sessionId, 'q001', 1, 20_000)
    const reopened = await resumeQuizSession(db, { sessionId: session.sessionId, opId: opId(), deviceId: DEVICE, now: 35_000 })
    expect(reopened.session).toMatchObject({ activeMs: 20_000, runningSince: 35_000, deadlineAt: 60_000 })
    expect(remainingMs(reopened.session, 35_000)).toBe(25_000)
    expect(isTimeUp(reopened.session, 60_000)).toBe(true)
    expect(remainingMs(reopened.session, 90_000)).toBe(0)
  })

  it('submits with the real active time and locks the answers', async () => {
    const { session } = await startQuizSession(db, {
      packId: PACK_ID,
      mode: 'mock',
      durationMs: 60_000,
      opId: opId(),
      deviceId: DEVICE,
      now: 0,
    })
    const id = session.sessionId
    await pauseQuizSession(db, { sessionId: id, now: 10_000 })
    await resumeQuizSession(db, { sessionId: id, opId: opId(), deviceId: DEVICE, now: 40_000 })
    await answer(id, 'q001', 1, 45_000)
    const submitted = await submitQuizSession(db, { sessionId: id, opId: 'op_dev_0100_aaaaaa', deviceId: DEVICE, now: 50_000 })

    expect(submitted.duplicate).toBe(false)
    expect(submitted.session).toMatchObject({ status: 'submitted', activeMs: 20_000, submittedAt: 50_000 })
    expect(submitted.session.runningSince).toBeUndefined()
    expect(submitted.session.pausedAt).toBeUndefined()
    expect(submitted.session.deadlineAt).toBeUndefined()
    expect(submitted.result.durationMs).toBe(20_000)

    await expect(answer(id, 'q001', 0, 51_000)).rejects.toThrow('quiz session is not editable: submitted')
    await expect(setQuizFlag(db, { sessionId: id, qid: 'q001', flagged: true, opId: opId(), deviceId: DEVICE })).rejects.toThrow(
      'quiz session is not editable: submitted',
    )
    await expect(skipQuizQuestion(db, { sessionId: id, qid: 'q001', opId: opId(), deviceId: DEVICE })).rejects.toThrow(
      'quiz session is not editable: submitted',
    )
    await expect(pauseQuizSession(db, { sessionId: id })).rejects.toThrow('quiz session is not editable: submitted')

    const again = await submitQuizSession(db, { sessionId: id, opId: opId(), deviceId: DEVICE, now: 60_000 })
    expect(again.duplicate).toBe(true)
    expect(again.result).toEqual(submitted.result)
    const events = await getAll<{ type: string }>(db, 'events', 'submit', 'type')
    expect(events).toHaveLength(1)
    expect((await getQuizReport(db, id))?.result).toEqual(submitted.result)
    expect(await getQuizReport(db, 'qs_nope')).toBeUndefined()
  })
})

describe('report and wrong book (AC-Q04 / AC-Q06 / AC-Q07)', () => {
  async function runSession(now: number, wrongAgain = false) {
    const { session } = await startQuizSession(db, { packId: PACK_ID, mode: 'practice', opId: opId(), deviceId: DEVICE, now })
    const id = session.sessionId
    await answer(id, 'q001', 1, now + 1_000)
    await answer(id, 'q002', wrongAgain ? 2 : 1, now + 2_000)
    await skipQuizQuestion(db, { sessionId: id, qid: 'r2s1q1', opId: opId(), deviceId: DEVICE, now: now + 3_000 })
    await answer(id, 'r5s1', { 1: 'by', 2: 'for ' }, now + 4_000)
    return submitQuizSession(db, { sessionId: id, opId: opId(), deviceId: DEVICE, now: now + 5_000 })
  }

  it('builds the report, stores the wrong snapshots and never writes cards or reviews', async () => {
    const { result } = await runSession(0)
    expect(result).toMatchObject({
      mode: 'practice',
      packId: PACK_ID,
      packVersion: VERSION,
      score: 3,
      total: 5,
      pct: 60,
      durationMs: 5_000,
      answered: 3,
      unanswered: 1,
    })
    expect([...result.byPart].sort((a, b) => a.partId.localeCompare(b.partId))).toEqual([
      { partId: 'p1', name: 'Part 1 · 告示与标识', score: 1, total: 2, pct: 50 },
      { partId: 'p2', name: 'Part 2 · 匹配', score: 0, total: 1, pct: 0 },
      { partId: 'p5', name: 'Part 5 · 完形填空', score: 2, total: 2, pct: 100 },
    ])
    expect(result.wrongs.map((item) => item.qid).sort()).toEqual(['q002', 'r2s1q1'])
    const wrongQ002 = result.wrongs.find((item) => item.qid === 'q002')
    expect(wrongQ002).toMatchObject({
      kindZh: '邮件',
      prompt: 'Why was this email sent?',
      yourAnswer: 'Y',
      correctAnswer: 'X',
      unanswered: false,
      explain: '解析 2',
      vocab: [{ w: 'office' }],
    })
    expect(result.wrongs.find((item) => item.qid === 'r2s1q1')).toMatchObject({
      unanswered: true,
      skipped: true,
    })

    const [submitEvent] = await getAll<{ payload: { wrongs: unknown[] } }>(db, 'events', 'submit', 'type')
    expect(submitEvent?.payload.wrongs).toHaveLength(2)
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)
  })

  it('aggregates the wrong book by qid with counts and the latest snapshot', async () => {
    await runSession(0)
    await runSession(100_000, true)

    const wrongs = await listQuizWrongs(db)
    expect(wrongs.map((entry) => [entry.qid, entry.count, entry.lastAt])).toEqual([
      ['q002', 2, 105_000],
      ['r2s1q1', 2, 105_000],
    ])
    expect(wrongs[0]).toMatchObject({ packId: PACK_ID, packVersion: VERSION, partId: 'p1' })
    expect(wrongs[0]?.item.yourAnswer).toBe('Z')
    expect(wrongs[1]?.item).toMatchObject({ skipped: true, unanswered: true })

    expect(await listQuizWrongs(db, { packId: PACK_ID })).toHaveLength(2)
    expect(await listQuizWrongs(db, { packId: 'other' })).toEqual([])
  })
})

describe('pack update (AC-Q05)', () => {
  it('keeps an open session on its own version and starts new sessions on the new one', async () => {
    const { session } = await startQuizSession(db, { packId: PACK_ID, mode: 'practice', opId: opId(), deviceId: DEVICE, now: 0 })
    await answer(session.sessionId, 'q001', 1, 1_000)

    const next: QuizPack = {
      ...pack,
      version: '2026.12.15.1',
      questions: pack.questions.map((question) =>
        question.id === 'q001' ? { ...question, text: 'Join the Drama Club!', answer: 2 } : question,
      ),
    }
    await installQuizPackData(db, { pack: next, packManifest: { ...manifest, version: '2026.12.15.1' } })

    const old = await loadQuizSession(db, session.sessionId)
    expect(old?.questions.find((question) => question.id === 'q001')).toMatchObject({
      text: 'Join the Chess Club!',
      answer: 1,
    })
    const submitted = await submitQuizSession(db, { sessionId: session.sessionId, opId: opId(), deviceId: DEVICE, now: 2_000 })
    expect(submitted.result).toMatchObject({ packVersion: VERSION, score: 1, total: 5 })

    const fresh = await startQuizSession(db, { packId: PACK_ID, mode: 'practice', opId: opId(), deviceId: DEVICE, now: 3_000 })
    expect(fresh).toMatchObject({ resumed: false })
    expect(fresh.session.packVersion).toBe('2026.12.15.1')
    const freshQuestions = await loadQuizSession(db, fresh.session.sessionId)
    expect(freshQuestions?.questions.find((question) => question.id === 'q001')).toMatchObject({
      text: 'Join the Drama Club!',
      answer: 2,
    })
  })
})

describe('mock exam start and result list (T-152)', () => {
  it('starts a mock from the installed pack with the registered size and duration', async () => {
    const { session } = await startMockQuizSession(db, {
      packId: PACK_ID,
      opId: opId(),
      deviceId: DEVICE,
      now: 1_000,
      random: () => 0,
    })
    // 测试题库只有 4 道可作答题：抽不满 20 题时给全部，文本块不进题集，按 Part 升序
    expect([...session.qids].sort()).toEqual(['q001', 'q002', 'r2s1q1', 'r5s1'])
    expect(session.qids.slice(0, 2).sort()).toEqual(['q001', 'q002'])
    expect(session.qids.slice(2)).toEqual(['r2s1q1', 'r5s1'])
    expect(session).toMatchObject({ mode: 'mock', deadlineAt: 1_000 + MOCK_DURATION_MS })
    expect(remainingMs(session, 1_000)).toBe(MOCK_DURATION_MS)

    // 每次开考都是新会话（题集已落盘，续考走草稿）
    const second = await startMockQuizSession(db, { packId: PACK_ID, opId: opId(), deviceId: DEVICE, now: 2_000 })
    expect(second).toMatchObject({ duplicate: false, resumed: false })
    expect(second.session.sessionId).not.toBe(session.sessionId)
    expect((await listDraftQuizSessions(db, { packId: PACK_ID, mode: 'mock' }))).toHaveLength(2)
  })

  it('refuses to start a mock without an installed pack', async () => {
    await expect(
      startMockQuizSession(db, { packId: 'nope', opId: opId(), deviceId: DEVICE }),
    ).rejects.toThrow('quiz pack not installed: nope')
  })

  it('lists submitted results newest first and filters by pack, mode and part', async () => {
    const practice = await startQuizSession(db, { packId: PACK_ID, mode: 'practice', partId: 'p1', opId: opId(), deviceId: DEVICE, now: 0 })
    await answer(practice.session.sessionId, 'q001', 1, 1_000)
    await submitQuizSession(db, { sessionId: practice.session.sessionId, opId: opId(), deviceId: DEVICE, now: 2_000 })

    const mock = await startMockQuizSession(db, { packId: PACK_ID, opId: opId(), deviceId: DEVICE, now: 10_000 })
    await answer(mock.session.sessionId, 'q002', 0, 11_000)
    await submitQuizSession(db, { sessionId: mock.session.sessionId, opId: opId(), deviceId: DEVICE, now: 12_000 })

    const all = await listQuizResults(db)
    expect(all.map((result) => result.mode)).toEqual(['mock', 'practice'])
    expect(all[0]?.submittedAt).toBe(12_000)
    expect(await listQuizResults(db, { mode: 'practice' })).toHaveLength(1)
    expect(await listQuizResults(db, { packId: PACK_ID, partId: 'p1' })).toHaveLength(1)
    expect(await listQuizResults(db, { packId: 'other' })).toEqual([])
    const [mockResult] = await listQuizResults(db, { mode: 'mock' })
    expect(mockResult?.partId).toBeUndefined()
    expect(mockResult).toMatchObject({ score: 1, total: 5, answered: 1 })
  })
})
