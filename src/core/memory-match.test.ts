import { describe, expect, it } from 'vitest'
import {
  MEMORY_MIN_PAIRS,
  buildMemoryDeck,
  canPlayMemory,
  isMemoryMatch,
  type MemoryWord,
} from './memory-match'

const words: MemoryWord[] = Array.from({ length: 8 }, (_, i) => ({
  eid: `e${i}`,
  en: `word${i}`,
  zh: `词${i}`,
  image: i % 2 ? `/img/${i}.webp` : undefined,
  audio: `/w/${i}.mp3`,
}))

describe('buildMemoryDeck', () => {
  it('每词拆成一英一中两张，id 唯一，总数 = pairs×2', () => {
    const deck = buildMemoryDeck(words, 6)
    expect(deck).toHaveLength(12)
    expect(new Set(deck.map((c) => c.id)).size).toBe(12)
    for (const eid of new Set(deck.map((c) => c.eid))) {
      const pair = deck.filter((c) => c.eid === eid)
      expect(pair).toHaveLength(2)
      expect(pair.map((c) => c.kind).sort()).toEqual(['en', 'zh'])
    }
  })

  it('中文卡带图，英文卡不带图；空词被跳过', () => {
    const deck = buildMemoryDeck(
      [
        { eid: 'a', en: 'apple', zh: '苹果', image: '/a.webp' },
        { eid: 'b', en: '', zh: '空' },
        { eid: 'c', en: 'cat', zh: '  ' },
        { eid: 'd', en: 'dog', zh: '狗' },
      ],
      6,
    )
    expect(deck.map((c) => c.eid).sort()).toEqual(['a', 'a', 'd', 'd'])
    const zhA = deck.find((c) => c.eid === 'a' && c.kind === 'zh')
    expect(zhA?.image).toBe('/a.webp')
    const enA = deck.find((c) => c.eid === 'a' && c.kind === 'en')
    expect(enA?.image).toBeUndefined()
  })

  it('词数不足 pairs 时按实际数量成局', () => {
    expect(buildMemoryDeck(words.slice(0, 3), 6)).toHaveLength(6)
  })
})

describe('isMemoryMatch', () => {
  const deck = buildMemoryDeck(words, 6)
  const aEn = deck.find((c) => c.eid === 'e0' && c.kind === 'en')!
  const aZh = deck.find((c) => c.eid === 'e0' && c.kind === 'zh')!
  const bEn = deck.find((c) => c.eid === 'e1' && c.kind === 'en')!

  it('同词不同面配对成功', () => {
    expect(isMemoryMatch(aEn, aZh)).toBe(true)
  })
  it('同词同面 / 不同词都不配对', () => {
    expect(isMemoryMatch(aEn, aEn)).toBe(false)
    expect(isMemoryMatch(aEn, bEn)).toBe(false)
  })
})

describe('canPlayMemory', () => {
  it('有效词至少 4 个才可开局', () => {
    expect(canPlayMemory(words)).toBe(true)
    expect(canPlayMemory(words.slice(0, MEMORY_MIN_PAIRS - 1))).toBe(false)
    expect(canPlayMemory([])).toBe(false)
  })
})
