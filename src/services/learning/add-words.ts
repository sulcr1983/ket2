import { hasWordModule } from '@/core/pack'
import { cardKeyFor } from '@/core/session'
import { idbRequest, txDone } from '@/platform/idb'

export interface AddWordsToPackInput {
  /** 目标词库（必须是已安装的词包）。 */
  packId: string
  /** 词头列表（来自错题 `vocab[].w` 等）。 */
  words: readonly string[]
  opId: string
  deviceId: string
  /** 来源模块与条目，只用于事件溯源。 */
  source?: { module: 'quiz' | 'passage' | 'speaking'; itemId?: string }
  now?: number
}

export interface AddWordsToPackResult {
  duplicate: boolean
  /** 新建卡的 eid。 */
  created: string[]
  /** 目标词库已有卡（复用，不动 FSRS）的 eid。 */
  existing: string[]
  /** 词池里有、但目标词库未覆盖的词。 */
  notInPack: string[]
  /** 词池里没有的词。 */
  notFound: string[]
}

interface EntryRecord {
  eid?: string
}

async function findEntry(
  entries: IDBObjectStore,
  word: string,
): Promise<{ eid: string } | undefined> {
  const index = entries.index('w')
  const lower = word.toLowerCase()
  const candidates = [...new Set([word, lower, lower.charAt(0).toUpperCase() + lower.slice(1)])]
  for (const candidate of candidates) {
    const entry = (await idbRequest(index.get(candidate))) as EntryRecord | undefined
    if (entry?.eid) return { eid: entry.eid }
  }
  return undefined
}

/**
 * 「加入背词」：在目标词库为这些词创建或复用 `w:` 卡。
 *
 * 真题/课文/口语本身不写 FSRS（D-175 第 3 条）；这里只建「空卡」（`seen=0`、无 FSRS 字段），
 * 之后按目标词库正常的 new/review 规则学习。已有卡原样保留，不共享也不改 FSRS。
 */
export async function addWordsToPack(
  db: IDBDatabase,
  input: AddWordsToPackInput,
): Promise<AddWordsToPackResult> {
  if (!input.packId) throw new Error('packId is required')
  const now = input.now ?? Date.now()
  const words = [...new Set(input.words.map((word) => word.trim()).filter(Boolean))]

  const tx = db.transaction(['packs', 'entries', 'cards', 'events'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const entries = tx.objectStore('entries')
  const cards = tx.objectStore('cards')
  const events = tx.objectStore('events')

  try {
    const existingEvent = (await idbRequest(events.get(input.opId))) as
      | { payload?: Partial<AddWordsToPackResult> }
      | undefined
    if (existingEvent) {
      await done
      const payload = existingEvent.payload ?? {}
      return {
        duplicate: true,
        created: payload.created ?? [],
        existing: payload.existing ?? [],
        notInPack: payload.notInPack ?? [],
        notFound: payload.notFound ?? [],
      }
    }

    const pack = (await idbRequest(packs.get(input.packId))) as
      | { status?: string; words?: Array<{ eid: string; task?: string }> }
      | undefined
    if (!pack || pack.status !== 'installed') throw new Error(`pack not installed: ${input.packId}`)
    if (!hasWordModule(pack)) throw new Error(`pack is not a word pack: ${input.packId}`)
    const byEid = new Map((pack.words ?? []).map((word) => [word.eid, word]))

    const created: string[] = []
    const existing: string[] = []
    const notInPack: string[] = []
    const notFound: string[] = []
    const writes: Promise<unknown>[] = []

    for (const word of words) {
      const entry = await findEntry(entries, word)
      if (!entry) {
        notFound.push(word)
        continue
      }
      const packWord = byEid.get(entry.eid)
      if (!packWord) {
        notInPack.push(word)
        continue
      }
      const key = cardKeyFor(input.packId, packWord)
      if (await idbRequest(cards.get(key))) {
        existing.push(entry.eid)
        continue
      }
      created.push(entry.eid)
      // 请求发出后必须立刻挂处理器：等过再挂会错过 success 事件。
      writes.push(
        idbRequest(
          cards.put({
            key,
            packId: input.packId,
            eid: entry.eid,
            task: packWord.task ?? null,
            seen: 0,
            wrong: false,
            wrongCount: 0,
            wrongStreak: 0,
            wrongUpdatedAt: 0,
            fav: false,
            favUpdatedAt: 0,
            archived: false,
            legacy: false,
            createdAt: now,
            updatedAt: now,
          }),
        ),
      )
    }

    const result: AddWordsToPackResult = { duplicate: false, created, existing, notInPack, notFound }
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: input.source?.module ?? 'quiz',
        type: 'addToWords',
        ...(input.source?.itemId ? { itemId: input.source.itemId } : {}),
        deviceId: input.deviceId,
        payload: { packId: input.packId, words, ...result },
      }),
    )
    await Promise.all(writes)
    await done
    return result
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
