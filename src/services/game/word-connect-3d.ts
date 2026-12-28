/**
 * 3D 单词连连看（G1）游戏记录：localStorage 独立命名空间（A 方案）。
 *
 * 只保存必要字段（词库包 ID、最高分/最近成绩、次数、最近完成时间）；不写 IDB / FSRS / 备份。
 * localStorage 不可用（隐私模式 / 配额）不得影响游戏运行。
 */

export const WORD_CONNECT_RECORD_PREFIX = 'ket2:game:word-connect-3d:'

export interface WordConnectRecord {
  packId: string
  bestScore: number
  plays: number
  lastScore: number
  lastStatus: 'completed' | 'abandoned'
  lastPlayedAt: number
  lastDurationMs?: number
}

export interface WordConnectSaveInput {
  packId: string
  score: number
  status: 'completed' | 'abandoned'
  playedAt: number
  durationMs?: number
}

function storageKey(packId: string): string {
  return WORD_CONNECT_RECORD_PREFIX + packId
}

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function loadWordConnectRecord(packId: string): WordConnectRecord | null {
  if (!packId) return null
  const storage = getStorage()
  if (!storage) return null
  try {
    const raw = storage.getItem(storageKey(packId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<WordConnectRecord> | null
    if (!parsed || typeof parsed !== 'object') return null
    const record: WordConnectRecord = {
      packId,
      bestScore: Math.max(0, Math.floor(toFiniteNumber(parsed.bestScore))),
      plays: Math.max(0, Math.floor(toFiniteNumber(parsed.plays))),
      lastScore: Math.max(0, Math.floor(toFiniteNumber(parsed.lastScore))),
      lastStatus: parsed.lastStatus === 'completed' ? 'completed' : 'abandoned',
      lastPlayedAt: Math.max(0, Math.floor(toFiniteNumber(parsed.lastPlayedAt))),
    }
    if (
      typeof parsed.lastDurationMs === 'number' &&
      Number.isFinite(parsed.lastDurationMs) &&
      parsed.lastDurationMs >= 0
    ) {
      record.lastDurationMs = parsed.lastDurationMs
    }
    return record
  } catch {
    return null
  }
}

export function saveWordConnectResult(input: WordConnectSaveInput): WordConnectRecord | null {
  const packId = typeof input?.packId === 'string' ? input.packId : ''
  if (!packId) return null
  const score = Math.max(0, Math.floor(toFiniteNumber(input.score)))
  const status: 'completed' | 'abandoned' = input.status === 'completed' ? 'completed' : 'abandoned'
  const playedAt = Math.max(0, Math.floor(toFiniteNumber(input.playedAt, Date.now())))
  const prev = loadWordConnectRecord(packId)
  const next: WordConnectRecord = {
    packId,
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    plays: (prev?.plays ?? 0) + 1,
    lastScore: score,
    lastStatus: status,
    lastPlayedAt: playedAt,
  }
  if (typeof input.durationMs === 'number' && Number.isFinite(input.durationMs) && input.durationMs >= 0) {
    next.lastDurationMs = input.durationMs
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
