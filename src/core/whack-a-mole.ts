/**
 * 打地鼠（whack-a-mole）纯规则与数据契约。
 *
 * 不碰 DOM / IDB / 网络：宿主（Vue 页面）用这里的函数清洗词条、生成题目、校验回传结果；
 * Phaser 游戏本体只负责画面/交互/音效/计时。成绩边界与现有游戏一致：localStorage，不写 IDB/FSRS。
 */

export const WHACK_GAME_ID = 'whack-a-mole'

/** 至少需要 4 个「有英文 + 有音频」的词，才能凑齐 1 个正确 + 3 个干扰地鼠。 */
export const WHACK_MIN_WORDS = 4

/** 每题地鼠数量（= 选项数量：1 正确 + (MOLES-1) 干扰）。 */
export const WHACK_MOLES = 4

/** 一局试题量上限。 */
export const WHACK_ROUND_QUESTIONS = 10

/** 供词上限（避免一次读太多词条）。 */
export const WHACK_MAX_WORDS = 40

export interface WhackWord {
  eid: string
  word: string
  zh: string
  audioUrl: string
}

export interface WhackOption {
  eid: string
  word: string
  correct: boolean
}

export interface WhackQuestion {
  target: WhackWord
  options: WhackOption[]
}

export type WhackResultStatus = 'completed' | 'abandoned'
export type WhackResultReason = 'victory' | 'timeup' | 'exit'

export interface WhackResult {
  gameId: typeof WHACK_GAME_ID
  packId: string
  sessionId: string
  status: WhackResultStatus
  reason?: WhackResultReason
  score: number
  correct: number
  total: number
  durationMs: number
  playedAt: number
}

/**
 * 过滤空词、按英文词去重（地鼠上用英文单词做选项，重复词会让两个地鼠答案相同）、限制词量。
 * 必须有 eid + word + audioUrl（玩法靠播放音频出题，无音频不能进本局）；中文释义缺失时保留空串（仅影响反馈展示）。
 */
export function dedupeWhackWords(words: WhackWord[], max: number = WHACK_MAX_WORDS): WhackWord[] {
  const seen = new Set<string>()
  const out: WhackWord[] = []
  for (const raw of words) {
    const eid = typeof raw?.eid === 'string' ? raw.eid.trim() : ''
    const word = typeof raw?.word === 'string' ? raw.word.trim() : ''
    const audioUrl = typeof raw?.audioUrl === 'string' ? raw.audioUrl.trim() : ''
    if (!eid || !word || !audioUrl) continue
    const key = word.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const zh = typeof raw?.zh === 'string' ? raw.zh.trim() : ''
    out.push({ eid, word, zh, audioUrl })
    if (out.length >= max) break
  }
  return out
}

/**
 * 生成一局题目：从词池挑 count 个目标词，每个目标是「播它的音、点它对应英文地鼠」。
 * 干扰项从其它不同英文词里取，保证选项里英文单词互不相同、且都含正确答案。
 * 词数不足以凑齐 MOLES 个不同选项时返回空数组（宿主据此提示换词库）。
 */
export function buildWhackQuestions(
  words: WhackWord[],
  count: number = WHACK_ROUND_QUESTIONS,
  moles: number = WHACK_MOLES,
  rng: () => number = Math.random,
): WhackQuestion[] {
  const pool = dedupeWhackWords(words)
  const need = Math.max(2, Math.floor(moles))
  if (pool.length < need) return []
  const targets = shuffle(pool, rng).slice(0, Math.max(1, Math.floor(count)))
  return targets.map((target) => {
    const others = pool.filter(
      (w) => w.eid !== target.eid && w.word.toLowerCase() !== target.word.toLowerCase(),
    )
    const distractors = shuffle(others, rng).slice(0, need - 1)
    const options: WhackOption[] = [
      { eid: target.eid, word: target.word, correct: true },
      ...distractors.map((w) => ({ eid: w.eid, word: w.word, correct: false })),
    ]
    return { target, options: shuffle(options, rng) }
  })
}

/** 答对得分：基础 10 分 + 连击加成（连击数封顶 5，最高 +10）。连击按「答对前的连续答对数」计。 */
export function scoreForCorrect(combo: number): number {
  const c = Number.isFinite(combo) && combo > 0 ? Math.floor(combo) : 0
  return 10 + Math.min(c, 5) * 2
}

/** 答题节奏：控制每题限时长短（相对标准的系数），供首页「每局时长」选项。 */
export type WhackPace = 'relaxed' | 'standard' | 'challenge'

const WHACK_PACE_FACTOR: Record<WhackPace, number> = {
  relaxed: 1.35,
  standard: 1,
  challenge: 0.78,
}

