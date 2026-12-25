/**
 * 真题纯逻辑：题目契约、判分、会话状态机与计时。
 *
 * core 约束：只依赖 kernel，不碰 DOM / IDB / 网络。服务层与页面只消费这里的口径，
 * 不自己判分、不自己算剩余时间。
 */

export type QuizQuestionType = 'mc3' | 'set-stem' | 'cloze'

export interface QuizVocab {
  w: string
  ph?: string
  zh?: string
  tip?: string
}

export interface QuizBlock {
  label?: string
  title?: string
  text: string
}

export interface QuizGap {
  n: number
  answer: string
  accept: string[]
}

/** 题目对象：与题库包内 `questions[]` 同构（docs/spec/02 §10.2），这里不增删字段。 */
export interface QuizQuestion {
  id: string
  part: number
  type: QuizQuestionType
  kind?: string
  kindZh?: string
  sub?: string
  context?: string
  prompt?: string
  text?: string
  options?: string[]
  answer?: number
  answerText?: string
  explain?: string
  vocab?: QuizVocab[]
  image?: string
  audio?: string
  answerVerified?: boolean
  src?: string
  sourceUrl?: string
  blocks?: QuizBlock[]
  setId?: string
  subLabel?: string
  gaps?: QuizGap[]
}

export interface QuizPackPart {
  partId: string
  name: string
  type: QuizQuestionType
  count: number
}

/** 作答：mc3 是选项下标；cloze 是「空号 → 文本」。 */
export type QuizAnswer = number | Record<string, string>

const QID = /^[A-Za-z0-9_-]{1,40}$/
const PART_ID = /^p[1-9]\d*$/
const GAP_PLACEHOLDER = /\[\[(\d+)\]\]/g
const QUESTION_TYPES: readonly string[] = ['mc3', 'set-stem', 'cloze']

function fail(message: string): never {
  throw new Error(`quiz contract: ${message}`)
}

function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} must be object`)
  return value as Record<string, unknown>
}

function string(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value) fail(`${label} must be non-empty string`)
  return value
}

function optionalString(value: unknown, label: string): void {
  if (value !== undefined && typeof value !== 'string') fail(`${label} must be string`)
}

function number(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${label} must be a finite number`)
  return value
}

function gapNumbers(text: string): string[] {
  return [...text.matchAll(GAP_PLACEHOLDER)].map((match) => match[1] as string)
}

/**
 * 完形判分规范化（docs/spec/02 §10.4）：去首尾空白、连续空白压成一个、英文大小写不敏感。
 * 弯引号折成 ASCII 单引号：内容侧已统一为 ASCII（D-176 第 6 条），iPad 输入法默认会打出弯引号。
 */
