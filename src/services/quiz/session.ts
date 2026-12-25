import { hasQuizModule } from '@/core/pack'
import {
  assertQuizAnswer,
  assertQuizStatusTransition,
  gradeSession,
  isAnswerable,
  isQuizSessionEditable,
  MOCK_DURATION_MS,
  MOCK_QUESTION_COUNT,
  partIdOf,
  pauseClock,
  resumeClock,
  sampleMockQids,
  shuffleQidsKeepingSets,
  startClock,
  touchClock,
  type QuizAnswer,
  type QuizMode,
  type QuizQuestion,
  type QuizResult,
  type QuizSession,
} from '@/core/quiz'
import { get, getAll, idbRequest, txDone } from '@/platform/idb'
import {
  getInstalledQuizPack,
  getQuizQuestions,
  quizQuestionKey,
  quizQuestionRange,
  type QuizPackRecord,
  type QuizQuestionRecord,
} from '@/services/content/quiz'

interface QuizEventRecord {
  opId: string
  ts: number
  module: 'quiz'
  type: 'start' | 'answer' | 'flag' | 'skip' | 'resume' | 'submit'
  itemId: string
  sessionId: string
  deviceId: string
  payload?: Record<string, unknown>
}

export interface QuizSessionUpdate {
  duplicate: boolean
  session: QuizSession
}

function requireSession(record: unknown, sessionId: string): QuizSession {
  if (!record) throw new Error(`quiz session not found: ${sessionId}`)
  return record as QuizSession
}

function requireEditable(session: QuizSession): void {
  if (!isQuizSessionEditable(session.status)) {
    throw new Error(`quiz session is not editable: ${session.status}`)
  }
}

function requireResult(record: unknown, sessionId: string): QuizResult {
  if (!record) throw new Error(`quiz result not found: ${sessionId}`)
  return record as QuizResult
}

function clampPosition(session: QuizSession, position: number): number {
  return Math.min(Math.max(0, Math.trunc(position)), Math.max(0, session.qids.length - 1))
}

export interface StartQuizSessionInput {
  packId: string
  mode: QuizMode
  partId?: string
  /** 指定题集（只练错题）；不传按 Part 或整包取题。 */
  qids?: readonly string[]
  /** 模拟考倒计时；练习模式忽略。 */
  durationMs?: number
  opId: string
  deviceId: string
  now?: number
}

export interface StartQuizSessionResult {
  duplicate: boolean
  /** 同范围已有未提交会话：直接续用，不新建。 */
  resumed: boolean
  session: QuizSession
}

/**
 * 开始练习或模拟考。写入 `quizSessions`（draft）+ `events(quiz/start)`。
 *
 * 同 `opId` 重复调用返回原会话；同包同模式同 Part 已有草稿时续用，
 * 不丢弃用户已答内容（docs/spec/02 §3.2「退出后可恢复」）。
 */
