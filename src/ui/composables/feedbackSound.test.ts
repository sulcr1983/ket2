import { afterEach, describe, expect, it, vi } from 'vitest'

describe('feedbackSound', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('silently degrades without AudioContext', async () => {
    vi.stubGlobal('window', {})
    const mod = await import('./feedbackSound')
    expect(() => mod.primeFeedbackSound()).not.toThrow()
    expect(() => mod.playCorrectSound()).not.toThrow()
    expect(() => mod.playWrongSound()).not.toThrow()
  })

  it('plays a low double-tone wrong sound via Web Audio', async () => {
    const oscillators: any[] = []
    const gains: any[] = []
    class FakeAudioContext {
      state = 'running'
      currentTime = 1
      destination = {}
      createOscillator() {
        const osc = {
          type: 'sine',
          frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        }
        oscillators.push(osc)
        return osc
      }
      createGain() {
        const gain = {
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
            linearRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        }
        gains.push(gain)
        return gain
      }
      resume() {
        return Promise.resolve()
      }
    }
    vi.stubGlobal('window', { AudioContext: FakeAudioContext })
    const mod = await import('./feedbackSound')
    mod.primeFeedbackSound()
    mod.playWrongSound()

    expect(oscillators).toHaveLength(2)
    expect(gains).toHaveLength(2)
    expect(oscillators.every((osc) => osc.type === 'triangle')).toBe(true)
    expect(oscillators[0].frequency.setValueAtTime).toHaveBeenCalledWith(220, expect.any(Number))
    expect(oscillators[0].frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(
      170,
      expect.any(Number),
    )
    expect(oscillators[1].frequency.setValueAtTime).toHaveBeenCalledWith(155, expect.any(Number))
    expect(oscillators[1].frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(
      125,
      expect.any(Number),
    )
    expect(oscillators.every((osc) => osc.start.mock.calls.length === 1)).toBe(true)
    expect(oscillators.every((osc) => osc.stop.mock.calls.length === 1)).toBe(true)
  })
})
