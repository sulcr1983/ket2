import { applySpellingAttempt } from '@/core/rules'
import { cardKeyFor } from '@/core/session'
import { isSpellingAccepted } from '@/core/spelling'
import { idbRequest, txDone } from '@/platform/idb'

export interface SubmitSpellingInput {
  packId: string
  eid: string
  answer: string
  spellMode: 'tiles' | 'keyboard'
  opId: string
  deviceId: string
  sessionErrors: number
  now?: number
}

export interface SubmitSpellingResult {
  duplicate: boolean
  correct: boolean
  /**
   * 连错达到阈值（4 次）时为 true，前端应展示 answerText 并只暴露「继续」。
   * 该词已按错处理（wrongCount 已计），但**不写 review、不改 FSRS**。
   */
  revealAnswer: boolean
  /**
   * 该词的标准拼写（词条 w）。仅在 revealAnswer 为 true 时返回，其余情况为 undefined。
   * 前端直接展示即可；不要自己从字母块或输入值反推。
   */
  answerText?: string
  /** 当前会话本题累计错误次数；答对后归零。前端用它显示"连错 n 次"。 */
  sessionErrors: number
  cardKey: string
  card: Record<string, unknown>
  /** 本次提交是否改变了错题本归属（进本/出本）。前端据此刷新错题本角标。 */
  wrongBookChanged: boolean
}

interface SpellingEvent {
  correct?: boolean
  payload?: { sessionErrors?: number; revealAnswer?: boolean; answerText?: string }
}

export async function submitSpelling(
  db: IDBDatabase,
  input: SubmitSpellingInput,
): Promise<SubmitSpellingResult> {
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
      | (Record<string, unknown> & SpellingEvent)
      | undefined
    if (existingEvent) {
      const existingCard = (await idbRequest(cards.get(cardKey))) as Record<string, unknown> | undefined
      await done
      return {
        duplicate: true,
        correct: Boolean(existingEvent.correct),
        revealAnswer: Boolean(existingEvent.payload?.revealAnswer),
        ...(typeof existingEvent.payload?.answerText === 'string'
          ? { answerText: existingEvent.payload.answerText }
          : {}),
        sessionErrors: Number(existingEvent.payload?.sessionErrors ?? 0),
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
    const entry = (await idbRequest(entries.get(input.eid))) as
      | { w?: string; forms?: unknown; aliases?: unknown }
      | undefined
    if (!entry) throw new Error(`entry not found: ${input.eid}`)

    const answerText = entry.w ?? ''
    const correct = isSpellingAccepted(input.answer, { w: answerText, forms: entry.forms, aliases: entry.aliases })
    const prev = (await idbRequest(cards.get(cardKey))) as Record<string, unknown> | undefined
    const attempt = applySpellingAttempt(prev ?? {}, input.sessionErrors, correct, now)
    const card = {
      key: cardKey,
      packId: input.packId,
      eid: input.eid,
      task: null,
      ...(prev ?? {}),
      ...attempt.state,
      seen: Number(prev?.seen ?? 0),
      wrong: Boolean(attempt.state.wrong ?? false),
      wrongCount: Number(attempt.state.wrongCount ?? 0),
      wrongStreak: Number(attempt.state.wrongStreak ?? 0),
      wrongUpdatedAt: Number(attempt.state.wrongUpdatedAt ?? now),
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
        type: 'spelling',
        itemId: input.eid,
        stage: 'spelling',
        spellMode: input.spellMode,
        correct,
        deviceId: input.deviceId,
        payload: {
          sessionErrors: attempt.sessionErrors,
          revealAnswer: attempt.revealAnswer,
          ...(attempt.revealAnswer ? { answerText } : {}),
        },
      }),
    )
    await done

    return {
      duplicate: false,
      correct,
      revealAnswer: attempt.revealAnswer,
      ...(attempt.revealAnswer && answerText ? { answerText } : {}),
      sessionErrors: attempt.sessionErrors,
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
    throw error
  }
}
