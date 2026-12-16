/**
 * 本地增量队列与检查点（D-201 / spec 08 §4.1）。
 *
 * - reviews / events：按 `(ts, opId)` 全序游标增量扫描（append-only）。
 * - cards：按 `(updatedAt, key)` 游标增量扫描。
 * - 其余小集合：整店读取，按「上次确认的 canonical 指纹」跳过未变化记录。
 * - 队列只存**引用** `q:<kind>:<id>`，发送时读当前值；失败按指数退避重试，不阻塞学习。
 * - 增量扫描结果少于「上次确认后新增条数」时回退整店扫描（防时钟回拨漏记录）。
 */
import {
  canonicalJson,
  isTerminalSession,
  type SyncConflict,
  type SyncKind,
  type SyncRecord,
} from '@/core/sync-merge'
import { count, get, getAll, idbRequest, txDone, type StoreName } from '@/platform/idb'

type Rec = Record<string, unknown>

export interface TsCursor {
  ts: number
  opId: string
}

export interface CardCursor {
  updatedAt: number
  key: string
}

export interface SyncState {
  k: 'state'
  /** 已拉取到的服务端 revision。 */
  rev: number
  cursors: {
    reviews: TsCursor | null
    events: TsCursor | null
    cards: CardCursor | null
  }
  /** 上次成功推送后各店条数；用于发现「游标之后写入的旧 ts 记录」。 */
  ackedCounts: { reviews: number; events: number; cards: number }
  /** `${kind}:${id}` → 上次确认的 canonical 指纹（小集合去重用）。 */
  ackedFingerprints: Record<string, string>
  lastPushAt?: number
  lastPullAt?: number
  updatedAt: number
}

export interface SyncQueueItem {
  k: string
  kind: SyncKind
  id: string
  queuedAt: number
  attempts: number
  nextAttemptAt: number
}

export interface SyncReport {
  k: 'report'
  conflicts: Array<SyncConflict & { at: number }>
  updatedAt: number
}

const STATE_KEY = 'state'
const REPORT_KEY = 'report'
const LOCK_KEY = 'lock'
const QUEUE_PREFIX = 'q:'
const REPORT_LIMIT = 200
const BACKOFF_BASE_MS = 60_000
const BACKOFF_MAX_MS = 2 * 60 * 60 * 1000

export function defaultSyncState(now = Date.now()): SyncState {
  return {
    k: STATE_KEY,
    rev: 0,
    cursors: { reviews: null, events: null, cards: null },
    ackedCounts: { reviews: 0, events: 0, cards: 0 },
    ackedFingerprints: {},
    updatedAt: now,
  }
}

export async function getSyncState(db: IDBDatabase): Promise<SyncState> {
  const stored = await get<SyncState>(db, 'sync', STATE_KEY)
  if (!stored) return defaultSyncState(0)
  const base = defaultSyncState(stored.updatedAt ?? 0)
  return {
    ...base,
    ...stored,
    k: STATE_KEY,
    cursors: { ...base.cursors, ...(stored.cursors ?? {}) },
    ackedCounts: { ...base.ackedCounts, ...(stored.ackedCounts ?? {}) },
    ackedFingerprints: { ...(stored.ackedFingerprints ?? {}) },
  }
}

export async function saveSyncState(db: IDBDatabase, state: SyncState): Promise<void> {
  const tx = db.transaction('sync', 'readwrite')
  const done = txDone(tx)
  await idbRequest(tx.objectStore('sync').put({ ...state, k: STATE_KEY }))
  await done
}

export function queueKey(kind: SyncKind, id: string): string {
  return `${QUEUE_PREFIX}${kind}:${id}`
}

/** canonical JSON 的 SHA-256 前 32 位十六进制；用于跳过未变化的小集合记录。 */
export async function fingerprint(data: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalJson(data))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32)
}

const KIND_STORES: Record<SyncKind, { store: StoreName; keyField: string }> = {
  review: { store: 'reviews', keyField: 'opId' },
  event: { store: 'events', keyField: 'opId' },
  card: { store: 'cards', keyField: 'key' },
  pet: { store: 'pet', keyField: 'k' },
  setting: { store: 'settings', keyField: 'k' },
  wordDay: { store: 'meta', keyField: 'k' },
  partProgress: { store: 'meta', keyField: 'k' },
  readingProgress: { store: 'readingProgress', keyField: 'key' },
  quizSession: { store: 'quizSessions', keyField: 'sessionId' },
  quizResult: { store: 'quizResults', keyField: 'sessionId' },
  speakingSession: { store: 'speakingSessions', keyField: 'sessionId' },
  speakingResult: { store: 'speakingResults', keyField: 'sessionId' },
  pack: { store: 'packs', keyField: 'packId' },
}

