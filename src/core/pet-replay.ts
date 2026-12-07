import { clampEnergy } from './reward'
import { localDayKey } from '@/kernel/day'

export interface SettlementEventRecord {
  opId: string
  ts: number
  module?: string
  type?: string
  payload?: {
    stars?: number
    energyDelta?: number
    dayStreak?: number
    clockRollback?: boolean
  }
}

export interface ReplayedPet {
  energy: number
  dayStreak: number
  lastPlayDay?: string
  lastSettledAt?: number
  lastSettlementOpId?: string
  totalStars: number
  totalSettlements: number
}

export function replayPetSettlements(events: Iterable<SettlementEventRecord>): ReplayedPet | null {
  const settlements = [...events]
    .filter((event) => event.module === 'pet' && event.type === 'settlement')
    .sort((a, b) => a.ts - b.ts || a.opId.localeCompare(b.opId))
  if (!settlements.length) return null

  let energy = 0
  let totalStars = 0
  let dayStreak = 0
  let lastPlayDay: string | undefined
  let lastSettledAt: number | undefined
  let lastSettlementOpId: string | undefined

  for (const settlement of settlements) {
    const stars = Number(settlement.payload?.stars ?? 0)
    const delta = Number(settlement.payload?.energyDelta ?? 0)
    energy = clampEnergy(energy + (Number.isFinite(delta) ? delta : 0))
    totalStars += Number.isFinite(stars) ? Math.max(0, stars) : 0
    if (typeof settlement.payload?.dayStreak === 'number') {
      dayStreak = settlement.payload.dayStreak
    }
    if (settlement.payload?.clockRollback !== true) {
      lastPlayDay = localDayKey(new Date(settlement.ts))
    }
    lastSettledAt = settlement.ts
    lastSettlementOpId = settlement.opId
  }

  return {
    energy,
    dayStreak,
    lastPlayDay,
    lastSettledAt,
    lastSettlementOpId,
    totalStars,
    totalSettlements: settlements.length,
  }
}
