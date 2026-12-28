import type { PartProgressMeta } from '@/core/part'
import type { SessionSummary } from '@/core/result'
import { cardKeyFor, type SessionKind } from '@/core/session'
import { idbRequest, txDone } from '@/platform/idb'

export interface CompleteSessionInput {
  packId: string
  partId?: string
  kind: SessionKind
  summary: SessionSummary
  opId: string
  deviceId: string
  now?: number
}

export interface CompleteSessionResult {
  duplicate: boolean
  partCompleted?: boolean
  eventOpId: string
}

type PartProgressRecord = PartProgressMeta

export async function completeSession(
  db: IDBDatabase,
  input: CompleteSessionInput,
): Promise<CompleteSessionResult> {
  const now = input.now ?? Date.now()
  const tx = db.transaction(['events', 'meta', 'packs', 'cards'], 'readwrite')
  const done = txDone(tx)
  const events = tx.objectStore('events')
  const meta = tx.objectStore('meta')
  const packs = tx.objectStore('packs')
  const cards = tx.objectStore('cards')

  try {
    const existing = (await idbRequest(events.get(input.opId))) as Record<string, unknown> | undefined
    if (existing) {
      await done
      return { duplicate: true, eventOpId: input.opId }
    }

    const pack = (await idbRequest(packs.get(input.packId))) as
      | {
          status?: string
          words?: Array<{ eid: string; task?: string; partId?: string }>
          parts?: Array<{ partId: string }>
        }
      | undefined
    if (!pack || pack.status !== 'installed') throw new Error(`pack not installed: ${input.packId}`)
    if (input.partId && !pack.parts?.some((part) => part.partId === input.partId)) {
      throw new Error(`part not found: ${input.partId}`)
    }

    let partCompleted: boolean | undefined
    if (input.partId && (input.kind === 'new' || input.kind === 'review' || input.kind === 'drill')) {
      const key = `partProgress:${input.packId}`
      const existingProgress = (await idbRequest(meta.get(key))) as PartProgressRecord | undefined
      const parts = { ...(existingProgress?.parts ?? {}) }
      const prev = parts[input.partId] ?? { lastAt: now }
      if (input.kind === 'new') {
        const words = pack.words?.filter((word) => word.partId === input.partId) ?? []
        const seen = await Promise.all(
          words.map(async (word) => {
            const card = (await idbRequest(cards.get(cardKeyFor(input.packId, word)))) as
              | { seen?: number | boolean }
              | undefined
            return Boolean(card?.seen)
          }),
        )
        partCompleted = words.length > 0 && seen.every(Boolean)
        parts[input.partId] = {
          ...prev,
          lastAt: now,
          ...(partCompleted ? { doneAt: prev.doneAt ?? now } : {}),
        }
      } else {
        // D-333：带 partId 的复习会话 / 重学（drill）会话完成 → 记为「本轮已复习」。
        // drill 仍零 FSRS、不写 review、不改掌握度。
        parts[input.partId] = {
          ...prev,
          lastAt: now,
          lastReviewedAt: now,
          reviewCount: (prev.reviewCount ?? 0) + 1,
        }
      }
      await idbRequest(
        meta.put({
          ...(existingProgress ?? {}),
          k: key,
          packId: input.packId,
          parts,
          updatedAt: now,
        }),
      )
    }

    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'words',
        type: 'session',
        kind: input.kind,
        itemId: input.partId,
        deviceId: input.deviceId,
        dur: input.summary.durationMs,
        payload: {
          partId: input.partId ?? null,
          completed: input.summary.completed,
          correct: input.summary.correct,
          accuracy: input.summary.accuracy,
          skipped: input.summary.skipped,
          weakWords: input.summary.weakWords.map((word) => word.eid),
          partCompleted: partCompleted ?? false,
        },
      }),
    )
    await done
    return { duplicate: false, partCompleted, eventOpId: input.opId }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already completed/aborted
    }
    throw error
  }
}
