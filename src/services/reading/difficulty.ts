import type { ReadingPassage } from '@/core/reading'
import {
  analyzeReadingDifficulty,
  type ReadingDifficultyReport,
  type ReadingWordProfiles,
} from '@/core/reading-difficulty'
import { tokenizeSentence } from '@/core/reading'
import { readingWordKey } from '@/core/reading-word-status'
import { lookupWord } from './lookup'
import { getReadingWordStatuses } from './word-status'

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * 课文词汇难度（D-249）：按词池查每词 CEFR/词频，并读本机生词状态（D-248），
 * 交给纯函数 `analyzeReadingDifficulty` 计算覆盖率、生词密度、估计难度与高频未掌握清单。
 * 只读，不写任何学习数据。
 */
export async function analyzePassageDifficulty(
  db: IDBDatabase,
  passage: Pick<ReadingPassage, 'level' | 'sentences'>,
  limit = 8,
): Promise<ReadingDifficultyReport> {
  const words = new Set<string>()
  for (const sentence of passage.sentences) {
    for (const token of tokenizeSentence(sentence)) {
      if (token.word) words.add(token.text)
    }
  }

  const profiles: ReadingWordProfiles = {}
  for (const word of words) {
    const key = readingWordKey(word)
    if (!key || profiles[key]) continue
    try {
      const result = await lookupWord(db, word)
      if (result.status === 'found' && result.entry) {
        const entry = result.entry
        profiles[key] = {
          w: entry.w,
          cefr: typeof entry.cefr === 'string' ? entry.cefr : null,
          frq: numberOrNull(entry.frq),
        }
      }
    } catch {
      // 单个词查词失败按未收录处理，不影响整篇统计
    }
  }

  const statuses = await getReadingWordStatuses(db).catch(() => ({}))
  return analyzeReadingDifficulty(passage, profiles, statuses, limit)
}