import { hasReadingModule } from '@/core/pack'
import { readingProgressKey, type ReadingPassage } from '@/core/reading'
import { get, getAll, idbRequest, txDone } from '@/platform/idb'

/** 跟读单次记录（D-302：长程记录，只留最近 N 次；原始录音不落库）。 */
export interface ReadingReadAloudEntry {
  sid: string
  score?: number
  scored: boolean
  at: number
}

/** 跟读摘要（docs/spec/04 §10.3）：次数、最近分数与最近若干次历史。 */
export interface ReadingReadAloudSummary {
  count: number
  lastScore?: number
  updatedAt: number
  history?: ReadingReadAloudEntry[]
}

/** 跟读历史最多保留条数 */
const READ_ALOUD_HISTORY_LIMIT = 20

export interface ReadingProgress {
  key: string
  packId: string
  passageId: string
  /** 当前句（从 0 起）。 */
  sentenceIndex: number
  completedAt?: number
  readAloud?: ReadingReadAloudSummary
  updatedAt: number
}

interface ReadingEventRecord {
  opId: string
  ts: number
  module: 'passage'
  type: 'start' | 'complete' | 'play-fail' | 'lookup' | 'read-aloud'
  itemId: string
  sid?: string
  deviceId: string
  payload?: Record<string, unknown>
}

interface PassageRecord {
  packId?: string
  passage?: ReadingPassage
}

export async function getReadingProgress(
  db: IDBDatabase,
  packId: string,
  passageId: string,
): Promise<ReadingProgress | undefined> {
  return get<ReadingProgress>(db, 'readingProgress', readingProgressKey(packId, passageId))
}

/** 包内全部阅读进度（模块首页的「继续上次」与列表状态用）；按最近更新倒序，只读。 */
export async function listReadingProgress(
  db: IDBDatabase,
  packId: string,
): Promise<ReadingProgress[]> {
  const rows = await getAll<ReadingProgress>(db, 'readingProgress', packId, 'packId')
  return rows.sort((a, b) => b.updatedAt - a.updatedAt)
}

function blankProgress(packId: string, passageId: string, now: number): ReadingProgress {
  return { key: readingProgressKey(packId, passageId), packId, passageId, sentenceIndex: 0, updatedAt: now }
}

function clampIndex(passage: ReadingPassage, index: number): number {
  const last = Math.max(0, passage.sentences.length - 1)
  if (!Number.isFinite(index)) return 0
  return Math.min(Math.max(0, Math.trunc(index)), last)
}

async function requireContent(
  packs: IDBObjectStore,
  passages: IDBObjectStore,
  packId: string,
  passageId: string,
): Promise<ReadingPassage> {
  const pack = (await idbRequest(packs.get(packId))) as { status?: string } | undefined
  if (!pack || pack.status !== 'installed' || !hasReadingModule(pack)) {
    throw new Error(`reading pack not installed: ${packId}`)
  }
  const record = (await idbRequest(passages.get(passageId))) as PassageRecord | undefined
  if (!record?.passage || record.packId !== packId) {
    throw new Error(`reading passage not found: ${passageId}`)
  }
  return record.passage
}

function abort(tx: IDBTransaction, done: Promise<void>): void {
  try {
    tx.abort()
  } catch {
    // already completed/aborted
  }
  void done.catch(() => {})
}

export interface StartReadingInput {
  packId: string
  passageId: string
  opId: string
  deviceId: string
  now?: number
}

export interface StartReadingResult {
  duplicate: boolean
  progress: ReadingProgress
}

/**
 * 开始阅读：写 `events(passage/start)`，首次进入时建进度记录。
 * 同 `opId` 重复调用返回原进度；重读已完成的篇不覆盖 `completedAt`。
 */
export async function startReading(db: IDBDatabase, input: StartReadingInput): Promise<StartReadingResult> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['packs', 'readingPassages', 'readingProgress', 'events'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const passages = tx.objectStore('readingPassages')
  const progressStore = tx.objectStore('readingProgress')
  const events = tx.objectStore('events')

  try {
    const key = readingProgressKey(input.packId, input.passageId)
    if (await idbRequest(events.get(input.opId))) {
      const progress = (await idbRequest(progressStore.get(key))) as ReadingProgress | undefined
      await done
      if (!progress) throw new Error(`reading progress not found: ${key}`)
      return { duplicate: true, progress }
    }

    await requireContent(packs, passages, input.packId, input.passageId)
    const existing = (await idbRequest(progressStore.get(key))) as ReadingProgress | undefined
    const progress = existing ?? blankProgress(input.packId, input.passageId, now)
    if (!existing) await idbRequest(progressStore.put(progress))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'passage',
        type: 'start',
        itemId: input.passageId,
        deviceId: input.deviceId,
        payload: {
          packId: input.packId,
          sentenceIndex: progress.sentenceIndex,
          completed: progress.completedAt !== undefined,
        },
      } satisfies ReadingEventRecord),
    )
    await done
    return { duplicate: false, progress }
  } catch (error) {
    abort(tx, done)
    throw error
  }
}

