import { get, put } from '@/platform/idb'
import {
  isReadingWordState,
  readingWordKey,
  type ReadingWordState,
  type ReadingWordStatusItem,
  type ReadingWordStatusMap,
} from '@/core/reading-word-status'

/**
 * 阅读生词状态持久化（D-248）：整张状态表存在 `meta` 的单条记录里。
 *
 * 只落本机 IndexedDB；当前不在 backup / sync 的 `meta` 白名单（只导出 wordDay: / partProgress:），
 * 所以不计入导出与云同步——如实告知，不假装同步。
 */
export const READING_WORD_STATUS_META_KEY = 'readingWordStatus'

interface StoredReadingWordStatus {
  k: typeof READING_WORD_STATUS_META_KEY
  items: ReadingWordStatusMap
}

export async function getReadingWordStatuses(db: IDBDatabase): Promise<ReadingWordStatusMap> {
  const stored = await get<StoredReadingWordStatus>(db, 'meta', READING_WORD_STATUS_META_KEY)
  const items = stored?.items
  if (!items || typeof items !== 'object') return {}
  const clean: ReadingWordStatusMap = {}
  for (const [key, item] of Object.entries(items)) {
    if (!item || typeof item !== 'object') continue
    const candidate = item as ReadingWordStatusItem
    if (!isReadingWordState(candidate.state)) continue
    clean[key] = { state: candidate.state, at: Number.isFinite(candidate.at) ? candidate.at : 0 }
  }
  return clean
}

export interface SetReadingWordStatusInput {
  /** 词头（点词查词里的原词）。 */
  word: string
  /** null 表示清除该词状态（回到未标注）。 */
  state: ReadingWordState | null
  now?: number
}

/** 设置/清除一个词的状态，返回更新后的整张表（读-改-写，单条 meta 记录）。 */
export async function setReadingWordStatus(
  db: IDBDatabase,
  input: SetReadingWordStatusInput,
): Promise<ReadingWordStatusMap> {
  const key = readingWordKey(input.word)
  if (!key) throw new Error('word is required')
  const items = await getReadingWordStatuses(db)
  if (input.state === null) {
    delete items[key]
  } else {
    items[key] = { state: input.state, at: input.now ?? Date.now() }
  }
  await put<StoredReadingWordStatus>(db, 'meta', { k: READING_WORD_STATUS_META_KEY, items })
  return items
}