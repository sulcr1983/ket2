import type { IseResult, IseWordScore } from '@/platform/ise'

/** 发音评分分级：与 V1 pron-view.js 同口径（80 / 60 两档，缺分按异常标记） */
export type PronLevel = 'ok' | 'warn' | 'bad'

export function pronLevel(score: number | null | undefined, error?: string | null): PronLevel {
  if (typeof score === 'number' && Number.isFinite(score)) {
    return score >= 80 ? 'ok' : score >= 60 ? 'warn' : 'bad'
  }
  return error ? 'bad' : 'warn'
}

const DP_LABEL: Record<string, string> = {
  Omission: '漏读',
  Insertion: '增读',
  Repeat: '回读',
  Replace: '替换',
  Error: '读错',
}

export function wordErrorLabel(word: IseWordScore): string {
  const key = word.error ?? ''
  return DP_LABEL[key] ?? (key ? '读错' : '')
}

export function wordFailures(result: IseResult | null | undefined): IseWordScore[] {
  if (!result?.words?.length) return []
  return result.words.filter((word) => {
    if (!word.word || word.word === 'sil' || word.word === 'fil') return false
    if (word.error) return true
    return typeof word.score === 'number' && word.score < 60
  })
}

/**
 * 纠音建议（最多 2 条，宁缺毋假）：先词级漏读/增读，再音节/重音，最后分维度。
 * 文案只陈述官方分数字段里确实存在的失败项，不编造原因。
 */
export function buildPronAdvice(result: IseResult | null | undefined): string[] {
  if (!result) return []
  const tips: string[] = []
  const push = (text: string): void => {
    if (text && !tips.includes(text) && tips.length < 2) tips.push(text)
  }

  for (const word of result.words ?? []) {
    if (!word.word || word.word === 'sil' || word.word === 'fil') continue
    if (word.error) {
      const label = wordErrorLabel(word)
      if (word.error === 'Omission') push(`「${word.word}」漏读了，可以慢一点逐个词读完`)
      else if (word.error === 'Insertion') push(`「${word.word}」多读了音，按原文读即可`)
      else if (word.error === 'Repeat') push(`「${word.word}」读重复了，一口气读一次`)
      else push(`「${word.word}」被听成了别的词，再读一遍`)
      continue
    }
    const syllables = word.syllables ?? []
    for (const syllable of syllables) {
      const level = pronLevel(syllable.score, syllable.error)
      if (level !== 'bad') continue
      if (syllable.accent && syllable.error) {
        push(`「${syllable.text || word.word}」的重音没读到位`)
      } else if (typeof syllable.score === 'number') {
        push(`「${syllable.text || word.word}」这个音节只有 ${syllable.score} 分，慢一点再读一遍`)
      } else {
        push(`「${syllable.text || word.word}」这个音节没读准，慢一点再读一遍`)
      }
      break
    }
  }

  if (tips.length < 2 && typeof result.fluency === 'number' && result.fluency < 60) {
    push('流畅度偏低，读的时候少停顿、一口气读完')
  }
  if (tips.length < 2 && typeof result.accuracy === 'number' && result.accuracy < 60) {
    push('准确度偏低，注意每个音读完整')
  }
  return tips
}
