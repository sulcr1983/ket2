import { describe, expect, it } from 'vitest'
import type { IseResult } from '@/platform/ise'
import { buildPronAdvice, pronLevel, wordFailures } from './pronunciation'

const base: IseResult = {
  score: 72,
  accuracy: 86,
  fluency: 55,
  completeness: 100,
  standard: null,
  words: [],
}

describe('pronunciation detail helpers (official ISE fields)', () => {
  it('grades scores at V1 thresholds and treats error flags as bad', () => {
    expect(pronLevel(88)).toBe('ok')
    expect(pronLevel(65)).toBe('warn')
    expect(pronLevel(40)).toBe('bad')
    expect(pronLevel(null, 'Omission')).toBe('bad')
    expect(pronLevel(null, null)).toBe('warn')
  })

  it('builds advice only from failing syllables or fluency, never invented reasons', () => {
    const result: IseResult = {
      ...base,
      words: [
        {
          word: 'project',
          score: 45,
          dpMessage: 0,
          error: null,
          syllables: [
            { text: 'pro', score: 55, error: null, accent: false },
            { text: 'ject', score: 95, error: null, accent: true },
          ],
        },
      ],
    }
    const advice = buildPronAdvice(result)
    expect(advice[0]).toContain('pro')
    expect(advice[0]).toContain('55')
    expect(advice.length).toBeLessThanOrEqual(2)
    expect(advice.join(' ')).toContain('流畅度')
  })

  it('reports omission and flags low words', () => {
    const result: IseResult = {
      ...base,
      words: [
        { word: 'see', score: 95, dpMessage: 0, error: null },
        { word: 'a', score: 60, dpMessage: 16, error: 'Omission' },
      ],
    }
    expect(wordFailures(result).map((w) => w.word)).toEqual(['a'])
    expect(buildPronAdvice(result)[0]).toContain('漏读')
  })
})
