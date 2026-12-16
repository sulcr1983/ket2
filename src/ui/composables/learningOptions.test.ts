import { describe, expect, it } from 'vitest'
import {
  QUOTA_OPTIONS,
  REV_OPTIONS,
  parsePositiveCount,
  parseRevLimitInput,
} from './learningOptions'

describe('learning options', () => {
  it('keeps preset options unchanged', () => {
    expect(QUOTA_OPTIONS).toEqual([10, 15, 20, 30, 50])
    expect(REV_OPTIONS.map((o) => o.value)).toEqual([20, 40, 80, null])
  })
})

describe('parsePositiveCount (D-206)', () => {
  it('accepts any positive integer without an upper bound', () => {
    for (const text of ['1', '15', '50', '137', '9999', '100000']) {
      expect(parsePositiveCount(text)).toBe(Number(text))
    }
    expect(parsePositiveCount('  28 ')).toBe(28)
  })

  it('rejects empty, zero, decimals, negatives and non-numeric input', () => {
    for (const text of ['', '   ', '0', '00', '1.5', '-3', '1e3', '12a', 'abc', '+5']) {
      expect(parsePositiveCount(text)).toBeNull()
    }
  })

  it('rejects numbers beyond the safe integer range', () => {
    expect(parsePositiveCount('9007199254740993')).toBeNull()
  })
})

describe('parseRevLimitInput (D-206)', () => {
  it('treats blank as unlimited', () => {
    expect(parseRevLimitInput('')).toBeNull()
    expect(parseRevLimitInput('  ')).toBeNull()
  })

  it('accepts manual positive integers beyond the presets', () => {
    expect(parseRevLimitInput('1')).toBe(1)
    expect(parseRevLimitInput('120')).toBe(120)
    expect(parseRevLimitInput('5000')).toBe(5000)
  })

  it('returns undefined for invalid input', () => {
    for (const text of ['0', '-1', '2.5', '不限', 'x']) {
      expect(parseRevLimitInput(text)).toBeUndefined()
    }
  })
})
