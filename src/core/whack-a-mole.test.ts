import { describe, expect, it } from 'vitest'
import {
  WHACK_GAME_ID,
  WHACK_MOLES,
  buildWhackQuestions,
  createWhackRoundTracker,
  dedupeWhackWords,
  parseWhackResult,
  questionTimeLimitMs,
  recordWhackAnswer,
  scoreForCorrect,
  settleWhackRound,
  type WhackQuestion,
  type WhackRoundTracker,
  type WhackWord,
} from './whack-a-mole'

function w(i: number, extra: Partial<WhackWord> = {}): WhackWord {
  return { eid: `e${i}`, word: `word${i}`, zh: `释义${i}`, audioUrl: `https://x/w/word${i}.mp3`, ...extra }
}

function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0x100000000
  }
}

describe('dedupeWhackWords', () => {
  it('过滤缺少英文/音频的词，按英文去重（忽略大小写），并保留中文释义', () => {
    const out = dedupeWhackWords([
      { eid: 'a', word: 'Apple', zh: ' 苹果 ', audioUrl: 'https://x/a.mp3' },
      { eid: 'b', word: 'apple', zh: '苹果2', audioUrl: 'https://x/b.mp3' }, // 重复词
      { eid: 'c', word: 'noaudio', zh: '无音频', audioUrl: '' }, // 无音频 -> 丢
      { eid: 'd', word: '', zh: '空词', audioUrl: 'https://x/d.mp3' }, // 空词 -> 丢
      { eid: 'e', word: 'Cat', zh: '猫', audioUrl: 'https://x/cat.mp3' },
    ])
    expect(out.map((x) => x.word)).toEqual(['Apple', 'Cat'])
    expect(out[0]?.zh).toBe('苹果')
  })

  it('遵守 max 上限', () => {
    const many = Array.from({ length: 10 }, (_, i) => w(i))
    expect(dedupeWhackWords(many, 3)).toHaveLength(3)
  })
})

