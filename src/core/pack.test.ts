import { describe, expect, it } from 'vitest'
import {
  assertPack,
  assertPackManifest,
  assertPackMatchesManifest,
  assertQuizPack,
  assertReadingPack,
  assertReadingPackManifest,
  assertWordPack,
  assertWordPackManifest,
  compareVersions,
  hasQuizModule,
  hasReadingModule,
  hasWordModule,
  type PackManifest,
  type QuizPack,
  type QuizPackManifest,
  type ReadingPack,
  type ReadingPackManifest,
  type WordPack,
} from './pack'

const poolRef = { ver: '2026.12.5.1', sha256: 'a'.repeat(64) }
const parts = [
  { partId: 'p1', name: 'Part 1', order: 1 },
  { partId: 'p2', name: 'Part 2', theme: 'school', order: 2 },
]
const words = [
  { eid: 'e_aaaaaaaa', order: 1, partId: 'p1' },
  { eid: 'e_aaaaaaab', order: 2, partId: 'p1' },
  { eid: 'e_aaaaaaac', order: 3, partId: 'p2' },
  { eid: 'e_aaaaaaad', order: 4, partId: 'p2' },
]

function pack(overrides: Partial<WordPack> = {}): WordPack {
  return {
    packId: 'demo-pack',
    version: '1.0.0',
    schemaVersion: 1,
    name: 'Demo',
    modules: ['words'],
    poolRef,
    parts,
    words,
    ...overrides,
  }
}

function manifest(overrides: Partial<PackManifest> = {}): PackManifest {
  return {
    packId: 'demo-pack',
    version: '1.0.0',
    schemaVersion: 1,
    count: 4,
    sha256: 'b'.repeat(64),
    rawBytes: 100,
    path: 'pack.json',
    poolRef,
    pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
    ...overrides,
  }
}

describe('pack parts contract', () => {
  it('accepts a pack with ordered parts and assigned words', () => {
    expect(() => assertPack(pack())).not.toThrow()
    expect(() => assertPackMatchesManifest(pack(), manifest())).not.toThrow()
  })

  it('accepts a pack without parts and without word.partId', () => {
    const plain = pack({ parts: undefined, words: words.map(({ partId: _partId, ...word }) => word) })
    expect(() => assertPack(plain)).not.toThrow()
  })

  it('accepts parts with eids and lets one word belong to several parts', () => {
    const eidsPack = pack({
      parts: [
        { partId: 'p1', name: 'Part 1', order: 1, eids: ['e_aaaaaaaa', 'e_aaaaaaab'] },
        { partId: 'p2', name: 'Part 2', order: 2, eids: ['e_aaaaaaab', 'e_aaaaaaac'] },
      ],
      words: words.map(({ partId: _partId, ...word }) => word),
    })
    expect(() => assertPack(eidsPack)).not.toThrow()
  })

  it('rejects parts.eids with unknown or duplicate eids', () => {
    const withoutPartId = words.map(({ partId: _partId, ...word }) => word)
    const unknown = pack({
      parts: [{ partId: 'p1', name: 'Part 1', order: 1, eids: ['e_zzzzzzzz'] }],
      words: withoutPartId,
    })
    expect(() => assertPack(unknown)).toThrow(/unknown eid/)
    const duplicated = pack({
      parts: [{ partId: 'p1', name: 'Part 1', order: 1, eids: ['e_aaaaaaaa', 'e_aaaaaaaa'] }],
      words: withoutPartId,
    })
    expect(() => assertPack(duplicated)).toThrow(/duplicate eid in pack.parts/)
  })

  it('rejects a word without partId when parts exist', () => {
    const broken = pack({ words: words.map((word, index) => (index === 0 ? { ...word, partId: undefined } : word)) })
    expect(() => assertPack(broken)).toThrow(/missing partId/)
  })

  it('rejects an unknown or invalid partId', () => {
    expect(() => assertPack(pack({ words: [{ ...words[0], partId: 'p9' }, ...words.slice(1)] }))).toThrow(
      /unknown partId/,
    )
    expect(() => assertPack(pack({ parts: [{ partId: 'P1', name: 'Bad', order: 1 }], words: [] }))).toThrow(
      /invalid partId|words must be non-empty/,
    )
  })

  it('rejects schemaVersion mismatch between pack and manifest', () => {
    expect(() => assertPackMatchesManifest(pack({ schemaVersion: 2 }), manifest())).toThrow(/schemaVersion mismatch/)
  })

  it('compares numeric versions with missing segments as zero', () => {
    expect(compareVersions('2026.12.10', '2026.12.5')).toBe(1)
    expect(compareVersions('2026.12', '2026.12.0')).toBe(0)
    expect(compareVersions('2026.11.9', '2026.12.0')).toBe(-1)
    expect(() => compareVersions('2026.a.1', '2026.12.1')).toThrow(/numeric/)
  })
})

