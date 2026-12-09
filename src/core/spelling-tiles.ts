/**
 * Tile generation for spelling practice.
 *
 * Rules from docs/spec/01 §3.5:
 * - every character of the answer becomes an independent tile (duplicate letters included)
 * - distractor letters are appended, never substituted for answer letters
 * - the visible order is shuffled so the answer is not pre-solved by reading left to right
 * - output is deterministic for the same inputs so a word keeps the same layout within a session
 *
 * This is a pure helper: no DOM, no IDB, no network (core-layer constraint).
 */
import { spellTarget } from './spelling'

export interface SpellingTile {
  ch: string
  id: string
}

export interface SpellingTileOptions {
  distractors?: number
  seed?: number
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'

function hash(value: string): number {
  let h = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/**
 * Small deterministic PRNG (mulberry32). Avoids Math.random so tests and UI are reproducible.
 */
function randomFrom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher-Yates shuffle using an injected random source. Returns a new array. */
export function shuffleWithRandom<T>(input: readonly T[], random: () => number): T[] {
  const output = [...input]
  for (let i = output.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[output[i], output[j]] = [output[j], output[i]]
  }
  return output
}

/**
 * Build spelling tiles for a target word.
 * The answer letters are always present before distractors are added.
 */
export function buildSpellingTiles(
  word: string,
  options: SpellingTileOptions = {},
): SpellingTile[] {
  const answer = spellTarget(word)
  if (!answer) return []
  const seed = options.seed ?? hash(answer)
  const random = randomFrom(seed)
  const distractors = Math.max(0, Math.floor(options.distractors ?? 2))

  const chars = [...answer]
  for (let k = 0; k < distractors; k += 1) {
    chars.push(ALPHABET[Math.floor(random() * ALPHABET.length)])
  }
  const shuffled = shuffleWithRandom(chars, random)
  return shuffled.map((ch, index) => ({ ch, id: `${index}-${ch}` }))
}

/** True when the multiset of tile characters can reproduce the target word. */
export function canSpellWord(tiles: readonly SpellingTile[], word: string): boolean {
  const available = new Map<string, number>()
  for (const tile of tiles) {
    available.set(tile.ch, (available.get(tile.ch) ?? 0) + 1)
  }
  for (const ch of [...spellTarget(word)]) {
    const left = available.get(ch) ?? 0
    if (left <= 0) return false
    available.set(ch, left - 1)
  }
  return true
}
