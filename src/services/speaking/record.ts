import {
  speakingDegradeReason,
  weakSpeakingWords,
  type SpeakingDegradeReason,
  type SpeakingSession,
  type SpeakingWeakWord,
} from '@/core/speaking'
import { evaluateSentence, type IseKeys, type IseOutcome } from '@/platform/ise'
import {
  startRecording,
  type RecorderFailure,
  type RecordingOptions,
  type RecordingSession,
} from '@/platform/recorder'
import { getIseKeys } from '@/services/secrets'
import { answerSpeakingTurn, getSpeakingSession, recordSpeakingDegrade } from './session'

export type SpokenTurnOutcome =
  | {
      status: 'scored'
      session: SpeakingSession
      score: number
      weakWords: SpeakingWeakWord[]
      /** 16kHz / 16bit / 单声道 PCM：只在页面内存里保留，用于结果页回听，离开即删（§5）。 */
      pcm: ArrayBuffer
      durationMs: number
    }
  | {
      /** 没评到分：不写轮次答案，孩子可重试 / 文字替代 / 跳过（§10.4）。 */
      status: 'unscored'
      reason: SpeakingDegradeReason
      /** 录到了声音但评测失败时保留 PCM，页面可回听「刚才说的」。 */
      pcm?: ArrayBuffer
    }

export interface RecordSpokenTurnInput {
  sessionId: string
  turnId: string
  /** 参考表达（轮次的 `sample`）：讯飞句子评测的参考文本。 */
  refText: string
  opId: string
  deviceId: string
  now?: number
  /** 讯飞密钥；省略时读设备本地密钥（不落云、不同步）。 */
  keys?: IseKeys | null
  recording?: RecordingOptions
  /** 测试注入：默认 `startRecording`（点击录音时才申请麦克风权限）。 */
  record?: () => Promise<RecordingSession | { ok: false; reason: RecorderFailure }>
  /** 测试注入：默认 `evaluateSentence`（参考文本 = `refText`）。 */
  evaluate?: (pcm: ArrayBuffer) => Promise<IseOutcome>
}

/** 口语回答比单词朗读长：默认给 15s 上限、1.2s 静音自动停（`recording` 可覆盖）。 */
const SPEAKING_RECORDING: RecordingOptions = { maxMs: 15_000, silenceMs: 1_200 }

/** 录音进行中：页面据此显示「录音中」，并由用户点「停止并提交」或静音自动停。 */
export interface SpokenTurnRecording {
  /** 停止录音并自动送评；重复调用返回同一结果（录音器本身幂等）。 */
  stop(): Promise<SpokenTurnOutcome>
  /** 放弃这一轮录音（离开页面）：不写答案、不写降级事件、不产出 PCM。 */
  cancel(): void
  /** 已录音毫秒数（页面计时用）。 */
  elapsedMs(): number
}

export type SpokenTurnStart =
  | { status: 'recording'; recording: SpokenTurnRecording }
  | { status: 'unscored'; reason: SpeakingDegradeReason }

/**
 * 开始录一轮（docs/spec/03 §3 第 3 条 / §5）：点击录音时才申请麦克风权限。
 *
 * 两段式：这里只负责「开口」，`recording.stop()` 才停止录音 → 自动送评 → 写轮次或降级。
 * 权限被拒 / 设备不可用时立刻返回 `unscored`（只写 `events(speaking/degrade)`），
 * 页面给「重试 / 文字替代 / 跳过」，不阻断任务、不假造分数（§10.4）。
 * 原始录音只作为 PCM 返回给页面，**不写 IDB、不进备份 / 同步 / 日志**（§5）。
 */
export async function beginSpokenTurn(
  db: IDBDatabase,
  input: RecordSpokenTurnInput,
): Promise<SpokenTurnStart> {
  const session = await getSpeakingSession(db, input.sessionId)
  if (!session) throw new Error(`speaking session not found: ${input.sessionId}`)

  const degrade = async (
    source: 'recorder' | 'ise',
    reason: string,
    pcm?: ArrayBuffer,
  ): Promise<Extract<SpokenTurnOutcome, { status: 'unscored' }>> => {
    const mapped = speakingDegradeReason(source, reason)
    await recordSpeakingDegrade(db, {
      sessionId: input.sessionId,
      turnId: input.turnId,
      reason: mapped,
      opId: input.opId,
      deviceId: input.deviceId,
      now: input.now ?? Date.now(),
    })
    return { status: 'unscored', reason: mapped, ...(pcm ? { pcm } : {}) }
  }

  const record = input.record ?? (() => startRecording({ ...SPEAKING_RECORDING, ...input.recording }))
  const recorder = await record()
  if (!('stop' in recorder)) {
    const outcome = await degrade('recorder', recorder.reason)
    return { status: 'unscored', reason: outcome.reason }
  }

  const finish = async (): Promise<SpokenTurnOutcome> => {
    const outcome = await recorder.stop()
    if (!outcome.ok) return degrade('recorder', outcome.reason)

    const keys = input.keys === undefined ? await getIseKeys(db) : input.keys
    const evaluate =
      input.evaluate ?? ((pcm: ArrayBuffer) => evaluateSentence({ refText: input.refText, pcm }, { keys }))
    const ise = await evaluate(outcome.pcm)
    if (!ise.ok) return degrade('ise', ise.reason, outcome.pcm)

    const weakWords = weakSpeakingWords(ise.result.words)
    const update = await answerSpeakingTurn(db, {
      sessionId: input.sessionId,
      turnId: input.turnId,
      kind: 'speech',
      score: ise.result.score,
      weakWords,
      opId: input.opId,
      deviceId: input.deviceId,
      now: input.now ?? Date.now(),
    })
    return {
      status: 'scored',
      session: update.session,
      score: ise.result.score,
      weakWords,
      pcm: outcome.pcm,
      durationMs: outcome.durationMs,
    }
  }

  let pending: Promise<SpokenTurnOutcome> | undefined
  return {
    status: 'recording',
    recording: {
      stop() {
        pending ??= finish()
        return pending
      },
      cancel() {
        if (!pending) recorder.cancel()
      },
      elapsedMs: () => recorder.elapsedMs(),
    },
  }
}

/**
 * 录一轮并自动提交评测（`beginSpokenTurn` + 立刻 `stop()`）。
 *
 * 页面需要「录音中」状态时用 `beginSpokenTurn`；这里给不需要中间态的调用方与测试用。
 */
export async function recordSpokenTurn(
  db: IDBDatabase,
  input: RecordSpokenTurnInput,
): Promise<SpokenTurnOutcome> {
  const started = await beginSpokenTurn(db, input)
  return started.status === 'recording'
    ? started.recording.stop()
    : { status: 'unscored', reason: started.reason }
}
