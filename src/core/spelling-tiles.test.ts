import { describe, expect, it } from 'vitest'
import { spellTarget } from './spelling'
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

  it('10 real words: clicking in target order always reproduces the word', () => {
    const words = [
      'information',
      'different',
      'appointment',
      'available',
      'brilliantly',
      'at the front',
      'coffee',
      'letter',
      'communication',
      'environment',
    ]
    for (const word of words) {
      const target = spellTarget(word)
      const tiles = buildSpellingTiles(word, { distractors: 0 })
      expect(tiles.length, word).toBe(target.length)
      const used = new Set<number>()
      const typed: string[] = []
      for (const ch of target) {
        const idx = tiles.findIndex((tile, i) => !used.has(i) && tile.ch === ch)
        expect(idx, `${word}: missing tile ${ch}`).toBeGreaterThanOrEqual(0)
        used.add(idx)
        typed.push(tiles[idx].ch)
      }
      expect(typed.join(''), word).toBe(target)
    }
  })

  it('accented words keep a spellable base form (D-114)', () => {
    for (const word of ['café', 'blasé', 'naïve']) {
      const target = spellTarget(word)
      expect(target, word).toBe(
        word.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(),
      )
      const tiles = buildSpellingTiles(word, { distractors: 0 })
      expect(canSpellWord(tiles, word), word).toBe(true)
      expect(tiles.length, word).toBe(target.length)
    }
  })

  it('hyphen/apostrophe words keep their symbol tiles', () => {
    for (const word of ["don't", 'T-shirt', 'ice-cream']) {
      const tiles = buildSpellingTiles(word, { distractors: 0 })
      expect(canSpellWord(tiles, word), word).toBe(true)
      expect(tiles.length, word).toBe(spellTarget(word).length)
    }
  })
})
