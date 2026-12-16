import {
  canSettle,
  clampEnergy,
  nextDayStreak,
  rewardFor,
  rewardForCompletion,
  type SettleKind,
} from '@/core/reward'
import { localDayKey } from '@/kernel/day'
import { idbRequest, txDone } from '@/platform/idb'
import { normalizePet, type PetState } from './read'

export interface SettlementSummary {
  completed: number
  /** 课文完成没有正确率（D-190），可缺省。 */
  accuracy?: number
  durationMs?: number
}

export interface SettleInput {
  kind: SettleKind
  summary: SettlementSummary
  opId: string
  deviceId: string
  now?: number
}

export interface SettleResult {
  settled: boolean
  duplicate?: boolean
  enabled: boolean
  reason?: 'kind' | 'empty' | 'disabled'
  stars: number
  energyDelta: number
  dayStreak?: number
  energy?: number
  totalStars?: number
  totalSettlements?: number
  clockRollback?: boolean
}

export async function settleSession(db: IDBDatabase, input: SettleInput): Promise<SettleResult> {
  const now = input.now ?? Date.now()
  // 课文与口语完成（D-190 / D-209）：没有正确率，固定 2 星；其余种类按正确率分档。
  const fixedStars = input.kind === 'passage' || input.kind === 'speaking'
  const reward = fixedStars
    ? input.summary.completed > 0
      ? rewardForCompletion()
      : null
    : canSettle(input.kind)
      ? rewardFor(input.summary.completed, input.summary.accuracy ?? 0)
      : null
  if (!reward) {
    return {
      settled: false,
      enabled: true,
      reason: canSettle(input.kind) ? 'empty' : 'kind',
      stars: 0,
      energyDelta: 0,
    }
  }

  const tx = db.transaction(['events', 'pet', 'settings'], 'readwrite')
  const done = txDone(tx)
  const events = tx.objectStore('events')
  const petStore = tx.objectStore('pet')
  const settings = tx.objectStore('settings')

  try {
    const existing = (await idbRequest(events.get(input.opId))) as
      | { module?: string; type?: string; payload?: Record<string, unknown> }
      | undefined
    if (existing) {
      if (existing.module !== 'pet' || existing.type !== 'settlement') {
        throw new Error(`opId conflict: ${input.opId}`)
      }
      await done
      const payload = existing.payload ?? {}
      return {
        settled: true,
        duplicate: true,
        enabled: true,
        stars: typeof payload.stars === 'number' ? payload.stars : reward.stars,
        energyDelta:
          typeof payload.energyDelta === 'number' ? payload.energyDelta : reward.energyDelta,
        dayStreak: typeof payload.dayStreak === 'number' ? payload.dayStreak : undefined,
        clockRollback: payload.clockRollback === true,
      }
    }

    const petSettings = (await idbRequest(settings.get('pet'))) as
      | { petEnabled?: boolean }
      | undefined
    const enabled = petSettings?.petEnabled !== false
    const rawPet = (await idbRequest(petStore.get('state'))) as Record<string, unknown> | undefined
    const current = normalizePet(rawPet)

    if (!enabled) {
      await done
      return {
        settled: false,
        enabled: false,
        reason: 'disabled',
        stars: reward.stars,
        energyDelta: reward.energyDelta,
        dayStreak: current.dayStreak,
        energy: current.energy,
      }
    }

    const today = localDayKey(new Date(now))
    const streak = nextDayStreak(current.dayStreak, current.lastPlayDay, today)
    const energy = clampEnergy(current.energy + reward.energyDelta)
    const next: PetState = {
      ...current,
      energy,
      dayStreak: streak.dayStreak,
      lastPlayDay: streak.clockRollback ? current.lastPlayDay : today,
      lastSettledAt: now,
      lastSettlementOpId: input.opId,
      totalStars: current.totalStars + reward.stars,
      totalSettlements: current.totalSettlements + 1,
    }

    await idbRequest(petStore.put({ ...(rawPet ?? {}), ...next, k: 'state' }))
    await idbRequest(
      events.add({
        opId: input.opId,
        ts: now,
        module: 'pet',
        type: 'settlement',
        deviceId: input.deviceId,
        ...(input.summary.durationMs !== undefined ? { dur: input.summary.durationMs } : {}),
        payload: {
          kind: input.kind,
          stars: reward.stars,
          energyDelta: reward.energyDelta,
          accuracy: input.summary.accuracy ?? null,
          dayStreak: streak.dayStreak,
          clockRollback: streak.clockRollback,
        },
      }),
    )
    await done

    return {
      settled: true,
      enabled: true,
      stars: reward.stars,
      energyDelta: reward.energyDelta,
      dayStreak: streak.dayStreak,
      energy,
      totalStars: next.totalStars,
      totalSettlements: next.totalSettlements,
      clockRollback: streak.clockRollback,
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
