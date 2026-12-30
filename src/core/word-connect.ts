/**
 * 3D 单词连连看（G1）纯规则与数据契约。
 *
 * 不碰 DOM / IDB / 网络：宿主（Vue 页面）只用这里的函数做词条清洗与结果校验。
 */

export const WORD_CONNECT_GAME_ID = 'word-connect-3d'

/** 4×4 入门关卡需要 8 对（8 个英文 + 8 个中文方块）。 */
export const WORD_CONNECT_MIN_WORDS = 8

/** 5 个关卡合计 8+10+12+15+18 = 63 个词，作为一局的最大词量。 */
export const WORD_CONNECT_MAX_WORDS = 63

export type WordConnectResultStatus = 'completed' | 'abandoned'
export type WordConnectResultReason = 'victory' | 'timeup' | 'exit'

export interface WordConnectGameWord {
  eid: string
  word: string
  zh: string
  imageUrl?: string
  audioUrl?: string
}

export interface WordConnectResult {
  gameId: typeof WORD_CONNECT_GAME_ID
  packId: string
  sessionId: string
  status: WordConnectResultStatus
  reason?: WordConnectResultReason
  score: number
  durationMs: number
  matchedCount?: number
  stageIndex?: number
  stageCount?: number
  playedAt: number
}

/** 词条中文释义：现有字段 zh / kidZh；都没有返回空串（不编造释义）。游戏受限卡面/按钮请改用 `@/core/zh-gloss` 的 `shortZhOf`（D-355）。 */
export function wordZhOf(entry: Record<string, unknown>): string {
  const zh = typeof entry.zh === 'string' ? entry.zh.trim() : ''
  if (zh) return zh
  return typeof entry.kidZh === 'string' ? entry.kidZh.trim() : ''
}

/** 过滤空词、按英文词去重（iframe 的 KET_WORD_MAP 以英文小写为键，重词会互相覆盖）、限制词量。 */
export function dedupeWordConnectWords(
  words: WordConnectGameWord[],
  max: number = WORD_CONNECT_MAX_WORDS,
): WordConnectGameWord[] {
  const seen = new Set<string>()
  const out: WordConnectGameWord[] = []
  for (const raw of words) {
    const eid = typeof raw?.eid === 'string' ? raw.eid.trim() : ''
    const word = typeof raw?.word === 'string' ? raw.word.trim() : ''
    const zh = typeof raw?.zh === 'string' ? raw.zh.trim() : ''
    if (!eid || !word || !zh) continue
    const key = word.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const next: WordConnectGameWord = { eid, word, zh }
    if (typeof raw.imageUrl === 'string' && raw.imageUrl) next.imageUrl = raw.imageUrl
    if (typeof raw.audioUrl === 'string' && raw.audioUrl) next.audioUrl = raw.audioUrl
    out.push(next)
    if (out.length >= max) break
  }
  return out
}

/** 校验 iframe 回传的结果：来源会话、结构、数值范围都必须合法，否则丢弃。 */
export function parseWordConnectResult(
  raw: unknown,
  expected: { packId: string; sessionId: string },
): WordConnectResult | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.gameId !== WORD_CONNECT_GAME_ID) return null
  if (r.packId !== expected.packId || r.sessionId !== expected.sessionId) return null
  if (r.status !== 'completed' && r.status !== 'abandoned') return null
  if (typeof r.score !== 'number' || !Number.isFinite(r.score) || r.score < 0) return null
  if (typeof r.playedAt !== 'number' || !Number.isFinite(r.playedAt) || r.playedAt <= 0) return null
  let reason: WordConnectResultReason | undefined
  if (r.reason !== undefined) {
    if (r.reason !== 'victory' && r.reason !== 'timeup' && r.reason !== 'exit') return null
    reason = r.reason
  }
  const durationMs =
    typeof r.durationMs === 'number' && Number.isFinite(r.durationMs) && r.durationMs >= 0
      ? r.durationMs
      : 0
  const matchedCount =
    typeof r.matchedCount === 'number' && Number.isFinite(r.matchedCount) && r.matchedCount >= 0
      ? Math.floor(r.matchedCount)
      : undefined
  const stageIndex =
    typeof r.stageIndex === 'number' && Number.isFinite(r.stageIndex) && r.stageIndex >= 0
      ? Math.floor(r.stageIndex)
      : undefined
  const stageCount =
    typeof r.stageCount === 'number' && Number.isFinite(r.stageCount) && r.stageCount > 0
      ? Math.floor(r.stageCount)
      : undefined
  const result: WordConnectResult = {
    gameId: WORD_CONNECT_GAME_ID,
    packId: r.packId as string,
    sessionId: r.sessionId as string,
    status: r.status,
    score: r.score,
    durationMs,
    playedAt: r.playedAt,
  }
  if (reason !== undefined) result.reason = reason
  if (matchedCount !== undefined) result.matchedCount = matchedCount
  if (stageIndex !== undefined) result.stageIndex = stageIndex
  if (stageCount !== undefined) result.stageCount = stageCount
  return result
}
