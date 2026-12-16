import { FSRS_VERSION, grade, type StoredCard } from '@/core/fsrs'
import { localDayKey } from '@/kernel/day'
import { idbRequest, txDone } from '@/platform/idb'

export interface SubmitAnswerInput {
  packId: string
  eid: string
  correct: boolean
  opId: string
  deviceId: string
  now?: number
  mode?: 'new' | 'review'
  wordDayKey?: string
}

export interface SubmitAnswerResult {
  duplicate: boolean
  cardKey: string
  card: Record<string, unknown>
  review?: Record<string, unknown>
}

interface ReviewRecord {
  opId: string
  cardKey: string
  module: 'words'
  ts: number
  rating: 'good' | 'again'
  mode: 'new' | 'review'
  nextState: StoredCard
  fsrsVersion: string
  deviceId: string
  poolVer: string
  snapshot: { w: string; zh: string; sid?: string; poolVer: string }
  baseRef: 'empty' | `sha256:${string}`
}

export async function submitFirstAnswer(
  db: IDBDatabase,
  input: SubmitAnswerInput,
): Promise<SubmitAnswerResult> {
  const now = input.now ?? Date.now()
  const cardKey = `w:${input.packId}:${input.eid}`
  const mode = input.mode ?? 'new'
  /**
   * 额度键必须由服务层兜底派生。
   *
   * 之前只有测试显式传 `wordDayKey`，UI 从未传，导致 `wordDay` 永不 +1：
   * 首页/背单词永远显示满额，CTA 不会切到“去复习”，每日上限形同虚设。
   * 保留显式入参以兼容测试/导入场景；未传时按“包 + 本地自然日”派生。
   */
  const wordDayKey =
    input.wordDayKey ??
    (mode === 'new' ? `wordDay:${input.packId}:${localDayKey(new Date(now))}` : undefined)
  const tx = db.transaction(['cards', 'reviews', 'meta', 'packs', 'entries'], 'readwrite')
  const done = txDone(tx)
  const cards = tx.objectStore('cards')
  const reviews = tx.objectStore('reviews')
  const meta = tx.objectStore('meta')
  const packs = tx.objectStore('packs')
  const entries = tx.objectStore('entries')

  try {
    const existingReview = (await idbRequest(reviews.get(input.opId))) as ReviewRecord | undefined
    if (existingReview) {
      const existingCard = (await idbRequest(cards.get(cardKey))) as Record<string, unknown> | undefined
      await done
      return {
        duplicate: true,
        cardKey,
        card: existingCard ?? {},
      }
    }

    const pack = (await idbRequest(packs.get(input.packId))) as
      | { status?: string; words?: Array<{ eid: string }>; poolRef?: { ver?: string } }
      | undefined
    if (!pack || pack.status !== 'installed') throw new Error(`pack not installed: ${input.packId}`)
    if (!pack.words?.some((word) => word.eid === input.eid)) {
      throw new Error(`eid not covered by pack: ${input.eid}`)
    }

    const entry = (await idbRequest(entries.get(input.eid))) as
      | { w?: string; zh?: string; senses?: Array<{ sid?: string }> }
      | undefined
    if (!entry) throw new Error(`entry not found: ${input.eid}`)

    const prev = (await idbRequest(cards.get(cardKey))) as (Record<string, unknown> & StoredCard) | undefined
    const next = grade(prev, input.correct, now)
    const pool = (await idbRequest(meta.get('pool'))) as { ver?: string } | undefined
    const poolVer = pool?.ver ?? pack.poolRef?.ver ?? ''
    const sid = entry.senses?.[0]?.sid

    const card = {
      key: cardKey,
      packId: input.packId,
      eid: input.eid,
      task: null,
      ...(prev ?? {}),
      ...next,
      seen: Number(prev?.seen ?? 0) + 1,
      wrong: Boolean(prev?.wrong ?? false),
      wrongCount: Number(prev?.wrongCount ?? 0),
      wrongStreak: Number(prev?.wrongStreak ?? 0),
      wrongUpdatedAt: Number(prev?.wrongUpdatedAt ?? 0),
      fav: Boolean(prev?.fav ?? false),
      favUpdatedAt: Number(prev?.favUpdatedAt ?? 0),
      archived: Boolean(prev?.archived ?? false),
      legacy: Boolean(prev?.legacy ?? false),
      createdAt: Number(prev?.createdAt ?? now),
      updatedAt: now,
    }

    const snapshot = { w: entry.w ?? '', zh: entry.zh ?? '', sid, poolVer }
    const review: ReviewRecord = {
      opId: input.opId,
      cardKey,
      module: 'words',
      ts: now,
      rating: input.correct ? 'good' : 'again',
      mode,
      nextState: next,
      fsrsVersion: FSRS_VERSION,
      deviceId: input.deviceId,
      poolVer,
      snapshot,
      baseRef: 'empty',
    }

    await idbRequest(cards.put(card))
    await idbRequest(reviews.add(review))

    // 首次新词首答计额度：卡片可能已由收藏/历史跳过创建（seen=0 且无 FSRS 状态），
    // 仍按“该词第一次首答”扣一次，避免每日新词额度漏计（spec 01 §2.2）。
    if (Number(prev?.seen ?? 0) === 0 && wordDayKey) {
      const key = wordDayKey
      const day = (await idbRequest(meta.get(key))) as { learned?: number } | undefined
      await idbRequest(meta.put({ k: key, learned: Number(day?.learned ?? 0) + 1, updatedAt: now }))
    }

    await done
    return { duplicate: false, cardKey, card, review: review as unknown as Record<string, unknown> }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already completed/aborted
    }
    throw error
  }
}
