import { describe, expect, it } from 'vitest'
import { wordsPrimaryAction, wordsPrimaryLabel } from '@/ui/composables/wordsCta'

describe('wordsPrimaryAction', () => {
  it('keeps learning new words while quota remains', () => {
    expect(wordsPrimaryAction({ remaining: 5, due: 12 })).toBe('new')
  })

  it('switches to review when the quota is used up and words are due', () => {
    expect(wordsPrimaryAction({ remaining: 0, due: 12 })).toBe('review')
  })

  it('stays on new words when the quota is used up but nothing is due', () => {
    expect(wordsPrimaryAction({ remaining: 0, due: 0 })).toBe('new')
  })

  it('never switches while either number is unknown', () => {
    expect(wordsPrimaryAction({ remaining: null, due: 12 })).toBe('new')
    expect(wordsPrimaryAction({ remaining: 0, due: null })).toBe('new')
    expect(wordsPrimaryAction({ remaining: null, due: null })).toBe('new')
  })

  it('treats negative quota as used up (defensive)', () => {
    expect(wordsPrimaryAction({ remaining: -1, due: 3 })).toBe('review')
  })
})

describe('wordsPrimaryLabel', () => {
  it('matches the action it belongs to', () => {
    expect(wordsPrimaryLabel('review')).toBe('去复习')
    expect(wordsPrimaryLabel('new')).toBe('开始学习新词')
  })
})
