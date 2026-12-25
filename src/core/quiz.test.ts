import { describe, expect, it } from 'vitest'
import {
  assertQuizAnswer,
  assertQuizQuestion,
  assertQuizQuestions,
  assertQuizStatusTransition,
  activeMsAt,
  gradeQuestion,
  gradeSession,
  isAnswered,
  isQuizSessionEditable,
  isTimeUp,
  MOCK_DURATION_MS,
  MOCK_QUESTION_COUNT,
  nextQuizStatus,
  normalizeCloze,
  pauseClock,
  quizProgress,
  remainingMs,
  resumeClock,
  sampleMockQids,
  startClock,
  touchClock,
  type QuizPackPart,
  type QuizQuestion,
  type QuizSession,
} from './quiz'

const parts: QuizPackPart[] = [
  { partId: 'p1', name: 'Part 1 · 告示与标识', type: 'mc3', count: 2 },
  { partId: 'p2', name: 'Part 2 · 匹配', type: 'set-stem', count: 3 },
  { partId: 'p5', name: 'Part 5 · 完形填空', type: 'cloze', count: 1 },
]

const notice: QuizQuestion = {
  id: 'q001',
  part: 1,
  type: 'mc3',
  kindZh: '告示',
  prompt: '',
  text: 'Join the Chess Club! We meet every Wednesday at 4pm.',
  options: [
    'The club is for experienced players.',
    'The Chess Club meets on Wednesdays.',
    'The Chess Club meetings are in the library.',
  ],
  answer: 1,
  answerText: 'The Chess Club meets on Wednesdays.',
  explain: '原文写「We meet every Wednesday」。',
  vocab: [{ w: 'club', ph: 'klʌb', zh: 'n. 俱乐部' }],
  image: 'chess',
}

const email: QuizQuestion = {
  id: 'q002',
  part: 1,
  type: 'mc3',
  kindZh: '邮件',
  prompt: 'Why was this email sent?',
  text: 'Dear All, The office will be closed next Monday.',
  options: ['To let the staff know.', 'To inform staff about maintenance.', 'To offer home working.'],
  answer: 0,
}

const stem: QuizQuestion = {
  id: 'r2s1',
  part: 2,
  type: 'set-stem',
  kindZh: '匹配',
  prompt: 'For each question, choose the correct text.',
  blocks: [
    { label: 'A', title: 'Green Hill Farm', text: 'Tickets cost £6 for children.' },
    { label: 'B', title: 'Star Lane Library', text: 'It is free, but you must bring a notebook.' },
  ],
}

const matching = (subLabel: string, prompt: string, answer: number): QuizQuestion => ({
  id: `r2s1q${subLabel}`,
  part: 2,
  type: 'mc3',
  kindZh: '匹配',
  setId: 'r2s1',
  subLabel,
  prompt,
  options: ['Text A', 'Text B'],
  answer,
})

const cloze: QuizQuestion = {
  id: 'r5s1',
  part: 5,
  type: 'cloze',
  kindZh: '完形填空',
  prompt: '用合适的词填空（每空只填一个词）',
  text: 'We travelled [[1]] bus. We walked [[2]] two hours. Sam [[3]] enjoy it. [[4]] were lots of birds.',
  gaps: [
    { n: 1, answer: 'by', accept: ['by'] },
    { n: 2, answer: 'for', accept: ['for'] },
    { n: 3, answer: "didn't", accept: ["didn't", 'did not'] },
    { n: 4, answer: 'There', accept: ['there'] },
  ],
  explain: '逐空解析。',
  vocab: [{ w: 'museum', zh: 'n. 博物馆' }],
}

const questions: QuizQuestion[] = [
  notice,
  email,
  stem,
  matching('1', "Children don't have to pay to join it.", 1),
  matching('2', 'You need to buy a ticket for a child.', 0),
  cloze,
]

const byId = new Map(questions.map((question) => [question.id, question]))

function session(overrides: Partial<QuizSession> = {}): QuizSession {
  return {
    sessionId: 'qs_dev_0001_aaaaaa',
    mode: 'practice',
    packId: 'ket-reading-2026',
    packVersion: '2026.12.14.1',
    qids: ['q001', 'q002', 'r2s1q1', 'r2s1q2', 'r5s1'],
    answers: {},
    flags: {},
    skipped: {},
    position: 0,
    status: 'draft',
    startedAt: 0,
    updatedAt: 0,
    activeMs: 0,
    runningSince: 0,
    ...overrides,
  }
}

