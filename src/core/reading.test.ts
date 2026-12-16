import { describe, expect, it } from 'vitest'
import {
  assertReadingPassage,
  confirmedKeyWords,
  readingProgressKey,
  tokenizeSentence,
  type ReadingPassage,
} from './reading'

function passage(overrides: Partial<ReadingPassage> = {}): ReadingPassage {
  return {
    passageId: 'cefr-a2-1-s1',
    title: 'New books this month',
    titleSource: 'manual',
    level: 'A2',
    topic: 'reference',
    words: 77,
    audio: { status: 'ok' },
    sentences: [
      {
        sid: 'cefr-a2-1-s1-s0',
        i: 0,
        en: 'New books this month.',
        zh: '本月新书。',
        audio: 'passage/cefr-a2-1-s1/0.mp3',
        keyWords: [
          { eid: 'e_aaaaaaaa', w: 'book', review: 'pending' },
          { eid: 'e_aaaaaaab', w: 'month', review: 'confirmed' },
        ],
      },
      {
        sid: 'cefr-a2-1-s1-s1',
        i: 1,
        en: 'This is a story about a nurse.',
        zh: '这是一个关于护士的故事。',
        audio: 'passage/cefr-a2-1-s1/1.mp3',
        keyWords: [
          { eid: 'e_aaaaaaab', w: 'month', review: 'confirmed' },
          { eid: 'e_aaaaaaac', w: 'nurse', review: 'confirmed' },
          { eid: 'e_aaaaaaad', w: 'story', review: 'pending' },
        ],
      },
    ],
    ...overrides,
  }
}

describe('reading passage contract', () => {
  it('accepts a passage that follows docs/spec/04 §10.1', () => {
    expect(() => assertReadingPassage(passage())).not.toThrow()
  })

  it('accepts a text-only passage when every sentence audio is empty', () => {
    const plain = passage({
      audio: { status: 'none', reason: '句数 2 ≠ 音频数 3' },
      sentences: passage().sentences.map((sentence) => ({ ...sentence, audio: '' })),
    })
    expect(() => assertReadingPassage(plain)).not.toThrow()
  })

  it('rejects ids, titles and levels outside the contract', () => {
    expect(() => assertReadingPassage(passage({ passageId: 'A_b' }))).toThrow(/passageId is invalid/)
    expect(() => assertReadingPassage(passage({ title: '' }))).toThrow(/title must be non-empty/)
    expect(() => assertReadingPassage(passage({ titleSource: 'auto' as 'manual' }))).toThrow(/titleSource/)
    expect(() => assertReadingPassage(passage({ level: 'A3' }))).toThrow(/level is invalid/)
    expect(() => assertReadingPassage(passage({ words: 0 }))).toThrow(/words must be a positive integer/)
    expect(() => assertReadingPassage(passage({ sentences: [] }))).toThrow(/sentences must be a non-empty array/)
  })

  it('rejects sentences whose sid, index or audio does not line up', () => {
    const withSentence = (mutate: (sentence: ReadingPassage['sentences'][number]) => void): ReadingPassage => {
      const value = passage()
      mutate(value.sentences[0]!)
      return value
    }
    expect(() => assertReadingPassage(withSentence((s) => (s.sid = 'cefr-a2-1-s1-s7')))).toThrow(/sid must be/)
    expect(() => assertReadingPassage(withSentence((s) => (s.i = 3)))).toThrow(/\.i must be 0/)
    expect(() => assertReadingPassage(withSentence((s) => (s.en = '')))).toThrow(/en must be non-empty/)
    expect(() => assertReadingPassage(withSentence((s) => (s.audio = 'audio/0.mp3')))).toThrow(/audio must be/)
    expect(() =>
      assertReadingPassage(passage({ audio: { status: 'none', reason: 'x' } })),
    ).toThrow(/audio must be empty/)
  })

  it('rejects malformed or duplicated key words', () => {
    const withKeyWords = (keyWords: ReadingPassage['sentences'][number]['keyWords']): ReadingPassage => {
      const value = passage()
      value.sentences[0]!.keyWords = keyWords
      return value
    }
    expect(() => assertReadingPassage(withKeyWords([{ eid: 'x', w: 'book', review: 'pending' }]))).toThrow(
      /eid is invalid/,
    )
    expect(() => assertReadingPassage(withKeyWords([{ eid: 'e_aaaaaaaa', w: '', review: 'pending' }]))).toThrow(
      /w must be non-empty/,
    )
    expect(() => assertReadingPassage(withKeyWords([{ eid: 'e_aaaaaaaa', w: 'book', review: 'done' as 'pending' }]))).toThrow(
      /review must be/,
    )
    expect(() =>
      assertReadingPassage(
        withKeyWords([
          { eid: 'e_aaaaaaaa', w: 'book', review: 'pending' },
          { eid: 'e_aaaaaaaa', w: 'books', review: 'pending' },
        ]),
      ),
    ).toThrow(/duplicate keyWord eid/)
  })
})

