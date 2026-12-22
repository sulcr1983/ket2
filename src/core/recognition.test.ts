import { describe, expect, it } from 'vitest'
import {
  applyListeningFallback,
  isRecognitionVariant,
  systemRecognitionVariant,
  variantForItem,
  withVariantOverride,
  wordAudioPolicy,
} from './recognition'

describe('recognition variant policy', () => {
  it('keeps new sessions on en2zh', () => {
    expect(systemRecognitionVariant({ kind: 'new', index: 0 })).toBe('en2zh')
    expect(systemRecognitionVariant({ kind: 'new', index: 5, reps: 7 })).toBe('en2zh')
  })

  it('randomizes new-session variant between en2zh and zh2en when a seed key is given (D-233)', () => {
    // 稳定：同一 seedKey + index 结果不变（同词同次会话内不闪变）
    const key = 'w:pack:e_abcdef01'
    expect(systemRecognitionVariant({ kind: 'new', index: 0, seedKey: key })).toBe(
      systemRecognitionVariant({ kind: 'new', index: 0, seedKey: key }),
    )
    // 混合：足够多不同词时两种变体都出现，不再全是英→中
    const seen = new Set<string>()
    for (let i = 0; i < 64; i += 1) {
      seen.add(systemRecognitionVariant({ kind: 'new', index: i, seedKey: `w:pack:e_${i}` }))
    }
    expect(seen.has('en2zh')).toBe(true)
    expect(seen.has('zh2en')).toBe(true)
  })

  it('uses listening on every second review item and alternates by reps parity', () => {
    expect(systemRecognitionVariant({ kind: 'review', index: 0, reps: 0 })).toBe('en2zh')
    expect(systemRecognitionVariant({ kind: 'review', index: 0, reps: 1 })).toBe('zh2en')
    expect(systemRecognitionVariant({ kind: 'review', index: 1, reps: 0 })).toBe('listening')
    expect(systemRecognitionVariant({ kind: 'review', index: 1, reps: 3 })).toBe('listening')
    expect(systemRecognitionVariant({ kind: 'review', index: 2, reps: 2 })).toBe('en2zh')
    expect(systemRecognitionVariant({ kind: 'review', index: 3, reps: 0 })).toBe('listening')
  })

  it('defaults drill to en2zh and honors an explicit drill variant', () => {
    expect(systemRecognitionVariant({ kind: 'drill', index: 0 })).toBe('en2zh')
    expect(systemRecognitionVariant({ kind: 'drill', index: 2, drillVariant: 'zh2en' })).toBe('zh2en')
    expect(systemRecognitionVariant({ kind: 'browse', index: 0 })).toBe('en2zh')
  })

  it('applies a manual override only to the current item', () => {
    const system = systemRecognitionVariant({ kind: 'review', index: 0, reps: 0 })
    const overrides = withVariantOverride({}, 'w:pack:e_aaaaaaaa', 'listening')

    expect(variantForItem(system, overrides, 'w:pack:e_aaaaaaaa')).toBe('listening')
    expect(variantForItem(system, overrides, 'w:pack:e_aaaaaaab')).toBe('en2zh')

    const cleared = withVariantOverride(overrides, 'w:pack:e_aaaaaaaa', null)
    expect(variantForItem(system, cleared, 'w:pack:e_aaaaaaaa')).toBe('en2zh')
    expect(overrides['w:pack:e_aaaaaaaa']).toBe('listening')
  })

  it('degrades listening to en2zh when audio is unavailable', () => {
    expect(applyListeningFallback('listening', false)).toEqual({
      variant: 'en2zh',
      degraded: true,
    })
    expect(applyListeningFallback('listening', true)).toEqual({
      variant: 'listening',
      degraded: false,
    })
    expect(applyListeningFallback('zh2en', false)).toEqual({
      variant: 'zh2en',
      degraded: false,
    })
    expect(isRecognitionVariant('listening')).toBe(true)
    expect(isRecognitionVariant('audio')).toBe(false)
  })

  it('hides word audio before answering zh2en and reinforces after (D-203)', () => {
    expect(wordAudioPolicy('zh2en', false)).toBe('hidden')
    expect(wordAudioPolicy('zh2en', true)).toBe('reinforce')
    expect(wordAudioPolicy('en2zh', false)).toBe('prompt')
    expect(wordAudioPolicy('listening', false)).toBe('prompt')
  })
})
