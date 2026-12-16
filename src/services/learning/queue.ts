import { localDayKey } from '@/kernel/day'
import type { PackWord, PoolEntry } from '@/core/pack'
import type { DrillSessionRecord } from '@/core/session-state'
import {
  buildBrowseQueue,
  buildDrillQueue,
  buildNewQueue,
  buildReviewQueue,
  cardKeyFor,
  type SessionCard,
  type SessionKind,
} from '@/core/session'
import { getAll, get } from '@/platform/idb'
import { getEntry, getInstalledPack, type PackRecord } from '@/services/content/read'
import { getLearningSettings } from '@/services/settings'

export interface SessionQueueItem {
  key: string
  word: PackWord
  card?: SessionCard
  entry?: PoolEntry
}

export interface SessionPlan {
  kind: SessionKind
  pack: PackRecord
  partId?: string
  items: SessionQueueItem[]
  remainingQuota?: number
  more?: number
}

export interface NewSessionOptions {
  partId?: string
  now?: number
  excludeEids?: Iterable<string>
}

export interface ReviewSessionOptions {
  now?: number
}

export async function loadPackCards(db: IDBDatabase, packId: string): Promise<SessionCard[]> {
  return getAll<SessionCard>(
    db,
    'cards',
    IDBKeyRange.bound(`w:${packId}:`, `w:${packId}:\uffff`),
  )
}

export async function remainingNewQuota(
  db: IDBDatabase,
  packId: string,
  wordPerDay: number,
  now = Date.now(),
): Promise<number> {
  const key = `wordDay:${packId}:${localDayKey(new Date(now))}`
  const record = (await get<{ learned?: number }>(db, 'meta', key)) ?? {}
  return Math.max(0, wordPerDay - Number(record.learned ?? 0))
}

async function toQueueItems(
  db: IDBDatabase,
  pack: PackRecord,
  words: PackWord[],
  cards: SessionCard[],
): Promise<SessionQueueItem[]> {
  const byKey = new Map(cards.map((card) => [card.key, card]))
  return Promise.all(
    words.map(async (word) => ({
      key: cardKeyFor(pack.packId, word),
      word,
      card: byKey.get(cardKeyFor(pack.packId, word)),
      entry: await getEntry(db, word.eid),
    })),
  )
}

export async function buildNewSessionPlan(
  db: IDBDatabase,
  packId: string,
  options: NewSessionOptions = {},
): Promise<SessionPlan> {
  const pack = await getInstalledPack(db, packId)
  if (!pack) throw new Error(`pack not installed: ${packId}`)
  const settings = await getLearningSettings(db)
  const now = options.now ?? Date.now()
  const cards = await loadPackCards(db, packId)
  const remaining = await remainingNewQuota(db, packId, settings.wordPerDay, now)
  const excluded = new Set(options.excludeEids ?? [])
  let words = buildNewQueue(pack, cards, {
    partId: options.partId,
    quota: remaining,
    exclude: excluded,
  })
  let items = await toQueueItems(db, pack, words, cards)
  // spec 01 §2.2 / DESIGN §5：deprecated 词条可复习但不进新词。
  let deprecated = items
    .filter((item) => item.entry?.deprecated === true)
    .map((item) => item.word.eid)
  while (deprecated.length > 0) {
    for (const eid of deprecated) excluded.add(eid)
    words = buildNewQueue(pack, cards, {
      partId: options.partId,
      quota: remaining,
      exclude: excluded,
    })
    items = await toQueueItems(db, pack, words, cards)
    deprecated = items
      .filter((item) => item.entry?.deprecated === true)
      .map((item) => item.word.eid)
  }
  return {
    kind: 'new',
    pack,
    partId: options.partId,
    items,
    remainingQuota: remaining,
  }
}

export async function buildReviewSessionPlan(
  db: IDBDatabase,
  packId: string,
  options: ReviewSessionOptions = {},
): Promise<SessionPlan> {
  const pack = await getInstalledPack(db, packId)
  if (!pack) throw new Error(`pack not installed: ${packId}`)
  const settings = await getLearningSettings(db)
  const cards = await loadPackCards(db, packId)
  const result = buildReviewQueue(pack, cards, {
    now: options.now ?? Date.now(),
    limit: settings.revLimit ?? Number.POSITIVE_INFINITY,
  })
  const keyToWord = new Map(pack.words.map((word) => [cardKeyFor(pack.packId, word), word]))
  const items: SessionQueueItem[] = []
  for (const card of result.queue) {
    const word = keyToWord.get(card.key)
    if (!word) continue
    items.push({ key: card.key, word, card, entry: await getEntry(db, word.eid) })
  }
  return { kind: 'review', pack, items, more: result.more }
}

export async function buildDrillSessionPlan(
  db: IDBDatabase,
  packId: string,
  eids?: Iterable<string>,
): Promise<SessionPlan> {
  const pack = await getInstalledPack(db, packId)
  if (!pack) throw new Error(`pack not installed: ${packId}`)
  const cards = await loadPackCards(db, packId)
  const words = buildDrillQueue(pack, eids)
  return { kind: 'drill', pack, items: await toQueueItems(db, pack, words, cards) }
}

export async function buildBrowseSessionPlan(
  db: IDBDatabase,
  packId: string,
): Promise<SessionPlan> {
  const pack = await getInstalledPack(db, packId)
  if (!pack) throw new Error(`pack not installed: ${packId}`)
  const cards = await loadPackCards(db, packId)
  return {
    kind: 'browse',
    pack,
    items: await toQueueItems(db, pack, buildBrowseQueue(pack), cards),
  }
}

export async function buildResumeSessionPlan(
  db: IDBDatabase,
  session: DrillSessionRecord,
): Promise<SessionPlan> {
  const pack = await getInstalledPack(db, session.packId)
  if (!pack) throw new Error(`pack not installed: ${session.packId}`)
  const cards = await loadPackCards(db, session.packId)
  const byEid = new Map(pack.words.map((word) => [word.eid, word]))
  const words = session.items
    .map((item) => byEid.get(item.eid))
    .filter((word): word is PackWord => Boolean(word))
  return {
    kind: session.kind,
    pack,
    partId: session.partId,
    items: await toQueueItems(db, pack, words, cards),
  }
}
