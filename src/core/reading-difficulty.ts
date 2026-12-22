/**
 * 课文词汇难度（D-249）：纯函数，不碰 DOM / IDB。
 *
 * 口径（本地算法，无外部 API）：
 * - 词次 = 正文里每个可点词（`tokenizeSentence` 的 word token）；
 * - 生词 = 词池查不到，或词池 CEFR 高于课文等级的词的词次；
 * - 覆盖率 = 词次中能在词池找到的比例；
 * - 估计难度 = 命中词 CEFR 均值的四舍五入（A1…C2），没有可判定词时为空串；
 * - 高频未掌握 = 词池有词频（frq 越小越常见）且用户未标 known/ignored 的词，按词频升序取前 limit 个。
 */
import { tokenizeSentence, type ReadingPassage } from './reading'
import { readingWordKey, type ReadingWordStatusMap } from './reading-word-status'

export interface ReadingWordProfile {
  /** 词池词头。 */
  w: string
  cefr?: string | null
  /** 词频排名：越小越常见。 */
  frq?: number | null
}

/** 词形键（readingWordKey）→ 词池画像。 */
export type ReadingWordProfiles = Record<string, ReadingWordProfile>

const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const

function cefrRank(value: string | null | undefined): number | undefined {
  if (!value) return undefined
  const index = (CEFR_LEVELS as readonly string[]).indexOf(String(value).toUpperCase())
  return index >= 0 ? index + 1 : undefined
}

export interface ReadingDifficultyReport {
  /** 正文词次总数。 */
  totalWords: number
  /** 不重复词形数。 */
  uniqueWords: number
  /** 词池覆盖率（0..1）。 */
  coverage: number
  /** 生词密度（0..1）：词池查不到或 CEFR 高于课文等级的词的词次占比。 */
  newWordRatio: number
  /** 按 CEFR 估计的难度（'A1'…'C2'）；无法判定时为 ''。 */
  level: string
  /** 高频未掌握词头（按词频升序，最多 limit 个）。 */
  topUnknown: string[]
}

export function analyzeReadingDifficulty(
  passage: Pick<ReadingPassage, 'level' | 'sentences'>,
  profiles: ReadingWordProfiles,
  statuses: ReadingWordStatusMap = {},
  limit = 8,
): ReadingDifficultyReport {
  const counts = new Map<string, number>()
  for (const sentence of passage.sentences) {
    for (const token of tokenizeSentence(sentence)) {
      if (!token.word) continue
      const key = readingWordKey(token.text)
      if (!key) continue
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }

  const levelRank = cefrRank(passage.level)
  let totalWords = 0
  let matched = 0
  let above = 0
  let rankSum = 0
  let rankCount = 0
  const candidates: Array<{ w: string; frq: number }> = []

  for (const [key, count] of counts) {
    totalWords += count
    const profile = profiles[key]
    if (!profile) continue
    matched += count
    const rank = cefrRank(profile.cefr)
    if (rank !== undefined) {
      rankSum += rank * count
      rankCount += count
      if (levelRank !== undefined && rank > levelRank) above += count
    }
    if (typeof profile.frq === 'number' && Number.isFinite(profile.frq)) {
      const keysToCheck = new Set([key, readingWordKey(profile.w)])
      let mastered = false
      for (const candidate of keysToCheck) {
        const state = statuses[candidate]?.state
        if (state === 'known' || state === 'ignored') {
          mastered = true
          break
        }
      }
      if (!mastered) candidates.push({ w: profile.w || key, frq: profile.frq })
    }
  }

  const uniqueWords = counts.size
  const coverage = totalWords > 0 ? matched / totalWords : 1
  const newWordRatio = totalWords > 0 ? Math.min(1, (totalWords - matched + above) / totalWords) : 0
  let level = ''
  if (rankCount > 0) {
    const avg = Math.round(rankSum / rankCount)
    level = CEFR_LEVELS[Math.min(CEFR_LEVELS.length, Math.max(1, avg)) - 1] ?? ''
  }

  candidates.sort((a, b) => a.frq - b.frq || a.w.localeCompare(b.w))
  const seen = new Set<string>()
  const topUnknown: string[] = []
  for (const candidate of candidates) {
    if (seen.has(candidate.w)) continue
    seen.add(candidate.w)
    topUnknown.push(candidate.w)
    if (topUnknown.length >= limit) break
  }

  return { totalWords, uniqueWords, coverage, newWordRatio, level, topUnknown }
}