export function normalizeCloze(value: string): string {
  return value
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function isGapAccepted(value: string, gap: QuizGap): boolean {
  const normalized = normalizeCloze(value)
  return normalized.length > 0 && gap.accept.some((candidate) => normalizeCloze(candidate) === normalized)
}

export function isAnswerable(question: QuizQuestion): boolean {
  return question.type !== 'set-stem'
}

export function partIdOf(question: Pick<QuizQuestion, 'part'>): string {
  return `p${question.part}`
}

export function assertQuizQuestion(value: unknown, label = 'question'): asserts value is QuizQuestion {
  const question = object(value, label)
  if (!QID.test(string(question.id, `${label}.id`))) fail(`${label}.id is invalid`)
  const part = number(question.part, `${label}.part`)
  if (!Number.isInteger(part) || part < 1) fail(`${label}.part must be a positive integer`)
  const type = question.type
  if (typeof type !== 'string' || !QUESTION_TYPES.includes(type)) fail(`${label}.type is unknown`)

  for (const field of [
    'kind',
    'kindZh',
    'sub',
    'context',
    'prompt',
    'text',
    'explain',
    'image',
    'src',
    'sourceUrl',
  ]) {
    optionalString(question[field], `${label}.${field}`)
  }
  // D-273：题目朗读音频（`q/<id>.mp3`，音频根下相对路径）；旧的 `aud_*` 听力字段仍拒绝。
  if (
    question.audio !== undefined &&
    question.audio !== '' &&
    !/^q\/[A-Za-z0-9_-]+\.mp3$/.test(String(question.audio))
  ) {
    fail(`${label}.audio must be q/<id>.mp3`)
  }
  if (question.answerVerified !== undefined && typeof question.answerVerified !== 'boolean') {
    fail(`${label}.answerVerified must be boolean`)
  }
  if (question.vocab !== undefined) {
    if (!Array.isArray(question.vocab)) fail(`${label}.vocab must be array`)
    question.vocab.forEach((raw, index) => {
      const vocab = object(raw, `${label}.vocab[${index}]`)
      string(vocab.w, `${label}.vocab[${index}].w`)
      for (const field of ['ph', 'zh', 'tip']) {
        optionalString(vocab[field], `${label}.vocab[${index}].${field}`)
      }
    })
  }

  if (type === 'mc3') {
    const options = question.options
    if (!Array.isArray(options) || options.length === 0) fail(`${label}.options must be a non-empty array`)
    options.forEach((option, index) => string(option, `${label}.options[${index}]`))
    const answer = number(question.answer, `${label}.answer`)
    if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) {
      fail(`${label}.answer is out of range`)
    }
    optionalString(question.answerText, `${label}.answerText`)
    if (question.setId !== undefined) {
      string(question.setId, `${label}.setId`)
      string(question.subLabel, `${label}.subLabel`)
      string(question.prompt, `${label}.prompt`)
    } else {
      string(question.text, `${label}.text`)
    }
    return
  }

  if (type === 'set-stem') {
    const blocks = question.blocks
    if (!Array.isArray(blocks) || blocks.length === 0) fail(`${label}.blocks must be a non-empty array`)
    blocks.forEach((raw, index) => {
      const block = object(raw, `${label}.blocks[${index}]`)
      string(block.text, `${label}.blocks[${index}].text`)
      optionalString(block.label, `${label}.blocks[${index}].label`)
      optionalString(block.title, `${label}.blocks[${index}].title`)
    })
    return
  }

  const text = string(question.text, `${label}.text`)
  const gaps = question.gaps
  if (!Array.isArray(gaps) || gaps.length === 0) fail(`${label}.gaps must be a non-empty array`)
  const seen = new Set<string>()
  gaps.forEach((raw, index) => {
    const gap = object(raw, `${label}.gaps[${index}]`)
    const n = number(gap.n, `${label}.gaps[${index}].n`)
    if (!Number.isInteger(n) || n < 1) fail(`${label}.gaps[${index}].n must be a positive integer`)
    if (seen.has(String(n))) fail(`${label}.gaps has duplicate n: ${n}`)
    seen.add(String(n))
    const answer = string(gap.answer, `${label}.gaps[${index}].answer`)
    const accept = gap.accept
    if (!Array.isArray(accept) || accept.length === 0) {
      fail(`${label}.gaps[${index}].accept must be a non-empty array`)
    }
    accept.forEach((candidate, acceptIndex) =>
      string(candidate, `${label}.gaps[${index}].accept[${acceptIndex}]`),
    )
    if (!accept.some((candidate) => normalizeCloze(String(candidate)) === normalizeCloze(answer))) {
      fail(`${label}.gaps[${index}].accept does not cover answer`)
    }
  })
  const placeholders = gapNumbers(text)
  if (new Set(placeholders).size !== placeholders.length) fail(`${label}.text has duplicate gaps`)
  if (placeholders.length !== seen.size || placeholders.some((n) => !seen.has(n))) {
    fail(`${label}.gaps do not match text`)
  }
}