/** 每题时间上限（毫秒）：随题目序号线性收紧（5200ms→2600ms），再乘以节奏系数。 */
export function questionTimeLimitMs(
  index: number,
  total: number = WHACK_ROUND_QUESTIONS,
  pace: WhackPace = 'standard',
): number {
  const i = Number.isFinite(index) && index > 0 ? Math.floor(index) : 0
  const n = Number.isFinite(total) && total > 0 ? Math.floor(total) : WHACK_ROUND_QUESTIONS
  const ratio = n > 1 ? Math.min(1, i / (n - 1)) : 1
  const base = 5200 - ratio * (5200 - 2600)
  const factor = WHACK_PACE_FACTOR[pace] ?? 1
  return Math.round(base * factor)
}

/** 校验 iframe 回传的结果：来源会话、结构、数值范围都必须合法，否则丢弃。 */
export function parseWhackResult(
  raw: unknown,
  expected: { packId: string; sessionId: string },
): WhackResult | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.gameId !== WHACK_GAME_ID) return null
  if (r.packId !== expected.packId || r.sessionId !== expected.sessionId) return null
  if (r.status !== 'completed' && r.status !== 'abandoned') return null
  if (typeof r.score !== 'number' || !Number.isFinite(r.score) || r.score < 0) return null
  if (typeof r.playedAt !== 'number' || !Number.isFinite(r.playedAt) || r.playedAt <= 0) return null
  let reason: WhackResultReason | undefined
  if (r.reason !== undefined) {
    if (r.reason !== 'victory' && r.reason !== 'timeup' && r.reason !== 'exit') return null
    reason = r.reason
  }
  const nonNegInt = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0
  const result: WhackResult = {
    gameId: WHACK_GAME_ID,
    packId: r.packId as string,
    sessionId: r.sessionId as string,
    status: r.status,
    score: Math.floor(r.score),
    correct: nonNegInt(r.correct),
    total: nonNegInt(r.total),
    durationMs: nonNegInt(r.durationMs),
    playedAt: r.playedAt,
  }
  if (reason !== undefined) result.reason = reason
  return result
}

/** Fisher-Yates 洗牌（不修改入参）。与 listening-match 一致，独立一份避免跨模块耦合。 */
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = out[i] as T
    out[i] = out[j] as T
    out[j] = tmp
  }
  return out
}

/* ------------------------------------------------------------------------- *
 * 游戏局跟踪：父页面拥有最终结算权
 *
 * 职责边界（重要）：
 * - iframe 只上报「事实事件」：第 qIndex 题结束，结果为 correct 或 timeout，
 *   以及被点中的选项 eid（correct 必填、timeout 不带）。
 * - 父页面校验：事件属于本局、题目真实存在（qIndex 在宿主下发的题目范围内）、
 *   chosenEid 属于该题选项、correct 必须等于该题正确项、序号不重复不跳号、数量齐全，
 *   然后由事件序列复算连击/得分/答对数。
 * - 最终成绩只来自复算，ifriame 上报的 score/correct/total 不参与结算。
 *
 * 残留边界（不做的部分）：
 * - 同源 iframe 若被篡改，仍可伪造完整且自洽的事件序列；本项目是家庭离线 PWA，
 *   不做签名/服务端校验，目标是防程序逻辑错误、重复消息、异常交互造成的虚假成绩，
 *   不防专业攻击者。
 * ------------------------------------------------------------------------- */

export type WhackAnswerOutcome = 'correct' | 'timeout'

export interface WhackAnswerEvent {
  gameId: string
  packId: string
  sessionId: string
  qIndex: number
  outcome: WhackAnswerOutcome
  /** 被点中的选项 eid：correct 必填，timeout 不带。 */
  chosenEid?: string
}

export interface WhackRoundTracker {
  packId: string
  sessionId: string
  total: number
  /** 每题的正确项 eid（来自宿主下发的题目）。 */
  targets: string[]
  /** 每题的合法选项 eid 集合（来自宿主下发的题目）。 */
  optionEids: string[][]
  answers: WhackAnswerOutcome[]
  invalid: boolean
  settled: boolean
}

export type WhackAnswerRejection =
  | 'bad-shape'
  | 'stale'
  | 'out-of-range'
  | 'gap'
  | 'duplicate'
  | 'not-an-option'
  | 'wrong-choice'
  | 'settled'
  | 'invalid'

export interface WhackAnswerRecordResult {
  tracker: WhackRoundTracker
  accepted: boolean
  reason?: WhackAnswerRejection
}

/** 用宿主本轮真实下发的题目创建跟踪器（题目内容即校验依据）。 */
export function createWhackRoundTracker(
  packId: string,
  sessionId: string,
  questions: readonly WhackQuestion[],
): WhackRoundTracker {
  return {
    packId,
    sessionId,
    total: questions.length,
    targets: questions.map((q) => q.target.eid),
    optionEids: questions.map((q) => q.options.map((o) => o.eid)),
    answers: [],
    invalid: false,
    settled: false,
  }
}

