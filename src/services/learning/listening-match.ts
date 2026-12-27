import { spellingCorrectState, spellingErrorState } from '@/core/rules'
import { cardKeyFor } from '@/core/session'
import { get, idbRequest, put, txDone } from '@/platform/idb'

export interface ListeningMatchAttemptInput {
  packId: string
  eid: string
  correct: boolean
  opId: string
  deviceId: string
  /** 独立游戏 / 背单词专项；只写入事件，不改变错题本规则。 */
  mode?: 'game' | 'drill'
  now?: number
}

export interface ListeningMatchAttemptResult {
  duplicate: boolean
  correct: boolean
  cardKey: string
  card: Record<string, unknown>
  /** 本次提交是否改变了错题本归属（进本/出本）。 */
  wrongBookChanged: boolean
}

const BEST_KEY = (packId: string): string => `ket2:lm:best:${packId}`

/**
 * 读某词库包的「听音连单词最快用时」（秒）；没有返回 null。
 * 存 `settings` store（keyPath `k`）→ 随备份/导入（exportBackup/importBackup 全量包含 settings）一并带走。
 */
export async function getListeningBest(db: IDBDatabase, packId: string): Promise<number | null> {
  const rec = await get<{ k?: string; sec?: number }>(db, 'settings', BEST_KEY(packId))
  const n = Number(rec?.sec ?? 0)
  return n > 0 ? n : null
}

/** 写某词库包的「听音连单词最快用时」（秒）；不改 FSRS、不进 reviews。 */
export async function setListeningBest(
  db: IDBDatabase,
  packId: string,
  sec: number,
): Promise<void> {
  await put(db, 'settings', { k: BEST_KEY(packId), sec, updatedAt: Date.now() })
}

/**
 * 听音连单词的错题/连对记录（D-314）。
 *
 * 口径：
 * - 只写 `cards.wrong*` 与 `events(words/listening-match)`，**不写 reviews、不调 grade()、不改 FSRS**；
 * - 复用 `core/rules`：累计错 3 次入本、连对 2 次移出（与拼写错题一致）；
 * - `opId` 幂等：同一次提交重试不会重复计数；
 * - 未学词按 `seen: 0` 建最小卡（不扣新词额度）；同轮每词最多 1 次错/1 次对由 UI 状态机保证。
 */
export async function recordListeningMatchAttempt(
  db: IDBDatabase,
  input: ListeningMatchAttemptInput,
): Promise<ListeningMatchAttemptResult> {
  const now = input.now ?? Date.now()
  const cardKey = cardKeyFor(input.packId, { eid: input.eid })
  const tx = db.transaction(['cards', 'events', 'packs', 'entries'], 'readwrite')
  const done = txDone(tx)
  const cards = tx.objectStore('cards')
  const events = tx.objectStore('events')
  const packs = tx.objectStore('packs')
  const entries = tx.objectStore('entries')

  try {
    const existingEvent = (await idbRequest(events.get(input.opId))) as
      | (Record<string, unknown> & { correct?: boolean })
      | undefined
    if (existingEvent) {
      const existingCard = (await idbRequest(cards.get(cardKey))) as Record<string, unknown> | undefined
      await done
      return {
        duplicate: true,
        correct: Boolean(existingEvent.correct),
        cardKey,
        card: existingCard ?? {},
        wrongBookChanged: false,
      }
    }

    const pack = (await idbRequest(packs.get(input.packId))) as
      | { status?: string; words?: Array<{ eid: string }> }
      | undefined
    if (!pack || pack.status !== 'installed') throw new Error(`pack not installed: ${input.packId}`)
    if (!pack.words?.some((word) => word.eid === input.eid)) {
      throw new Error(`eid not covered by pack: ${input.eid}`)
    }
    const entry = (await idbRequest(entries.get(input.eid))) as Record<string, unknown> | undefined
    if (!entry) throw new Error(`entry not found: ${input.eid}`)

    const prev = (await idbRequest(cards.get(cardKey))) as Record<string, unknown> | undefined
    const state = input.correct
      ? spellingCorrectState(prev ?? {})
      : spellingErrorState(prev ?? {}, now)
    const card = {
      key: cardKey,
      packId: input.packId,
      eid: input.eid,
      task: null,
      ...(prev ?? {}),
      ...state,
      seen: Number(prev?.seen ?? 0),
      wrong: Boolean(state.wrong ?? false),
      wrongCount: Number(state.wrongCount ?? 0),
      wrongStreak: Number(state.wrongStreak ?? 0),
      wrongUpdatedAt: Number(state.wrongUpdatedAt ?? now),
      fav: Boolean(prev?.fav ?? false),
      favUpdatedAt: Number(prev?.favUpdatedAt ?? 0),
      archived: Boolean(prev?.archived ?? false),
      legacy: Boolean(prev?.legacy ?? false),
      createdAt: Number(prev?.createdAt ?? now),
      updatedAt: now,
    }

    await idbRequest(cards.put(card))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'words',
        type: 'listening-match',
        itemId: input.eid,
        stage: 'listening-match',
        correct: input.correct,
        mode: input.mode ?? 'game',
        deviceId: input.deviceId,
      }),
    )
    await done

    return {
      duplicate: false,
      correct: input.correct,
      cardKey,
      card,
      wrongBookChanged: Boolean(prev?.wrong) !== Boolean(card.wrong),
    }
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
