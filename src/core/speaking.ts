/**
 * 口语会话与评分汇总（纯函数；docs/spec/03 §10.3 / §10.4）
 *
 * 不碰 DOM / IDB / 网络：会话结构、答案校验、评分汇总与降级原因映射都在这里。
 * **原始录音永不进入这些结构**（§5：只在结果页内存保留 Blob URL，离开即吊销）。
 */
import type { SpeakingScene } from './pack'

/** 回答方式：语音（讯飞评测）/ 文字（麦克风拒绝或离线时的替代）/ 跳过。 */
export type SpeakingAnswerKind = 'speech' | 'text' | 'skip'

/**
 * 降级原因（docs/spec/03 §7 / §10.4）：录音或评测环节没走通时记录，**不阻断任务**。
 * 录音侧：麦克风拒绝 / 不可用 / 没录到声音 / 解码失败；
 * 评测侧：没配密钥 / 离线 / 服务不可用（含讯飞错误码）/ 句子超官方限制；
 * 播放侧：离线 TTS 失败（文本可读，允许跳过）。
 */
export type SpeakingDegradeReason =
  | 'mic-denied'
  | 'mic-unavailable'
  | 'recording-empty'
  | 'recording-decode'
  | 'ise-no-key'
  | 'ise-offline'
  | 'ise-unavailable'
  | 'ise-invalid-text'
  | 'tts-unavailable'

/** 未评分原因：文字回答与主动跳过按规则不评分，其余是降级。 */
export type SpeakingUnscoredReason = 'text' | 'skip' | SpeakingDegradeReason

export interface SpeakingWeakWord {
  word: string
  score: number
}

/** 一轮的回答摘要（长期只保留评分汇总，不保留音频，§5）。 */
export interface SpeakingTurnAnswer {
  turnId: string
  kind: SpeakingAnswerKind
  /** 文字回答的内容（`kind = 'text'`）。语音不存转写文本。 */
  text?: string
  /** 是否评到分：只有 `kind = 'speech'` 且讯飞成功才为 true。 */
  scored: boolean
  /** 0..100；`scored = true` 时必填。 */
  score?: number
  /** 问题位置：得分低于阈值的词（§3 第 6 条）。 */
  weakWords?: SpeakingWeakWord[]
  /** 未评分原因；`scored = true` 时不存在。 */
  reason?: SpeakingUnscoredReason
  at: number
}

export type SpeakingSessionStatus = 'active' | 'completed'

export interface SpeakingSession {
  sessionId: string
  packId: string
  /** 会话创建时的包版本：包更新后旧会话继续旧版本（与真题同口径）。 */
  packVersion: string
  sceneId: string
  /** 预设轮次 id，按场景顺序；全部走完即完成（不要求满分）。 */
  turnIds: string[]
  answers: SpeakingTurnAnswer[]
  /** 下一轮要答的下标；等于 `turnIds.length` 表示全部走完。 */
  turnIndex: number
  status: SpeakingSessionStatus
  startedAt: number
  updatedAt: number
  completedAt?: number
}

export interface SpeakingRound {
  turnId: string
  prompt: string
  sample: string
  tip: string
  tipErr: string | null
  kind: SpeakingAnswerKind
  scored: boolean
  score?: number
  text?: string
  weakWords?: SpeakingWeakWord[]
  reason?: SpeakingUnscoredReason
}

export interface SpeakingResult {
  sessionId: string
  packId: string
  packVersion: string
  sceneId: string
  topic: string
  mode: 'part1' | 'part2'
  total: number
  scoredCount: number
  /** 已评分轮次的平均分（0..100，四舍五入）；一轮都没评到分时为 null（明示未评分）。 */
  score: number | null
  rounds: SpeakingRound[]
  /** 未评分的轮次 id。 */
  unscored: string[]
  completedAt: number
  opId: string
}

/** 问题位置阈值：低于该分的词进 `weakWords`（与朗读关「问题词」同口径）。 */
export const WEAK_WORD_SCORE = 60

const NEXT_STATUS: Record<SpeakingSessionStatus, SpeakingSessionStatus | null> = {
  active: 'completed',
  completed: null,
}

export function nextSpeakingStatus(from: SpeakingSessionStatus): SpeakingSessionStatus | null {
  return NEXT_STATUS[from]
}

export function assertSpeakingStatusTransition(
  from: SpeakingSessionStatus,
  to: SpeakingSessionStatus,
): void {
  if (nextSpeakingStatus(from) !== to) {
    throw new Error(`speaking session cannot move from ${from} to ${to}`)
  }
}

export function isSpeakingSessionEditable(status: SpeakingSessionStatus): boolean {
  return status === 'active'
}

/** 会话 id = `sp_` + opId 去 `op_` 前缀（与真题 `qs_` 同口径；固定 opId 即固定会话）。 */
export function speakingSessionId(opId: string): string {
  return `sp_${opId.replace(/^op_/, '')}`
}

/** 预设轮次是否全部走完（完成判定，§10.4）。 */
export function allSpeakingTurnsAnswered(session: SpeakingSession): boolean {
  return session.turnIndex >= session.turnIds.length
}