/** 题目之间与 Part 的一致性：qid 唯一、setId 可解析、文本块空位与小题对应、Part 计数吻合。 */
export function assertQuizQuestions(
  questions: readonly QuizQuestion[],
  parts: readonly QuizPackPart[],
): void {
  const partIds = new Set<string>()
  for (const part of parts) {
    if (!PART_ID.test(part.partId)) fail(`invalid partId: ${part.partId}`)
    if (partIds.has(part.partId)) fail(`duplicate partId: ${part.partId}`)
    partIds.add(part.partId)
    string(part.name, `part ${part.partId} name`)
    if (!QUESTION_TYPES.includes(part.type)) fail(`part ${part.partId} type is unknown`)
    if (!Number.isInteger(part.count) || part.count < 1) fail(`part ${part.partId} count is invalid`)
  }

  const ids = new Set<string>()
  for (const question of questions) {
    if (ids.has(question.id)) fail(`duplicate question id: ${question.id}`)
    ids.add(question.id)
    if (!partIds.has(partIdOf(question))) fail(`question ${question.id} has no part entry`)
  }

  const stems = new Map(
    questions.filter((question) => question.type === 'set-stem').map((question) => [question.id, question]),
  )
  const children = new Map<string, QuizQuestion[]>()
  for (const question of questions) {
    if (question.type !== 'mc3' || question.setId === undefined) continue
    const stem = stems.get(question.setId)
    if (!stem) fail(`question ${question.id} references unknown setId: ${question.setId}`)
    if (stem.part !== question.part) fail(`question ${question.id} is not in the part of ${stem.id}`)
    const list = children.get(question.setId) ?? []
    list.push(question)
    children.set(question.setId, list)
  }

  for (const [id, stem] of stems) {
    const list = children.get(id) ?? []
    if (list.length === 0) fail(`set-stem ${id} has no questions`)
    const placeholders = new Set((stem.blocks ?? []).flatMap((block) => gapNumbers(block.text)))
    if (placeholders.size === 0) continue
    const labels = new Set(list.map((question) => question.subLabel))
    if (placeholders.size !== labels.size || [...placeholders].some((label) => !labels.has(label))) {
      fail(`set-stem ${id} gaps do not match its questions`)
    }
  }

  for (const part of parts) {
    const count = questions.filter((question) => partIdOf(question) === part.partId).length
    if (count !== part.count) fail(`part ${part.partId} count mismatch`)
  }
}

export function assertQuizAnswer(question: QuizQuestion, answer: unknown): asserts answer is QuizAnswer {
  const mismatch = `quiz answer does not match question: ${question.id}`
  if (question.type === 'mc3') {
    const options = question.options ?? []
    if (
      typeof answer !== 'number' ||
      !Number.isInteger(answer) ||
      answer < 0 ||
      answer >= options.length
    ) {
      throw new Error(mismatch)
    }
    return
  }
  if (question.type === 'cloze') {
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) throw new Error(mismatch)
    const gaps = new Set((question.gaps ?? []).map((gap) => String(gap.n)))
    for (const [key, value] of Object.entries(answer)) {
      if (!gaps.has(key) || typeof value !== 'string') throw new Error(mismatch)
    }
    return
  }
  throw new Error(`quiz question is not answerable: ${question.id}`)
}

export function isAnswered(answer: QuizAnswer | undefined): boolean {
  if (answer === undefined) return false
  if (typeof answer === 'number') return Number.isInteger(answer)
  return Object.values(answer).some((value) => value.trim().length > 0)
}

export interface GradedGap {
  n: number
  your: string
  correct: string
  ok: boolean
}

export interface GradedQuestion {
  qid: string
  partId: string
  type: 'mc3' | 'cloze'
  /** 得分点数：mc3 每题 1 点；完形每空 1 点。 */
  score: number
  total: number
  correct: boolean
  answered: boolean
  yourAnswer?: string
  correctAnswer?: string
  gaps?: GradedGap[]
}

export function gradeQuestion(question: QuizQuestion, answer: QuizAnswer | undefined): GradedQuestion {
  const base = { qid: question.id, partId: partIdOf(question) }
  if (question.type === 'mc3') {
    const options = question.options ?? []
    const correctIndex = question.answer as number
    const answered =
      typeof answer === 'number' && Number.isInteger(answer) && answer >= 0 && answer < options.length
    const correct = answered && answer === correctIndex
    return {
      ...base,
      type: 'mc3',
      score: correct ? 1 : 0,
      total: 1,
      correct,
      answered,
      ...(answered ? { yourAnswer: options[answer as number] } : {}),
      correctAnswer: options[correctIndex] ?? question.answerText ?? '',
    }
  }
  if (question.type === 'cloze') {
    const values = (answer && typeof answer === 'object' ? answer : {}) as Record<string, string>
    const gaps = (question.gaps ?? []).map((gap) => {
      const raw = values[String(gap.n)]
      const your = typeof raw === 'string' ? raw : ''
      return { n: gap.n, your, correct: gap.answer, ok: isGapAccepted(your, gap) }
    })
    const score = gaps.filter((gap) => gap.ok).length
    return {
      ...base,
      type: 'cloze',
      score,
      total: gaps.length,
      correct: gaps.length > 0 && score === gaps.length,
      answered: gaps.some((gap) => gap.your.trim().length > 0),
      gaps,
    }
  }
  throw new Error(`quiz question is not answerable: ${question.id}`)
}