/**
 * 记录一条答题事件（纯函数，返回新 tracker）。
 *
 * 拒收规则：
 * - 本局已结算 / 已非法 → 拒绝；
 * - gameId / packId / sessionId 不匹配 → 视为过期消息，忽略且不污染本局；
 * - qIndex 非整数、越界（>= 下发题目数）→ 本局非法；
 * - 跳号（> 已记录数）→ 本局非法；重复序号（< 已记录数）→ 幂等忽略；
 * - outcome=correct 且 chosenEid 不在该题选项内 / 不等于正确项 → 本局非法；
 * - outcome=timeout 却带 chosenEid → 本局非法。
 */
export function recordWhackAnswer(
  tracker: WhackRoundTracker,
  raw: unknown,
): WhackAnswerRecordResult {
  if (tracker.settled) return { tracker, accepted: false, reason: 'settled' }
  if (tracker.invalid) return { tracker, accepted: false, reason: 'invalid' }
  if (!raw || typeof raw !== 'object') return { tracker, accepted: false, reason: 'bad-shape' }
  const r = raw as Record<string, unknown>
  if (r.gameId !== WHACK_GAME_ID) return { tracker, accepted: false, reason: 'stale' }
  if (r.packId !== tracker.packId || r.sessionId !== tracker.sessionId) {
    return { tracker, accepted: false, reason: 'stale' }
  }
  if (r.outcome !== 'correct' && r.outcome !== 'timeout') {
    return { tracker, accepted: false, reason: 'bad-shape' }
  }
  if (typeof r.qIndex !== 'number' || !Number.isFinite(r.qIndex) || r.qIndex < 0 || r.qIndex % 1 !== 0) {
    return { tracker, accepted: false, reason: 'bad-shape' }
  }
  const qIndex = r.qIndex
  if (qIndex >= tracker.total) {
    return { tracker: { ...tracker, invalid: true }, accepted: false, reason: 'out-of-range' }
  }
  const chosenEid = typeof r.chosenEid === 'string' ? r.chosenEid : ''
  if (r.outcome === 'correct') {
    // 必须点中「本题真实存在且正确」的选项，否则本局非法
    if (!chosenEid || !tracker.optionEids[qIndex]?.includes(chosenEid)) {
      return { tracker: { ...tracker, invalid: true }, accepted: false, reason: 'not-an-option' }
    }
    if (chosenEid !== tracker.targets[qIndex]) {
      return { tracker: { ...tracker, invalid: true }, accepted: false, reason: 'wrong-choice' }
    }
  } else if (chosenEid) {
    // 超时不应该是「点中了某个选项」
    return { tracker: { ...tracker, invalid: true }, accepted: false, reason: 'bad-shape' }
  }
  if (qIndex < tracker.answers.length) {
    return { tracker, accepted: false, reason: 'duplicate' }
  }
  if (qIndex > tracker.answers.length) {
    return { tracker: { ...tracker, invalid: true }, accepted: false, reason: 'gap' }
  }
  return {
    tracker: { ...tracker, answers: [...tracker.answers, r.outcome] },
    accepted: true,
  }
}

export interface WhackSettleMeta {
  status: WhackResultStatus
  reason?: WhackResultReason
  durationMs?: number
  playedAt: number
}

/**
 * 结算一局：只有「completed + 事件齐全 + 本局未非法 + 未结算过」才产出成绩。
 * 分数/答对数完全由事件复算，不采信 iframe 上报的数字；成功后置 settled 保证一次性。
 */
export function settleWhackRound(
  tracker: WhackRoundTracker,
  meta: WhackSettleMeta,
): WhackResult | null {
  if (tracker.settled || tracker.invalid) return null
  if (!meta || meta.status !== 'completed') return null
  if (tracker.total <= 0 || tracker.answers.length !== tracker.total) return null
  if (typeof meta.playedAt !== 'number' || !Number.isFinite(meta.playedAt) || meta.playedAt <= 0) return null

  let score = 0
  let combo = 0
  let correct = 0
  for (const outcome of tracker.answers) {
    if (outcome === 'correct') {
      score += scoreForCorrect(combo)
      combo += 1
      correct += 1
    } else {
      combo = 0
    }
  }
  const durationMs =
    typeof meta.durationMs === 'number' && Number.isFinite(meta.durationMs) && meta.durationMs >= 0
      ? Math.floor(meta.durationMs)
      : 0
  const reason: WhackResultReason = meta.reason === 'timeup' ? 'timeup' : 'victory'
  tracker.settled = true
  return {
    gameId: WHACK_GAME_ID,
    packId: tracker.packId,
    sessionId: tracker.sessionId,
    status: 'completed',
    reason,
    score,
    correct,
    total: tracker.total,
    durationMs,
    playedAt: meta.playedAt,
  }
}
