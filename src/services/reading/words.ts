import { get } from '@/platform/idb'
import { addWordsToPack, type AddWordsToPackResult } from '@/services/learning/add-words'
import { setFavorite } from '@/services/learning/library'

/** 目标词库：显式传入，否则取当前词库；一个都没有时明确报错（不猜）。 */
async function resolveWordPackId(db: IDBDatabase, packId?: string): Promise<string> {
  if (packId) return packId
  const settings = await get<{ currentPackId?: string }>(db, 'settings', 'learning')
  const current = settings?.currentPackId
  if (!current) throw new Error('no target word pack')
  return current
}

export interface SetPassageWordFavoriteInput {
  /** 目标词库；不传取当前词库。 */
  packId?: string
  eid: string
  fav: boolean
  now?: number
}

/**
 * 收藏课文里查到的词（docs/spec/04 §3.3 / §10.4）：收藏按目标词库身份，
 * 目标词库没有这个词时由 `setFavorite` 报错（`eid not covered by pack`），页面据此提示。
 * 查词本身不写学习数据；这里只动目标词库的 `w:` 卡。
 */
export async function setPassageWordFavorite(
  db: IDBDatabase,
  input: SetPassageWordFavoriteInput,
): Promise<Record<string, unknown>> {
  const packId = await resolveWordPackId(db, input.packId)
  return setFavorite(db, {
    packId,
    eid: input.eid,
    fav: input.fav,
    ...(input.now === undefined ? {} : { now: input.now }),
  })
}

export interface AddPassageWordsInput {
  /** 目标词库；不传取当前词库。 */
  packId?: string
  passageId: string
  /** 重点词词头（`confirmedKeyWords(passage).map(w)`）。 */
  words: readonly string[]
  opId: string
  deviceId: string
  now?: number
}

/**
 * 「加入背词」：在目标词库创建或复用 `w:` 卡（§3.4 / §5）。
 * 同 eid 不重复建卡（已有卡原样保留、不共享也不改 FSRS）；不同词库各自独立。
 */
export async function addPassageWordsToPack(
  db: IDBDatabase,
  input: AddPassageWordsInput,
): Promise<AddWordsToPackResult> {
  const packId = await resolveWordPackId(db, input.packId)
  return addWordsToPack(db, {
    packId,
    words: input.words,
    opId: input.opId,
    deviceId: input.deviceId,
    source: { module: 'passage', itemId: input.passageId },
    ...(input.now === undefined ? {} : { now: input.now }),
  })
}
