import { masteryBucket, type MasteryBucket } from '@/core/mastery'
import { cardKeyFor } from '@/core/session'
import { getAll, get, getMany, idbRequest, txDone } from '@/platform/idb'

export interface LibraryOptions {
  packId?: string
  /** 只取指定 eid 的词（详情页定点读取，避免全量扫当前词库造成卡顿） */
  eid?: string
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

export interface VocabularyExample {
  en: string
  zh?: string
  src?: string
  license?: string
  attribution?: string
  aiGenerated?: boolean
}

export interface VocabularyItem {
  packId: string
  eid: string
  slug?: string
  w: string
  ph?: string
  zh: string
  zhMore?: string[]
  defEn?: string[]
  forms?: string
  examTags?: string[]
  examples?: VocabularyExample[]
  collocations?: string[]
  cefr?: string
  synonyms?: string[]
  antonyms?: string[]
  wordFamily?: string[]
  frq?: string | number
  collins?: string | number
  bnc?: string | number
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
  version?: string
  status?: string
  poolRef?: { ver?: string; sha256?: string }
  words?: Array<{ eid: string; task?: string }>
}

interface EntryRecord {
  eid?: string
  slug?: string
  w?: string
  ph?: string
  zh?: string
  zhMore?: string[]
  forms?: string
  examTags?: string[]
  examples?: VocabularyExample[]
  collocations?: string[]
  cefr?: string
  synonyms?: string[]
  antonyms?: string[]
  wordFamily?: string[]
  frq?: string | number
  collins?: string | number
  bnc?: string | number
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

/** D-211：缓存排序器，避免 1711 词排序时每次比较都新建 locale 比较开销。 */
const WORD_COLLATOR = new Intl.Collator('en')

function compareWord(a: { w: string; eid: string }, b: { w: string; eid: string }): number {
  return WORD_COLLATOR.compare(a.w, b.w) || (a.eid < b.eid ? -1 : a.eid > b.eid ? 1 : 0)
}

/**
 * D-212：entries 缓存（按 DB 连接隔离，避免测试/多标签串缓存）。
 *
 * 内容条目对同一池版本不可变（D-083），重复进入词汇表/切换筛选/收藏刷新时
 * 不必每次都逐 eid 读 entries；cards 仍每次按当前包前缀读取，收藏与掌握状态即时生效。
 * 缓存 key 覆盖包版本与池版本/SHA，包或池变化自动失效；超大包不缓存以控内存。
 */
interface EntriesCache {
  key: string
  entries: Map<string, EntryRecord | undefined>
}

const ENTRIES_CACHE_MAX_WORDS = 5000
const entriesCaches = new WeakMap<IDBDatabase, EntriesCache>()

function entriesCacheKey(pack: PackRecord, pool: { ver?: string; sha256?: string } | undefined): string {
  return [
    pack.packId,
    pack.version ?? '',
    pack.poolRef?.ver ?? '',
    pack.poolRef?.sha256 ?? '',
    pool?.ver ?? '',
    pool?.sha256 ?? '',
    pack.words?.length ?? 0,
  ].join('|')
}

function entriesCacheFor(db: IDBDatabase, key: string): EntriesCache {
  const current = entriesCaches.get(db)
  if (current?.key === key) return current
  const next: EntriesCache = { key, entries: new Map() }
  entriesCaches.set(db, next)
  return next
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

  // D-211：只读当前包的 cards（键前缀 `w:<packId>:`），不再扫全库多模块/多词库的卡
  const prefix = `w:${packId}:`
  const [cards, pool] = await Promise.all([
    getAll<CardRecord>(db, 'cards', IDBKeyRange.bound(prefix, `${prefix}\uffff`)),
    get<{ ver?: string; sha256?: string }>(db, 'meta', 'pool'),
  ])
  const byKey = new Map(cards.map((card) => [card.key, card]))
  const candidates: Array<{ eid: string; task?: string; card?: CardRecord; bucket: MasteryBucket }> = []

  for (const word of pack.words ?? []) {
    if (options.eid && word.eid !== options.eid) continue
    const card = byKey.get(cardKeyFor(packId, word))
    if (options.wrongOnly && card?.wrong !== true) continue
    if (options.favOnly && card?.fav !== true) continue
    const bucket = masteryBucket(card, options)
    if (options.bucket && bucket !== options.bucket) continue
    candidates.push({ eid: word.eid, task: word.task, card, bucket })
  }

  const items: VocabularyItem[] = []
  const wordCount = pack.words?.length ?? 0
  const useCache = wordCount <= ENTRIES_CACHE_MAX_WORDS
  const cache = useCache ? entriesCacheFor(db, entriesCacheKey(pack, pool)) : undefined
  let fallbackEntries: Array<EntryRecord | undefined> | undefined
  if (cache) {
    const missing: string[] = []
    const seen = new Set<string>()
    for (const candidate of candidates) {
      if (cache.entries.has(candidate.eid) || seen.has(candidate.eid)) continue
      seen.add(candidate.eid)
      missing.push(candidate.eid)
    }
    if (missing.length) {
      const fetched = await getMany<EntryRecord>(db, 'entries', missing)
      for (let index = 0; index < missing.length; index += 1) {
        cache.entries.set(missing[index]!, fetched[index])
      }
    }
  } else {
    fallbackEntries = await getMany<EntryRecord>(
      db,
      'entries',
      candidates.map((candidate) => candidate.eid),
    )
  }
  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index]!
    const entry = cache ? cache.entries.get(candidate.eid) : fallbackEntries?.[index]
    if (!entry?.w) continue
    items.push({
      packId,
      eid: candidate.eid,
      slug: entry.slug,
      w: entry.w,
      ph: entry.ph,
      zh: entry.zh ?? entry.senses?.[0]?.zh ?? '',
      zhMore: entry.zhMore,
      defEn: entry.defEn,
      forms: entry.forms,
      examTags: entry.examTags,
      examples: entry.examples,
      collocations: entry.collocations,
      cefr: entry.cefr,
      synonyms: entry.synonyms,
      antonyms: entry.antonyms,
      wordFamily: entry.wordFamily,
      frq: entry.frq,
      collins: entry.collins,
      bnc: entry.bnc,
      kidZh: entry.kidZh,
      kidColl: entry.kidColl,
      kidScene: entry.kidScene,
      kidEx: entry.kidEx,
      senses: entry.senses,
      bucket: candidate.bucket,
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

  return items.sort(compareWord)
}

export async function listWrongBook(
  db: IDBDatabase,
  options: LibraryOptions = {},
): Promise<VocabularyItem[]> {
  const items = await listVocabulary(db, { ...options, wrongOnly: true })
  return items.sort(
    (a, b) => (b.wrongUpdatedAt ?? 0) - (a.wrongUpdatedAt ?? 0) || compareWord(a, b),
  )
}

/**
 * Leech 顽固词（D-270，借鉴 Anki 的 leech 概念）：同一个词反复答错/遗忘——
 * reviews 里 `rating='again'` 次数或卡片 `lapses` 达到阈值，就拎出来重点攻。
 * 只读，不改 FSRS；重练走错题本同款 drill（非评分）。
 */
export interface LeechWord {
  eid: string
  w: string
  zh: string
  againCount: number
  lapses: number
}

export const LEECH_THRESHOLD = 4

export async function listLeechWords(
  db: IDBDatabase,
  options: LibraryOptions & { threshold?: number } = {},
): Promise<LeechWord[]> {
  const threshold = options.threshold ?? LEECH_THRESHOLD
  const items = await listVocabulary(db, options)
  if (!items.length) return []
  const reviews = await getAll<{ cardKey?: string; rating?: string }>(db, 'reviews')
  const againByKey = new Map<string, number>()
  for (const review of reviews) {
    if (review.rating !== 'again' || !review.cardKey) continue
    againByKey.set(review.cardKey, (againByKey.get(review.cardKey) ?? 0) + 1)
  }
  const rows: LeechWord[] = []
  for (const item of items) {
    const key = typeof item.card?.key === 'string' ? item.card.key : ''
    const againCount = key ? (againByKey.get(key) ?? 0) : 0
    const lapses = Number(item.card?.lapses ?? 0) || 0
    if (againCount < threshold && lapses < threshold) continue
    rows.push({ eid: item.eid, w: item.w, zh: item.zh, againCount, lapses })
  }
  return rows.sort(
    (a, b) =>
      Math.max(b.againCount, b.lapses) - Math.max(a.againCount, a.lapses) ||
      compareWord(a, b),
  )
}

export async function listFavorites(
  db: IDBDatabase,
  options: LibraryOptions = {},
): Promise<VocabularyItem[]> {  const items = await listVocabulary(db, { ...options, favOnly: true })
  return items.sort(
    (a, b) => (b.favUpdatedAt ?? 0) - (a.favUpdatedAt ?? 0) || compareWord(a, b),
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
