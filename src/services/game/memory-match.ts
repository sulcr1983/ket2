/**
 * 翻牌记忆（memory-match）游戏记录：localStorage 独立命名空间（A 方案）。
 *
 * 只保存必要字段（词库包 ID、最佳步数、局数、最近步数、完成时间）；不写 IDB / FSRS / 备份。
 * 步数越少越好，bestMoves 取历史最小值。localStorage 不可用不影响运行。
 */

export const MEMORY_RECORD_PREFIX = 'ket2:game:memory-match:'

export interface MemoryRecord {
  packId: string
  bestMoves: number
  plays: number
  lastMoves: number
  lastCompletedAt: number
}

export interface MemorySaveInput {
  packId: string
  moves: number
  at?: number
}

function storageKey(packId: string): string {
  return MEMORY_RECORD_PREFIX + packId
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

export function loadMemoryRecord(packId: string): MemoryRecord | null {
  if (!packId) return null
  const storage = getStorage()
  if (!storage) return null
  try {
    const raw = storage.getItem(storageKey(packId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<MemoryRecord> | null
    if (!parsed || typeof parsed !== 'object') return null
    return {
      packId,
      bestMoves: toCount(parsed.bestMoves),
      plays: toCount(parsed.plays),
      lastMoves: toCount(parsed.lastMoves),
      lastCompletedAt: toCount(parsed.lastCompletedAt),
    }
  } catch {
    return null
  }
}

export function saveMemoryResult(input: MemorySaveInput): MemoryRecord | null {
  const packId = typeof input?.packId === 'string' ? input.packId : ''
  if (!packId) return null
  const moves = toCount(input.moves)
  const prev = loadMemoryRecord(packId)
  const best = prev?.bestMoves ? Math.min(prev.bestMoves, moves) : moves
  const next: MemoryRecord = {
    packId,
    bestMoves: best,
    plays: (prev?.plays ?? 0) + 1,
    lastMoves: moves,
    lastCompletedAt: toCount(input.at ?? Date.now()),
  }
  const storage = getStorage()
  if (storage) {
    try {
      storage.setItem(storageKey(packId), JSON.stringify(next))
    } catch {
      /* 配额 / 隐私模式：仍返回内存记录，游戏不失败 */
    }
  }
  return next
}