/* ============================================================
   会话：状态机、计时、进度
   ============================================================ */

export type QuizMode = 'practice' | 'mock'
export type QuizSessionStatus = 'draft' | 'submitting' | 'submitted'

export interface QuizSession {
  sessionId: string
  mode: QuizMode
  packId: string
  /** 会话创建时的题库版本：题包更新后旧会话继续旧版本（docs/spec/02 §7）。 */
  packVersion: string
  partId?: string
  qids: string[]
  answers: Record<string, QuizAnswer>
  flags: Record<string, true>
  skipped: Record<string, true>
  position: number
  status: QuizSessionStatus
  startedAt: number
  updatedAt: number
  /** 累计活跃时间（已含到 `runningSince` 为止）。 */
  activeMs: number
  /** 当前活跃段起点；暂停时不存在。 */
  runningSince?: number
  pausedAt?: number
  /** 模拟考截止的绝对时间；暂停期间保持暂停瞬间的值。 */
  deadlineAt?: number
  submittedAt?: number
}

const NEXT_STATUS: Record<QuizSessionStatus, QuizSessionStatus | null> = {
  draft: 'submitting',
  submitting: 'submitted',
  submitted: null,
}

export function nextQuizStatus(status: QuizSessionStatus): QuizSessionStatus | null {
  return NEXT_STATUS[status]
}

export function assertQuizStatusTransition(from: QuizSessionStatus, to: QuizSessionStatus): void {
  if (nextQuizStatus(from) !== to) throw new Error(`quiz session cannot move from ${from} to ${to}`)
}

export function isQuizSessionEditable(status: QuizSessionStatus): boolean {
  return status === 'draft'
}

export interface QuizClock {
  activeMs: number
  runningSince?: number
  pausedAt?: number
  deadlineAt?: number
}

export function startClock(now: number, durationMs?: number): QuizClock {
  return {
    activeMs: 0,
    runningSince: now,
    ...(durationMs !== undefined ? { deadlineAt: now + durationMs } : {}),
  }
}

/** 有活跃行为：把上一段折进 activeMs。暂停中不计时。 */
export function touchClock(clock: QuizClock, now: number): QuizClock {
  if (clock.runningSince === undefined) return clock
  return { ...clock, activeMs: clock.activeMs + Math.max(0, now - clock.runningSince), runningSince: now }
}

export function pauseClock(clock: QuizClock, now: number): QuizClock {
  if (clock.runningSince === undefined) return clock
  return { ...touchClock(clock, now), runningSince: undefined, pausedAt: now }
}

/**
 * 重新挂载页面。暂停后恢复：剩余时间不变；刷新/重进（此前在跑）：截止时间按绝对时间算，
 * 关闭期间的空档不计入活跃时间。
 */
export function resumeClock(clock: QuizClock, now: number): QuizClock {
  if (clock.runningSince !== undefined) return { ...clock, runningSince: now }
  const remaining =
    clock.pausedAt !== undefined && clock.deadlineAt !== undefined
      ? Math.max(0, clock.deadlineAt - clock.pausedAt)
      : undefined
  return {
    ...clock,
    runningSince: now,
    pausedAt: undefined,
    ...(remaining !== undefined ? { deadlineAt: now + remaining } : {}),
  }
}

export function activeMsAt(clock: QuizClock, now: number): number {
  if (clock.runningSince === undefined) return clock.activeMs
  return clock.activeMs + Math.max(0, now - clock.runningSince)
}

/** 剩余时间；无倒计时（练习）返回 undefined。 */
export function remainingMs(clock: QuizClock, now: number): number | undefined {
  if (clock.deadlineAt === undefined) return undefined
  const at = clock.runningSince === undefined && clock.pausedAt !== undefined ? clock.pausedAt : now
  return Math.max(0, clock.deadlineAt - at)
}

export function isTimeUp(clock: QuizClock, now: number): boolean {
  const remaining = remainingMs(clock, now)
  return remaining !== undefined && remaining <= 0
}

export interface QuizProgress {
  total: number
  answered: number
  flagged: number
  skipped: number
  unanswered: number
}