describe('quiz question contract', () => {
  it('accepts the three in-scope question types', () => {
    for (const question of questions) expect(() => assertQuizQuestion(question)).not.toThrow()
    expect(() => assertQuizQuestions(questions, parts)).not.toThrow()
  })

  it('rejects duplicate ids, unknown setId and part mismatches', () => {
    expect(() => assertQuizQuestions([notice, { ...email, id: 'q001' }], parts)).toThrow(/duplicate question id/)
    expect(() =>
      assertQuizQuestions(questions.map((q) => (q.id === 'r2s1q1' ? { ...q, setId: 'nope' } : q)), parts),
    ).toThrow(/unknown setId/)
    expect(() =>
      assertQuizQuestions(questions.map((q) => (q.id === 'r2s1q1' ? { ...q, part: 1 } : q)), parts),
    ).toThrow(/not in the part/)
    expect(() =>
      assertQuizQuestions(questions, parts.map((p) => (p.partId === 'p1' ? { ...p, count: 3 } : p))),
    ).toThrow(/count mismatch/)
    expect(() => assertQuizQuestions([notice], [])).toThrow(/no part entry/)
  })

  it('rejects a stem without questions and a stem gap without a matching subLabel', () => {
    const withoutChildren = questions.filter((q) => q.setId === undefined)
    expect(() =>
      assertQuizQuestions(
        withoutChildren,
        parts.map((part) => (part.partId === 'p2' ? { ...part, count: 1 } : part)),
      ),
    ).toThrow(/has no questions/)

    const gapped: QuizQuestion = { ...stem, blocks: [{ label: 'A', text: 'Tickets [[1]] and [[3]].' }] }
    expect(() =>
      assertQuizQuestions(
        [gapped, ...questions.filter((q) => q.type === 'mc3' && q.setId)],
        [{ ...parts[1]!, count: 3 }],
      ),
    ).toThrow(/gaps do not match its questions/)
  })

  it('rejects out-of-range answers and empty options; allows question audio q/<id>.mp3 only', () => {
    expect(() => assertQuizQuestion({ ...notice, answer: 3 })).toThrow(/answer is out of range/)
    expect(() => assertQuizQuestion({ ...notice, options: [] })).toThrow(/options must be a non-empty array/)
    expect(() => assertQuizQuestion({ ...notice, audio: 'aud_q001' })).toThrow(/audio must be/)
    expect(() => assertQuizQuestion({ ...notice, audio: 'q/q001.mp3' })).not.toThrow()
    expect(() => assertQuizQuestion({ ...notice, id: 'q:1' })).toThrow(/id is invalid/)
  })

  it('requires cloze gaps to line up with the [[n]] placeholders', () => {
    expect(() => assertQuizQuestion({ ...cloze, gaps: cloze.gaps?.slice(0, 3) })).toThrow(
      /gaps do not match text/,
    )
    expect(() =>
      assertQuizQuestion({
        ...cloze,
        gaps: cloze.gaps?.map((gap) => (gap.n === 1 ? { ...gap, accept: ['on'] } : gap)),
      }),
    ).toThrow(/accept does not cover answer/)
    expect(() => assertQuizQuestion({ ...cloze, text: 'We travelled bus.' })).toThrow(/gaps do not match text/)
  })
})

describe('quiz grading', () => {
  it('scores mc3 by exact option index', () => {
    expect(gradeQuestion(notice, 1)).toMatchObject({ score: 1, total: 1, correct: true, answered: true })
    expect(gradeQuestion(notice, 0)).toMatchObject({
      score: 0,
      correct: false,
      answered: true,
      yourAnswer: 'The club is for experienced players.',
      correctAnswer: 'The Chess Club meets on Wednesdays.',
    })
    expect(gradeQuestion(notice, undefined)).toMatchObject({ score: 0, correct: false, answered: false })
    expect(gradeQuestion(notice, undefined).yourAnswer).toBeUndefined()
  })

  it('normalizes cloze answers before comparing with accept[]', () => {
    expect(normalizeCloze('  DID   Not ')).toBe('did not')
    expect(gradeQuestion(cloze, { 1: ' by ', 2: 'FOR', 3: 'didn’t', 4: 'there' })).toMatchObject({
      score: 4,
      total: 4,
      correct: true,
    })
    expect(gradeQuestion(cloze, { 1: 'by', 2: 'for', 3: 'did not', 4: '' })).toMatchObject({
      score: 3,
      total: 4,
      correct: false,
      answered: true,
    })
    expect(gradeQuestion(cloze, {})).toMatchObject({ score: 0, correct: false, answered: false })
    expect(gradeQuestion(cloze, {}).gaps?.[3]).toEqual({ n: 4, your: '', correct: 'There', ok: false })
  })

  it('validates answers against the question shape', () => {
    expect(() => assertQuizAnswer(notice, 2)).not.toThrow()
    expect(() => assertQuizAnswer(notice, 3)).toThrow(/does not match question: q001/)
    expect(() => assertQuizAnswer(notice, '1')).toThrow(/does not match question/)
    expect(() => assertQuizAnswer(cloze, { 9: 'x' })).toThrow(/does not match question: r5s1/)
    expect(() => assertQuizAnswer(cloze, { 1: 1 })).toThrow(/does not match question/)
    expect(() => assertQuizAnswer(stem, 0)).toThrow(/not answerable: r2s1/)
    expect(isAnswered(0)).toBe(true)
    expect(isAnswered({ 1: '  ' })).toBe(false)
    expect(isAnswered(undefined)).toBe(false)
  })
})

