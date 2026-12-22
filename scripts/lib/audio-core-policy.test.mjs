import { describe, expect, it } from 'vitest'
import { CORE_CEFR_BASES, isCoreAudioEntry } from './audio-core-policy.mjs'

// D-244：核心音频口径单测——锁定「只按 CEFR A1–B2」，防止误用 frq/collins（覆盖近 2 万词，太宽）
describe('audio core policy (D-244)', () => {
  it('treats CEFR A1–B2 as core', () => {
    for (const base of CORE_CEFR_BASES) {
      expect(isCoreAudioEntry({ cefr: base })).toBe(true)
    }
  })

  it('excludes advanced / ungraded / empty entries', () => {
    for (const e of [{ cefr: 'C1' }, { cefr: 'C2' }, { cefr: '' }, { cefr: undefined }, {}, null, undefined]) {
      expect(isCoreAudioEntry(e)).toBe(false)
    }
  })

  it('does NOT use frq/collins as core signal (they cover ~20k, too broad)', () => {
    expect(isCoreAudioEntry({ frq: 100, collins: 5 })).toBe(false)
    expect(isCoreAudioEntry({ frq: 1, collins: 1, cefr: 'C2' })).toBe(false)
  })

  it('keeps the core set to exactly the four base levels', () => {
    expect(CORE_CEFR_BASES).toEqual(['A1', 'A2', 'B1', 'B2'])
  })
})
