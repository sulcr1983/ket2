import { normalizeUnlocks, type PetUnlocks } from '@/core/pet-unlocks'
import { get } from '@/platform/idb'
import { getPetSettings } from './settings'

export interface PetState {
  energy: number
  dayStreak: number
  lastPlayDay?: string
  lastSettledAt?: number
  lastSettlementOpId?: string
  totalStars: number
  totalSettlements: number
  name?: string
  /** D-209：已解锁的装饰与动作（只增不减）。 */
  unlocked?: PetUnlocks
  /** D-209：当前装扮的装饰 id。 */
  equipped?: string | null
  equippedAt?: number
}

export interface PetView {
  enabled: boolean
  state: PetState
}

const DEFAULT_PET: PetState = {
  energy: 0,
  dayStreak: 0,
  totalStars: 0,
  totalSettlements: 0,
}

export function normalizePet(value: unknown): PetState {
  const raw = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return {
    energy: Number.isFinite(raw.energy) ? Math.min(100, Math.max(0, Number(raw.energy))) : 0,
    dayStreak: Number.isFinite(raw.dayStreak) ? Math.max(0, Number(raw.dayStreak)) : 0,
    lastPlayDay: typeof raw.lastPlayDay === 'string' ? raw.lastPlayDay : undefined,
    lastSettledAt: Number.isFinite(raw.lastSettledAt) ? Number(raw.lastSettledAt) : undefined,
    lastSettlementOpId:
      typeof raw.lastSettlementOpId === 'string' ? raw.lastSettlementOpId : undefined,
    totalStars: Number.isFinite(raw.totalStars) ? Math.max(0, Number(raw.totalStars)) : 0,
    totalSettlements: Number.isFinite(raw.totalSettlements) ? Math.max(0, Number(raw.totalSettlements)) : 0,
    name: typeof raw.name === 'string' && raw.name ? raw.name : undefined,
    ...(raw.unlocked !== undefined || raw.equipped !== undefined
      ? {
          unlocked: normalizeUnlocks(raw.unlocked),
          equipped:
            typeof raw.equipped === 'string' && normalizeUnlocks(raw.unlocked).deco.includes(raw.equipped)
              ? raw.equipped
              : null,
          equippedAt: Number.isFinite(raw.equippedAt) ? Number(raw.equippedAt) : undefined,
        }
      : {}),
  }
}

export async function getPetView(db: IDBDatabase): Promise<PetView> {
  const state = normalizePet(await get<Record<string, unknown>>(db, 'pet', 'state'))
  const settings = await getPetSettings(db)
  return {
    enabled: settings.petEnabled,
    state: state ?? DEFAULT_PET,
  }
}
