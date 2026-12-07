import { describe, expect, it } from 'vitest'
import {
  GATE_PRESETS,
  assertGateModules,
  assertStepOrder,
  normalizeGateModules,
  normalizeStepOrder,
  resolveGateConfig,
} from './gates'

describe('gate configuration', () => {
  it('resolves module switches with L3 > L2 > L1 > factory', () => {
    const resolved = resolveGateConfig({
      globalModules: { card: 'off', reading: 'off' },
      packModules: { card: 'on', reading: 'off' },
      sessionModules: { reading: 'on' },
      stepOrder: ['recognition', 'card', 'reading', 'spelling'],
    })
    expect(resolved.modules).toEqual({
      recognition: 'on',
      card: 'on',
      reading: 'on',
      spelling: 'on',
    })
    expect(resolved.stepOrder).toEqual(['recognition', 'card', 'reading', 'spelling'])
  })

  it('keeps recognition locked and filters disabled gates from the order', () => {
    expect(() => resolveGateConfig({ globalModules: { recognition: 'off' } })).toThrow(
      /recognition/,
    )
    const resolved = resolveGateConfig({
      globalModules: GATE_PRESETS['recognition-spelling'],
    })
    expect(resolved.modules).toEqual({
      recognition: 'on',
      card: 'off',
      reading: 'off',
      spelling: 'on',
    })
    expect(resolved.stepOrder).toEqual(['recognition', 'spelling'])
    expect(GATE_PRESETS.full).toEqual({
      recognition: 'on',
      card: 'on',
      reading: 'on',
      spelling: 'on',
    })
  })

  it('normalizes gate orders and validates layers', () => {
    expect(normalizeStepOrder(['spelling', 'card', 'spelling', 'bogus'])).toEqual([
      'spelling',
      'card',
      'recognition',
      'reading',
    ])
    expect(normalizeGateModules({ card: 'off', bogus: 'on', reading: 'maybe' })).toEqual({
      card: 'off',
    })
    expect(() => assertStepOrder(['card', 'reading'])).toThrow(/recognition/)
    expect(() => assertStepOrder(['recognition', 'recognition'])).toThrow(/duplicate/)
    expect(() => assertGateModules({ recognition: 'off' })).toThrow(/recognition/)
    expect(() => assertGateModules({ bogus: 'on' })).toThrow(/unknown gate/)
  })
})
