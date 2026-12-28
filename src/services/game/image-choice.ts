/**
 * 听音辨图（image-choice）游戏记录：localStorage 独立命名空间（A 方案）。
 *
 * 只保存必要字段（词库包 ID、最佳答对数、局数、最近答对/总数、完成时间）；不写 IDB / FSRS / 备份。
 * localStorage 不可用不影响运行。
 */

export const IMAGE_CHOICE_RECORD_PREFIX = 'ket2:game:image-choice:'

export interface ImageChoiceRecord {
  packId: string
  bestCorrect: number
  plays: number
  lastCorrect: number
  lastTotal: number
  lastPlayedAt: number
}

export interface ImageChoiceSaveInput {
  packId: string
  correct: number
  total: number
  at?: number
}

function storageKey(packId: string): string {
  return IMAGE_CHOICE_RECORD_PREFIX + packId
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

export function loadImageChoiceRecord(packId: string): ImageChoiceRecord | null {
  if (!packId) return null
  const storage = getStorage()
  if (!storage) return null
  try {
    const raw = storage.getItem(storageKey(packId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ImageChoiceRecord> | null
    if (!parsed || typeof parsed !== 'object') return null
    return {
      packId,
      bestCorrect: toCount(parsed.bestCorrect),
      plays: toCount(parsed.plays),
      lastCorrect: toCount(parsed.lastCorrect),
      lastTotal: toCount(parsed.lastTotal),
      lastPlayedAt: toCount(parsed.lastPlayedAt),
    }
  } catch {
    return null
  }
}

export function saveImageChoiceResult(input: ImageChoiceSaveInput): ImageChoiceRecord | null {
  const packId = typeof input?.packId === 'string' ? input.packId : ''
  if (!packId) return null
  const correct = toCount(input.correct)
  const total = toCount(input.total)
  const prev = loadImageChoiceRecord(packId)
  const next: ImageChoiceRecord = {
    packId,
    bestCorrect: Math.max(prev?.bestCorrect ?? 0, correct),
    plays: (prev?.plays ?? 0) + 1,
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
