import { describe, expect, it } from 'vitest'
import {
  applyClozeFallback,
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

  it('allocates cloze only for words with a usable example (D-275)', () => {
    // 不可用：绝不分配 cloze（此前是先选中再静默回退，实际出现率只剩 ~5%）
    const unavailable = new Set<string>()
    for (let i = 0; i < 96; i += 1) {
      unavailable.add(
        systemRecognitionVariant({ kind: 'new', index: i, seedKey: `w:pack:e_${i}`, clozeAvailable: false }),
      )
    }
    expect(unavailable.has('cloze')).toBe(false)

    // 可用：约 1/3 分配为 cloze，且仍保留中英两种变体
    const counts: Record<string, number> = { cloze: 0, en2zh: 0, zh2en: 0 }
    for (let i = 0; i < 96; i += 1) {
      const v = systemRecognitionVariant({
        kind: 'new',
        index: i,
        seedKey: `w:pack:e_${i}`,
        clozeAvailable: true,
      })
      counts[v] = (counts[v] ?? 0) + 1
    }
    expect(counts.cloze).toBeGreaterThan(96 / 6)
    expect(counts.en2zh).toBeGreaterThan(0)
    expect(counts.zh2en).toBeGreaterThan(0)
  })

  it('gives review sessions cloze on non-listening slots when an example exists (D-275)', () => {
    // 听力位不受影响
    expect(
      systemRecognitionVariant({ kind: 'review', index: 1, reps: 0, clozeAvailable: true }),
    ).toBe('listening')
    // 非听力位：例句可用时才可能出现 cloze
    const seen = new Set<string>()
    for (let i = 0; i < 24; i += 2) {
      seen.add(systemRecognitionVariant({ kind: 'review', index: i, reps: i, clozeAvailable: true }))
    }
    expect(seen.has('cloze')).toBe(true)
    // 例句不可用时维持原有 en2zh/zh2en 交替
    expect(
      systemRecognitionVariant({ kind: 'review', index: 0, reps: 0, clozeAvailable: false }),
    ).toBe('en2zh')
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
    // D-274：cloze 作答前也不播单词音（等同 zh2en），答后强化
    expect(wordAudioPolicy('cloze', false)).toBe('hidden')
    expect(wordAudioPolicy('cloze', true)).toBe('reinforce')
  })

  it('allocates cloze by example availability, never silently falling back (D-275)', () => {
    expect(isRecognitionVariant('cloze')).toBe(true)
    // 不传 clozeAvailable（旧调用方）：不再分配 cloze，维持中英分配——出现率不再被例句覆盖率打没
    let clozeWithoutFlag = 0
    const total = 512
    for (let i = 0; i < total; i += 1) {
      if (systemRecognitionVariant({ kind: 'new', index: i, seedKey: `w:pack:e_${i}` }) === 'cloze') {
        clozeWithoutFlag += 1
      }
    }
    expect(clozeWithoutFlag).toBe(0)

    // 有可用例句：约 1/3 分配 cloze（此前 1/8 × 41% ≈ 5%，用户几乎碰不到）
    let clozeCount = 0
    for (let i = 0; i < total; i += 1) {
      const v = systemRecognitionVariant({
        kind: 'new',
        index: i,
        seedKey: `w:pack:e_${i}`,
        clozeAvailable: true,
      })
      if (v === 'cloze') clozeCount += 1
    }
    expect(clozeCount).toBeGreaterThan(total / 6)
    expect(clozeCount).toBeLessThan(total / 2)

    // 兜底仍保留：手动切到 cloze 但该词没有可用例句时优雅回退 en2zh，不标降级
    expect(applyClozeFallback('cloze', false)).toEqual({ variant: 'en2zh', degraded: false })
    expect(applyClozeFallback('cloze', true)).toEqual({ variant: 'cloze', degraded: false })
    expect(applyClozeFallback('en2zh', false)).toEqual({ variant: 'en2zh', degraded: false })
  })
})
