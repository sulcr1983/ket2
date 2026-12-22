/**
 * 识别关答对提示音（用户反馈：答对后应有一声轻提示，且与「结束」音不同）。
 *
 * 项目此前没有任何音效实现（`public/content/audio` 全是单词/例句录音），
 * 这里用 WebAudio 现场合成一个短促上行「叮」，不依赖音频素材、不走内容音频链路。
 *
 * - 能力检测：没有 AudioContext（SSR / 老旧环境 / 无音频设备）时静默降级，绝不抛错。
 * - 手势解锁：iOS 要求 AudioContext 在用户手势内 resume。调用方在点击处理的
 *   同步调用栈起点调用 `primeFeedbackSound()`，随后 `playCorrectSound()` 才能可靠发声。
 */

type AudioCtor = typeof AudioContext

function audioContextCtor(): AudioCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

let ctx: AudioContext | null = null
let unavailable = false

function getCtx(): AudioContext | null {
  if (unavailable) return null
  if (ctx) return ctx
  const Ctor = audioContextCtor()
  if (!Ctor) {
    unavailable = true
    return null
  }
  try {
    ctx = new Ctor()
    return ctx
  } catch {
    unavailable = true
    return null
  }
}

/** 在用户手势的同步调用栈里解锁音频上下文（iOS 必需）。可重复调用。 */
export function primeFeedbackSound(): void {
  const c = getCtx()
  if (!c) return
  if (c.state === 'suspended') void c.resume().catch(() => undefined)
}

/** 答对提示音：短促上行「叮」（880→1318.5Hz，约 200ms，音量克制）。 */
export function playCorrectSound(): void {
  const c = getCtx()
  if (!c) return
  try {
    if (c.state === 'suspended') void c.resume().catch(() => undefined)
    const now = c.currentTime
    // 两个正弦音构成轻快上行，明显区别于任何「结束 / 庆祝」长音。
    const notes = [
      { freq: 880, start: 0, dur: 0.12 },
      { freq: 1318.5, start: 0.07, dur: 0.14 },
    ]
    for (const note of notes) {
      const osc = c.createOscillator()
      osc.type = 'sine'
      const t0 = now + note.start
      osc.frequency.setValueAtTime(note.freq, t0)
      const env = c.createGain()
      env.gain.setValueAtTime(0.0001, t0)
      env.gain.exponentialRampToValueAtTime(0.16, t0 + 0.012)
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + note.dur)
      osc.connect(env)
      env.connect(c.destination)
      osc.start(t0)
      osc.stop(t0 + note.dur + 0.02)
    }
  } catch {
    // 音频不可用不影响答题流程
  }
}
