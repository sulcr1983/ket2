import { describe, expect, it } from 'vitest'
import {
  buildSpellingTiles,
  canSpellWord,
  shuffleWithRandom,
} from './spelling-tiles'

describe('spelling tiles', () => {
  it('always contains every answer letter independently, including duplicates', () => {
    for (const word of ['anytime', 'information', 'letter', 'a', 'coffee']) {
      const tiles = buildSpellingTiles(word, { distractors: 2 })
      expect(canSpellWord(tiles, word)).toBe(true)
      expect(tiles.length).toBe([...word].length + 2)
    }
  })

  it('uses unique ids so repeated letters can be clicked separately', () => {
    const tiles = buildSpellingTiles('letter')
    expect(new Set(tiles.map((tile) => tile.id)).size).toBe(tiles.length)
    expect(tiles.filter((tile) => tile.ch === 't').length).toBe(2)
  })

  it('is deterministic for the same word and seed', () => {
    const one = buildSpellingTiles('anytime', { seed: 42 })
    const two = buildSpellingTiles('anytime', { seed: 42 })
    expect(one).toEqual(two)
  })

  it('removes spaces/punctuation from phrase targets instead of making invisible tiles', () => {
    for (const word of ['ice cream', 'get up', 'a lot of']) {
      const tiles = buildSpellingTiles(word, { distractors: 0 })
      expect(canSpellWord(tiles, word)).toBe(true)
      expect(tiles.length).toBe([...word.replace(/[^a-zA-Z'-]/g, '')].length)
      expect(tiles.every((tile) => tile.ch !== ' ')).toBe(true)
    }
  })

  it('keeps apostrophe and hyphen as tappable tiles', () => {
    const tiles = buildSpellingTiles("don't", { distractors: 0 })
    expect([...tiles.map((tile) => tile.ch)].sort()).toEqual([..."don't"].sort())
    expect(canSpellWord(tiles, "don't")).toBe(true)
  })

  it('only appends distractors and never removes answer letters', () => {
    const tiles = buildSpellingTiles('anytime', { distractors: 0, seed: 7 })
    expect([...tiles.map((tile) => tile.ch)].sort()).toEqual([...'anytime'].sort())
  })

  it('handles empty words and invalid distractor counts', () => {
    expect(buildSpellingTiles('')).toEqual([])
    expect(buildSpellingTiles('a', { distractors: -1 }).length).toBe(1)
  })

  it('Fisher-Yates shuffle does not mutate input', () => {
    const input = [1, 2, 3, 4, 5]
    const output = shuffleWithRandom(input, () => 0.5)
    expect(input).toEqual([1, 2, 3, 4, 5])
    expect([...output].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
  })
})
