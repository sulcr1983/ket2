import { lemmaCandidates, normalizeLookupToken } from '@/core/lemma'
import type { PoolEntry } from '@/core/pack'
import { getMany, idbRequest, txDone } from '@/platform/idb'

export interface WordLookupMatch {
  /** 命中的词头。 */
  w: string
  /** exact：点到的词就是词头；alias：命中词条别名；lemma：按词形候选还原。 */
  via: 'exact' | 'alias' | 'lemma'
}

export interface WordLookupResult {
  status: 'found' | 'missing'
  /** 用户点到的原词。 */
  word: string
  /** 词池词条（`found` 时）。 */
  entry?: PoolEntry
  matched?: WordLookupMatch
}

function variants(text: string): string[] {
  const lower = text.toLowerCase()
  const capitalized = lower.charAt(0).toUpperCase() + lower.slice(1)
  return [...new Set([text, lower, capitalized])]
}

async function findByText(
  entries: IDBObjectStore,
  text: string,
): Promise<{ entry: PoolEntry; via: 'exact' | 'alias' } | undefined> {
  for (const variant of variants(text)) {
    const byWord = (await idbRequest(entries.index('w').get(variant))) as PoolEntry | undefined
    if (byWord?.eid) return { entry: byWord, via: 'exact' }
  }
  for (const variant of variants(text)) {
    const byAlias = (await idbRequest(entries.index('aliases').get(variant))) as PoolEntry | undefined
    if (byAlias?.eid) return { entry: byAlias, via: 'alias' }
  }
  return undefined
}

/**
 * 点词查词（docs/spec/04 §3.3 / §10.4）：数据源只有当前词池，查不到就返回 `missing`，不白屏。
 *
 * 先按原词精确命中（词头 / 别名）；否则按词形候选查词池——**恰好一个**候选命中才采用，
 * 命中多个说明有歧义（如 using → use / us），不猜，按查不到处理（D-188）。
 * 只读，不写任何学习数据。
 */
export async function lookupWord(db: IDBDatabase, word: string): Promise<WordLookupResult> {
  const token = normalizeLookupToken(word)
  if (!token) return { status: 'missing', word }

  const tx = db.transaction('entries', 'readonly')
  const done = txDone(tx)
  const entries = tx.objectStore('entries')

  const exact = await findByText(entries, token)
  if (exact) {
    await done
    return { status: 'found', word, entry: exact.entry, matched: { w: exact.entry.w, via: exact.via } }
  }

  const hits = new Map<string, PoolEntry>()
  for (const candidate of lemmaCandidates(token)) {
    const hit = await findByText(entries, candidate)
    if (hit) hits.set(hit.entry.eid, hit.entry)
  }
  await done
  if (hits.size !== 1) return { status: 'missing', word }
  const entry = [...hits.values()][0] as PoolEntry
  return { status: 'found', word, entry, matched: { w: entry.w, via: 'lemma' } }
}

/** 按 eid 批量取词条（「重点词」列表用）；顺序与入参一致，缺失为 undefined。 */
export async function getWordEntries(
  db: IDBDatabase,
  eids: readonly string[],
): Promise<Array<PoolEntry | undefined>> {
  return getMany<PoolEntry>(db, 'entries', eids)
}
