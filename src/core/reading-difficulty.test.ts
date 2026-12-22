import { describe, expect, it } from 'vitest'
import type { ReadingPassage } from './reading'
import { analyzeReadingDifficulty, type ReadingWordProfiles } from './reading-difficulty'

function passage(en: string, level = 'A2'): Pick<ReadingPassage, 'level' | 'sentences'> {
  return {
    level,
    sentences: [{ sid: 'p1-s1', i: 0, en, zh: '', audio: '', keyWords: [] }],
  }
}

const profiles: ReadingWordProfiles = {
  the: { w: 'the', cefr: 'A1', frq: 1 },
  cat: { w: 'cat', cefr: 'A1', frq: 900 },
  sat: { w: 'sat', cefr: 'A1', frq: 700 },
  on: { w: 'on', cefr: 'A1', frq: 10 },
  beach: { w: 'beach', cefr: 'A1', frq: 1937 },
  dinosaur: { w: 'dinosaur', cefr: 'B1', frq: 5000 },
}

describe('reading difficulty (D-249)', () => {
  it('computes coverage, new word ratio and estimated CEFR level', () => {
    const report = analyzeReadingDifficulty(passage('The cat sat on the beach.'), profiles)
    expect(report.totalWords).toBe(6)
    expect(report.uniqueWords).toBe(5)
    expect(report.coverage).toBe(1)
    expect(report.newWordRatio).toBe(0)
    expect(report.level).toBe('A1')
    expect(report.topUnknown.slice(0, 3)).toEqual(['the', 'on', 'sat'])
  })

  it('counts missing words and above-level words as new words', () => {
    const report = analyzeReadingDifficulty(passage('The dinosaur visited the zebra.'), profiles)
    expect(report.totalWords).toBe(5)
    expect(report.coverage).toBeCloseTo(3 / 5)
    expect(report.newWordRatio).toBeCloseTo(3 / 5)
    expect(report.level).toBe('A2')
  })

  it('orders high-frequency unknown words by frq and skips known/ignored words', () => {
    const text = passage('The cat sat on the beach.')
    const report = analyzeReadingDifficulty(text, profiles, {
      cat: { state: 'known', at: 1 },
      the: { state: 'ignored', at: 1 },
    })
    expect(report.topUnknown).toEqual(['on', 'sat', 'beach'])
    const limited = analyzeReadingDifficulty(text, profiles, {}, 2)
    expect(limited.topUnknown).toEqual(['the', 'on'])
  })

  it('returns an empty report for a passage with no text', () => {
    const empty = analyzeReadingDifficulty({ level: 'A2', sentences: [] }, profiles)
    expect(empty).toEqual({
      totalWords: 0,
      uniqueWords: 0,
      coverage: 1,
      newWordRatio: 0,
      level: '',
      topUnknown: [],
    })
  })
})