function packProjection(record: Rec): Rec {
  return { packId: record.packId, version: record.version, status: record.status }
}

/** 读取某条同步记录的当前值；已装包只带 `packId/version/status`（不带包体）。 */
export async function readSyncRecord(
  db: IDBDatabase,
  kind: SyncKind,
  id: string,
): Promise<Rec | undefined> {
  const target = KIND_STORES[kind]
  const record = await get<Rec>(db, target.store, id)
  if (!record) return undefined
  return kind === 'pack' ? packProjection(record) : record
}

export async function listQueue(db: IDBDatabase): Promise<SyncQueueItem[]> {
  const rows = await getAll<SyncQueueItem & { kind?: string }>(db, 'sync')
  return rows
    .filter((row) => typeof row.k === 'string' && row.k.startsWith(QUEUE_PREFIX) && row.kind)
    .sort((a, b) => a.queuedAt - b.queuedAt || a.k.localeCompare(b.k))
}

export async function dueQueueItems(
  db: IDBDatabase,
  now: number,
  limit: number,
): Promise<SyncQueueItem[]> {
  const items = await listQueue(db)
  return items.filter((item) => item.nextAttemptAt <= now).slice(0, Math.max(0, limit))
}

async function scanByTs(
  db: IDBDatabase,
  store: 'reviews' | 'events',
  cursor: TsCursor | null,
): Promise<Rec[]> {
  if (!cursor) return getAll<Rec>(db, store)
  const rows = await getAll<Rec>(db, store, IDBKeyRange.lowerBound(cursor.ts), 'ts')
  return rows.filter((row) => {
    const ts = Number(row.ts)
    if (!Number.isFinite(ts)) return false
    return ts > cursor.ts || (ts === cursor.ts && String(row.opId) > cursor.opId)
  })
}

async function scanCards(db: IDBDatabase, cursor: CardCursor | null): Promise<Rec[]> {
  if (!cursor) return getAll<Rec>(db, 'cards')
  const rows = await getAll<Rec>(db, 'cards', IDBKeyRange.lowerBound(cursor.updatedAt), 'updatedAt')
  return rows.filter((row) => {
    const updatedAt = Number(row.updatedAt)
    if (!Number.isFinite(updatedAt)) return false
    return updatedAt > cursor.updatedAt || (updatedAt === cursor.updatedAt && String(row.key) > cursor.key)
  })
}

/** 小集合：整店读取，只保留「终态会话 / 已装包 / 各自的全部记录」。 */
async function readSmallKinds(db: IDBDatabase): Promise<Array<{ kind: SyncKind; id: string; data: Rec }>> {
  const [settings, pet, meta, reading, quizSessions, quizResults, speakingSessions, speakingResults, packs] =
    await Promise.all([
      getAll<Rec>(db, 'settings'),
      get<Rec>(db, 'pet', 'state'),
      getAll<Rec>(db, 'meta'),
      getAll<Rec>(db, 'readingProgress'),
      getAll<Rec>(db, 'quizSessions'),
      getAll<Rec>(db, 'quizResults'),
      getAll<Rec>(db, 'speakingSessions'),
      getAll<Rec>(db, 'speakingResults'),
      getAll<Rec>(db, 'packs'),
    ])

  const out: Array<{ kind: SyncKind; id: string; data: Rec }> = []
  const push = (kind: SyncKind, record: Rec, keyField: string): void => {
    const id = String(record[keyField] ?? '')
    if (id) out.push({ kind, id, data: record })
  }

  for (const record of settings) push('setting', record, 'k')
  if (pet) push('pet', pet, 'k')
  for (const record of meta) {
    const key = String(record.k ?? '')
    if (key.startsWith('wordDay:')) push('wordDay', record, 'k')
    else if (key.startsWith('partProgress:')) push('partProgress', record, 'k')
  }
  for (const record of reading) push('readingProgress', record, 'key')
  for (const record of quizSessions) {
    if (isTerminalSession('quizSession', record)) push('quizSession', record, 'sessionId')
  }
  for (const record of quizResults) push('quizResult', record, 'sessionId')
  for (const record of speakingSessions) {
    if (isTerminalSession('speakingSession', record)) push('speakingSession', record, 'sessionId')
  }
  for (const record of speakingResults) push('speakingResult', record, 'sessionId')
  for (const record of packs) {
    if (record.status !== 'installed') continue
    const data = packProjection(record)
    out.push({ kind: 'pack', id: String(data.packId), data })
  }
  return out
}

