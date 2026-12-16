import { hasSpeakingModule } from '@/core/pack'
import {
  allSpeakingTurnsAnswered,
  assertSpeakingAnswer,
  assertSpeakingStatusTransition,
  isSpeakingSessionEditable,
  speakingSessionId,
  summarizeSpeakingSession,
  withSpeakingAnswer,
  type SpeakingAnswerKind,
  type SpeakingDegradeReason,
  type SpeakingResult,
  type SpeakingSession,
  type SpeakingTurnAnswer,
  type SpeakingUnscoredReason,
  type SpeakingWeakWord,
} from '@/core/speaking'
import { get, getAll, idbRequest, txDone } from '@/platform/idb'
import type { SpeakingSceneRecord } from '@/services/content/speaking'

interface SpeakingEventRecord {
  opId: string
  ts: number
  module: 'speaking'
  type: 'start' | 'turn' | 'skip' | 'degrade' | 'complete'
  /** 场景 id（start / complete）或轮次 id（turn / skip / degrade）。 */
  itemId: string
  sessionId: string
  deviceId: string
  payload?: Record<string, unknown>
}

export interface SpeakingSessionUpdate {
  duplicate: boolean
  session: SpeakingSession
}

function requireSession(record: unknown, sessionId: string): SpeakingSession {
  if (!record) throw new Error(`speaking session not found: ${sessionId}`)
  return record as SpeakingSession
}

function requireEditable(session: SpeakingSession): void {
  if (!isSpeakingSessionEditable(session.status)) {
    throw new Error(`speaking session is not editable: ${session.status}`)
  }
}

function requireResult(record: unknown, sessionId: string): SpeakingResult {
  if (!record) throw new Error(`speaking result not found: ${sessionId}`)
  return record as SpeakingResult
}

function abort(tx: IDBTransaction, done: Promise<void>): void {
  try {
    tx.abort()
  } catch {
    // already completed/aborted
  }
  void done.catch(() => {})
}

export interface StartSpeakingSessionInput {
  packId: string
  sceneId: string
  opId: string
  deviceId: string
  now?: number
}

export interface StartSpeakingSessionResult {
  duplicate: boolean
  /** 同场景已有未完成会话：直接续用，不新建（docs/spec/03 §7「可重开 / 续练」）。 */
  resumed: boolean
  session: SpeakingSession
}

/**
 * 开始一次场景对话：写 `speakingSessions`（active）+ `events(speaking/start)`。
 *
 * 同 `opId` 重复调用返回原会话；同场景已有未完成会话时续用，不丢弃已答轮次。
 * **不写 cards / reviews**：口语不改 FSRS（D-175 第 3 条）。
 */
export async function startSpeakingSession(
  db: IDBDatabase,
  input: StartSpeakingSessionInput,
): Promise<StartSpeakingSessionResult> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['packs', 'speakingScenes', 'speakingSessions', 'events'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const scenes = tx.objectStore('speakingScenes')
  const sessions = tx.objectStore('speakingSessions')
  const events = tx.objectStore('events')

  try {
    const existingEvent = (await idbRequest(events.get(input.opId))) as SpeakingEventRecord | undefined
    if (existingEvent) {
      const session = requireSession(
        await idbRequest(sessions.get(existingEvent.sessionId)),
        existingEvent.sessionId,
      )
      await done
      return { duplicate: true, resumed: false, session }
    }

    const pack = (await idbRequest(packs.get(input.packId))) as
      | { status?: string; version?: string; modules?: string[] }
      | undefined
    if (!pack || pack.status !== 'installed' || !hasSpeakingModule(pack)) {
      throw new Error(`speaking pack not installed: ${input.packId}`)
    }
    const record = (await idbRequest(scenes.get(input.sceneId))) as SpeakingSceneRecord | undefined
    if (!record || record.packId !== input.packId) {
      throw new Error(`speaking scene not found: ${input.sceneId}`)
    }

    const drafts = (await idbRequest(
      sessions.index('sceneId').getAll(input.sceneId),
    )) as SpeakingSession[]
    const resumable = drafts
      .filter((session) => session.status === 'active' && session.packVersion === record.version)
      .sort((a, b) => b.updatedAt - a.updatedAt)[0]
    if (resumable) {
      await done
      return { duplicate: false, resumed: true, session: resumable }
    }

    const sessionId = speakingSessionId(input.opId)
    const session: SpeakingSession = {
      sessionId,
      packId: input.packId,
      packVersion: record.version,
      sceneId: input.sceneId,
      turnIds: record.scene.turns.map((turn) => turn.turnId),
      answers: [],
      turnIndex: 0,
      status: 'active',
      startedAt: now,
      updatedAt: now,
    }
    await idbRequest(sessions.put(session))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'speaking',
        type: 'start',
        itemId: input.sceneId,
        sessionId,
        deviceId: input.deviceId,
        payload: {
          packId: input.packId,
          packVersion: record.version,
          mode: record.scene.mode,
          topic: record.scene.topic,
          total: session.turnIds.length,
        },
      } satisfies SpeakingEventRecord),
    )
    await done
    return { duplicate: false, resumed: false, session }
  } catch (error) {
    abort(tx, done)
    throw error
  }
}

