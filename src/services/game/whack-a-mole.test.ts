import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WHACK_RECORD_PREFIX, loadWhackRecord, saveWhackResult } from './whack-a-mole'

function makeStorage(): Storage {
  const m = new Map<string, string>()
  return {
    get length() {
      return m.size
    },
    clear: () => m.clear(),
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => void m.delete(k),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
  }
}

describe('whack-a-mole record service', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', makeStorage())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('无记录返回 null，空 packId 不保存', () => {
    expect(loadWhackRecord('p1')).toBeNull()
    expect(saveWhackResult({ packId: '', score: 10, correct: 1, total: 10 })).toBeNull()
  })

  it('按 packId 独立保存，并保留最高分/最多答对', () => {
    const a1 = saveWhackResult({ packId: 'p1', score: 80, correct: 5, total: 10, at: 1000 })
    expect(a1?.bestScore).toBe(80)
    expect(a1?.bestCorrect).toBe(5)
    expect(a1?.plays).toBe(1)
    const a2 = saveWhackResult({ packId: 'p1', score: 40, correct: 7, total: 10, at: 2000 })
    expect(a2?.bestScore).toBe(80)
    expect(a2?.bestCorrect).toBe(7)
    expect(a2?.lastScore).toBe(40)
    expect(a2?.plays).toBe(2)
    const b = saveWhackResult({ packId: 'p2', score: 12, correct: 1, total: 10, at: 3000 })
    expect(b?.plays).toBe(1)
    expect(loadWhackRecord('p2')?.bestScore).toBe(12)
    expect(loadWhackRecord('p1')?.plays).toBe(2)
    // 键名带前缀
    expect(localStorage.getItem(WHACK_RECORD_PREFIX + 'p1')).toContain('"bestScore":80')
  })

  it('localStorage 抛异常时仍返回内存记录', () => {
    const bad: Storage = {
      length: 0,
      clear: () => {},
      getItem: () => null,
      key: () => null,
      removeItem: () => {},
      setItem: () => {
        throw new Error('quota')
      },
    }
    vi.stubGlobal('localStorage', bad)
    const r = saveWhackResult({ packId: 'p1', score: 5, correct: 1, total: 4 })
    expect(r?.lastScore).toBe(5)
    expect(r?.plays).toBe(1)
  })
})
