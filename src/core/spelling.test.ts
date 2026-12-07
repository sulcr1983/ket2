import { describe, expect, it } from 'vitest'
import { acceptedSpellings, isSpellingAccepted, normalizeSpelling } from './spelling'

describe('spelling normalization', () => {
  it('normalizes case, full-width characters, full-width spaces and outer spaces', () => {
    expect(normalizeSpelling('  ＡＰＰＬＥ\u3000 ')).toBe('apple')
    expect(normalizeSpelling('Ice   Cream')).toBe('ice cream')
  })

  it('accepts base word, forms and aliases after normalization', () => {
    const entry = { w: 'ice cream', forms: ['ice-cream', 'ICE CREAM'], aliases: ['icecream'] }
    expect(isSpellingAccepted('Ice Cream', entry)).toBe(true)
    expect(isSpellingAccepted('ice-cream', entry)).toBe(true)
    expect(isSpellingAccepted('icecream', entry)).toBe(true)
    expect(isSpellingAccepted('iced cream', entry)).toBe(false)
    expect(isSpellingAccepted('   ', entry)).toBe(false)
  })

  it('deduplicates accepted spellings', () => {
    expect(acceptedSpellings({ w: 'apple', forms: ['Apple', 'apples'] })).toEqual(['apple', 'apples'])
  })
})