export async function getSpeakingSession(
  db: IDBDatabase,
  sessionId: string,
): Promise<SpeakingSession | undefined> {
  return get<SpeakingSession>(db, 'speakingSessions', sessionId)
}

/** 未完成会话（最近更新在前）；`packId` 省略时取全部。 */
export async function listActiveSpeakingSessions(
  db: IDBDatabase,
  packId?: string,
): Promise<SpeakingSession[]> {
  const active = await getAll<SpeakingSession>(db, 'speakingSessions', 'active', 'status')
  return active
    .filter((session) => !packId || session.packId === packId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getLatestActiveSpeakingSession(
  db: IDBDatabase,
  sceneId: string,
): Promise<SpeakingSession | undefined> {
  const rows = await getAll<SpeakingSession>(db, 'speakingSessions', sceneId, 'sceneId')
  return rows.filter((session) => session.status === 'active').sort((a, b) => b.updatedAt - a.updatedAt)[0]
}

export interface AnswerSpeakingTurnInput {
  sessionId: string
  turnId: string
  kind: SpeakingAnswerKind
  /** `kind = 'text'` 的回答内容。 */
  text?: string
  /** `kind = 'speech'` 且评到分时必填（0..100）。 */
  score?: number
  weakWords?: SpeakingWeakWord[]
  /** 未评分原因（文字 / 跳过 / 降级）。 */
  reason?: SpeakingUnscoredReason
  opId: string
  deviceId: string
  now?: number
}

/**
 * 回答一轮：写会话答案 + `events(speaking/turn)`（语音 / 文字）或 `events(speaking/skip)`（跳过）。
 *
 * 同 `opId` 幂等；同一轮重试会覆盖上一条答案。**只存评分摘要与文字**，不存音频（§5）。
 */
export async function answerSpeakingTurn(
  db: IDBDatabase,
  input: AnswerSpeakingTurnInput,
): Promise<SpeakingSessionUpdate> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['speakingSessions', 'events'], 'readwrite')
  const done = txDone(tx)
  const sessions = tx.objectStore('speakingSessions')
  const events = tx.objectStore('events')

  try {
    if (await idbRequest(events.get(input.opId))) {
      const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
      await done
      return { duplicate: true, session }
    }
    const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
    requireEditable(session)
    if (!session.turnIds.includes(input.turnId)) {
      throw new Error(`speaking turn not in session: ${input.turnId}`)
    }

    const scored = input.kind === 'speech' && typeof input.score === 'number'
    const answer: SpeakingTurnAnswer = {
      turnId: input.turnId,
      kind: input.kind,
      scored,
      ...(input.kind === 'text' ? { text: (input.text ?? '').trim() } : {}),
      ...(scored ? { score: input.score as number } : {}),
      ...(scored && input.weakWords ? { weakWords: input.weakWords } : {}),
      ...(scored ? {} : { reason: input.reason ?? (input.kind === 'text' ? 'text' : 'skip') }),
      at: now,
    }
    assertSpeakingAnswer(answer)
    const next = withSpeakingAnswer(session, answer, now)
    await idbRequest(sessions.put(next))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'speaking',
        type: input.kind === 'skip' ? 'skip' : 'turn',
        itemId: input.turnId,
        sessionId: input.sessionId,
        deviceId: input.deviceId,
        payload: {
          kind: input.kind,
          scored,
          score: scored ? (input.score as number) : null,
          reason: scored ? null : (answer.reason ?? null),
          weakWords: scored ? (input.weakWords ?? []) : null,
        },
      } satisfies SpeakingEventRecord),
    )
    await done
    return { duplicate: false, session: next }
  } catch (error) {
    abort(tx, done)
    throw error
  }
}

export interface RecordSpeakingDegradeInput {
  sessionId: string
  turnId: string
  reason: SpeakingDegradeReason
  opId: string
  deviceId: string
  now?: number
}

/**
 * 降级事件（麦克风拒绝 / 讯飞不可用 / 离线 TTS 失败）：只记 `events(speaking/degrade)`，
 * **不写答案、不阻断**——孩子随后可重试、文字替代或跳过（docs/spec/03 §7 / §10.4）。
 */