export async function startQuizSession(
  db: IDBDatabase,
  input: StartQuizSessionInput,
): Promise<StartQuizSessionResult> {
  const now = input.now ?? Date.now()
  if (
    input.mode === 'mock' &&
    !(typeof input.durationMs === 'number' && Number.isFinite(input.durationMs) && input.durationMs > 0)
  ) {
    throw new Error('mock session requires a positive durationMs')
  }

  const tx = db.transaction(['packs', 'quizQuestions', 'quizSessions', 'events'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const questions = tx.objectStore('quizQuestions')
  const sessions = tx.objectStore('quizSessions')
  const events = tx.objectStore('events')

  try {
    const existingEvent = (await idbRequest(events.get(input.opId))) as QuizEventRecord | undefined
    if (existingEvent) {
      const session = requireSession(
        await idbRequest(sessions.get(existingEvent.itemId)),
        existingEvent.itemId,
      )
      await done
      return { duplicate: true, resumed: false, session }
    }

    const pack = (await idbRequest(packs.get(input.packId))) as QuizPackRecord | undefined
    if (!pack || pack.status !== 'installed' || !hasQuizModule(pack)) {
      throw new Error(`quiz pack not installed: ${input.packId}`)
    }
    if (input.partId && !pack.parts.some((part) => part.partId === input.partId)) {
      throw new Error(`quiz part not found: ${input.partId}`)
    }

    if (!input.qids) {
      const drafts = (await idbRequest(sessions.index('packId').getAll(input.packId))) as QuizSession[]
      const resumable = drafts
        .filter(
          (session) =>
            session.status === 'draft' &&
            session.mode === input.mode &&
            (session.partId ?? undefined) === input.partId,
        )
        .sort((a, b) => b.updatedAt - a.updatedAt)[0]
      if (resumable) {
        await done
        return { duplicate: false, resumed: true, session: resumable }
      }
    }

    const records = (await idbRequest(
      questions.getAll(quizQuestionRange(pack.packId, pack.version)),
    )) as QuizQuestionRecord[]
    records.sort((a, b) => a.order - b.order)
    const byQid = new Map(records.map((record) => [record.qid, record.question]))
    let qids = input.qids
      ? [...new Set(input.qids)].filter((qid) => {
          const question = byQid.get(qid)
          return Boolean(question) && isAnswerable(question as QuizQuestion)
        })
      : records
          .filter(
            (record) =>
              isAnswerable(record.question) &&
              (!input.partId || partIdOf(record.question) === input.partId),
          )
          .map((record) => record.qid)
    // D-274 + D-292：练习开局打乱顺序（每次进入不一样，避免背题序）；同一篇（setId）的多空子题成组、组内保序。
    if (!input.qids) qids = shuffleQidsKeepingSets(qids, byQid)
    if (qids.length === 0) throw new Error('quiz session has no questions')

    const sessionId = `qs_${input.opId.slice(3)}`
    const session: QuizSession = {
      sessionId,
      mode: input.mode,
      packId: pack.packId,
      packVersion: pack.version,
      ...(input.partId ? { partId: input.partId } : {}),
      qids,
      answers: {},
      flags: {},
      skipped: {},
      position: 0,
      status: 'draft',
      startedAt: now,
      updatedAt: now,
      ...startClock(now, input.mode === 'mock' ? input.durationMs : undefined),
    }
    await idbRequest(sessions.put(session))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'quiz',
        type: 'start',
        itemId: sessionId,
        sessionId,
        deviceId: input.deviceId,
        payload: {
          mode: input.mode,
          packId: pack.packId,
          packVersion: pack.version,
          partId: input.partId ?? null,
          total: qids.length,
        },
      } satisfies QuizEventRecord),
    )
    await done
    return { duplicate: false, resumed: false, session }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}

export async function getQuizSession(
  db: IDBDatabase,
  sessionId: string,
): Promise<QuizSession | undefined> {
  return get<QuizSession>(db, 'quizSessions', sessionId)
}

export interface StartMockQuizSessionInput {
  packId: string
  opId: string
  deviceId: string
  now?: number
  /** 测试用：固定抽题顺序。 */
  random?: () => number
}

/**
 * 开一场模拟考：从已安装题库按 Part 轮流抽题（`sampleMockQids`），倒计时取登记值。
 * 抽到的题集随会话落盘；已有未提交的模拟考不会走到这里（页面先看草稿再决定续考）。
 */
export async function startMockQuizSession(
  db: IDBDatabase,
  input: StartMockQuizSessionInput,
): Promise<StartQuizSessionResult> {
  const pack = await getInstalledQuizPack(db, input.packId)
  if (!pack) throw new Error(`quiz pack not installed: ${input.packId}`)
  const questions = await getQuizQuestions(db, { packId: pack.packId, version: pack.version })
  const qids = sampleMockQids(questions, MOCK_QUESTION_COUNT, input.random)
  return startQuizSession(db, {
    packId: pack.packId,
    mode: 'mock',
    qids,
    durationMs: MOCK_DURATION_MS,
    opId: input.opId,
    deviceId: input.deviceId,
    ...(input.now === undefined ? {} : { now: input.now }),
  })
}

export interface DraftQuizSessionQuery {
  packId?: string
  mode?: QuizMode
  partId?: string
}