export interface CollectResult {
  queued: number
  /** 触发整店回退扫描的店（时钟回拨或游标漏记录的信号）。 */
  fullScan: string[]
}

/** 扫描本地变更并把脏记录引用写入待同步队列（已入队的引用不重复写）。 */
export async function collectDirty(
  db: IDBDatabase,
  now = Date.now(),
  options: { forceFull?: boolean } = {},
): Promise<CollectResult> {
  const state = await getSyncState(db)
  const refs: Array<{ kind: SyncKind; id: string }> = []
  const fullScan: string[] = []

  for (const [kind, store] of [
    ['review', 'reviews'],
    ['event', 'events'],
  ] as const) {
    const total = await count(db, store)
    const cursor = options.forceFull ? null : state.cursors[store]
    let rows = await scanByTs(db, store, cursor)
    const expected = total - state.ackedCounts[store]
    if (options.forceFull || (expected > 0 && rows.length < expected)) {
      rows = await getAll<Rec>(db, store)
      fullScan.push(store)
    }
    for (const row of rows) {
      const id = String(row.opId ?? '')
      if (id) refs.push({ kind, id })
    }
  }

  const cardTotal = await count(db, 'cards')
  let cardRows = await scanCards(db, options.forceFull ? null : state.cursors.cards)
  const cardExpected = cardTotal - state.ackedCounts.cards
  if (options.forceFull || (cardExpected > 0 && cardRows.length < cardExpected)) {
    cardRows = await getAll<Rec>(db, 'cards')
    fullScan.push('cards')
  }
  for (const row of cardRows) {
    const id = String(row.key ?? '')
    if (id) refs.push({ kind: 'card', id })
  }

  for (const entry of await readSmallKinds(db)) {
    const known = state.ackedFingerprints[`${entry.kind}:${entry.id}`]
    if (known && known === (await fingerprint(entry.data))) continue
    refs.push({ kind: entry.kind, id: entry.id })
  }

  const existing = new Set((await listQueue(db)).map((item) => item.k))
  const fresh = refs.filter((ref) => !existing.has(queueKey(ref.kind, ref.id)))
  if (fresh.length) {
    const tx = db.transaction('sync', 'readwrite')
    const done = txDone(tx)
    const store = tx.objectStore('sync')
    for (const ref of fresh) {
      store.put({
        k: queueKey(ref.kind, ref.id),
        kind: ref.kind,
        id: ref.id,
        queuedAt: now,
        attempts: 0,
        nextAttemptAt: now,
      } satisfies SyncQueueItem)
    }
    await done
  }

  return { queued: fresh.length, fullScan }
}

export interface PushBatch {
  items: SyncQueueItem[]
  records: SyncRecord[]
  /** 源记录已不存在的引用（包已卸载等）：直接出队，不发送。 */
  dropped: SyncQueueItem[]
}

/** 按队列引用读取当前值，组装一次推送批次。 */
export async function buildPushBatch(db: IDBDatabase, items: SyncQueueItem[]): Promise<PushBatch> {
  const records: SyncRecord[] = []
  const dropped: SyncQueueItem[] = []
  for (const item of items) {
    const data = await readSyncRecord(db, item.kind, item.id)
    if (!data) dropped.push(item)
    else records.push({ kind: item.kind, id: item.id, data })
  }
  return { items, records, dropped }
}

function laterTsCursor(current: TsCursor | null, ts: number, opId: string): TsCursor {
  if (!current) return { ts, opId }
  if (ts > current.ts || (ts === current.ts && opId > current.opId)) return { ts, opId }
  return current
}

function laterCardCursor(current: CardCursor | null, updatedAt: number, key: string): CardCursor {
  if (!current) return { updatedAt, key }
  if (updatedAt > current.updatedAt || (updatedAt === current.updatedAt && key > current.key)) {
    return { updatedAt, key }
  }
  return current
}

