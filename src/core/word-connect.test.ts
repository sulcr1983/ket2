import { describe, expect, it } from 'vitest'
import {
  WORD_CONNECT_GAME_ID,
  dedupeWordConnectWords,
  parseWordConnectResult,
  wordZhOf,
  type WordConnectGameWord,
} from './word-connect'

const baseResult = {
  gameId: WORD_CONNECT_GAME_ID,
  packId: 'ket-core-parts',
  sessionId: 'wc_1_abc',
  status: 'completed' as const,
  reason: 'victory' as const,
  score: 320,
  durationMs: 45123,
  matchedCount: 8,
  playedAt: 1_800_000_000_000,
}

describe('wordZhOf', () => {
  it('优先 zh，其次 kidZh，没有返回空串', () => {
    expect(wordZhOf({ zh: ' 苹果 ', kidZh: '果子' })).toBe('苹果')
    expect(wordZhOf({ kidZh: ' 果子 ' })).toBe('果子')
    expect(wordZhOf({ zh: '   ' })).toBe('')
    expect(wordZhOf({})).toBe('')
  })
})

describe('dedupeWordConnectWords', () => {
  it('过滤空词/空释义，按英文小写去重，保留可选媒体字段', () => {
    const input: WordConnectGameWord[] = [
      { eid: 'e1', word: ' Apple ', zh: ' 苹果 ', imageUrl: '/content/images/apple.webp', audioUrl: '/w/apple.mp3' },
      { eid: 'e2', word: 'apple', zh: '苹果2' },
      { eid: 'e3', word: '', zh: '空词' },
      { eid: 'e4', word: 'book', zh: '   ' },
      { eid: 'e5', word: 'Book', zh: '书' },
    ]
    const out = dedupeWordConnectWords(input)
    expect(out).toEqual([
      { eid: 'e1', word: 'Apple', zh: '苹果', imageUrl: '/content/images/apple.webp', audioUrl: '/w/apple.mp3' },
      { eid: 'e5', word: 'Book', zh: '书' },
    ])
  })

  it('遵守最大词量', () => {
    const input: WordConnectGameWord[] = Array.from({ length: 10 }, (_, i) => ({
      eid: `e${i}`,
      word: `w${i}`,
      zh: `词${i}`,
    }))
    expect(dedupeWordConnectWords(input, 3)).toHaveLength(3)
  })
})

describe('parseWordConnectResult', () => {
  const expected = { packId: 'ket-core-parts', sessionId: 'wc_1_abc' }

  it('接受结构完整且会话匹配的结果', () => {
    expect(parseWordConnectResult(baseResult, expected)).toEqual(baseResult)
  })

  it('接受 abandoned（含无 reason）结果', () => {
    const r = { ...baseResult, status: 'abandoned', reason: undefined, matchedCount: undefined }
    expect(parseWordConnectResult(r, expected)).toMatchObject({ status: 'abandoned', score: 320 })
  })

  // D-337：游戏内「退出本局」回传 abandoned + reason=exit，宿主据此统一退出意图
  // （紧随其后的 exit 消息会因 iframe 先被卸载而通不过 event.source 校验，不能依赖它）
  it('保留 exit 原因，供宿主把游戏内退出与返回按钮视为同一意图', () => {
    const r = { ...baseResult, status: 'abandoned', reason: 'exit' }
    expect(parseWordConnectResult(r, expected)).toMatchObject({ status: 'abandoned', reason: 'exit' })
  })

  it('拒绝错误来源、游戏、会话或非法数值', () => {
    expect(parseWordConnectResult(null, expected)).toBeNull()
    expect(parseWordConnectResult({ ...baseResult, gameId: 'other' }, expected)).toBeNull()
    expect(parseWordConnectResult({ ...baseResult, packId: 'other' }, expected)).toBeNull()
    expect(parseWordConnectResult({ ...baseResult, sessionId: 'other' }, expected)).toBeNull()
    expect(parseWordConnectResult({ ...baseResult, status: 'playing' }, expected)).toBeNull()
    expect(parseWordConnectResult({ ...baseResult, score: -1 }, expected)).toBeNull()
    expect(parseWordConnectResult({ ...baseResult, playedAt: 0 }, expected)).toBeNull()
    expect(parseWordConnectResult({ ...baseResult, reason: 'bad' }, expected)).toBeNull()
  })
})
