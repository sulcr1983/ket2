import { describe, expect, it } from 'vitest'
import { filterImageChoiceWords, isImageablePos, type ImageChoiceWord } from './image-choice-words'

const mk = (eid: string, over: Partial<ImageChoiceWord> = {}): ImageChoiceWord => ({
  slug: eid,
  eid,
  w: eid,
  zh: '',
  pos: 'n.',
  conc: 4.5,
  senses: 1,
  image: `/img/${eid}.webp`,
  wordAudio: `/w/${eid}.mp3`,
  ...over,
})

describe('isImageablePos', () => {
  it('accepts concrete parts of speech', () => {
    for (const p of ['n.', 'v.', 'vt.', 'vi.']) expect(isImageablePos(p)).toBe(true)
  })
  it('rejects function words, adverbs and adjectives', () => {
    for (const p of ['prep.', 'conj.', 'pron.', 'det.', 'art.', 'num.', 'adv.', 'adj.', 'a.']) expect(isImageablePos(p)).toBe(false)
    expect(isImageablePos('')).toBe(false)
  })
})

describe('filterImageChoiceWords', () => {
  it('keeps only allow-listed eids with image and audio', () => {
    const words = [mk('apple'), mk('banana'), mk('cat', { image: '' }), mk('dog', { wordAudio: '' })]
    const out = filterImageChoiceWords(words, new Set(['apple', 'banana', 'cat', 'dog', 'zzz']))
    expect(out.map((w) => w.eid)).toEqual(['apple', 'banana'])
  })
  it('drops eids not in the set', () => {
    expect(filterImageChoiceWords([mk('apple')], new Set(['x']))).toEqual([])
  })
})