describe('quiz session state machine', () => {
  it('moves draft → submitting → submitted and nowhere else', () => {
    expect(nextQuizStatus('draft')).toBe('submitting')
    expect(nextQuizStatus('submitting')).toBe('submitted')
    expect(nextQuizStatus('submitted')).toBeNull()
    expect(() => assertQuizStatusTransition('draft', 'submitting')).not.toThrow()
    expect(() => assertQuizStatusTransition('submitting', 'submitted')).not.toThrow()
    expect(() => assertQuizStatusTransition('draft', 'submitted')).toThrow(/cannot move from draft to submitted/)
    expect(() => assertQuizStatusTransition('submitted', 'draft')).toThrow(/cannot move from submitted to draft/)
    expect(isQuizSessionEditable('draft')).toBe(true)
    expect(isQuizSessionEditable('submitting')).toBe(false)
    expect(isQuizSessionEditable('submitted')).toBe(false)
  })
})

describe('quiz clock', () => {
  it('accumulates real active time and stops while paused', () => {
    let clock = startClock(1_000)
    clock = touchClock(clock, 4_000)
    clock = touchClock(clock, 6_000)
    expect(clock.activeMs).toBe(5_000)
    expect(activeMsAt(clock, 9_000)).toBe(8_000)

    clock = pauseClock(clock, 10_000)
    expect(clock).toMatchObject({ activeMs: 9_000, pausedAt: 10_000 })
    expect(clock.runningSince).toBeUndefined()
    expect(touchClock(clock, 30_000)).toEqual(clock)
    expect(activeMsAt(clock, 30_000)).toBe(9_000)
  })

  it('keeps the remaining time across a pause and resumes the countdown', () => {
    let clock = startClock(0, 60_000)
    expect(remainingMs(clock, 10_000)).toBe(50_000)
    clock = pauseClock(clock, 10_000)
    expect(remainingMs(clock, 50_000)).toBe(50_000)
    expect(isTimeUp(clock, 999_999)).toBe(false)

    clock = resumeClock(clock, 40_000)
    expect(clock).toMatchObject({ runningSince: 40_000, deadlineAt: 90_000 })
    expect(remainingMs(clock, 45_000)).toBe(45_000)
    expect(isTimeUp(clock, 90_000)).toBe(true)
    expect(remainingMs(clock, 120_000)).toBe(0)
  })

  it('keeps the absolute deadline when reattaching after a reload', () => {
    const clock = touchClock(startClock(0, 60_000), 20_000)
    const reattached = resumeClock(clock, 35_000)
    expect(reattached).toMatchObject({ activeMs: 20_000, runningSince: 35_000, deadlineAt: 60_000 })
    expect(remainingMs(reattached, 35_000)).toBe(25_000)
  })

  it('has no deadline in practice mode and ignores clock rollback', () => {
    const clock = startClock(10_000)
    expect(remainingMs(clock, 0)).toBeUndefined()
    expect(isTimeUp(clock, 0)).toBe(false)
    expect(touchClock(clock, 5_000).activeMs).toBe(0)
  })
})