export function quizProgress(
  session: Pick<QuizSession, 'qids' | 'answers' | 'flags' | 'skipped'>,
): QuizProgress {
  let answered = 0
  let flagged = 0
  let skipped = 0
  for (const qid of session.qids) {
    if (isAnswered(session.answers[qid])) answered += 1
    if (session.flags[qid]) flagged += 1
    if (session.skipped[qid]) skipped += 1
  }
  return {
    total: session.qids.length,
    answered,
    flagged,
    skipped,
    unanswered: session.qids.length - answered,
  }
}

/* ============================================================
   模拟考：题量、时长与抽题（T-152）
   ============================================================ */

/** 模拟考题量与时长（原型 2026-12-14 口径：20 题 · 15 分钟）。 */
export const MOCK_QUESTION_COUNT = 20
export const MOCK_DURATION_MS = 15 * 60 * 1000

function shuffleInPlace<T>(list: T[], random: () => number): void {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(random() * (i + 1)))
    const swapped = list[i] as T
    list[i] = list[j] as T
    list[j] = swapped
  }
}

/**
 * D-292：把同一篇短文（setId）的多空子题当成一个整体打乱，组内保持原顺序。
 * 不这样做时练习会把同一篇的 6 个空散到整卷，学生每空都要重新读一遍全文且看不到前几空填了什么。
 */
export function shuffleQidsKeepingSets(
  qids: readonly string[],
  byId: ReadonlyMap<string, QuizQuestion>,
  random: () => number = Math.random,
): string[] {
  const groups: string[][] = []
  const index = new Map<string, number>()
  for (const qid of qids) {
    const setId = byId.get(qid)?.setId
    if (setId !== undefined) {
      const at = index.get(setId)
      if (at !== undefined) {
        groups[at]?.push(qid)
        continue
      }
      index.set(setId, groups.length)
    }
    groups.push([qid])
  }
  shuffleInPlace(groups, random)
  return groups.flat()
}

/**
 * 抽模拟考题：每个 Part 先各抽 1 题，再按 Part 顺序轮流补到 `count` 题，
 * Part 内随机；返回按 Part 升序排列（像一份真卷：Part 1 → Part 5）。
 *
 * 轮流抽而不是整包随机：整包随机时 211 道可作答题里 192 道是 Part 1，
 * 匹配 / 长文 / 完形几乎抽不到，成绩报告的「各题型得分」会失去意义。
 * 抽到的题集随会话落盘（`quizSessions.qids`），续考不会重抽。
 */
export function sampleMockQids(
  questions: readonly QuizQuestion[],
  count: number = MOCK_QUESTION_COUNT,
  random: () => number = Math.random,
): string[] {
  const target = Math.max(0, Math.trunc(count))
  // D-292：同一篇短文（setId）的多空子题成组抽，整组进卷、组内保序；否则只抽到半篇、空号上下文对不上。
  type Unit = { ids: string[]; part: number }
  const units: Unit[] = []
  const bySet = new Map<string, Unit>()
  for (const question of questions) {
    if (!isAnswerable(question)) continue
    if (question.setId) {
      const existing = bySet.get(question.setId)
      if (existing) existing.ids.push(question.id)
      else {
        const unit: Unit = { ids: [question.id], part: question.part }
        bySet.set(question.setId, unit)
        units.push(unit)
      }
    } else {
      units.push({ ids: [question.id], part: question.part })
    }
  }
  const byPart = new Map<number, Unit[]>()
  for (const unit of units) {
    const list = byPart.get(unit.part) ?? []
    list.push(unit)
    byPart.set(unit.part, list)
  }
  const parts = [...byPart.keys()].sort((a, b) => a - b)
  const lists = parts.map((part) => {
    const list = byPart.get(part) as Unit[]
    shuffleInPlace(list, random)
    return list
  })

  const picked = lists.map(() => [] as string[])
  let taken = 0
  for (let round = 0; taken < target; round += 1) {
    let progressed = false
    for (let index = 0; index < lists.length && taken < target; index += 1) {
      const unit = lists[index]?.[round]
      if (unit === undefined) continue
      if (taken + unit.ids.length > target) continue
      picked[index]?.push(...unit.ids)
      taken += unit.ids.length
      progressed = true
    }
    if (!progressed) break
  }
  return picked.flat()
}

