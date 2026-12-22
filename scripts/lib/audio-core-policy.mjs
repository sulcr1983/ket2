// D-244：核心音频口径——决定哪些词预存发音（绕 Pages 20,000 文件上限）。
// 抽成纯函数以便单测覆盖（这是最易写错的业务规则：frq/collins 覆盖近 2 万词，太宽）。
export const CORE_CEFR_BASES = ['A1', 'A2', 'B1', 'B2']

/** 儿童/青少年英语的核心词汇层 = CEFR A1–B2；C1/C2/未分级不预存发音。 */
export function isCoreAudioEntry(entry) {
  return CORE_CEFR_BASES.includes(entry?.cefr)
}
