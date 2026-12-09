import { describe, expect, it } from 'vitest'
import { partTheme } from './partTheme'

describe('part theme label', () => {
  it('maps service identifiers to user-facing labels', () => {
    expect(partTheme(undefined)).toBe('核心词')
    expect(partTheme('ket-core')).toBe('核心词')
    expect(partTheme('ket-phrase')).toBe('短语')
    expect(partTheme('academic-word')).toBe('学术词')
    expect(partTheme('topic-travel')).toBe('主题词')
    expect(partTheme('other')).toBe('词汇')
  })
})
