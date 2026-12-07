import { cardKeyFor } from '@/core/session'
import { skipWrongState } from '@/core/rules'
import { idbRequest, txDone } from '@/platform/idb'

export type SkipStage = 'recognition' | 'spelling'

export interface SkipWordInput {
  packId: string
  eid: string
  stage: SkipStage
  opId: string
  deviceId: string
  now?: number
}

export interface SkipWordResult {
  duplicate: boolean
  cardKey: string
  card: Record<string, unknown>
}

export async function skipWord(db: IDBDatabase, input: SkipWordInput): Promise<SkipWordResult> {
  const now = input.now ?? Date.now()
  const cardKey = cardKeyFor(input.packId, { eid: input.eid })
  const tx = db.transaction(['cards', 'events', 'packs', 'entries'], 'readwrite')
  const done = txDone(tx)
  const cards = tx.objectStore('cards')
  const events = tx.objectStore('events')
  const packs = tx.objectStore('packs')
  const entries = tx.objectStore('entries')

  try {
    const existingEvent = (await idbRequest(events.get(input.opId))) as Record<string, unknown> | undefined
    if (existingEvent) {
      const existingCard = (await idbRequest(cards.get(cardKey))) as Record<string, unknown> | undefined
      await done
      return { duplicate: true, cardKey, card: existingCard ?? {} }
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
    const wrong = skipWrongState(prev ?? {}, now)
    const card = {
      key: cardKey,
      packId: input.packId,
      eid: input.eid,
      task: null,
      ...(prev ?? {}),
      ...wrong,
      seen: Number(prev?.seen ?? 0),
      wrong: true,
      wrongCount: Number(prev?.wrongCount ?? 0),
      wrongStreak: 0,
      wrongUpdatedAt: now,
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
        type: 'skip',
        itemId: input.eid,
        stage: input.stage,
        deviceId: input.deviceId,
      }),
    )
    await done
    return { duplicate: false, cardKey, card }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already completed/aborted
    }
    throw error
  }
}