export interface SaveReadingPositionInput {
  packId: string
  passageId: string
  sentenceIndex: number
  now?: number
}

/** 保存停留句（纯界面状态，不写事件）；刷新 / 重进按它恢复。 */
export async function saveReadingPosition(
  db: IDBDatabase,
  input: SaveReadingPositionInput,
): Promise<ReadingProgress> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['packs', 'readingPassages', 'readingProgress'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const passages = tx.objectStore('readingPassages')
  const progressStore = tx.objectStore('readingProgress')

  try {
    const passage = await requireContent(packs, passages, input.packId, input.passageId)
    const key = readingProgressKey(input.packId, input.passageId)
    const existing = (await idbRequest(progressStore.get(key))) as ReadingProgress | undefined
    const progress: ReadingProgress = {
      ...(existing ?? blankProgress(input.packId, input.passageId, now)),
      sentenceIndex: clampIndex(passage, input.sentenceIndex),
      updatedAt: now,
    }
    await idbRequest(progressStore.put(progress))
    await done
    return progress
  } catch (error) {
    abort(tx, done)
    throw error
  }
}

export interface CompleteReadingInput {
  packId: string
  passageId: string
  opId: string
  deviceId: string
  now?: number
}

export interface CompleteReadingResult {
  duplicate: boolean
  /** 之前已读完：本次不重复计（docs/spec/04 §4），不写新的 complete 事件。 */
  alreadyCompleted: boolean
  progress: ReadingProgress
}

/**
 * 读完一篇：写 `events(passage/complete)` + 进度 `completedAt`，同一事务。
 * 不写 cards / reviews（阅读完成不改 FSRS，§4）；同 `opId` 幂等；已完成的篇不重复计。
 */
export async function completeReading(
  db: IDBDatabase,
  input: CompleteReadingInput,
): Promise<CompleteReadingResult> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['packs', 'readingPassages', 'readingProgress', 'events'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const passages = tx.objectStore('readingPassages')
  const progressStore = tx.objectStore('readingProgress')
  const events = tx.objectStore('events')

  try {
    const key = readingProgressKey(input.packId, input.passageId)
    const existing = (await idbRequest(progressStore.get(key))) as ReadingProgress | undefined
    if (await idbRequest(events.get(input.opId))) {
      await done
      if (!existing) throw new Error(`reading progress not found: ${key}`)
      return { duplicate: true, alreadyCompleted: true, progress: existing }
    }

    const passage = await requireContent(packs, passages, input.packId, input.passageId)
    if (existing?.completedAt !== undefined) {
      await done
      return { duplicate: false, alreadyCompleted: true, progress: existing }
    }

    const progress: ReadingProgress = {
      ...(existing ?? blankProgress(input.packId, input.passageId, now)),
      completedAt: now,
      updatedAt: now,
    }
    await idbRequest(progressStore.put(progress))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'passage',
        type: 'complete',
        itemId: input.passageId,
        deviceId: input.deviceId,
        payload: {
          packId: input.packId,
          sentences: passage.sentences.length,
          readAloud: progress.readAloud ?? null,
        },
      } satisfies ReadingEventRecord),
    )
    await done
    return { duplicate: false, alreadyCompleted: false, progress }
  } catch (error) {
    abort(tx, done)
    throw error
  }
}

export interface RecordPlayFailureInput {
  packId: string
  passageId: string
  sid?: string
  reason?: string
  opId: string
  deviceId: string
  now?: number
}

/** 逐句播放失败：只记 `events(passage/play-fail)`；页面据此提示并允许跳过（§7）。 */
export async function recordPlayFailure(
  db: IDBDatabase,
  input: RecordPlayFailureInput,
): Promise<{ duplicate: boolean }> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['packs', 'readingPassages', 'events'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const passages = tx.objectStore('readingPassages')
  const events = tx.objectStore('events')

  try {
    if (await idbRequest(events.get(input.opId))) {
      await done
      return { duplicate: true }
    }
    await requireContent(packs, passages, input.packId, input.passageId)
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'passage',
        type: 'play-fail',
        itemId: input.passageId,
        ...(input.sid ? { sid: input.sid } : {}),
        deviceId: input.deviceId,
        payload: { packId: input.packId, reason: input.reason ?? null },
      } satisfies ReadingEventRecord),
    )
    await done
    return { duplicate: false }
  } catch (error) {
    abort(tx, done)
    throw error
  }
}