export async function listDraftQuizSessions(
  db: IDBDatabase,
  query: DraftQuizSessionQuery = {},
): Promise<QuizSession[]> {
  const drafts = await getAll<QuizSession>(db, 'quizSessions', 'draft', 'status')
  return drafts
    .filter(
      (session) =>
        (!query.packId || session.packId === query.packId) &&
        (!query.mode || session.mode === query.mode) &&
        (query.partId === undefined || session.partId === query.partId),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getLatestDraftQuizSession(
  db: IDBDatabase,
  query: DraftQuizSessionQuery = {},
): Promise<QuizSession | undefined> {
  return (await listDraftQuizSessions(db, query))[0]
}

/** 会话 + 本轮题目（含文本块），按会话题序。 */
export async function loadQuizSession(
  db: IDBDatabase,
  sessionId: string,
): Promise<{ session: QuizSession; questions: QuizQuestion[] } | undefined> {
  const session = await getQuizSession(db, sessionId)
  if (!session) return undefined
  const questions = await getQuizQuestions(db, {
    packId: session.packId,
    version: session.packVersion,
    qids: session.qids,
  })
  return { session, questions }
}

export interface SaveQuizAnswerInput {
  sessionId: string
  qid: string
  answer: QuizAnswer
  position?: number
  opId: string
  deviceId: string
  now?: number
}

/** 自动保存答案：只改 `quizSessions`，并记一条 `events(quiz/answer)`。提交后拒绝修改。 */
export async function saveQuizAnswer(
  db: IDBDatabase,
  input: SaveQuizAnswerInput,
): Promise<QuizSessionUpdate> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['quizSessions', 'quizQuestions', 'events'], 'readwrite')
  const done = txDone(tx)
  const sessions = tx.objectStore('quizSessions')
  const questions = tx.objectStore('quizQuestions')
  const events = tx.objectStore('events')

  try {
    if (await idbRequest(events.get(input.opId))) {
      const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
      await done
      return { duplicate: true, session }
    }
    const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
    requireEditable(session)
    if (!session.qids.includes(input.qid)) throw new Error(`quiz question not in session: ${input.qid}`)
    const record = (await idbRequest(
      questions.get(quizQuestionKey(session.packId, session.packVersion, input.qid)),
    )) as QuizQuestionRecord | undefined
    if (!record) throw new Error(`quiz question not found: ${input.qid}`)
    assertQuizAnswer(record.question, input.answer)

    const { [input.qid]: _skipped, ...skipped } = session.skipped
    const next: QuizSession = {
      ...session,
      ...touchClock(session, now),
      answers: { ...session.answers, [input.qid]: input.answer },
      skipped,
      ...(input.position !== undefined ? { position: clampPosition(session, input.position) } : {}),
      updatedAt: now,
    }
    await idbRequest(sessions.put(next))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'quiz',
        type: 'answer',
        itemId: input.qid,
        sessionId: input.sessionId,
        deviceId: input.deviceId,
      } satisfies QuizEventRecord),
    )
    await done
    return { duplicate: false, session: next }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}

export interface SetQuizPositionInput {
  sessionId: string
  position: number
  now?: number
}

/** 保存停留位置（纯界面状态，不写事件）。 */
export async function setQuizPosition(
  db: IDBDatabase,
  input: SetQuizPositionInput,
): Promise<QuizSession> {
  const now = input.now ?? Date.now()
  const tx = db.transaction('quizSessions', 'readwrite')
  const done = txDone(tx)
  const sessions = tx.objectStore('quizSessions')

  try {
    const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
    requireEditable(session)
    const next: QuizSession = {
      ...session,
      ...touchClock(session, now),
      position: clampPosition(session, input.position),
      updatedAt: now,
    }
    await idbRequest(sessions.put(next))
    await done
    return next
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}

export interface SetQuizFlagInput {
  sessionId: string
  qid: string
  flagged: boolean
  opId: string
  deviceId: string
  now?: number
}

/** 标记不确定：不影响得分（docs/spec/02 §10.4）。 */
export async function setQuizFlag(db: IDBDatabase, input: SetQuizFlagInput): Promise<QuizSessionUpdate> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['quizSessions', 'events'], 'readwrite')
  const done = txDone(tx)
  const sessions = tx.objectStore('quizSessions')
  const events = tx.objectStore('events')

  try {
    if (await idbRequest(events.get(input.opId))) {
      const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
      await done
      return { duplicate: true, session }
    }
    const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
    requireEditable(session)
    if (!session.qids.includes(input.qid)) throw new Error(`quiz question not in session: ${input.qid}`)

    const { [input.qid]: _flagged, ...flags } = session.flags
    const next: QuizSession = {
      ...session,
      ...touchClock(session, now),
      flags: input.flagged ? { ...flags, [input.qid]: true } : flags,
      updatedAt: now,
    }
    await idbRequest(sessions.put(next))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'quiz',
        type: 'flag',
        itemId: input.qid,
        sessionId: input.sessionId,
        deviceId: input.deviceId,
        payload: { flagged: input.flagged },
      } satisfies QuizEventRecord),
    )
    await done
    return { duplicate: false, session: next }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}

