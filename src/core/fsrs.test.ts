import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { FSRS_VERSION, Rating, grade, ratingFor } from '@/core/fsrs'

const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../tests/fixtures/fsrs/expected-cards.json', import.meta.url)),
    'utf8',
  ),
)

function pick(card: Record<string, unknown>, expected: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(expected)) out[key] = card[key]
  return out
}

describe('production FSRS adapter', () => {
  it('uses the frozen version and two-grade mapping', () => {
    expect(FSRS_VERSION).toBe('ts-fsrs-5.4.2-fsrs6')
    expect(ratingFor(true)).toBe(Rating.Good)
    expect(ratingFor(false)).toBe(Rating.Again)
  })

  it('matches all V1 oracle sequence steps', () => {
    expect(fixture.sequences).toHaveLength(13)
    for (const step of fixture.sequences) {
      const actual = grade(step.input, step.correct, step.now)
      expect(pick(actual, step.expected)).toEqual(step.expected)
    }
  })

  it('matches the real sample card for Good and Again', () => {
    const good = grade(fixture.sample.input, true, fixture.sample.goodAt)
    const again = grade(fixture.sample.input, false, fixture.sample.againAt)
    expect(pick(good, fixture.sample.expectedGood)).toEqual(fixture.sample.expectedGood)
    expect(pick(again, fixture.sample.expectedAgain)).toEqual(fixture.sample.expectedAgain)
  })
})