/** 推送成功后：出队、推进游标、记录小集合指纹与各店条数。 */
export async function ackPushed(
  db: IDBDatabase,
  batch: PushBatch,
  now = Date.now(),
): Promise<SyncState> {
  const state = await getSyncState(db)
  const next: SyncState = {
    ...state,
    cursors: { ...state.cursors },
    ackedFingerprints: { ...state.ackedFingerprints },
    lastPushAt: now,
    updatedAt: now,
  }

  for (const record of batch.records) {
    if (record.kind === 'review' || record.kind === 'event') {
      const store = record.kind === 'review' ? 'reviews' : 'events'
      const ts = Number(record.data.ts)
      if (!Number.isFinite(ts)) continue
      next.cursors[store] = laterTsCursor(next.cursors[store], ts, String(record.data.opId ?? record.id))
    } else if (record.kind === 'card') {
      const updatedAt = Number(record.data.updatedAt)
      if (!Number.isFinite(updatedAt)) continue
      next.cursors.cards = laterCardCursor(next.cursors.cards, updatedAt, String(record.data.key ?? record.id))
    } else {
      next.ackedFingerprints[`${record.kind}:${record.id}`] = await fingerprint(record.data)
    }
  }

  next.ackedCounts = {
    reviews: await count(db, 'reviews'),
    events: await count(db, 'events'),
    cards: await count(db, 'cards'),
  }

  const tx = db.transaction('sync', 'readwrite')
  const done = txDone(tx)
  const store = tx.objectStore('sync')
  for (const item of [...batch.items, ...batch.dropped]) store.delete(item.k)
  store.put(next)
  await done
  return next
}

export function backoffMs(attempts: number): number {
  return Math.min(BACKOFF_BASE_MS * 2 ** Math.max(0, attempts - 1), BACKOFF_MAX_MS)
}

/** 推送失败：留在队列里并按指数退避排下次尝试。 */
export async function markQueueFailed(
  db: IDBDatabase,
  items: SyncQueueItem[],
  now = Date.now(),
): Promise<void> {
  if (!items.length) return
  const tx = db.transaction('sync', 'readwrite')
  const done = txDone(tx)
  const store = tx.objectStore('sync')
  for (const item of items) {
    const attempts = item.attempts + 1
    store.put({ ...item, attempts, nextAttemptAt: now + backoffMs(attempts) } satisfies SyncQueueItem)
  }
  await done
}

/** 单写者租约：多标签页只有一个发起同步（spec 08 §7）。 */
export async function acquireSyncLock(
  db: IDBDatabase,
  owner: string,
  now = Date.now(),
  ttlMs = 60_000,
): Promise<boolean> {
  const tx = db.transaction('sync', 'readwrite')
  const done = txDone(tx)
  const store = tx.objectStore('sync')
  const current = (await idbRequest(store.get(LOCK_KEY))) as
    | { owner?: string; expiresAt?: number }
    | undefined
  if (current && current.owner !== owner && Number(current.expiresAt ?? 0) > now) {
    await done
    return false
  }
  await idbRequest(store.put({ k: LOCK_KEY, owner, expiresAt: now + ttlMs }))
  await done
  return true
}

export async function releaseSyncLock(db: IDBDatabase, owner: string): Promise<void> {
  const tx = db.transaction('sync', 'readwrite')
  const done = txDone(tx)
  const store = tx.objectStore('sync')
  const current = (await idbRequest(store.get(LOCK_KEY))) as { owner?: string } | undefined
  if (current?.owner === owner) await idbRequest(store.delete(LOCK_KEY))
  await done
}

export async function getSyncReport(db: IDBDatabase): Promise<SyncReport> {
  const stored = await get<SyncReport>(db, 'sync', REPORT_KEY)
  return {
    k: REPORT_KEY,
    conflicts: Array.isArray(stored?.conflicts) ? stored.conflicts : [],
    updatedAt: Number(stored?.updatedAt ?? 0),
  }
}

/** 冲突报告追加（最新在前，最多 200 条）；同一 `(kind, id, reason)` 只保留最新一条。 */
export async function appendSyncConflicts(
  db: IDBDatabase,
  conflicts: readonly SyncConflict[],
  now = Date.now(),
): Promise<SyncReport> {
  const report = await getSyncReport(db)
  const stamped = conflicts.map((conflict) => ({ ...conflict, at: now }))
  const merged = [...stamped, ...report.conflicts]
  const seen = new Set<string>()
  const deduped = merged.filter((conflict) => {
    const key = `${conflict.kind}:${conflict.id}:${conflict.reason}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const next: SyncReport = {
    k: REPORT_KEY,
    conflicts: deduped.slice(0, REPORT_LIMIT),
    updatedAt: now,
  }
  const tx = db.transaction('sync', 'readwrite')
  const done = txDone(tx)
  await idbRequest(tx.objectStore('sync').put(next))
  await done
  return next
}

export async function clearSyncConflicts(db: IDBDatabase, now = Date.now()): Promise<void> {
  const tx = db.transaction('sync', 'readwrite')
  const done = txDone(tx)
  await idbRequest(tx.objectStore('sync').put({ k: REPORT_KEY, conflicts: [], updatedAt: now }))
  await done
}