describe('quiz progress and report', () => {
  it('counts answered, flagged, skipped and unanswered questions', () => {
    const draft = session({
      answers: { q001: 1, r5s1: { 1: 'by' } },
      flags: { q002: true, r2s1q2: true },
      skipped: { r2s1q2: true },
    })
    expect(quizProgress(draft)).toEqual({ total: 5, answered: 2, flagged: 2, skipped: 1, unanswered: 3 })
  })

  it('builds the report with per-part scores and wrong-question snapshots', () => {
    const draft = session({
      answers: {
        q001: 1,
        q002: 1,
        r2s1q1: 1,
        r5s1: { 1: 'by', 2: 'FOR ', 3: 'did not', 4: '' },
      },
      skipped: { r2s1q2: true },
      flags: { q002: true },
      activeMs: 2_000,
      runningSince: 3_000,
    })
    const result = gradeSession({
      session: draft,
      questions: byId,
      partNames: new Map(parts.map((part) => [part.partId, part.name])),
      submittedAt: 5_000,
      opId: 'op_dev_0002_bbbbbb',
    })

    expect(result).toMatchObject({
      score: 5,
      total: 8,
      pct: 63,
      durationMs: 4_000,
      answered: 4,
      unanswered: 1,
      packVersion: '2026.12.14.1',
      submittedAt: 5_000,
      opId: 'op_dev_0002_bbbbbb',
    })
    expect(result.byPart).toEqual([
      { partId: 'p1', name: 'Part 1 · 告示与标识', score: 1, total: 2, pct: 50 },
      { partId: 'p2', name: 'Part 2 · 匹配', score: 1, total: 2, pct: 50 },
      { partId: 'p5', name: 'Part 5 · 完形填空', score: 3, total: 4, pct: 75 },
    ])
    expect(result.wrongs.map((item) => item.qid)).toEqual(['q002', 'r2s1q2', 'r5s1'])
    expect(result.wrongs[0]).toMatchObject({
      no: 2,
      type: 'mc3',
      kindZh: '邮件',
      prompt: 'Why was this email sent?',
      yourAnswer: 'To inform staff about maintenance.',
      correctAnswer: 'To let the staff know.',
      unanswered: false,
      skipped: false,
    })
    expect(result.wrongs[1]).toMatchObject({
      no: 4,
      type: 'mc3',
      prompt: 'You need to buy a ticket for a child.',
      unanswered: true,
      skipped: true,
    })
    expect(result.wrongs[1]?.yourAnswer).toBeUndefined()
    expect(result.wrongs[2]).toMatchObject({ no: 5, type: 'cloze', unanswered: false, explain: '逐空解析。' })
    expect(result.wrongs[2]?.gaps).toEqual([
      { n: 1, your: 'by', correct: 'by', ok: true },
      { n: 2, your: 'FOR ', correct: 'for', ok: true },
      { n: 3, your: 'did not', correct: "didn't", ok: true },
      { n: 4, your: '', correct: 'There', ok: false },
    ])
    expect(result.wrongs[2]?.vocab).toEqual([{ w: 'museum', zh: 'n. 博物馆' }])
  })

  it('keeps the question image in the snapshot and fails loudly on a missing question', () => {
    const result = gradeSession({
      session: session({ qids: ['q001'], answers: { q001: 0 } }),
      questions: byId,
      submittedAt: 1_000,
      opId: 'op_dev_0003_cccccc',
    })
    expect(result.wrongs[0]).toMatchObject({ image: 'chess', text: notice.text })
    expect(() =>
      gradeSession({
        session: session({ qids: ['gone'] }),
        questions: byId,
        submittedAt: 1_000,
        opId: 'op_dev_0004_dddddd',
      }),
    ).toThrow('quiz question not found: gone')
  })
})

describe('mock exam sampling', () => {
  const p1 = Array.from({ length: 9 }, (_, index): QuizQuestion => ({
    ...notice,
    id: `q1${index}`,
  }))
  const bank: QuizQuestion[] = [...p1, stem, matching('1', 'a', 0), matching('2', 'b', 1), cloze]

  /** 固定种子的伪随机，保证用例可复现。 */
  function seeded(seed: number): () => number {
    let state = seed
    return () => {
      state = (state * 1103515245 + 12345) % 2147483648
      return state / 2147483648
    }
  }

  it('takes one question per part first, then fills in part order', () => {
    const qids = sampleMockQids(bank, 6, seeded(7))
    expect(qids).toHaveLength(6)
    expect(new Set(qids).size).toBe(6)
    expect(qids.some((qid) => qid === 'r5s1')).toBe(true)
    expect(qids.some((qid) => qid.startsWith('r2s1q'))).toBe(true)
    expect(qids.some((qid) => qid.startsWith('q1'))).toBe(true)
    // 文本块本身不可作答，永远不进题集
    expect(qids).not.toContain('r2s1')
    // 按 Part 升序：像一份真卷
    const parts = qids.map((qid) => bank.find((question) => question.id === qid)?.part)
    expect(parts).toEqual([...parts].sort((a, b) => (a ?? 0) - (b ?? 0)))
  })

  it('never returns more than the bank has and tolerates an empty bank', () => {
    expect(sampleMockQids(bank, 99, seeded(1))).toHaveLength(bank.length - 1)
    expect(sampleMockQids([stem], 20, seeded(1))).toEqual([])
    expect(sampleMockQids([], 20, seeded(1))).toEqual([])
    expect(sampleMockQids(bank, 0, seeded(1))).toEqual([])
  })

  it('defaults to the registered mock size', () => {
    expect(sampleMockQids(bank, undefined, seeded(3))).toHaveLength(bank.length - 1)
    expect(MOCK_QUESTION_COUNT).toBe(20)
    expect(MOCK_DURATION_MS).toBe(900_000)
  })
})