export interface RecordReadAloudInput {
  packId: string
  passageId: string
  sid: string
  /** 是否评到分；讯飞不可用 / 拒权时为 false，只记一次尝试。 */
  scored: boolean
  /** 0..100；`scored=true` 时必填。 */
  score?: number
  reason?: string
  opId: string
  deviceId: string
  now?: number
}

export interface RecordReadAloudResult {
  duplicate: boolean
  progress: ReadingProgress
}

/**
 * 跟读一句：写 `events(passage/read-aloud)` + 进度里的跟读摘要。
 * 评分不写 FSRS、不写 cards / reviews（AC-R05）；原始录音由页面按口语的生命周期删除，不进库。
 */
export async function recordReadAloud(
  db: IDBDatabase,
  input: RecordReadAloudInput,
): Promise<RecordReadAloudResult> {
  const now = input.now ?? Date.now()
  if (input.scored && !(typeof input.score === 'number' && Number.isFinite(input.score))) {
    throw new Error('read-aloud score must be a finite number')
  }
  const tx = db.transaction(['packs', 'readingPassages', 'readingProgress', 'events'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const passages = tx.objectStore('readingPassages')
  const progressStore = tx.objectStore('readingProgress')
  const events = tx.objectStore('events')

  try {
    const key = readingProgressKey(input.packId, input.passageId)
    if (await idbRequest(events.get(input.opId))) {
      const progress = (await idbRequest(progressStore.get(key))) as ReadingProgress | undefined
      await done
      if (!progress) throw new Error(`reading progress not found: ${key}`)
      return { duplicate: true, progress }
    }

    const passage = await requireContent(packs, passages, input.packId, input.passageId)
    if (!passage.sentences.some((sentence) => sentence.sid === input.sid)) {
      throw new Error(`reading sentence not found: ${input.sid}`)
    }
    const existing = (await idbRequest(progressStore.get(key))) as ReadingProgress | undefined
    const lastScore = input.scored ? (input.score as number) : existing?.readAloud?.lastScore
    const entry: ReadingReadAloudEntry = {
      sid: input.sid,
      scored: input.scored,
      at: now,
      ...(input.scored ? { score: input.score as number } : {}),
    }
    const history = [...(existing?.readAloud?.history ?? []), entry].slice(-READ_ALOUD_HISTORY_LIMIT)
    const progress: ReadingProgress = {
      ...(existing ?? blankProgress(input.packId, input.passageId, now)),
      readAloud: {
        count: (existing?.readAloud?.count ?? 0) + 1,
        ...(lastScore === undefined ? {} : { lastScore }),
        updatedAt: now,
        history,
      },
      updatedAt: now,
    }
    await idbRequest(progressStore.put(progress))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'passage',
        type: 'read-aloud',
        itemId: input.passageId,
        sid: input.sid,
        deviceId: input.deviceId,
        payload: {
          packId: input.packId,
          scored: input.scored,
          score: input.scored ? (input.score as number) : null,
          reason: input.reason ?? null,
        },
      } satisfies ReadingEventRecord),
    )
    await done
    return { duplicate: false, progress }
  } catch (error) {
    abort(tx, done)
    throw error
  }
}

export interface RecordLookupInput {
  passageId: string
  sid?: string
  word: string
  eid?: string
  opId: string
  deviceId: string
  now?: number
}

/** 查词事件（docs/spec/04 §10.3，可选）：只记事实，不写学习数据。 */
export async function recordLookup(
  db: IDBDatabase,
  input: RecordLookupInput,
): Promise<{ duplicate: boolean }> {
  const now = input.now ?? Date.now()
  const word = input.word.trim()
  if (!word) throw new Error('lookup word is required')
  const tx = db.transaction('events', 'readwrite')
  const done = txDone(tx)
  const events = tx.objectStore('events')

  try {
    if (await idbRequest(events.get(input.opId))) {
      await done
      return { duplicate: true }
    }
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'passage',
        type: 'lookup',
        itemId: input.passageId,
        ...(input.sid ? { sid: input.sid } : {}),
        deviceId: input.deviceId,
        payload: { word, eid: input.eid ?? null },
      } satisfies ReadingEventRecord),
    )
    await done
    return { duplicate: false }
  } catch (error) {
    abort(tx, done)
    throw error
  }
}
