import { idbRequest, txDone } from '@/platform/idb'
import type { IseOutcome } from '@/platform/ise'

export interface SubmitReadingInput {
  packId: string
  eid: string
  outcome: IseOutcome
  opId: string
  deviceId: string
  now?: number
}

export interface SubmitReadingResult {
  duplicate: boolean
  scored: boolean
  degraded: boolean
  reason?: string
  score?: number | null
  eventOpId: string
}

export async function submitReading(
  db: IDBDatabase,
  input: SubmitReadingInput,
): Promise<SubmitReadingResult> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['events', 'packs'], 'readwrite')
  const done = txDone(tx)
  const events = tx.objectStore('events')
  const packs = tx.objectStore('packs')

  try {
    const existing = (await idbRequest(events.get(input.opId))) as
      | { payload?: Record<string, unknown>; score?: number | null }
      | undefined
    if (existing) {
      await done
      const scored = existing.payload?.scored === true
      return {
        duplicate: true,
        scored,
        degraded: !scored,
        reason: typeof existing.payload?.reason === 'string' ? existing.payload.reason : undefined,
        score: typeof existing.score === 'number' ? existing.score : null,
        eventOpId: input.opId,
      }
    }

    const pack = (await idbRequest(packs.get(input.packId))) as
      | { status?: string; words?: Array<{ eid: string }> }
      | undefined
    if (!pack || pack.status !== 'installed') throw new Error(`pack not installed: ${input.packId}`)
    if (!pack.words?.some((word) => word.eid === input.eid)) {
      throw new Error(`eid not covered by pack: ${input.eid}`)
    }

    if (input.outcome.ok) {
      const result = input.outcome.result
      await idbRequest(
        events.add({
          opId: input.opId,
          ts: now,
          module: 'words',
          type: 'read',
          stage: 'reading',
          itemId: input.eid,
          score: result.score,
          deviceId: input.deviceId,
          payload: {
            packId: input.packId,
            eid: input.eid,
            scored: true,
            accuracy: result.accuracy,
            fluency: result.fluency,
            completeness: result.completeness,
            standard: result.standard,
            words: result.words,
          },
        }),
      )
      await done
      return {
        duplicate: false,
        scored: true,
        degraded: false,
        score: result.score,
        eventOpId: input.opId,
      }
    }

    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'words',
        type: 'read',
        stage: 'reading',
        itemId: input.eid,
        deviceId: input.deviceId,
        payload: {
          packId: input.packId,
          eid: input.eid,
          scored: false,
          reason: input.outcome.reason,
        },
      }),
    )
    await done
    return {
      duplicate: false,
      scored: false,
      degraded: true,
      reason: input.outcome.reason,
      eventOpId: input.opId,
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
