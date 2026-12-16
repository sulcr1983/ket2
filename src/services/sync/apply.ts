/**
 * 应用远端记录（spec 08 §4.2/§4.4/§4.5，D-201）。
 *
 * 一个读写事务覆盖全部受影响的店：要么整批合并生效，要么整体回滚。
 * 合并口径全部来自 `core/sync-merge` 的对称纯函数；这里只负责读写 IDB。
 */
import type { SettlementEventRecord } from '@/core/pet-replay'
import {
  diffSettings,
  isTerminalSession,
  mergeCard,
  mergeImmutable,
  mergePartProgress,
  mergePet,
  mergeReadingProgress,
  mergeWordDay,
  packMissingConflicts,
  unionByOpId,
  type ReviewLike,
  type SyncConflict,
  type SyncKind,
  type SyncRecord,
} from '@/core/sync-merge'
import { idbRequest, txDone } from '@/platform/idb'
import {
  appendSyncConflicts,
  fingerprint,
  getSyncState,
  readSyncRecord,
  saveSyncState,
} from './queue'

type Rec = Record<string, unknown>

export interface ApplyResult {
  written: Partial<Record<SyncKind, number>>
  conflicts: SyncConflict[]
  /** 形状不合法或非终态会话的记录数（不写入）。 */
  skipped: number
}

const APPLY_STORES = [
  'reviews',
  'events',
  'cards',
  'pet',
  'settings',
  'meta',
  'readingProgress',
  'quizSessions',
  'quizResults',
  'speakingSessions',
  'speakingResults',
  'packs',
] as const

function isRec(value: unknown): value is Rec {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function finite(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value)
}

/** 形状校验：只挡会破坏合并的缺字段记录，不做完整 schema 校验。 */
function normalize(record: SyncRecord): SyncRecord | undefined {
  if (!record || typeof record.id !== 'string' || !record.id) return undefined
  if (!isRec(record.data)) return undefined
  if (record.kind === 'review') {
    if (typeof record.data.cardKey !== 'string' || !record.data.cardKey) return undefined
    if (!finite(record.data.ts)) return undefined
    return { ...record, data: { ...record.data, opId: record.data.opId ?? record.id } }
  }
  if (record.kind === 'event') {
    if (!finite(record.data.ts) || typeof record.data.module !== 'string') return undefined
    return { ...record, data: { ...record.data, opId: record.data.opId ?? record.id } }
  }
  if (record.kind === 'card') return { ...record, data: { ...record.data, key: record.data.key ?? record.id } }
  return record
}