export interface SkipQuizQuestionInput {
  sessionId: string
  qid: string
  opId: string
  deviceId: string
  now?: number
}

/** 跳过：清掉该题答案并记为跳过；提交时按未答（错）处理并标注。 */
export async function skipQuizQuestion(
  db: IDBDatabase,
  input: SkipQuizQuestionInput,
): Promise<QuizSessionUpdate> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['quizSessions', 'events'], 'readwrite')
  const done = txDone(tx)
  const sessions = tx.objectStore('quizSessions')
  const events = tx.objectStore('events')

  try {
    if (await idbRequest(events.get(input.opId))) {
      const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
      await done
      return { duplicate: true, session }
    }
    const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
    requireEditable(session)
    if (!session.qids.includes(input.qid)) throw new Error(`quiz question not in session: ${input.qid}`)

    const { [input.qid]: _answer, ...answers } = session.answers
    const next: QuizSession = {
      ...session,
      ...touchClock(session, now),
      answers,
      skipped: { ...session.skipped, [input.qid]: true },
      updatedAt: now,
    }
    await idbRequest(sessions.put(next))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'quiz',
        type: 'skip',
        itemId: input.qid,
        sessionId: input.sessionId,
        deviceId: input.deviceId,
      } satisfies QuizEventRecord),
    )
    await done
    return { duplicate: false, session: next }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}

export interface PauseQuizSessionInput {
  sessionId: string
  now?: number
}

/** 暂停：停表（剩余时间冻结在暂停瞬间）。页面隐藏时也走这里。 */
export async function pauseQuizSession(
  db: IDBDatabase,
  input: PauseQuizSessionInput,
): Promise<QuizSession> {
  const now = input.now ?? Date.now()
  const tx = db.transaction('quizSessions', 'readwrite')
  const done = txDone(tx)
  const sessions = tx.objectStore('quizSessions')

  try {
    const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
    requireEditable(session)
    const next: QuizSession = { ...session, ...pauseClock(session, now), updatedAt: now }
    await idbRequest(sessions.put(next))
    await done
    return next
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}

export interface ResumeQuizSessionInput {
  sessionId: string
  opId: string
  deviceId: string
  now?: number
}

/**
 * 继续（暂停后恢复）或刷新后重新挂载：暂停的恢复剩余时间；此前在跑的按绝对时间算剩余。
 * 关闭期间的空档不计入活跃时间。
 */
export async function resumeQuizSession(
  db: IDBDatabase,
  input: ResumeQuizSessionInput,
): Promise<QuizSessionUpdate> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['quizSessions', 'events'], 'readwrite')
  const done = txDone(tx)
  const sessions = tx.objectStore('quizSessions')
  const events = tx.objectStore('events')

  try {
    if (await idbRequest(events.get(input.opId))) {
      const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
      await done
      return { duplicate: true, session }
    }
    const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
    requireEditable(session)
    const next: QuizSession = { ...session, ...resumeClock(session, now), updatedAt: now }
    await idbRequest(sessions.put(next))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'quiz',
        type: 'resume',
        itemId: input.sessionId,
        sessionId: input.sessionId,
        deviceId: input.deviceId,
      } satisfies QuizEventRecord),
    )
    await done
    return { duplicate: false, session: next }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}

export interface SubmitQuizSessionInput {
  sessionId: string
  opId: string
  deviceId: string
  now?: number
}