describe('buildWhackQuestions', () => {
  it('词数不足以凑齐地鼠选项时返回空数组', () => {
    expect(buildWhackQuestions([w(1), w(2), w(3)])).toEqual([])
  })

  it('每题恰好 1 个正确选项、选项英文互不相同、且包含目标词', () => {
    const pool = Array.from({ length: 12 }, (_, i) => w(i))
    const qs = buildWhackQuestions(pool, 6, WHACK_MOLES, seeded(42))
    expect(qs).toHaveLength(6)
    for (const q of qs) {
      expect(q.options).toHaveLength(WHACK_MOLES)
      const corrects = q.options.filter((o) => o.correct)
      expect(corrects).toHaveLength(1)
      expect(corrects[0]?.word).toBe(q.target.word)
      const words = q.options.map((o) => o.word.toLowerCase())
      expect(new Set(words).size).toBe(words.length)
      expect(words).toContain(q.target.word.toLowerCase())
      expect(q.target.audioUrl).toMatch(/^https:\/\//)
    }
  })

  it('同一随机种子结果稳定', () => {
    const pool = Array.from({ length: 8 }, (_, i) => w(i))
    const a = JSON.stringify(buildWhackQuestions(pool, 4, 4, seeded(7)))
    const b = JSON.stringify(buildWhackQuestions(pool, 4, 4, seeded(7)))
    expect(a).toBe(b)
  })
})

describe('scoreForCorrect', () => {
  it('基础 10 分，连击每级 +2，封顶 +10', () => {
    expect(scoreForCorrect(0)).toBe(10)
    expect(scoreForCorrect(1)).toBe(12)
    expect(scoreForCorrect(3)).toBe(16)
    expect(scoreForCorrect(9)).toBe(20)
  })
})

describe('questionTimeLimitMs', () => {
  it('随题号收紧：首题 5200ms，末题 2600ms', () => {
    expect(questionTimeLimitMs(0, 10)).toBe(5200)
    expect(questionTimeLimitMs(9, 10)).toBe(2600)
    expect(questionTimeLimitMs(4, 10)).toBeLessThan(questionTimeLimitMs(3, 10))
  })

  it('答题节奏：轻松更长、挑战更短，标准不变', () => {
    expect(questionTimeLimitMs(0, 10, 'standard')).toBe(5200)
    expect(questionTimeLimitMs(0, 10, 'relaxed')).toBe(Math.round(5200 * 1.35))
    expect(questionTimeLimitMs(0, 10, 'challenge')).toBe(Math.round(5200 * 0.78))
    expect(questionTimeLimitMs(9, 10, 'relaxed')).toBeGreaterThan(questionTimeLimitMs(9, 10, 'standard'))
    expect(questionTimeLimitMs(9, 10, 'challenge')).toBeLessThan(questionTimeLimitMs(9, 10, 'standard'))
  })
})

describe('parseWhackResult', () => {
  const expected = { packId: 'p1', sessionId: 's1' }
  const ok = {
    gameId: WHACK_GAME_ID,
    packId: 'p1',
    sessionId: 's1',
    status: 'completed',
    reason: 'victory',
    score: 88,
    correct: 7,
    total: 10,
    durationMs: 12345,
    playedAt: Date.now(),
  }

  it('合法结果通过并保留字段', () => {
    const r = parseWhackResult(ok, expected)
    expect(r?.score).toBe(88)
    expect(r?.correct).toBe(7)
    expect(r?.reason).toBe('victory')
  })

  it('会话/词库/gameId 不匹配或数值异常时丢弃', () => {
    expect(parseWhackResult({ ...ok, packId: 'other' }, expected)).toBeNull()
    expect(parseWhackResult({ ...ok, sessionId: 'x' }, expected)).toBeNull()
    expect(parseWhackResult({ ...ok, gameId: 'other' }, expected)).toBeNull()
    expect(parseWhackResult({ ...ok, score: -1 }, expected)).toBeNull()
    expect(parseWhackResult({ ...ok, status: 'weird' }, expected)).toBeNull()
    expect(parseWhackResult({ ...ok, reason: 'xx' }, expected)).toBeNull()
    expect(parseWhackResult(null, expected)).toBeNull()
  })

  it('允许缺省 reason，并把非负整数归一化', () => {
    const r = parseWhackResult({ ...ok, reason: undefined, correct: 2.9, total: -3 }, expected)
    expect(r?.reason).toBeUndefined()
    expect(r?.correct).toBe(2)
    expect(r?.total).toBe(0)
  })
})

/* ------------------------- 游戏局跟踪 / 事件复算 ------------------------- */

function makeRound(count = 10, seed = 1): { qs: WhackQuestion[]; tr: WhackRoundTracker } {
  const pool = Array.from({ length: 14 }, (_, i) => w(i))
  const qs = buildWhackQuestions(pool, count, WHACK_MOLES, seeded(seed))
  return { qs, tr: createWhackRoundTracker('p1', 's1', qs) }
}

function correctEvent(qs: WhackQuestion[], i: number, session = 's1') {
  return {
    gameId: WHACK_GAME_ID,
    packId: 'p1',
    sessionId: session,
    qIndex: i,
    outcome: 'correct' as const,
    chosenEid: qs[i]?.target.eid,
  }
}

function timeoutEvent(i: number, session = 's1') {
  return { gameId: WHACK_GAME_ID, packId: 'p1', sessionId: session, qIndex: i, outcome: 'timeout' as const }
}

function feedAllCorrect(qs: WhackQuestion[], tr: WhackRoundTracker): WhackRoundTracker {
  let cur = tr
  for (let i = 0; i < qs.length; i++) cur = recordWhackAnswer(cur, correctEvent(qs, i)).tracker
  return cur
}

const META = { status: 'completed' as const, reason: 'victory' as const, durationMs: 1000, playedAt: 1234567890 }

describe('recordWhackAnswer / settleWhackRound', () => {
  it('01 正常完成：按事件复算 10 题全对 = 170 分、答对 10，且只结算一次', () => {
    const { qs, tr } = makeRound(10)
    const fed = feedAllCorrect(qs, tr)
    expect(fed.answers).toHaveLength(10)
    const res = settleWhackRound(fed, META)
    expect(res?.score).toBe(170)
    expect(res?.correct).toBe(10)
    expect(res?.total).toBe(10)
    expect(res?.status).toBe('completed')
    // 06 / 12：重复结算被拒绝
    expect(settleWhackRound(fed, META)).toBeNull()
  })

  it('02 答对数不可能超过题目数；total 恒等于宿主下发题数', () => {
    const { qs, tr } = makeRound(10)
    expect(tr.total).toBe(qs.length)
    const res = settleWhackRound(feedAllCorrect(qs, tr), META)
    expect(res!.correct).toBeLessThanOrEqual(res!.total)
  })

  it('03 多报一题（超过实际题数）→ 本局非法，拒绝结算', () => {
    const { qs, tr } = makeRound(10)
    const fed = feedAllCorrect(qs, tr)
    const bad = recordWhackAnswer(fed, correctEvent(qs, 10))
    expect(bad.accepted).toBe(false)
    expect(bad.reason).toBe('out-of-range')
    expect(bad.tracker.invalid).toBe(true)
    expect(settleWhackRound(bad.tracker, META)).toBeNull()
  })

  it('04/05 非法 qIndex（负数/NaN/Infinity/小数）被拒，不产生成绩', () => {
    const { qs, tr } = makeRound(10)
    for (const qIndex of [-1, NaN, Infinity, 1.5]) {
      const r = recordWhackAnswer(tr, { ...correctEvent(qs, 0), qIndex })
      expect(r.accepted).toBe(false)
      expect(r.reason).toBe('bad-shape')
      expect(settleWhackRound(r.tracker, META)).toBeNull()
    }
  })

  it('07/08 退出（abandoned）不产生成绩，重复退出也不写', () => {
    const { qs, tr } = makeRound(10)
    const fed = feedAllCorrect(qs, tr)
    const abandoned = { ...META, status: 'abandoned' as const, reason: 'exit' as const }
    expect(settleWhackRound(fed, abandoned)).toBeNull()
    expect(settleWhackRound(fed, abandoned)).toBeNull()
    // 退出后仍可正常完成并只结算一次
    expect(settleWhackRound(fed, META)?.score).toBe(170)
  })

  it('09 上一局的延迟消息（旧 sessionId）被忽略，不污染新局', () => {
    const pool = Array.from({ length: 14 }, (_, i) => w(i))
    const oldQs = buildWhackQuestions(pool, 10, WHACK_MOLES, seeded(1))
    const oldTr = createWhackRoundTracker('p1', 's-old', oldQs)
    let oldFed = oldTr
    for (let i = 0; i < oldQs.length; i++) oldFed = recordWhackAnswer(oldFed, correctEvent(oldQs, i, 's-old')).tracker
    expect(oldFed.answers).toHaveLength(10)

    const newQs = buildWhackQuestions(pool, 10, WHACK_MOLES, seeded(2))
    const newTr = createWhackRoundTracker('p1', 's-new', newQs)
    const stale = recordWhackAnswer(newTr, correctEvent(oldQs, 0, 's-old'))
    expect(stale.accepted).toBe(false)
    expect(stale.reason).toBe('stale')
    expect(stale.tracker.answers).toHaveLength(0)
    expect(stale.tracker.invalid).toBe(false)
    // 新局仍然可以正常完成
    let cur = stale.tracker
    for (let i = 0; i < newQs.length; i++) cur = recordWhackAnswer(cur, correctEvent(newQs, i, 's-new')).tracker
    expect(settleWhackRound(cur, META)?.total).toBe(10)
  })

  it('10 未答完就发 result → 拒绝结算', () => {
    const { qs, tr } = makeRound(10)
    let cur = tr
    for (let i = 0; i < 3; i++) cur = recordWhackAnswer(cur, correctEvent(qs, i)).tracker
    expect(settleWhackRound(cur, META)).toBeNull()
  })

  it('11 正常完成后再退出：不重复计分、已结算结果不被改写', () => {
    const { qs, tr } = makeRound(10)
    const fed = feedAllCorrect(qs, tr)
    const first = settleWhackRound(fed, META)
    expect(first?.score).toBe(170)
    expect(recordWhackAnswer(fed, correctEvent(qs, 0)).reason).toBe('settled')
    expect(settleWhackRound(fed, { ...META, status: 'abandoned', reason: 'exit' })).toBeNull()
    expect(settleWhackRound(fed, META)).toBeNull()
  })

  it('重复答题事件被幂等忽略（不影响分数）', () => {
    const { qs, tr } = makeRound(10)
    let cur = recordWhackAnswer(tr, correctEvent(qs, 0)).tracker
    const dup = recordWhackAnswer(cur, correctEvent(qs, 0))
    expect(dup.accepted).toBe(false)
    expect(dup.reason).toBe('duplicate')
    expect(dup.tracker.answers).toHaveLength(1)
    cur = dup.tracker
    for (let i = 1; i < qs.length; i++) cur = recordWhackAnswer(cur, correctEvent(qs, i)).tracker
    expect(settleWhackRound(cur, META)?.score).toBe(170)
  })

  it('乱序（跳号）→ 本局非法', () => {
    const { qs, tr } = makeRound(10)
    const gap = recordWhackAnswer(tr, correctEvent(qs, 2))
    expect(gap.accepted).toBe(false)
    expect(gap.reason).toBe('gap')
    expect(gap.tracker.invalid).toBe(true)
    expect(settleWhackRound(gap.tracker, META)).toBeNull()
  })

  it('伪造：chosenEid 不在选项内 / 不等于正确项 / timeout 带选项 → 本局非法', () => {
    const { qs, tr } = makeRound(10)
    const notOption = recordWhackAnswer(tr, { ...correctEvent(qs, 0), chosenEid: 'e-not-exist' })
    expect(notOption.reason).toBe('not-an-option')
    expect(notOption.tracker.invalid).toBe(true)

    const wrongChoice = qs[0]!.options.find((o) => !o.correct)!.eid
    const notTarget = recordWhackAnswer(tr, { ...correctEvent(qs, 0), chosenEid: wrongChoice })
    expect(notTarget.reason).toBe('wrong-choice')
    expect(notTarget.tracker.invalid).toBe(true)

    const timeoutWithChoice = recordWhackAnswer(tr, { ...timeoutEvent(0), chosenEid: qs[0]!.target.eid })
    expect(timeoutWithChoice.reason).toBe('bad-shape')
    expect(timeoutWithChoice.tracker.invalid).toBe(true)
  })

  it('超时不加分并重置连击：连对 2 → 超时 → 再连对 2 = 10+12 + 0 + 10+12', () => {
    const { qs, tr } = makeRound(10)
    let cur = tr
    for (let i = 0; i < 2; i++) cur = recordWhackAnswer(cur, correctEvent(qs, i)).tracker
    cur = recordWhackAnswer(cur, timeoutEvent(2)).tracker
    for (let i = 3; i < 5; i++) cur = recordWhackAnswer(cur, correctEvent(qs, i)).tracker
    // 只答了 5 题，不能结算；直接校验复算逻辑：继续补完剩余（全超时）
    for (let i = 5; i < 10; i++) cur = recordWhackAnswer(cur, timeoutEvent(i)).tracker
    const res = settleWhackRound(cur, META)
    expect(res?.score).toBe(44)
    expect(res?.correct).toBe(4)
    expect(res?.total).toBe(10)
  })

  it('gameId 不匹配视为过期消息（不标记非法）', () => {
    const { qs, tr } = makeRound(10)
    const r = recordWhackAnswer(tr, { ...correctEvent(qs, 0), gameId: 'other-game' })
    expect(r.accepted).toBe(false)
    expect(r.reason).toBe('stale')
    expect(r.tracker.invalid).toBe(false)
  })
})