const quizPack: QuizPack = {
  schemaVersion: 1,
  bankId: 'ket-reading-2026',
  version: '2026.12.14.1',
  title: 'KET 阅读 Part 1–5',
  level: 'A2',
  modules: ['quiz'],
  parts: [
    { partId: 'p1', name: 'Part 1 · 告示与标识', type: 'mc3', count: 1 },
    { partId: 'p5', name: 'Part 5 · 完形填空', type: 'cloze', count: 1 },
  ],
  questions: [
    {
      id: 'q001',
      part: 1,
      type: 'mc3',
      text: 'Join the Chess Club! We meet every Wednesday.',
      options: ['For experienced players.', 'Meets on Wednesdays.', 'In the library.'],
      answer: 1,
      image: 'chess',
    },
    {
      id: 'r5s1',
      part: 5,
      type: 'cloze',
      text: 'We travelled [[1]] bus.',
      gaps: [{ n: 1, answer: 'by', accept: ['by'] }],
    },
  ],
  media: { img_chess: 'media/img_chess.png' },
}

function quizManifest(overrides: Partial<QuizPackManifest> = {}): QuizPackManifest {
  return {
    packId: 'ket-reading-2026',
    version: '2026.12.14.1',
    schemaVersion: 1,
    name: 'KET 阅读 Part 1–5',
    count: 2,
    sha256: 'd'.repeat(64),
    rawBytes: 100,
    path: 'pack.json',
    ...overrides,
  }
}

describe('quiz pack contract', () => {
  it('dispatches by modules: a quiz pack needs neither words nor a pool', () => {
    expect(() => assertPack(quizPack)).not.toThrow()
    expect(() => assertPackManifest(quizManifest())).not.toThrow()
    expect(() => assertPackMatchesManifest(quizPack, quizManifest())).not.toThrow()
    // 词包继续走原分支
    expect(() => assertPack(pack())).not.toThrow()
    expect(() => assertPackManifest(manifest())).not.toThrow()
    expect(() => assertPackMatchesManifest(pack(), manifest())).not.toThrow()
  })

  it('keeps word-only entry points strict about words and poolRef', () => {
    expect(() => assertPack(pack({ modules: [] }))).toThrow(/modules must include words/)
    expect(() => assertWordPack(quizPack)).toThrow(/modules must include words/)
    expect(() => assertWordPackManifest(quizManifest())).toThrow(/manifest.poolRef must be object/)
    expect(() =>
      assertPackMatchesManifest(pack(), quizManifest({ packId: 'demo-pack', version: '1.0.0', count: 4 })),
    ).toThrow(/manifest.poolRef must be object/)
  })

  it('classifies records by module, treating a legacy record without modules as a word pack', () => {
    expect(hasWordModule(pack())).toBe(true)
    expect(hasQuizModule(pack())).toBe(false)
    expect(hasWordModule(quizPack)).toBe(false)
    expect(hasQuizModule(quizPack)).toBe(true)
    expect(hasWordModule({ packId: 'legacy' })).toBe(true)
    expect(hasQuizModule({ packId: 'legacy' })).toBe(false)
  })

  it('rejects a missing or unsafe media entry', () => {
    expect(() => assertQuizPack({ ...quizPack, media: {} })).toThrow(/no media entry for chess/)
    expect(() =>
      assertQuizPack({ ...quizPack, media: { img_chess: '../img_chess.png' } }),
    ).toThrow(/invalid media path/)
    expect(() => assertQuizPack({ ...quizPack, modules: ['words'] })).toThrow(/modules must include quiz/)
  })

  it('rejects a quiz pack that does not match its manifest', () => {
    expect(() => assertPackMatchesManifest(quizPack, quizManifest({ packId: 'other' }))).toThrow(/packId mismatch/)
    expect(() => assertPackMatchesManifest(quizPack, quizManifest({ version: '2026.12.14.2' }))).toThrow(
      /version mismatch/,
    )
    expect(() => assertPackMatchesManifest(quizPack, quizManifest({ count: 3 }))).toThrow(/count mismatch/)
    expect(() => assertPackMatchesManifest(quizPack, quizManifest({ schemaVersion: 2 }))).toThrow(
      /schemaVersion mismatch/,
    )
  })
})

