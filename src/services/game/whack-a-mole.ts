/**
 * 打地鼠（whack-a-mole）游戏记录：localStorage 独立命名空间（A 方案）。
 *
 * 只保存必要字段（词库包 ID、最高分 / 最多答对、局数、最近成绩、完成时间）；不写 IDB / FSRS / 备份。
 * localStorage 不可用（隐私模式 / 配额）不得影响游戏运行。
 */

export const WHACK_RECORD_PREFIX = 'ket2:game:whack-a-mole:'

export interface WhackRecord {
  packId: string
  bestScore: number
  bestCorrect: number
  plays: number
  lastScore: number
  lastCorrect: number
  lastTotal: number
  lastPlayedAt: number
}

export interface WhackSaveInput {
  packId: string
  score: number
  correct: number
  total: number
  at?: number
}

function storageKey(packId: string): string {
  return WHACK_RECORD_PREFIX + packId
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
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0
}

export function loadWhackRecord(packId: string): WhackRecord | null {
  if (!packId) return null
  const storage = getStorage()
  if (!storage) return null
  try {
    const raw = storage.getItem(storageKey(packId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<WhackRecord> | null
    if (!parsed || typeof parsed !== 'object') return null
    return {
      packId,
      bestScore: toCount(parsed.bestScore),
      bestCorrect: toCount(parsed.bestCorrect),
      plays: toCount(parsed.plays),
      lastScore: toCount(parsed.lastScore),
      lastCorrect: toCount(parsed.lastCorrect),
      lastTotal: toCount(parsed.lastTotal),
      lastPlayedAt: toCount(parsed.lastPlayedAt),
    }
  } catch {
    return null
  }
}

export function saveWhackResult(input: WhackSaveInput): WhackRecord | null {
  const packId = typeof input?.packId === 'string' ? input.packId : ''
  if (!packId) return null
  const score = toCount(input.score)
  const correct = toCount(input.correct)
  const total = toCount(input.total)
  const prev = loadWhackRecord(packId)
  const next: WhackRecord = {
    packId,
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    bestCorrect: Math.max(prev?.bestCorrect ?? 0, correct),
    plays: (prev?.plays ?? 0) + 1,
    lastScore: score,
    lastCorrect: correct,
    lastTotal: total,
    lastPlayedAt: toCount(input.at ?? Date.now()),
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
