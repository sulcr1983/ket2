import { describe, expect, it } from 'vitest'
import { buildClozePrompt, isClozeCorrect } from './cloze'

describe('cloze prompt', () => {
  it('blanks the target word in the first matching example (word boundary, case-insensitive)', () => {
    const prompt = buildClozePrompt('park', [
      { en: 'A sparkle in the dark.', zh: '黑暗中的闪光。' },
      { en: 'Mia goes to the park with her dog.', zh: '米娅带着狗去公园。' },
      { en: 'The Park is big.', zh: '公园很大。' },
    ])
    expect(prompt).toEqual({
      sentence: 'Mia goes to the ＿＿＿ with her dog.',
      zh: '米娅带着狗去公园。',
      target: 'park',
    })
  })

  it('returns undefined when no example contains the target word', () => {
    expect(buildClozePrompt('park', [{ en: 'A sparkle in the dark.' }])).toBeUndefined()
    expect(buildClozePrompt('park', [])).toBeUndefined()
    expect(buildClozePrompt('', [{ en: 'The park.' }])).toBeUndefined()
    expect(buildClozePrompt('park', undefined)).toBeUndefined()
  })

  it('grades case/space/curly-apostrophe-insensitively', () => {
    expect(isClozeCorrect('Park', 'park')).toBe(true)
    expect(isClozeCorrect('  PARK  ', 'park')).toBe(true)
    expect(isClozeCorrect("don't", 'don’t')).toBe(true)
    expect(isClozeCorrect('parks', 'park')).toBe(false)
    expect(isClozeCorrect('', 'park')).toBe(false)
  })
})
