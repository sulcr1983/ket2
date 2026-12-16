import { idbRequest, txDone } from '@/platform/idb'

export interface DrillAnswerInput {
  packId: string
  eid: string
  correct: boolean
  opId: string
  deviceId: string
  now?: number
}

export interface DrillAnswerResult {
  duplicate: boolean
  eventOpId: string
}

/**
 * drill 识别关行为事实（spec 01 §7.2 / DESIGN §3.4）：
 * 只写 `events(words/drill)`，不写 review、不改 FSRS、不结算。
 */
export async function recordDrillAnswer(
  db: IDBDatabase,
  input: DrillAnswerInput,
): Promise<DrillAnswerResult> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['events', 'packs', 'entries'], 'readwrite')
  const done = txDone(tx)
  const events = tx.objectStore('events')
  const packs = tx.objectStore('packs')
  const entries = tx.objectStore('entries')

  try {
    const existing = (await idbRequest(events.get(input.opId))) as Record<string, unknown> | undefined
    if (existing) {
      await done
      return { duplicate: true, eventOpId: input.opId }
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

    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'words',
        type: 'drill',
        itemId: input.eid,
        mode: 'drill',
        stage: 'recognition',
        correct: input.correct,
        deviceId: input.deviceId,
      }),
    )
    await done
    return { duplicate: false, eventOpId: input.opId }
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
