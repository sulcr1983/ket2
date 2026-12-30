/**
 * 3D 小镇听音送货（G5 / T-231 二期）纯规则与数据契约。
 *
 * 不碰 DOM / IDB / 网络：宿主（Vue 页面）只用这里的函数做词条清洗与进度校验。
 */

export const TOWN3D_GAME_ID = 'town-3d'

/** 2 选 1 至少需要 2 个有图有音的单词。 */
export const TOWN3D_MIN_WORDS = 2

/** 小镇队列按洗牌顺序出题，30 个词足够循环很久，避免一次传入整包。 */
export const TOWN3D_MAX_WORDS = 30

export interface Town3DGameWord {
  eid: string
  word: string
  zh: string
  imageUrl: string
  audioUrl: string
}

export interface Town3DProgress {
  delivered: number
  streak: number
  bestStreak: number
}

/** 过滤空词、按英文小写去重、限制词量；听音送货必须有图有音才可用。 */
export function dedupeTownWords(
  words: Town3DGameWord[],
  max: number = TOWN3D_MAX_WORDS,
): Town3DGameWord[] {
  const seen = new Set<string>()
  const out: Town3DGameWord[] = []
  for (const raw of words) {
    const eid = typeof raw?.eid === 'string' ? raw.eid.trim() : ''
    const word = typeof raw?.word === 'string' ? raw.word.trim() : ''
    const zh = typeof raw?.zh === 'string' ? raw.zh.trim() : ''
    const imageUrl = typeof raw?.imageUrl === 'string' ? raw.imageUrl.trim() : ''
    const audioUrl = typeof raw?.audioUrl === 'string' ? raw.audioUrl.trim() : ''
    if (!eid || !word || !zh || !imageUrl || !audioUrl) continue
    const key = word.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ eid, word, zh, imageUrl, audioUrl })
    if (out.length >= max) break
  }
  return out
}

function nonNegativeInt(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null
  return Math.floor(value)
}

/** 单局结果（送达 N 单结束）：只在 status === 'completed' 且数值合法时接受。 */
export interface Town3DResult {
  delivered: number
  streak: number
  bestStreak: number
}

/** 校验 iframe 回传的单局结算：来源会话、结构、状态与数值范围不合法则丢弃。 */
export function parseTownResult(
  raw: unknown,
  expected: { packId: string; sessionId: string },
): Town3DResult | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.gameId !== TOWN3D_GAME_ID) return null
  if (r.packId !== expected.packId || r.sessionId !== expected.sessionId) return null
  if (r.status !== 'completed') return null
  const delivered = nonNegativeInt(r.delivered)
  const streak = nonNegativeInt(r.streak)
  const bestStreak = nonNegativeInt(r.bestStreak)
  if (delivered === null || streak === null || bestStreak === null) return null
  if (delivered <= 0) return null
  return { delivered, streak, bestStreak }
}

/** 校验 iframe 回传的进度消息：来源会话、结构与数值范围不合法则丢弃。 */
export function parseTownProgress(
  raw: unknown,
  expected: { packId: string; sessionId: string },
): Town3DProgress | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.gameId !== TOWN3D_GAME_ID) return null
  if (r.packId !== expected.packId || r.sessionId !== expected.sessionId) return null
  const delivered = nonNegativeInt(r.delivered)
  const streak = nonNegativeInt(r.streak)
  const bestStreak = nonNegativeInt(r.bestStreak)
  if (delivered === null || streak === null || bestStreak === null) return null
  return { delivered, streak, bestStreak }
}
