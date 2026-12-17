/**
 * 录音 → 16kHz / 16bit / 单声道 PCM（讯飞 ISE 要求）
 *
 * **复用来源**：V1 `ket/speech.js` 的 `beginRecording` / `blobToPcm16k`（V1 线上已验证跑通）。
 * V3 只做三件事：① 按六层分层收进 `platform/`；② 补类型；③ 失败改为结构化返回而非抛异常。
 * 算法本身（OfflineAudioContext 重采样、VAD 静音自动停）**保持与 V1 一致**，不另造。
 *
 * 依据：docs/spec/01-背词.md §3.4、docs/spec/15 §8.1、BLUEPRINT §1「不重复造轮子」。
 * 关键差异（相对 V1）：
 * - 加了 Safari 的 `audio/mp4` 兜底（V1 已有，此前遗漏）
 * - VAD 默认 900ms 静音自动停：孩子读完自动进入评分，不必再点一次
 * - `maxMs` 上限兜底，避免麦克风一直开着
 */

export type RecorderFailure = 'unsupported' | 'denied' | 'no-device' | 'empty' | 'decode'

export type RecorderOutcome =
  | { ok: true; pcm: ArrayBuffer; durationMs: number; spoke: boolean }
  | { ok: false; reason: RecorderFailure }

export interface RecordingOptions {
  /** 最长录音，兜底防止麦克风一直开 */
  maxMs?: number
  /** 静音多少毫秒后自动停止；`0` 表示关闭自动停，只能手动 stop */
  silenceMs?: number
  /** D-113：VAD/超时自动停止后回调，页面据此直接进入评分，不需要用户再点一次 */
  onAutoStop?: () => void
}

export interface RecordingSession {
  /** 停止录音并返回 PCM；可重复调用，返回同一结果 */
  stop(): Promise<RecorderOutcome>
  /** 放弃录音（不产出 PCM），用于离开页面 */
  cancel(): void
  /** 录音实际已进行的毫秒数 */
  elapsedMs(): number
  /** 是否检测到开口（VAD） */
  spoke(): boolean
}

const TARGET_RATE = 16000
/** 小于 0.1s 视为无效录音（与 V1 `RUN 3200` 一致） */
const MIN_PCM_BYTES = 3200

/* ---------- 解码 → 16k 单声道 PCM（V1 blobToPcm16k，算法不变） ---------- */