export async function recordSpeakingDegrade(
  db: IDBDatabase,
  input: RecordSpeakingDegradeInput,
): Promise<{ duplicate: boolean }> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['speakingSessions', 'events'], 'readwrite')
  const done = txDone(tx)
  const sessions = tx.objectStore('speakingSessions')
  const events = tx.objectStore('events')

  try {
    if (await idbRequest(events.get(input.opId))) {
      await done
      return { duplicate: true }
    }
    const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
    requireEditable(session)
    if (!session.turnIds.includes(input.turnId)) {
      throw new Error(`speaking turn not in session: ${input.turnId}`)
    }
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'speaking',
        type: 'degrade',
        itemId: input.turnId,
        sessionId: input.sessionId,
        deviceId: input.deviceId,
        payload: { reason: input.reason },
      } satisfies SpeakingEventRecord),
    )
    await done
    return { duplicate: false }
  } catch (error) {
    abort(tx, done)
    throw error
  }
}

export interface CompleteSpeakingSessionInput {
  sessionId: string
  opId: string
  deviceId: string
  now?: number
}

export interface CompleteSpeakingSessionResult {
  duplicate: boolean
  session: SpeakingSession
  result: SpeakingResult
}

/**
 * 完成对话：评分汇总 → 写 `speakingResults` + `events(speaking/complete)` + 会话置 `completed`，同一事务。
 *
 * 预设轮次全部走完即完成（不要求满分、不要求全部评分）；失败整体回滚；已完成再调用只返回原成绩。
 * **不写 cards / reviews**（AC-S05）。
 */
export async function completeSpeakingSession(
  db: IDBDatabase,
  input: CompleteSpeakingSessionInput,
): Promise<CompleteSpeakingSessionResult> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(
    ['speakingSessions', 'speakingResults', 'speakingScenes', 'events'],
    'readwrite',
  )
  const done = txDone(tx)
  const sessions = tx.objectStore('speakingSessions')
  const results = tx.objectStore('speakingResults')
  const scenes = tx.objectStore('speakingScenes')
  const events = tx.objectStore('events')

  try {
    const session = requireSession(await idbRequest(sessions.get(input.sessionId)), input.sessionId)
    if (session.status === 'completed') {
      const result = requireResult(await idbRequest(results.get(input.sessionId)), input.sessionId)
      await done
      return { duplicate: true, session, result }
    }
    if (!allSpeakingTurnsAnswered(session)) {
      throw new Error(`speaking session has unanswered turns: ${input.sessionId}`)
    }

    const record = (await idbRequest(scenes.get(session.sceneId))) as SpeakingSceneRecord | undefined
    if (!record || record.packId !== session.packId) {
      throw new Error(`speaking scene not found: ${session.sceneId}`)
    }
    if (record.version !== session.packVersion) {
      throw new Error(`speaking scene version mismatch: ${session.sceneId}`)
    }

    const result = summarizeSpeakingSession({
      session,
      scene: record.scene,
      completedAt: now,
      opId: input.opId,
    })
    assertSpeakingStatusTransition(session.status, 'completed')
    const completed: SpeakingSession = { ...session, status: 'completed', completedAt: now, updatedAt: now }

    await idbRequest(results.put(result))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'speaking',
        type: 'complete',
        itemId: session.sceneId,
        sessionId: input.sessionId,
        deviceId: input.deviceId,
        payload: {
          packId: result.packId,
          packVersion: result.packVersion,
          mode: result.mode,
          topic: result.topic,
          total: result.total,
          scoredCount: result.scoredCount,
          score: result.score,
          unscored: result.unscored,
        },
      } satisfies SpeakingEventRecord),
    )
    await idbRequest(sessions.put(completed))
    await done
    return { duplicate: false, session: completed, result }
  } catch (error) {
    abort(tx, done)
    throw error
  }
}

export async function getSpeakingResult(
  db: IDBDatabase,
  sessionId: string,
): Promise<SpeakingResult | undefined> {
  return get<SpeakingResult>(db, 'speakingResults', sessionId)
}

export interface SpeakingResultQuery {
  packId?: string
  sceneId?: string
}

/** 已完成成绩列表，最近完成在前（模块首页「最近成绩」与场景状态用）。 */
export async function listSpeakingResults(
  db: IDBDatabase,
  query: SpeakingResultQuery = {},
): Promise<SpeakingResult[]> {
  const results = await getAll<SpeakingResult>(db, 'speakingResults')
  return results
    .filter(
      (result) =>
        (!query.packId || result.packId === query.packId) &&
        (!query.sceneId || result.sceneId === query.sceneId),
    )
    .sort((a, b) => b.completedAt - a.completedAt)
}

/** 成绩报告：结果自带每轮文本，卸载口语包后仍可查看（会话可能已随包删除）。 */
export async function getSpeakingReport(
  db: IDBDatabase,
  sessionId: string,
): Promise<{ session?: SpeakingSession; result: SpeakingResult } | undefined> {
  const [session, result] = await Promise.all([
    getSpeakingSession(db, sessionId),
    getSpeakingResult(db, sessionId),
  ])
  return result ? { ...(session ? { session } : {}), result } : undefined
}