export async function applyRemoteRecords(
  db: IDBDatabase,
  records: readonly SyncRecord[],
  now = Date.now(),
): Promise<ApplyResult> {
  const byKind = new Map<SyncKind, SyncRecord[]>()
  let skipped = 0
  for (const raw of records) {
    const record = normalize(raw)
    if (!record) {
      skipped += 1
      continue
    }
    const bucket = byKind.get(record.kind)
    if (bucket) bucket.push(record)
    else byKind.set(record.kind, [record])
  }

  const conflicts: SyncConflict[] = []
  const written: Partial<Record<SyncKind, number>> = {}
  const bump = (kind: SyncKind, count = 1): void => {
    written[kind] = (written[kind] ?? 0) + count
  }

  const tx = db.transaction([...APPLY_STORES], 'readwrite')
  const done = txDone(tx)
  const reviews = tx.objectStore('reviews')
  const events = tx.objectStore('events')
  const cards = tx.objectStore('cards')
  const petStore = tx.objectStore('pet')
  const settings = tx.objectStore('settings')
  const meta = tx.objectStore('meta')
  const readingProgress = tx.objectStore('readingProgress')
  const quizSessions = tx.objectStore('quizSessions')
  const quizResults = tx.objectStore('quizResults')
  const speakingSessions = tx.objectStore('speakingSessions')
  const speakingResults = tx.objectStore('speakingResults')
  const packs = tx.objectStore('packs')

  try {
    const cardKeys = new Set<string>()
    let settlementTouched = false

    for (const [kind, store] of [
      ['review', reviews],
      ['event', events],
    ] as const) {
      const incoming = byKind.get(kind) ?? []
      if (!incoming.length) continue
      const locals: Rec[] = []
      for (const record of incoming) {
        const local = (await idbRequest(store.get(record.id))) as Rec | undefined
        if (local) locals.push(local)
      }
      const union = unionByOpId(kind, locals, incoming.map((record) => record.data))
      for (const record of [...union.inserted, ...union.replaced]) {
        await idbRequest(store.put(record))
      }
      bump(kind, union.inserted.length + union.replaced.length)
      conflicts.push(...union.conflicts)
      if (kind === 'review') {
        for (const record of incoming) cardKeys.add(String(record.data.cardKey))
      } else {
        settlementTouched =
          settlementTouched ||
          incoming.some((record) => record.data.module === 'pet' && record.data.type === 'settlement')
      }
    }

    const incomingCards = new Map((byKind.get('card') ?? []).map((record) => [record.id, record.data]))
    for (const key of incomingCards.keys()) cardKeys.add(key)
    for (const key of cardKeys) {
      if (!key) continue
      const local = (await idbRequest(cards.get(key))) as Rec | undefined
      const localReviews = (await idbRequest(
        reviews.index('cardKey').getAll(key),
      )) as unknown as ReviewLike[]
      const merged = mergeCard({ key, local, remote: incomingCards.get(key), reviews: localReviews })
      await idbRequest(cards.put(merged.card))
      bump('card')
      conflicts.push(...merged.conflicts)
    }

    const incomingPet = (byKind.get('pet') ?? [])[0]
    if (incomingPet || settlementTouched) {
      const localPet = (await idbRequest(petStore.get('state'))) as Rec | undefined
      const settlementEvents = (await idbRequest(
        events.index('module').getAll('pet'),
      )) as unknown as SettlementEventRecord[]
      const merged = mergePet(localPet ?? null, incomingPet?.data ?? null, settlementEvents)
      if (merged) {
        await idbRequest(petStore.put({ ...merged, k: 'state' }))
        bump('pet')
      }
    }

    const incomingSettings = byKind.get('setting') ?? []
    if (incomingSettings.length) {
      const locals: Rec[] = []
      for (const record of incomingSettings) {
        const local = (await idbRequest(settings.get(record.id))) as Rec | undefined
        if (local) locals.push(local)
      }
      conflicts.push(...diffSettings(locals, incomingSettings.map((record) => record.data)))
    }

    for (const record of byKind.get('wordDay') ?? []) {
      const local = (await idbRequest(meta.get(record.id))) as Rec | undefined
      const merged = mergeWordDay(local, record.data)
      if (merged) {
        await idbRequest(meta.put(merged))
        bump('wordDay')
      }
    }

    for (const record of byKind.get('partProgress') ?? []) {
      const local = (await idbRequest(meta.get(record.id))) as Rec | undefined
      const merged = mergePartProgress(local, record.data)
      await idbRequest(meta.put(merged.record))
      bump('partProgress')
      conflicts.push(...merged.conflicts)
    }

    for (const record of byKind.get('readingProgress') ?? []) {
      const local = (await idbRequest(readingProgress.get(record.id))) as Rec | undefined
      const merged = mergeReadingProgress(local, record.data)
      if (merged) {
        await idbRequest(readingProgress.put(merged))
        bump('readingProgress')
      }
    }

    for (const [kind, store] of [
      ['quizSession', quizSessions],
      ['quizResult', quizResults],
      ['speakingSession', speakingSessions],
      ['speakingResult', speakingResults],
    ] as const) {
      for (const record of byKind.get(kind) ?? []) {
        const isSession = kind === 'quizSession' || kind === 'speakingSession'
        if (isSession && !isTerminalSession(kind, record.data)) {
          skipped += 1
          continue
        }
        const local = (await idbRequest(store.get(record.id))) as Rec | undefined
        const merged = mergeImmutable(kind, record.id, local, record.data)
        if (merged.record !== local) {
          await idbRequest(store.put(merged.record))
          bump(kind)
        }
        if (merged.conflict) conflicts.push(merged.conflict)
      }
    }

    const incomingPacks = byKind.get('pack') ?? []
    if (incomingPacks.length) {
      const localPacks = (await idbRequest(packs.getAll())) as Rec[]
      conflicts.push(
        ...packMissingConflicts(
          localPacks
            .filter((pack) => pack.status === 'installed')
            .map((pack) => ({
              packId: String(pack.packId),
              version: typeof pack.version === 'string' ? pack.version : undefined,
            })),
          incomingPacks.map((record) => ({
            packId: record.id,
            version: typeof record.data.version === 'string' ? record.data.version : undefined,
          })),
        ),
      )
    }

    await done
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // 已完成或已中止
    }
    await done.catch(() => {})
    throw error
  }

  if (conflicts.length) await appendSyncConflicts(db, conflicts, now)

  // 指纹记**本机合并后的当前值**：只有本机记录真的变了才会再次入队，避免与远端来回互推。
  const state = await getSyncState(db)
  const next = { ...state, ackedFingerprints: { ...state.ackedFingerprints } }
  let touched = false
  for (const [kind, bucket] of byKind) {
    if (kind === 'review' || kind === 'event' || kind === 'card') continue
    for (const record of bucket) {
      const local = await readSyncRecord(db, kind, record.id)
      if (!local) continue
      next.ackedFingerprints[`${kind}:${record.id}`] = await fingerprint(local)
      touched = true
    }
  }
  if (touched) await saveSyncState(db, next)

  return { written, conflicts, skipped }
}
