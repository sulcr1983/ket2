import { describe, expect, it } from 'vitest'
import { buildImageChoiceOptions } from './image-choice'
import {
  applyImageFallback,
  systemRecognitionVariant,
  wordAudioPolicy,
  RECOGNITION_VARIANTS,
} from './recognition'

const cand = (eid: string, image: string) => ({ eid, label: eid, image })

describe('buildImageChoiceOptions', () => {
  it('always contains the answer and dedupes by image', () => {
    const answer = cand('apple', '/img/apple.webp')
    const others = [
      cand('a1', '/img/apple.webp'), // 同图，应剔除
      cand('b1', '/img/banana.webp'),
      cand('c1', '/img/cat.webp'),
      cand('d1', '/img/dog.webp'),
      cand('e1', '/img/egg.webp'),
    ]
    const out = buildImageChoiceOptions(answer, others, 7)
    expect(out).toHaveLength(4)
    expect(out.filter((o) => o.eid === 'apple')).toHaveLength(1)
    const images = out.map((o) => o.image)
    expect(new Set(images).size).toBe(images.length)
    expect(out.map((o) => o.eid)).not.toContain('a1')
  })

  it('is deterministic for the same seed', () => {
    const answer = cand('a', '/i/a.webp')
    const others = [cand('b', '/i/b.webp'), cand('c', '/i/c.webp'), cand('d', '/i/d.webp'), cand('e', '/i/e.webp')]
    expect(buildImageChoiceOptions(answer, others, 3).map((o) => o.eid)).toEqual(
      buildImageChoiceOptions(answer, others, 3).map((o) => o.eid),
    )
  })

  it('returns just the answer when no distractors', () => {
    const answer = cand('a', '/i/a.webp')
    expect(buildImageChoiceOptions(answer, [], 0)).toEqual([answer])
  })

  it('caps at 4 options', () => {
    const answer = cand('a', '/i/a.webp')
    const others = Array.from({ length: 10 }, (_, i) => cand('x' + i, `/i/x${i}.webp`))
    expect(buildImageChoiceOptions(answer, others, 2)).toHaveLength(4)
  })
})

describe('imageChoice variant wiring', () => {
  it('never auto-assigned by systemRecognitionVariant (D-282)', () => {
    for (const kind of ['new', 'review', 'drill', 'browse'] as const) {
      for (let index = 1; index <= 30; index += 1) {
        const v = systemRecognitionVariant({ kind, index, reps: index, seedKey: `w:p:e_${index}#${index}`, clozeAvailable: true })
        expect(v).not.toBe('imageChoice')
      }
    }
    expect(RECOGNITION_VARIANTS).toContain('imageChoice')
  })

  it('applyImageFallback reverts to en2zh with degraded flag when image missing', () => {
    expect(applyImageFallback('imageChoice', false)).toEqual({ variant: 'en2zh', degraded: true })
    expect(applyImageFallback('imageChoice', true)).toEqual({ variant: 'imageChoice', degraded: false })
    expect(applyImageFallback('en2zh', false)).toEqual({ variant: 'en2zh', degraded: false })
  })

  it('imageChoice audio is the prompt (allowed before answer)', () => {
    expect(wordAudioPolicy('imageChoice', false)).toBe('prompt')
  })
})
