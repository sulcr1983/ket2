/**
 * 3D 小镇听音送货（G5）游戏记录：localStorage 独立命名空间（A 方案）。
 *
 * 只保存必要字段（词库包 ID、累计送达、最佳连对、最近时间）；不写 IDB / FSRS / 备份。
 * localStorage 不可用（隐私模式 / 配额）不得影响游戏运行。
 */

export const TOWN3D_RECORD_PREFIX = 'ket2:game:town-3d:'

export interface Town3DRecord {
  packId: string
  /** 累计送达次数（取历史最大值，不重复累加）。 */
  delivered: number
  bestStreak: number
  lastPlayedAt: number
}

export interface Town3DSaveInput {
  packId: string
  delivered: number
  streak: number
  bestStreak: number
  at?: number
}

function storageKey(packId: string): string {
  return TOWN3D_RECORD_PREFIX + packId
}

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

function toCount(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

export function loadTown3DRecord(packId: string): Town3DRecord | null {
  if (!packId) return null
  const storage = getStorage()
  if (!storage) return null
  try {
    const raw = storage.getItem(storageKey(packId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Town3DRecord> | null
    if (!parsed || typeof parsed !== 'object') return null
    return {
      packId,
      delivered: toCount(parsed.delivered),
      bestStreak: toCount(parsed.bestStreak),
      lastPlayedAt: toCount(parsed.lastPlayedAt),
    }
  } catch {
    return null
  }
}

/** 保存进度：delivered / bestStreak 取历史最大值，lastPlayedAt 取传入时间。 */
export function saveTown3DProgress(input: Town3DSaveInput): Town3DRecord | null {
  const packId = typeof input?.packId === 'string' ? input.packId : ''
  if (!packId) return null
  const prev = loadTown3DRecord(packId)
  const next: Town3DRecord = {
    packId,
    delivered: Math.max(prev?.delivered ?? 0, toCount(input.delivered)),
    bestStreak: Math.max(prev?.bestStreak ?? 0, toCount(input.bestStreak)),
    lastPlayedAt: toCount(input.at ?? Date.now()),
  }
  const storage = getStorage()
  if (storage) {
    try {
      storage.setItem(storageKey(packId), JSON.stringify(next))
    } catch {
      /* quota / private mode: still return in-memory record; game must not fail */
    }
  }
  return next
}
