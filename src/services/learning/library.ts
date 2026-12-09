import { masteryBucket, type MasteryBucket } from '@/core/mastery'
import { cardKeyFor } from '@/core/session'
import { getAll, get, getMany, idbRequest, txDone } from '@/platform/idb'

export interface LibraryOptions {
  packId?: string
  masteredMinStability?: number
  wrongOnly?: boolean
  favOnly?: boolean
  bucket?: MasteryBucket
}

export interface VocabularySense {
  pos?: string
  zh?: string
  kid?: string
  ex?: { en?: string; zh?: string }
}

export interface VocabularyItem {
  packId: string
  eid: string
  w: string
  ph?: string
  zh: string
  defEn?: string[]
  /** 教学层补充字段（spec 05 §1.2；有则展示，不伪造） */
  kidZh?: string
  kidColl?: string
  kidScene?: string
  kidEx?: { en?: string; zh?: string }
  senses?: VocabularySense[]
  bucket: MasteryBucket
  wrong: boolean
  wrongCount: number
  wrongUpdatedAt?: number
  fav: boolean
  favUpdatedAt?: number
  card?: Record<string, unknown>
}

interface PackRecord {
  packId: string
  status?: string
  words?: Array<{ eid: string; task?: string }>
}

interface EntryRecord {
  eid?: string
  w?: string
  ph?: string
  zh?: string
  kidZh?: string
  kidColl?: string
  kidScene?: string
  kidEx?: { en?: string; zh?: string }
  senses?: VocabularySense[]
  defEn?: string[]
}

interface CardRecord extends Record<string, unknown> {
  key: string
  state?: number | null
  seen?: number | boolean
  stability?: number | null
  wrong?: boolean
  wrongCount?: number
  wrongUpdatedAt?: number
  fav?: boolean
  favUpdatedAt?: number
}

async function resolvePackId(db: IDBDatabase, packId?: string): Promise<string | undefined> {
  if (packId) return packId
  const settings = await get<{ currentPackId?: string }>(db, 'settings', 'learning')
  return settings?.currentPackId
}

export async function listVocabulary(
  db: IDBDatabase,
  options: LibraryOptions = {},
): Promise<VocabularyItem[]> {
  const packId = await resolvePackId(db, options.packId)
  if (!packId) return []
  const pack = await get<PackRecord>(db, 'packs', packId)
  if (!pack || pack.status !== 'installed') return []

  const cards = await getAll<CardRecord>(db, 'cards')
  const byKey = new Map(cards.map((card) => [card.key, card]))
  const candidates: Array<{ eid: string; task?: string; card?: CardRecord }> = []

  for (const word of pack.words ?? []) {
    const card = byKey.get(cardKeyFor(packId, word))
    if (options.wrongOnly && card?.wrong !== true) continue
    if (options.favOnly && card?.fav !== true) continue
    if (options.bucket && masteryBucket(card, options) !== options.bucket) continue
    candidates.push({ eid: word.eid, task: word.task, card })
  }

  const items: VocabularyItem[] = []
  const entries = await getMany<EntryRecord>(
    db,
    'entries',
    candidates.map((candidate) => candidate.eid),
  )
  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index]!
    const entry = entries[index]
    if (!entry?.w) continue
    items.push({
      packId,
      eid: candidate.eid,
      w: entry.w,
      ph: entry.ph,
      zh: entry.zh ?? entry.senses?.[0]?.zh ?? '',
      defEn: entry.defEn,
      kidZh: entry.kidZh,
      kidColl: entry.kidColl,
      kidScene: entry.kidScene,
      kidEx: entry.kidEx,
      senses: entry.senses,
      bucket: masteryBucket(candidate.card, options),
      wrong: candidate.card?.wrong === true,
      wrongCount: Number(candidate.card?.wrongCount ?? 0),
      wrongUpdatedAt:
        candidate.card?.wrongUpdatedAt !== undefined
          ? Number(candidate.card.wrongUpdatedAt)
          : undefined,
      fav: candidate.card?.fav === true,
      favUpdatedAt:
        candidate.card?.favUpdatedAt !== undefined
          ? Number(candidate.card.favUpdatedAt)
          : undefined,
      card: candidate.card,
    })
  }

  return items.sort((a, b) => a.w.localeCompare(b.w) || a.eid.localeCompare(b.eid))
}

export async function listWrongBook(
  db: IDBDatabase,
  options: LibraryOptions = {},
): Promise<VocabularyItem[]> {
  const items = await listVocabulary(db, { ...options, wrongOnly: true })
  return items.sort(
    (a, b) => (b.wrongUpdatedAt ?? 0) - (a.wrongUpdatedAt ?? 0) || a.w.localeCompare(b.w),
  )
}

export async function listFavorites(
  db: IDBDatabase,
  options: LibraryOptions = {},
): Promise<VocabularyItem[]> {
  const items = await listVocabulary(db, { ...options, favOnly: true })
  return items.sort(
    (a, b) => (b.favUpdatedAt ?? 0) - (a.favUpdatedAt ?? 0) || a.w.localeCompare(b.w),
  )
}

export interface SetFavoriteInput {
  packId: string
  eid: string
  fav: boolean
  now?: number
}

export async function setFavorite(
  db: IDBDatabase,
  input: SetFavoriteInput,
): Promise<Record<string, unknown>> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['cards', 'packs'], 'readwrite')
  const done = txDone(tx)
  const cards = tx.objectStore('cards')
  const packs = tx.objectStore('packs')

  try {
    const pack = (await idbRequest(packs.get(input.packId))) as
      | { status?: string; words?: Array<{ eid: string; task?: string }> }
      | undefined
    if (!pack || pack.status !== 'installed') throw new Error(`pack not installed: ${input.packId}`)
    const word = pack.words?.find((item) => item.eid === input.eid)
    if (!word) throw new Error(`eid not covered by pack: ${input.eid}`)

    const key = cardKeyFor(input.packId, word)
    const existing = (await idbRequest(cards.get(key))) as Record<string, unknown> | undefined
    const card = {
      key,
      packId: input.packId,
      eid: input.eid,
      task: word.task ?? null,
      seen: 0,
      wrong: false,
      wrongCount: 0,
      wrongStreak: 0,
      wrongUpdatedAt: 0,
      archived: false,
      legacy: false,
      createdAt: now,
      ...(existing ?? {}),
      fav: input.fav,
      favUpdatedAt: now,
      updatedAt: now,
    }
    await idbRequest(cards.put(card))
    await done
    return card
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already completed/aborted
    }
    await done.catch(() => {})
    throw error
  }
}
