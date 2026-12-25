import { get, put } from '@/platform/idb'

/**
 * 「我的助记」（D-270）：孩子/家长给某个词写的一句话记忆法（如词根拆解、联想、谐音）。
 *
 * 只落本机 IndexedDB `meta` 单条记录（与阅读生词状态 `readingWordStatus` 同构），
 * 不写 FSRS、不进导出/云同步白名单（如实告知，不假装同步）。
 * 键用 eid（同一词在不同词库共用一条助记）。
 */
export const WORD_MNEMONICS_META_KEY = 'wordMnemonics'

interface StoredMnemonics {
  k: typeof WORD_MNEMONICS_META_KEY
  items: Record<string, string>
}

export async function getWordMnemonics(db: IDBDatabase): Promise<Record<string, string>> {
  const stored = await get<StoredMnemonics>(db, 'meta', WORD_MNEMONICS_META_KEY)
  const items = stored?.items
  if (!items || typeof items !== 'object') return {}
  const clean: Record<string, string> = {}
  for (const [eid, text] of Object.entries(items)) {
    if (typeof text === 'string' && text.trim()) clean[eid] = text.trim()
  }
  return clean
}

export async function getWordMnemonic(db: IDBDatabase, eid: string): Promise<string> {
  const all = await getWordMnemonics(db)
  return all[eid] ?? ''
}

/** 保存/清空一个词的助记（空字符串 = 删除），返回更新后的整张表。 */
export async function setWordMnemonic(
  db: IDBDatabase,
  eid: string,
  text: string,
): Promise<Record<string, string>> {
  const key = String(eid ?? '').trim()
  if (!key) throw new Error('eid is required')
  const items = await getWordMnemonics(db)
  const next = String(text ?? '').trim()
  if (next) items[key] = next
  else delete items[key]
  await put<StoredMnemonics>(db, 'meta', { k: WORD_MNEMONICS_META_KEY, items })
  return items
}