async function blobToPcm16k(blob: Blob): Promise<ArrayBuffer> {
  const ab = await blob.arrayBuffer()
  const Ctx =
    (globalThis as { AudioContext?: typeof AudioContext }).AudioContext ??
    (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) throw new Error('decode')
  const ctx = new Ctx()
  let decoded: AudioBuffer
  try {
    decoded = await ctx.decodeAudioData(ab)
  } finally {
    try {
      void ctx.close()
    } catch {
      // 已关闭
    }
  }
  // 浏览器原生重采样（OfflineAudioContext），比手写插值更准
  const OfflineCtx =
    (globalThis as { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext ??
    (globalThis as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext
  if (!OfflineCtx) throw new Error('decode')
  const frames = Math.max(1, Math.ceil(decoded.duration * TARGET_RATE))
  const off = new OfflineCtx(1, frames, TARGET_RATE)
  const src = off.createBufferSource()
  src.buffer = decoded
  src.connect(off.destination)
  src.start()
  const rendered = await off.startRendering()
  const f = rendered.getChannelData(0)
  const buf = new ArrayBuffer(f.length * 2)
  const v = new DataView(buf)
  for (let i = 0; i < f.length; i += 1) {
    const s = Math.max(-1, Math.min(1, f[i]))
    v.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return buf
}

/**
 * 16kHz / 16bit / 单声道 PCM → WAV Blob（口语结果页回听，docs/spec/03 §5）。
 *
 * 只用于内存里的 Blob URL：离开结果页即 `revokeObjectURL()`，**不落库、不进备份 / 同步**。
 */
export function pcm16kToWavBlob(pcm: ArrayBuffer): Blob {
  const header = new DataView(new ArrayBuffer(44))
  const ascii = (offset: number, text: string): void => {
    for (let index = 0; index < text.length; index += 1) {
      header.setUint8(offset + index, text.charCodeAt(index))
    }
  }
  ascii(0, 'RIFF')
  header.setUint32(4, 36 + pcm.byteLength, true)
  ascii(8, 'WAVE')
  ascii(12, 'fmt ')
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true) // PCM
  header.setUint16(22, 1, true) // 单声道
  header.setUint32(24, TARGET_RATE, true)
  header.setUint32(28, TARGET_RATE * 2, true) // byteRate = rate × channels × 2
  header.setUint16(32, 2, true) // blockAlign
  header.setUint16(34, 16, true) // bitsPerSample
  ascii(36, 'data')
  header.setUint32(40, pcm.byteLength, true)
  return new Blob([header.buffer, pcm], { type: 'audio/wav' })
}

/* ---------- 录音（V1 beginRecording 简化：去掉口试专用分支） ---------- */

export async function startRecording(
  options: RecordingOptions = {},
): Promise<RecordingSession | { ok: false; reason: RecorderFailure }> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === 'undefined'
  ) {
    return { ok: false, reason: 'unsupported' }
  }

  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    })
  } catch (e) {
    const name = (e as { name?: string } | undefined)?.name
    if (name === 'NotAllowedError' || name === 'SecurityError') return { ok: false, reason: 'denied' }
    return { ok: false, reason: 'no-device' }
  }

  // V1 实测顺序：Chrome 用 webm/opus，Safari 回退 mp4
  const prefer = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
  let mime = ''
  for (const m of prefer) {
    if (MediaRecorder.isTypeSupported?.(m)) {
      mime = m
      break
    }
  }

  const chunks: BlobPart[] = []
  const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
  const startedAt = Date.now()
  let result: RecorderOutcome | undefined
  let spoke = false

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data)
  }
  recorder.start()

  /* 审计修正 2026-12-17：停止必须「先挂 onstop、再调 stop」，且所有停止入口共用同一 Promise。
     原实现里 VAD/超时硬停先调 recorder.stop() 再同步触发 onAutoStop → ReadPage 立刻 stop()；
     finish() 看到 state 已是 inactive 就直接 resolve，早于 dataavailable 事件 → chunks 为空 →
     用户看到「没有录到声音」。现在无论谁先触发，都等同一个 stop 完成信号。 */
  let stopDone: Promise<void> | undefined
  const ensureStopped = (): Promise<void> => {
    if (stopDone) return stopDone
    stopDone = new Promise<void>((resolve) => {
      const done = () => resolve()
      recorder.onstop = done
      try {
        if (recorder.state !== 'inactive') recorder.stop()
        else done()
      } catch {
        done()
      }
    })
    return stopDone
  }

  const release = () => {
    for (const track of stream.getTracks()) track.stop()
  }

  /* ---- VAD：说过话 + 静音超阈值 → 自动停（V1 原逻辑，rms 阈值 0.02） ---- */
  const silenceMs = options.silenceMs ?? 900
  const maxMs = options.maxMs ?? 8000
  let vadTimer: ReturnType<typeof setInterval> | undefined
  let audioCtx: AudioContext | undefined

  const cleanupVad = () => {
    if (vadTimer) {
      clearInterval(vadTimer)
      vadTimer = undefined
    }
    if (audioCtx) {
      try {
        void audioCtx.close()
      } catch {
        // 已关闭
      }
      audioCtx = undefined
    }
  }

  let autoStopNotified = false
  const hardStop = () => {
    // 先挂 onstop 再停止；不 await，让页面回调能立刻开始评分，但 finish() 会等同一 Promise
    void ensureStopped()
    cleanupVad()
    if (!autoStopNotified) {
      autoStopNotified = true
      options.onAutoStop?.()
    }
  }

  try {
    const AC =
      (globalThis as { AudioContext?: typeof AudioContext }).AudioContext ??
      (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (AC) {
      audioCtx = new AC()
      if (audioCtx.state === 'suspended') {
        try {
          await audioCtx.resume()
        } catch {
          // 忽略
        }
      }
      const src = audioCtx.createMediaStreamSource(stream)
      const analyser = audioCtx.createAnalyser()
      analyser.fftSize = 1024
      src.connect(analyser)
      const buf = new Float32Array(analyser.fftSize)
      let silenceSince = 0
      vadTimer = setInterval(() => {
        if (recorder.state !== 'recording') {
          cleanupVad()
          return
        }
        if (Date.now() - startedAt > maxMs) {
          hardStop()
          return
        }
        analyser.getFloatTimeDomainData(buf)
        let sum = 0
        for (let i = 0; i < buf.length; i += 1) sum += buf[i] * buf[i]
        const rms = Math.sqrt(sum / buf.length)
        if (rms > 0.02) {
          spoke = true
          silenceSince = 0
        } else if (spoke && silenceMs > 0) {
          const now = performance.now()
          if (!silenceSince) silenceSince = now
          else if (now - silenceSince > silenceMs) hardStop()
        }
      }, 100)
    } else {
      // 无 AudioContext：只用时长兜底
      vadTimer = setInterval(() => {
        if (recorder.state !== 'recording') {
          cleanupVad()
          return
        }
        if (Date.now() - startedAt > maxMs) hardStop()
      }, 100)
    }
  } catch {
    // VAD 不可用不影响录音本身（V1 同策略）
    cleanupVad()
  }

  const finish = async (): Promise<RecorderOutcome> => {
    if (result) return result
    await ensureStopped()
    cleanupVad()
    release()

    if (chunks.length === 0) {
      result = { ok: false, reason: 'empty' }
      return result
    }
    try {
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
      const pcm = await blobToPcm16k(blob)
      if (pcm.byteLength < MIN_PCM_BYTES) {
        result = { ok: false, reason: 'empty' }
        return result
      }
      result = { ok: true, pcm, durationMs: Date.now() - startedAt, spoke }
      return result
    } catch {
      result = { ok: false, reason: 'decode' }
      return result
    }
  }

  return {
    stop: finish,
    cancel() {
      void finish()
    },
    elapsedMs() {
      return Date.now() - startedAt
    },
    spoke() {
      return spoke
    },
  }
}
