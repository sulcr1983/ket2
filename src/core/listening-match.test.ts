import { describe, expect, it } from 'vitest'
import {
  MATCH_ROUND_SIZE,
  answerMatch,
  clearMatchWrong,
  createMatchRound,
  hintNoteOf,
  hintZhOf,
  isMatchRoundComplete,
  nextActiveEid,
  normalizeZhText,
  pickRoundWords,
  shuffleRight,
  type MatchWord,
} from './listening-match'

const words: MatchWord[] = [
  { eid: 'e1', w: 'apple' },
  { eid: 'e2', w: 'banana' },
  { eid: 'e3', w: 'carrot' },
  { eid: 'e4', w: 'dog' },
]

describe('listening-match core（顺序出题）', () => {
  it('pickRoundWords 去重、抽 size 个；候选不足返回空', () => {
    const picked = pickRoundWords(words, MATCH_ROUND_SIZE)
    expect(picked).toHaveLength(4)
    expect(new Set(picked.map((w) => w.eid)).size).toBe(4)

    const dup = [{ eid: 'a', w: 'a' }, { eid: 'a', w: 'a' }, { eid: 'b', w: 'b' }]
    expect(pickRoundWords(dup, 3)).toEqual([])
    expect(pickRoundWords(words, 2)).toHaveLength(2)
  })

  it('shuffleRight 长度>1 时与左侧顺序不同', () => {
    const right = shuffleRight(words)
    expect(right.map((w) => w.eid)).not.toEqual(words.map((w) => w.eid))
    expect([...right.map((w) => w.eid)].sort()).toEqual(['e1', 'e2', 'e3', 'e4'])
  })

  it('createMatchRound：activeEid = 第一个词，right 打乱，初始无配对', () => {
    const round = createMatchRound(words, Math.random, 3)
    expect(round.activeEid).toBe('e1')
    expect(round.left.map((w) => w.eid)).toEqual(['e1', 'e2', 'e3', 'e4'])
    expect(round.matched).toEqual([])
    expect(round.round).toBe(3)
    expect(round.resolving).toBe(false)
  })

  it('答对：matched 追加、推进 activeEid、firstCorrect 只计一次', () => {
    let state = createMatchRound(words)
    let step = answerMatch(state, 'e1')
    expect(step.outcome).toMatchObject({ kind: 'correct', eid: 'e1', firstCorrect: true })
    expect(step.state.matched).toEqual(['e1'])
    expect(step.state.activeEid).toBe('e2')
    state = step.state

    // 已配对不可再点
    step = answerMatch(state, 'e1')
    expect(step.outcome.kind).toBe('ignored')
  })

  it('答错：resolving 锁定、不推进、firstError 只计一次，clear 后解除', () => {
    let state = createMatchRound(words)
    let step = answerMatch(state, 'e3') // 当前是 e1，点 e3 错误
    expect(step.outcome).toMatchObject({ kind: 'wrong', errorEid: 'e1', firstError: true })
    expect(step.state.resolving).toBe(true)
    expect(step.state.activeEid).toBe('e1')
    expect(step.state.matched).toEqual([])
    state = step.state

    // resolving 期间忽略
    expect(answerMatch(state, 'e1').outcome.kind).toBe('ignored')

    state = clearMatchWrong(state)
    expect(state.resolving).toBe(false)

    // 解除后答对
    step = answerMatch(state, 'e1')
    expect(step.outcome.kind).toBe('correct')
  })

  it('答对推进到下一个未配对词（跳过已配对），全部完成 complete=true', () => {
    let state = createMatchRound(words)
    // 依顺序答对 e1,e2,e3
    for (const eid of ['e1', 'e2', 'e3']) {
      const step = answerMatch(state, eid)
      expect(step.outcome.kind).toBe('correct')
      state = step.state
    }
    expect(state.activeEid).toBe('e4')
    expect(state.matched).toEqual(['e1', 'e2', 'e3'])

    const last = answerMatch(state, 'e4')
    expect(last.outcome).toMatchObject({ kind: 'correct', complete: true, nextActiveEid: null })
    expect(last.state.activeEid).toBeNull()
    expect(isMatchRoundComplete(last.state)).toBe(true)
  })

  it('nextActiveEid 返回第一个未配对词，全配对返回 null', () => {
    expect(nextActiveEid(words, [])).toBe('e1')
    expect(nextActiveEid(words, ['e1', 'e2'])).toBe('e3')
    expect(nextActiveEid(words, ['e1', 'e2', 'e3', 'e4'])).toBeNull()
  })
})

describe('连对提示文本（D-323 / D-325）', () => {
  it('normalizeZhText 去掉词性前缀与标点，用于判断重复', () => {
    expect(normalizeZhText('adj. 无穷的，无限的')).toBe(normalizeZhText('无穷的，无限的'))
    expect(normalizeZhText('n. 苹果、家伙')).not.toBe(normalizeZhText('苹果'))
  })

  it('hintZhOf 优先 zh，缺失时回退 kidZh', () => {
    expect(hintZhOf({ zh: 'n. 苹果' })).toBe('n. 苹果')
    expect(hintZhOf({ kidZh: '苹果。红红的、脆脆的水果。' })).toBe('苹果。红红的、脆脆的水果。')
  })

  it('kidZh 与 zh 只是重复时，note 改用例句，避免两行一样', () => {
    const entry = {
      zh: 'adj. 无穷的，无限的',
      kidZh: '无穷的，无限的',
      examples: [{ en: 'Space is infinite.', zh: '太空是无限的。' }],
    }
    expect(hintNoteOf(entry)).toBe('Space is infinite. 太空是无限的。')
  })

  it('kidZh 提供了不同的儿童解释时用它', () => {
    expect(hintNoteOf({ zh: 'n. 苹果', kidZh: '苹果。红红的、脆脆的水果。' })).toBe(
      '苹果。红红的、脆脆的水果。',
    )
  })

  it('重复且没有例句时返回空（只显示单词 + 中文）', () => {
    expect(hintNoteOf({ zh: 'n. 苹果', kidZh: 'n. 苹果' })).toBe('')
    expect(hintNoteOf({ zh: 'n. 苹果' })).toBe('')
  })
})
