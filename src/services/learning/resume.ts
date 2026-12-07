import type { ResumeConfig, ResumeItem, ResumeKind } from '@/core/session-state'
import {
  filterResumeItems,
  isSessionExpired,
  sessionConfigKey,
  type DrillSessionRecord,
} from '@/core/session-state'
import { buildNewQueue, cardKeyFor } from '@/core/session'
import { get, put, remove } from '@/platform/idb'
import { getInstalledPack } from '@/services/content/read'
import { loadPackCards, remainingNewQuota } from '@/services/learning/queue'
import { getLearningSettings } from '@/services/settings'

export interface SaveDrillSessionInput {
  packId: string
  partId?: string
  kind: ResumeKind
  items: ResumeItem[]
  activeMs?: number
  now?: number
  config?: ResumeConfig
}

export type ResumeStatus = 'none' | 'expired' | 'mismatch' | 'invalid' | 'empty' | 'ok'

export interface ResumeEvaluation {
  status: ResumeStatus
  session?: DrillSessionRecord
  removed?: number
}

export async function saveDrillSession(
  db: IDBDatabase,
  input: SaveDrillSessionInput,
): Promise<DrillSessionRecord> {
  if (!input.items.length) throw new Error('drillSession items must be non-empty')
  const eids = new Set<string>()
  for (const item of input.items) {
    if (!item.eid) throw new Error('drillSession item eid is required')
    if (eids.has(item.eid)) throw new Error(`duplicate drillSession eid: ${item.eid}`)
    eids.add(item.eid)
  }

  const settings = await getLearningSettings(db)
  const record: DrillSessionRecord = {
    k: 'drillSession',
    packId: input.packId,
    partId: input.partId,
    kind: input.kind,
    items: input.items.map((item) => ({ eid: item.eid, ...(item.task ? { task: item.task } : {}) })),
    savedAt: input.now ?? Date.now(),
    activeMs: Math.max(0, Math.round(input.activeMs ?? 0)),
    config: input.config ?? { stepOrder: [...settings.stepOrder], spellMode: settings.spellMode },
  }
  await put(db, 'meta', record)
  return record
}

export async function loadDrillSession(db: IDBDatabase): Promise<DrillSessionRecord | undefined> {
  return get<DrillSessionRecord>(db, 'meta', 'drillSession')
}

export async function clearDrillSession(db: IDBDatabase): Promise<void> {
  await remove(db, 'meta', 'drillSession')
}

export async function evaluateResume(
  db: IDBDatabase,
  now = Date.now(),
): Promise<ResumeEvaluation> {
  const record = await loadDrillSession(db)
  if (!record) return { status: 'none' }
  if (!record.config || !Array.isArray(record.config.stepOrder) || !Array.isArray(record.items)) {
    await clearDrillSession(db)
    return { status: 'invalid' }
  }

  const settings = await getLearningSettings(db)
  if (sessionConfigKey(record.config) !== sessionConfigKey({
    stepOrder: settings.stepOrder,
    spellMode: settings.spellMode,
  })) {
    await clearDrillSession(db)
    return { status: 'mismatch' }
  }

  if (isSessionExpired(record, now)) {
    await clearDrillSession(db)
    return { status: 'expired' }
  }

  const pack = await getInstalledPack(db, record.packId)
  if (!pack) {
    await clearDrillSession(db)
    return { status: 'invalid' }
  }
  if (record.partId && !pack.parts?.some((part) => part.partId === record.partId)) {
    await clearDrillSession(db)
    return { status: 'invalid' }
  }

  const validWords = record.partId
    ? pack.words.filter((word) => word.partId === record.partId)
    : pack.words
  const validEids = new Set(validWords.map((word) => word.eid))
  let items = filterResumeItems(record.items, validEids)
  let removed = record.items.length - items.length

  if (record.kind === 'new') {
    const cards = await loadPackCards(db, record.packId)
    const quota = await remainingNewQuota(db, record.packId, settings.wordPerDay, now)
    const allowedKeys = new Set(
      buildNewQueue(pack, cards, { partId: record.partId, quota }).map((word) =>
        cardKeyFor(pack.packId, word),
      ),
    )
    const before = items.length
    items = items.filter((item) => allowedKeys.has(cardKeyFor(pack.packId, item)))
    removed += before - items.length
  }

  if (!items.length) {
    await clearDrillSession(db)
    return { status: 'empty' }
  }

  return {
    status: 'ok',
    session: { ...record, items },
    removed,
  }
}