/** 校验一条回答：语音才允许有分数；文字必须有内容；分数必须在 0..100。 */
export function assertSpeakingAnswer(answer: SpeakingTurnAnswer): void {
  if (typeof answer.turnId !== 'string' || !answer.turnId) {
    throw new Error('speaking answer: turnId is required')
  }
  if (answer.kind !== 'speech' && answer.kind !== 'text' && answer.kind !== 'skip') {
    throw new Error(`speaking answer: unknown kind ${String(answer.kind)}`)
  }
  if (answer.scored) {
    if (answer.kind !== 'speech') throw new Error('speaking answer: only speech can be scored')
    if (typeof answer.score !== 'number' || !Number.isFinite(answer.score)) {
      throw new Error('speaking answer: scored answer needs a finite score')
    }
    if (answer.score < 0 || answer.score > 100) {
      throw new Error('speaking answer: score must be within 0..100')
    }
    if (answer.reason !== undefined) throw new Error('speaking answer: scored answer has no reason')
    return
  }
  if (answer.score !== undefined) throw new Error('speaking answer: unscored answer has no score')
  if (answer.kind === 'text' && !(typeof answer.text === 'string' && answer.text.trim())) {
    throw new Error('speaking answer: text answer needs content')
  }
}

/** 答案落进会话：同一轮只保留最后一条（重试覆盖），`turnIndex` = 已答轮次数。 */
export function withSpeakingAnswer(
  session: SpeakingSession,
  answer: SpeakingTurnAnswer,
  now: number,
): SpeakingSession {
  const answers = session.answers.filter((item) => item.turnId !== answer.turnId)
  answers.push(answer)
  answers.sort(
    (a, b) => session.turnIds.indexOf(a.turnId) - session.turnIds.indexOf(b.turnId) || a.at - b.at,
  )
  return {
    ...session,
    answers,
    turnIndex: answers.length,
    updatedAt: now,
  }
}

/** 讯飞词级得分 → 问题位置：只留低于阈值的词，按原顺序。 */
export function weakSpeakingWords(
  words: ReadonlyArray<{ word: string; score: number | null }>,
  threshold = WEAK_WORD_SCORE,
): SpeakingWeakWord[] {
  const weak: SpeakingWeakWord[] = []
  for (const item of words) {
    if (typeof item.score !== 'number' || !Number.isFinite(item.score)) continue
    if (item.score >= threshold) continue
    const word = String(item.word ?? '').trim()
    if (!word) continue
    weak.push({ word, score: Math.round(item.score) })
  }
  return weak
}

/** 录音 / 评测 / 播放失败 → 统一降级原因（纯映射，页面只按原因给文案）。 */
export function speakingDegradeReason(
  source: 'recorder' | 'ise' | 'tts',
  reason: string,
): SpeakingDegradeReason {
  if (source === 'tts') return 'tts-unavailable'
  if (source === 'recorder') {
    if (reason === 'denied') return 'mic-denied'
    if (reason === 'empty') return 'recording-empty'
    if (reason === 'decode') return 'recording-decode'
    return 'mic-unavailable'
  }
  if (reason === 'no-key') return 'ise-no-key'
  if (reason === 'offline') return 'ise-offline'
  if (reason === 'invalid-text') return 'ise-invalid-text'
  if (reason === 'invalid-audio') return 'recording-empty'
  return 'ise-unavailable'
}

export interface SummarizeSpeakingInput {
  session: SpeakingSession
  scene: SpeakingScene
  completedAt: number
  opId: string
}

/**
 * 评分汇总（§10.3 `speakingResults`）：按场景顺序逐轮汇总，
 * 平均分只算评到分的轮次；文字回答与跳过进 `unscored`，不认定未掌握（§7）。
 */
export function summarizeSpeakingSession(input: SummarizeSpeakingInput): SpeakingResult {
  const { session, scene, completedAt, opId } = input
  const byTurnId = new Map(session.answers.map((answer) => [answer.turnId, answer]))
  const rounds: SpeakingRound[] = []
  const unscored: string[] = []
  let scoreSum = 0
  let scoredCount = 0

  for (const turnId of session.turnIds) {
    const turn = scene.turns.find((item) => item.turnId === turnId)
    const answer = byTurnId.get(turnId)
    if (!turn || !answer) throw new Error(`speaking turn not answered: ${turnId}`)
    rounds.push({
      turnId,
      prompt: turn.prompt,
      sample: turn.sample,
      tip: turn.tip,
      tipErr: turn.tipErr,
      kind: answer.kind,
      scored: answer.scored,
      ...(answer.score === undefined ? {} : { score: answer.score }),
      ...(answer.text === undefined ? {} : { text: answer.text }),
      ...(answer.weakWords === undefined ? {} : { weakWords: answer.weakWords }),
      ...(answer.reason === undefined ? {} : { reason: answer.reason }),
    })
    if (answer.scored && typeof answer.score === 'number') {
      scoredCount += 1
      scoreSum += answer.score
    } else {
      unscored.push(turnId)
    }
  }

  return {
    sessionId: session.sessionId,
    packId: session.packId,
    packVersion: session.packVersion,
    sceneId: session.sceneId,
    topic: scene.topic,
    mode: scene.mode,
    total: session.turnIds.length,
    scoredCount,
    score: scoredCount > 0 ? Math.round(scoreSum / scoredCount) : null,
    rounds,
    unscored,
    completedAt,
    opId,
  }
}