describe('reading helpers', () => {
  it('lists only confirmed key words, once per eid', () => {
    expect(confirmedKeyWords(passage())).toEqual([
      { eid: 'e_aaaaaaab', w: 'month', sid: 'cefr-a2-1-s1-s0' },
      { eid: 'e_aaaaaaac', w: 'nurse', sid: 'cefr-a2-1-s1-s1' },
    ])
  })

  it('lists nothing while every candidate is still pending', () => {
    const pending = passage({
      sentences: passage().sentences.map((sentence) => ({
        ...sentence,
        keyWords: sentence.keyWords.map((word) => ({ ...word, review: 'pending' as const })),
      })),
    })
    expect(confirmedKeyWords(pending)).toEqual([])
  })

  it('keys progress by pack and passage', () => {
    expect(readingProgressKey('ket-passages-2026', 'cefr-a2-1-s1')).toBe('ket-passages-2026:cefr-a2-1-s1')
  })
})

describe('sentence tokenizer (点词与重点词高亮)', () => {
  const sentence = (en: string, keyWords: ReadingPassage['sentences'][number]['keyWords'] = []) => ({
    en,
    keyWords,
  })

  it('keeps the original text and marks every word as tappable', () => {
    const tokens = tokenizeSentence(sentence("This is David Reilly's first book."))
    expect(tokens.map((token) => token.text).join('')).toBe("This is David Reilly's first book.")
    expect(tokens.filter((token) => token.word).map((token) => token.text)).toEqual([
      'This',
      'is',
      'David',
      "Reilly's",
      'first',
      'book',
    ])
    expect(tokens.every((token) => token.eid === undefined)).toBe(true)
  })

  it('marks only confirmed key words, matched by headword regardless of case', () => {
    const tokens = tokenizeSentence(
      sentence('The nurse works in a hospital.', [
        { eid: 'e_aaaaaaaa', w: 'nurse', review: 'confirmed' },
        { eid: 'e_aaaaaaab', w: 'hospital', review: 'pending' },
      ]),
    )
    expect(tokens.filter((token) => token.eid).map((token) => token.text)).toEqual(['nurse'])
    const hospital = tokens.find((token) => token.text === 'hospital')
    expect(hospital?.word).toBe(true)
    expect(hospital?.eid).toBeUndefined()
  })

  it('matches a phrase headword greedily and keeps it as one tappable span', () => {
    const tokens = tokenizeSentence(
      sentence('I like ice-cream and ice cream.', [{ eid: 'e_aaaaaaaa', w: 'ice cream', review: 'confirmed' }]),
    )
    expect(tokens.filter((token) => token.eid).map((token) => token.text)).toEqual(['ice-cream', 'ice cream'])
    expect(tokens.map((token) => token.text).join('')).toBe('I like ice-cream and ice cream.')
  })

  it('falls back to the base form for possessives', () => {
    const tokens = tokenizeSentence(
      sentence("This is David Reilly's first book.", [{ eid: 'e_aaaaaaaa', w: 'Reilly', review: 'confirmed' }]),
    )
    expect(tokens.find((token) => token.text === "Reilly's")).toMatchObject({ eid: 'e_aaaaaaaa', w: 'Reilly' })
  })

  it('does not highlight when one headword maps to several eids', () => {
    const tokens = tokenizeSentence(
      sentence('They live in the us.', [
        { eid: 'e_aaaaaaaa', w: 'us', review: 'confirmed' },
        { eid: 'e_aaaaaaab', w: 'US', review: 'confirmed' },
      ]),
    )
    expect(tokens.filter((token) => token.eid)).toEqual([])
    expect(tokens.find((token) => token.text === 'us')).toMatchObject({ word: true })
  })

  it('treats punctuation-only runs as plain text', () => {
    const tokens = tokenizeSentence(sentence("‘ ’ — ..."))
    expect(tokens.every((token) => !token.word)).toBe(true)
  })
})
