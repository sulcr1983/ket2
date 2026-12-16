import { describe, expect, it } from 'vitest'
import { lemmaCandidates, normalizeLookupToken } from './lemma'

describe('lookup token normalization', () => {
  it('lowercases, folds curly apostrophes and trims punctuation', () => {
    expect(normalizeLookupToken('  Books,  ')).toBe('books')
    expect(normalizeLookupToken('Reilly\u2019s')).toBe("reilly's")
    expect(normalizeLookupToken('\u201CHello!\u201D')).toBe('hello')
    expect(normalizeLookupToken('ice  cream')).toBe('ice cream')
    expect(normalizeLookupToken('...')).toBe('')
    expect(normalizeLookupToken('')).toBe('')
  })
})

describe('lemma candidates', () => {
  it('never returns the token itself', () => {
    expect(lemmaCandidates('book')).not.toContain('book')
  })

  it('covers the regular inflections a reader taps', () => {
    expect(lemmaCandidates('books')).toContain('book')
    expect(lemmaCandidates('stories')).toContain('story')
    expect(lemmaCandidates('classes')).toContain('class')
    expect(lemmaCandidates('boxes')).toContain('box')
    expect(lemmaCandidates('churches')).toContain('church')
    expect(lemmaCandidates('knives')).toContain('knife')
    expect(lemmaCandidates('started')).toContain('start')
    expect(lemmaCandidates('loved')).toContain('love')
    expect(lemmaCandidates('stopped')).toContain('stop')
    expect(lemmaCandidates('quizzes')).toContain('quiz')
    expect(lemmaCandidates('running')).toContain('run')
    expect(lemmaCandidates('making')).toContain('make')
    expect(lemmaCandidates('easier')).toContain('easy')
    expect(lemmaCandidates('biggest')).toContain('big')
    expect(lemmaCandidates('happily')).toContain('happy')
  })

  it('strips possessives and treats hyphens as spaces', () => {
    expect(lemmaCandidates("reilly's")).toContain('reilly')
    expect(lemmaCandidates('ice-cream')).toContain('ice cream')
  })

  it('keeps contractions and short function words intact', () => {
    expect(lemmaCandidates("don't")).not.toContain('don')
    expect(lemmaCandidates('as')).toEqual([])
    expect(lemmaCandidates('is')).toEqual([])
  })
})