const readingPack: ReadingPack = {
  schemaVersion: 1,
  packageId: 'ket-passages-2026',
  version: '2026.12.15.1',
  title: 'A2–B1 阅读课文',
  modules: ['reading'],
  poolRef,
  passages: [
    {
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
          keyWords: [{ eid: 'e_aaaaaaaa', w: 'book', review: 'pending' }],
        },
        {
          sid: 'cefr-a2-1-s1-s1',
          i: 1,
          en: 'This is a story.',
          zh: '这是一个故事。',
          audio: 'passage/cefr-a2-1-s1/1.mp3',
          keyWords: [],
        },
      ],
    },
    {
      passageId: 'cefr-a2-2-s1',
      title: 'A day at the park',
      titleSource: 'manual',
      level: 'A2',
      topic: 'reference',
      words: 60,
      audio: { status: 'none', reason: '句数 2 ≠ 音频数 3' },
      sentences: [
        { sid: 'cefr-a2-2-s1-s0', i: 0, en: 'A day at the park.', zh: '公园的一天。', audio: '', keyWords: [] },
        { sid: 'cefr-a2-2-s1-s1', i: 1, en: 'It was sunny.', zh: '天气晴朗。', audio: '', keyWords: [] },
      ],
    },
  ],
}

function readingManifest(overrides: Partial<ReadingPackManifest> = {}): ReadingPackManifest {
  return {
    packId: 'ket-passages-2026',
    version: '2026.12.15.1',
    schemaVersion: 1,
    name: 'A2–B1 阅读课文',
    count: 2,
    sha256: 'e'.repeat(64),
    rawBytes: 100,
    path: 'pack.json',
    ...overrides,
  }
}

describe('reading pack contract', () => {
  it('dispatches by modules: a reading pack needs neither words nor a pool install', () => {
    expect(() => assertPack(readingPack)).not.toThrow()
    expect(() => assertPackManifest(readingManifest())).not.toThrow()
    expect(() => assertPackMatchesManifest(readingPack, readingManifest())).not.toThrow()
    expect(hasReadingModule(readingPack)).toBe(true)
    expect(hasReadingModule(quizPack)).toBe(false)
    expect(hasReadingModule(pack())).toBe(false)
    // 词包与真题包继续走原分支
    expect(() => assertPack(pack())).not.toThrow()
    expect(() => assertPack(quizPack)).not.toThrow()
  })

  it('rejects a passage that breaks the sentence / audio / keyWords contract', () => {
    const broken = (mutate: (passage: ReadingPack['passages'][number]) => void): ReadingPack => ({
      ...readingPack,
      passages: readingPack.passages.map((passage, index) => {
        if (index !== 0) return passage
        const copy = structuredClone(passage)
        mutate(copy)
        return copy
      }),
    })
    expect(() => assertReadingPack(broken((p) => (p.sentences[0]!.sid = 'cefr-a2-1-s1-s9')))).toThrow(/sid must be/)
    expect(() => assertReadingPack(broken((p) => (p.sentences[0]!.audio = 'passage/cefr-a2-1-s1/9.mp3')))).toThrow(
      /audio must be/,
    )
    expect(() =>
      assertReadingPack(broken((p) => (p.sentences[0]!.keyWords = [{ eid: 'bad', w: 'book', review: 'pending' }]))),
    ).toThrow(/eid is invalid/)
    expect(() =>
      assertReadingPack(broken((p) => (p.sentences[0]!.keyWords = [{ eid: 'e_aaaaaaaa', w: 'book', review: 'ok' as 'pending' }]))),
    ).toThrow(/review must be/)
    expect(() => assertReadingPack({ ...readingPack, passages: [] })).toThrow(/passages must be a non-empty array/)
    expect(() => assertReadingPack({ ...readingPack, modules: ['words'] })).toThrow(/modules must include reading/)
  })

  it('rejects a none-audio passage without a reason and a manifest that carries a pool', () => {
    const withoutReason: ReadingPack = {
      ...readingPack,
      passages: readingPack.passages.map((passage, index) =>
        index === 1 ? { ...passage, audio: { status: 'none' } } : passage,
      ),
    }
    expect(() => assertReadingPack(withoutReason)).toThrow(/audio.reason/)
    expect(() =>
      assertReadingPackManifest({ ...readingManifest(), poolRef } as unknown as ReadingPackManifest),
    ).toThrow(/must not carry a pool/)
  })

  it('rejects a reading pack that does not match its manifest', () => {
    expect(() => assertPackMatchesManifest(readingPack, readingManifest({ packId: 'other' }))).toThrow(
      /packId mismatch/,
    )
    expect(() => assertPackMatchesManifest(readingPack, readingManifest({ count: 3 }))).toThrow(/count mismatch/)
  })
})
