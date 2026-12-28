import { describe, expect, it } from 'vitest'
import {
  TOWN3D_GAME_ID,
  dedupeTownWords,
  parseTownProgress,
  type Town3DGameWord,
} from './town-3d'

const baseWord = (over: Partial<Town3DGameWord> = {}): Town3DGameWord => ({
  eid: 'e1',
  word: 'Apple',
  zh: '苹果',
  imageUrl: '/content/images/apple.webp',
  audioUrl: '/w/apple.mp3',
  ...over,
})

describe('dedupeTownWords', () => {
  it('过滤空词/空释义/缺图缺音，按英文小写去重，限制最大词量', () => {
    const input: Town3DGameWord[] = [
      baseWord(),
      baseWord({ eid: 'e2', word: 'apple' }),
      baseWord({ eid: 'e3', word: '' }),
      baseWord({ eid: 'e4', word: 'book', zh: '  ' }),
      baseWord({ eid: 'e5', word: 'book', zh: '书', imageUrl: '' }),
      baseWord({ eid: 'e6', word: 'book', zh: '书', audioUrl: ' ' }),
      baseWord({ eid: 'e7', word: 'Book', zh: '书' }),
      baseWord({ eid: 'e8', word: 'Cat', zh: '猫' }),
    ]
    const out = dedupeTownWords(input)
    expect(out.map((w) => w.word)).toEqual(['Apple', 'Book', 'Cat'])
    expect(dedupeTownWords(input, 2)).toHaveLength(2)
  })

  it('去除首尾空白', () => {
    const out = dedupeTownWords([baseWord({ word: ' Apple ', zh: ' 苹果 ' })])
    expect(out[0]).toMatchObject({ word: 'Apple', zh: '苹果' })
  })
})

describe('parseTownProgress', () => {
  const expected = { packId: 'ket-core-parts', sessionId: 'tw_1_abc' }
  const base = {
    gameId: TOWN3D_GAME_ID,
    packId: 'ket-core-parts',
    sessionId: 'tw_1_abc',
    delivered: 3,
    streak: 2,
    bestStreak: 2,
  }

  it('接受结构完整且会话匹配的进度', () => {
    expect(parseTownProgress(base, expected)).toEqual({ delivered: 3, streak: 2, bestStreak: 2 })
  })

  it('拒绝错误来源、游戏、会话或非法数值', () => {
    expect(parseTownProgress(null, expected)).toBeNull()
    expect(parseTownProgress({ ...base, gameId: 'other' }, expected)).toBeNull()
    expect(parseTownProgress({ ...base, packId: 'other' }, expected)).toBeNull()
    expect(parseTownProgress({ ...base, sessionId: 'other' }, expected)).toBeNull()
    expect(parseTownProgress({ ...base, delivered: -1 }, expected)).toBeNull()
    expect(parseTownProgress({ ...base, streak: '2' }, expected)).toBeNull()
    expect(parseTownProgress({ ...base, bestStreak: Number.NaN }, expected)).toBeNull()
  })
})