export interface SubmitQuizSessionResult {
  duplicate: boolean
  session: QuizSession
  result: QuizResult
}

/**
 * 提交：判分 → 写 `quizResults` + `events(quiz/submit)` + 会话置 `submitted`，同一事务。
 * 失败整体回滚，答案仍在草稿里可重试；已提交的会话再提交只返回原成绩，不重复计分。
 */
export async function submitQuizSession(
  db: IDBDatabase,
  input: SubmitQuizSessionInput,
): Promise<SubmitQuizSessionResult> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['quizSessions', 'quizResults', 'quizQuestions', 'packs', 'events'], 'readwrite')
  const done = txDone(tx)
  const sessions = tx.objectStore('quizSessions')
  const results = tx.objectStore('quizResults')
  const questions = tx.objectStore('quizQuestions')
  const packs = tx.objectStore('packs')
  const events = tx.objectStore('events')

  try {
    const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
    if (session.status === 'submitted') {
      const result = requireResult(await idbRequest(results.get(input.sessionId)), input.sessionId)
      await done
      return { duplicate: true, session, result }
    }

    assertQuizStatusTransition(session.status, 'submitting')
    const submitting: QuizSession = { ...session, status: 'submitting' }

    const pack = (await idbRequest(packs.get(session.packId))) as QuizPackRecord | undefined
    const records = (await idbRequest(
      questions.getAll(quizQuestionRange(session.packId, session.packVersion)),
    )) as QuizQuestionRecord[]
    const result = gradeSession({
      session: submitting,
      questions: new Map(records.map((record) => [record.qid, record.question])),
      partNames: new Map((pack?.parts ?? []).map((part) => [part.partId, part.name])),
      submittedAt: now,
      opId: input.opId,
    })
    assertQuizStatusTransition(submitting.status, 'submitted')

    // 提交后不再计时：活跃时间折到提交瞬间，计时字段清空。
    const clock = touchClock(submitting, now)
    const submitted: QuizSession = {
      ...submitting,
      activeMs: clock.activeMs,
      runningSince: undefined,
      pausedAt: undefined,
      deadlineAt: undefined,
      status: 'submitted',
      updatedAt: now,
      submittedAt: now,
    }

    await idbRequest(results.put(result))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'quiz',
        type: 'submit',
        itemId: input.sessionId,
        sessionId: input.sessionId,
        deviceId: input.deviceId,
        payload: {
          mode: result.mode,
          packId: result.packId,
          packVersion: result.packVersion,
          partId: result.partId ?? null,
          score: result.score,
          total: result.total,
          pct: result.pct,
          durationMs: result.durationMs,
          answered: result.answered,
          unanswered: result.unanswered,
          byPart: result.byPart,
          // 错题快照随事件落盘：错题本按 events 聚合，不新建表（docs/spec/02 §10.3）
          wrongs: result.wrongs,
        },
      } satisfies QuizEventRecord),
    )
    await idbRequest(sessions.put(submitted))
    await done
    return { duplicate: false, session: submitted, result }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}

export async function getQuizResult(
  db: IDBDatabase,
  sessionId: string,
): Promise<QuizResult | undefined> {
  return get<QuizResult>(db, 'quizResults', sessionId)
}

export interface QuizResultQuery {
  packId?: string
  mode?: QuizMode
  partId?: string
}

/** 已提交成绩列表，最近提交在前（模块首页「最近成绩」与 Part 状态用）。 */
export async function listQuizResults(
  db: IDBDatabase,
  query: QuizResultQuery = {},
): Promise<QuizResult[]> {
  const results = await getAll<QuizResult>(db, 'quizResults')
  return results
    .filter(
      (result) =>
        (!query.packId || result.packId === query.packId) &&
        (!query.mode || result.mode === query.mode) &&
        (!query.partId || result.partId === query.partId),
    )
    .sort((a, b) => b.submittedAt - a.submittedAt)
}

export async function getQuizReport(
  db: IDBDatabase,
  sessionId: string,
): Promise<{ session: QuizSession; result: QuizResult } | undefined> {
  const [session, result] = await Promise.all([
    getQuizSession(db, sessionId),
    getQuizResult(db, sessionId),
  ])
  return session && result ? { session, result } : undefined
}