/** D-274：练习开局打乱题目顺序（每次进入都不同，避免背题序）；模拟考用 sampleMockQids 另行抽题。 */
export function shuffleQids(qids: readonly string[], random: () => number = Math.random): string[] {
  const list = [...qids]
  shuffleInPlace(list, random)
  return list
}

/* ============================================================
   成绩报告与错题快照
   ============================================================ */

export interface QuizWrongItem {
  qid: string
  partId: string
  /** 会话内题号（从 1 起）。 */
  no: number
  type: 'mc3' | 'cloze'
  kindZh: string
  prompt: string
  text: string
  image?: string
  options?: string[]
  yourAnswer?: string
  correctAnswer?: string
  gaps?: GradedGap[]
  unanswered: boolean
  skipped: boolean
  explain: string
  vocab: QuizVocab[]
}

export interface QuizPartScore {
  partId: string
  name: string
  score: number
  total: number
  /** 0..100 的整数百分比。 */
  pct: number
}

export interface QuizResult {
  sessionId: string
  mode: QuizMode
  packId: string
  packVersion: string
  partId?: string
  score: number
  total: number
  pct: number
  durationMs: number
  answered: number
  unanswered: number
  byPart: QuizPartScore[]
  wrongs: QuizWrongItem[]
  /** 本次标记过的题 id（「只练标记题」重练用，D-270）；旧成绩可能没有。 */
  flagged?: string[]
  submittedAt: number
  opId: string
}

export interface GradeSessionInput {
  session: QuizSession
  questions: ReadonlyMap<string, QuizQuestion>
  partNames?: ReadonlyMap<string, string>
  submittedAt: number
  opId: string
}

function percent(score: number, total: number): number {
  return total > 0 ? Math.round((score / total) * 100) : 0
}

function toWrongItem(
  question: QuizQuestion,
  graded: GradedQuestion,
  no: number,
  session: QuizSession,
): QuizWrongItem {
  return {
    qid: question.id,
    partId: graded.partId,
    no,
    type: graded.type,
    kindZh: question.kindZh ?? '',
    prompt: question.prompt ?? '',
    text: question.text ?? '',
    ...(question.image ? { image: question.image } : {}),
    ...(graded.type === 'mc3'
      ? {
          options: [...(question.options ?? [])],
          ...(graded.yourAnswer !== undefined ? { yourAnswer: graded.yourAnswer } : {}),
          correctAnswer: graded.correctAnswer ?? '',
        }
      : { gaps: graded.gaps ?? [] }),
    unanswered: !graded.answered,
    skipped: session.skipped[question.id] === true,
    explain: question.explain ?? '',
    vocab: (question.vocab ?? []).map((item) => ({ ...item })),
  }
}

/** 提交判分：未答按错处理并标注；标记不影响得分（docs/spec/02 §10.4）。 */
export function gradeSession(input: GradeSessionInput): QuizResult {
  const { session, questions, submittedAt } = input
  const byPart = new Map<string, QuizPartScore>()
  const wrongs: QuizWrongItem[] = []
  let score = 0
  let total = 0
  let answered = 0

  session.qids.forEach((qid, index) => {
    const question = questions.get(qid)
    if (!question) throw new Error(`quiz question not found: ${qid}`)
    const graded = gradeQuestion(question, session.answers[qid])
    score += graded.score
    total += graded.total
    if (graded.answered) answered += 1

    const part = byPart.get(graded.partId) ?? {
      partId: graded.partId,
      name: input.partNames?.get(graded.partId) ?? graded.partId,
      score: 0,
      total: 0,
      pct: 0,
    }
    part.score += graded.score
    part.total += graded.total
    byPart.set(graded.partId, part)

    if (!graded.correct) wrongs.push(toWrongItem(question, graded, index + 1, session))
  })

  return {
    sessionId: session.sessionId,
    mode: session.mode,
    packId: session.packId,
    packVersion: session.packVersion,
    ...(session.partId ? { partId: session.partId } : {}),
    score,
    total,
    pct: percent(score, total),
    durationMs: activeMsAt(session, submittedAt),
    answered,
    unanswered: session.qids.length - answered,
    byPart: [...byPart.values()].map((part) => ({ ...part, pct: percent(part.score, part.total) })),
    wrongs,
    flagged: session.qids.filter((qid) => session.flags[qid] === true),
    submittedAt,
    opId: input.opId,
  }
}
