import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useWordAudioPlayer } from './useWordAudioPlayer'
import { resetAudioUnlockForTest, unlockAudioForTest } from './useAudioUnlock'

const getWordAudio = vi.fn()

vi.mock('@/services/audio/word-audio', () => ({ getWordAudio: (...args: unknown[]) => getWordAudio(...args) }))

interface FakeState {
  instances: Array<{ src: string; paused: boolean; played: boolean; token: number }>
}

function installFakeAudio(state: FakeState): void {
  class FakeAudio {
    paused = false
    played = false
    token: number
    onended: (() => void) | null = null
    onerror: (() => void) | null = null
    constructor(public src: string) {
      this.token = state.instances.length + 1
      state.instances.push(this as unknown as { src: string; paused: boolean; played: boolean; token: number })
    }
    pause(): void {
      this.paused = true
    }
    async play(): Promise<void> {
      this.played = true
    }
  }
  vi.stubGlobal('Audio', FakeAudio)
}

describe('useWordAudioPlayer', () => {
  beforeEach(() => {
    resetAudioUnlockForTest()
    getWordAudio.mockReset()
    getWordAudio.mockResolvedValue({ eid: 'e_test', url: 'blob:test', status: 'fetched' })
    vi.unstubAllGlobals()
  })

  it('stops the previous audio before starting a new one', async () => {
    const state: FakeState = { instances: [] }
    installFakeAudio(state)

    const scope = effectScope()
    const player = scope.run(() => useWordAudioPlayer(() => ({}) as IDBDatabase))
    expect(player).toBeTruthy()
    if (!player) return

    await player.play('e_test')
    await player.play('e_test')
    await player.play('e_test')

    expect(state.instances.length).toBe(3)
    expect(state.instances[0].paused).toBe(true)
    expect(state.instances[1].paused).toBe(true)
    expect(state.instances[2].paused).toBe(false)
    expect(state.instances.every((a) => a.played)).toBe(true)

    player.stop()
    expect(state.instances[2].paused).toBe(true)
    vi.unstubAllGlobals()
  })

  it('registers a silent retry when autoplay is blocked, then replays after unlock', async () => {
    let wordPlays = 0
    class AutoplayFakeAudio {
      onended: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(public src: string) {}
      pause(): void {}
      async play(): Promise<void> {
        if (this.src.startsWith('data:audio/wav')) return
        wordPlays += 1
        if (wordPlays === 1) {
          const error = new Error('play() failed because the user did not interact')
          error.name = 'NotAllowedError'
          throw error
        }
      }
    }
    vi.stubGlobal('Audio', AutoplayFakeAudio)

    const scope = effectScope()
    const player = scope.run(() => useWordAudioPlayer(() => ({}) as IDBDatabase))
    expect(player).toBeTruthy()
    if (!player) return

    const ok = await player.play('e_test', { auto: true, blockedHint: '被拦截' })
    expect(ok).toBe(false)
    expect(player.hint.value).toBe('')
    expect(player.status.value).toBe('idle')
    expect(wordPlays).toBe(1)

    unlockAudioForTest()
    await Promise.resolve()
    await Promise.resolve()

    expect(wordPlays).toBe(2)
    expect(player.hint.value).toBe('')
    player.stop()
    vi.unstubAllGlobals()
  })

  it('reports missing audio with a light hint', async () => {
    const state: FakeState = { instances: [] }
    installFakeAudio(state)
    getWordAudio.mockResolvedValueOnce({ eid: 'e_test', status: 'missing' })

    const scope = effectScope()
    const player = scope.run(() => useWordAudioPlayer(() => ({}) as IDBDatabase))
    expect(player).toBeTruthy()
    if (!player) return

    const ok = await player.play('e_test', { missingHint: '没有发音' })
    expect(ok).toBe(false)
    expect(state.instances).toHaveLength(0)
    expect(player.hint.value).toBe('没有发音')
    expect(player.status.value).toBe('failed')

    player.stop()
    vi.unstubAllGlobals()
  })

  it('does not try to play an uncached word audio while offline', async () => {
    const state: FakeState = { instances: [] }
    installFakeAudio(state)
    // 离线状态仍带 url：不能交给 <audio>（会退化成 onerror 的通用提示）
    getWordAudio.mockResolvedValueOnce({ eid: 'e_test', status: 'offline', url: '/content/audio/w/test.mp3' })

    const scope = effectScope()
    const player = scope.run(() => useWordAudioPlayer(() => ({}) as IDBDatabase))
    expect(player).toBeTruthy()
    if (!player) return

    const ok = await player.play('e_test', { offlineHint: '离线没缓存' })
    expect(ok).toBe(false)
    expect(state.instances).toHaveLength(0)
    expect(player.hint.value).toBe('离线没缓存')
    expect(player.status.value).toBe('failed')

    player.stop()
    vi.unstubAllGlobals()
  })
})
