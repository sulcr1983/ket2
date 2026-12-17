import { afterEach, describe, expect, it, vi } from 'vitest'
import { startRecording } from './recorder'

/**
 * 审计回归（2026-12-17）：VAD / 超时自动停止时，旧实现先 recorder.stop() 再触发 onAutoStop，
 * 页面同步调用 session.stop() 时 recorder 已是 inactive，finish() 直接 resolve，漏掉
 * dataavailable（在 stop 事件之前才送达），导致误报「没有录到声音」。
 */
class FakeMediaRecorder {
  static isTypeSupported = () => true
  state: 'recording' | 'inactive' = 'recording'
  mimeType = 'audio/webm;codecs=opus'
  ondataavailable?: (event: { data: Blob }) => void
  onstop?: () => void
  start() {}

  stop() {
    if (this.state === 'inactive') return
    this.state = 'inactive'
    // 模拟浏览器：dataavailable 先于 stop 事件派发
    setTimeout(() => {
      this.ondataavailable?.({ data: new Blob([new Uint8Array(6400)]) })
      this.onstop?.()
    }, 0)
  }
}

class FakeAudioContext {
  state = 'running'
  async decodeAudioData() {
    return {
      duration: 0.4,
      getChannelData: () => new Float32Array(6400).fill(0.4),
    }
  }
  createMediaStreamSource() {
    return { connect() {} }
  }
  createAnalyser() {
    return {
      fftSize: 1024,
      getFloatTimeDomainData: (buf: Float32Array) => buf.fill(0.05),
    }
  }
  async resume() {}
  close() {}
}

class FakeOfflineAudioContext {
  private frames: number
  constructor(_channels: number, frames: number) {
    this.frames = frames
  }
  createBufferSource() {
    return { buffer: null, connect() {}, start() {} }
  }
  async startRendering() {
    return { getChannelData: () => new Float32Array(this.frames).fill(0.4) }
  }
}

function installGlobals(mediaError?: Error): void {
  const stream = { getTracks: () => [{ stop() {} }] }
  vi.stubGlobal('navigator', {
    mediaDevices: {
      getUserMedia: mediaError
        ? () => Promise.reject(mediaError)
        : () => Promise.resolve(stream),
    },
    onLine: true,
  })
  vi.stubGlobal('MediaRecorder', FakeMediaRecorder)
  vi.stubGlobal('AudioContext', FakeAudioContext)
  vi.stubGlobal('OfflineAudioContext', FakeOfflineAudioContext)
}

afterEach(() => vi.unstubAllGlobals())

describe('recorder auto-stop race (audit 2026-12-17)', () => {
  it('keeps recorded chunks when VAD/timeout auto-stop triggers an immediate stop()', async () => {
    installGlobals()
    let session: Awaited<ReturnType<typeof startRecording>>
    let outcome: Awaited<ReturnType<Extract<typeof session, { stop: unknown }>['stop']>> | undefined
    const started = await startRecording({
      maxMs: 20,
      silenceMs: 0,
      onAutoStop: () => {
        // 页面收到自动停止回调后立刻 stop（ReadPage 的真实路径）
        if (session && 'stop' in session) void session.stop().then((value) => (outcome = value))
      },
    })
    if (!('stop' in started)) throw new Error('recording should start')
    session = started
    await vi.waitFor(() => expect(outcome).toBeDefined(), { timeout: 2000 })
    expect(outcome?.ok).toBe(true)
    if (outcome?.ok) expect(outcome.pcm.byteLength).toBeGreaterThanOrEqual(3200)
  })

  it('maps a denied microphone to the denied reason', async () => {
    const denied = new Error('denied')
    denied.name = 'NotAllowedError'
    installGlobals(denied)
    const started = await startRecording()
    expect(started).toEqual({ ok: false, reason: 'denied' })
  })
})
