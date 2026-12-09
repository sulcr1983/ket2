import { describe, expect, it } from 'vitest'
import { acceptedSpellings, isSpellingAccepted, normalizeSpelling, spellTarget } from './spelling'

describe('spelling normalization', () => {
  it('normalizes case, full-width characters, full-width spaces and outer spaces', () => {
    expect(normalizeSpelling('  ＡＰＰＬＥ\u3000 ')).toBe('apple')
    expect(normalizeSpelling('Ice   Cream')).toBe('ice cream')
  })

  it('strips spaces and punctuation for spelling, keeping apostrophe and hyphen (V1 parity)', () => {
    expect(spellTarget('ice cream')).toBe('icecream')
    expect(spellTarget('  Ice   Cream! ')).toBe('icecream')
    expect(spellTarget("don't")).toBe("don't")
    expect(spellTarget('well-known!')).toBe('well-known')
    expect(spellTarget('apple。')).toBe('apple')
    expect(spellTarget('')).toBe('')
  })

  it('accepts base word, forms and aliases after normalization', () => {
    const entry = { w: 'ice cream', forms: ['ice-cream', 'ICE CREAM'], aliases: ['icecream'] }
    expect(isSpellingAccepted('Ice Cream', entry)).toBe(true)
    expect(isSpellingAccepted('ice-cream', entry)).toBe(true)
    expect(isSpellingAccepted('icecream', entry)).toBe(true)
    expect(isSpellingAccepted('icecream', { w: 'ice cream' })).toBe(true)
    expect(isSpellingAccepted('ice cream', { w: 'icecream' })).toBe(true)
    expect(isSpellingAccepted('iced cream', entry)).toBe(false)
    expect(isSpellingAccepted('   ', entry)).toBe(false)
  })

  it('deduplicates accepted spellings', () => {
    expect(acceptedSpellings({ w: 'apple', forms: ['Apple', 'apples'] })).toEqual(['apple', 'apples'])
  })
})
