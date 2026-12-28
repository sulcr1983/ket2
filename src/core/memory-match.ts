/**
 * 翻牌记忆（memory-match）纯规则（D-337 / G3）。
 *
 * 玩法：一个词拆成「英文卡」和「中文/图片卡」两张，扣着放；翻开两张，同一词的两张即配对。
 * 不碰 DOM / IDB / 网络：页面只用这里的函数建牌堆与判定配对。
 */
import { shuffle } from '@/core/listening-match'

export const MEMORY_GAME_ID = 'memory-match'

/** 最少 4 对（8 张）才成局；最多 6 对（12 张），保证手机网格一屏放得下。 */
export const MEMORY_MIN_PAIRS = 4
export const MEMORY_MAX_PAIRS = 6

export interface MemoryWord {
  eid: string
  en: string
  zh: string
  image?: string
  audio?: string
}

export interface MemoryCard {
  /** 位置唯一 id（0 起）。 */
  id: number
  /** 配对键：同一词的英文卡与中文卡 eid 相同。 */
  eid: string
  kind: 'en' | 'zh'
  label: string
  image?: string
  audio?: string
}

/** 取前 pairs 个词，每词拆成英文卡 + 中文卡（有图则带图），洗牌。词数不足按实际。 */
export function buildMemoryDeck(words: MemoryWord[], pairs: number = MEMORY_MAX_PAIRS): MemoryCard[] {
  const limit = Math.max(0, Math.floor(pairs))
  const cards: MemoryCard[] = []
  for (const w of words.slice(0, limit)) {
    const en = String(w.en ?? '').trim()
    const zh = String(w.zh ?? '').trim()
    if (!en || !zh) continue
    cards.push({ id: cards.length, eid: w.eid, kind: 'en', label: en, audio: w.audio })
    cards.push({ id: cards.length, eid: w.eid, kind: 'zh', label: zh, image: w.image, audio: w.audio })
  }
  return shuffle(cards)
}

/** 同一词（eid 相同）且不同面（一英一中）才算配对。 */
export function isMemoryMatch(a: MemoryCard, b: MemoryCard): boolean {
  return a.eid === b.eid && a.kind !== b.kind
}

/** 是否够开一局：有效词（英中齐全）至少 MEMORY_MIN_PAIRS 个。 */
export function canPlayMemory(words: MemoryWord[]): boolean {
  const usable = words.filter((w) => String(w.en ?? '').trim() && String(w.zh ?? '').trim())
  return usable.length >= MEMORY_MIN_PAIRS
}
