import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  loadMemoryRecord,
  saveMemoryResult,
  MEMORY_RECORD_PREFIX,
} from './memory-match'

function installFakeStorage(): Map<string, string> {
  const map = new Map<string, string>()
  const fake = {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, v)
    },
    removeItem: (k: string) => {
      map.delete(k)
    },
    clear: () => map.clear(),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    get length() {
      return map.size
    },
  }
  vi.stubGlobal('localStorage', fake)
  return map
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('memory-match record service (localStorage A)', () => {
  it('bestMoves 取历史最小值，plays 累加，按 packId 隔离', () => {
    const map = installFakeStorage()
    const first = saveMemoryResult({ packId: 'ket-core-parts', moves: 20, at: 1000 })
    expect(first).toMatchObject({ bestMoves: 20, plays: 1, lastMoves: 20, lastCompletedAt: 1000 })
    const better = saveMemoryResult({ packId: 'ket-core-parts', moves: 12, at: 2000 })
    expect(better).toMatchObject({ bestMoves: 12, plays: 2, lastMoves: 12 })
    const worse = saveMemoryResult({ packId: 'ket-core-parts', moves: 30, at: 3000 })
    expect(worse).toMatchObject({ bestMoves: 12, plays: 3, lastMoves: 30 })
    expect(map.has(MEMORY_RECORD_PREFIX + 'ket-core-parts')).toBe(true)
    expect(loadMemoryRecord('ket-core-parts')).toMatchObject({ bestMoves: 12, plays: 3 })
    expect(loadMemoryRecord('other-pack')).toBeNull()
  })

  it('损坏 JSON 返回 null，不抛错', () => {
    const map = installFakeStorage()
    map.set(MEMORY_RECORD_PREFIX + 'p', '{bad json')
    expect(loadMemoryRecord('p')).toBeNull()
  })

  it('localStorage 写失败不抛错，仍返回内存记录', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota')
      },
    })
    const rec = saveMemoryResult({ packId: 'p', moves: 15, at: 1000 })
    expect(rec).toMatchObject({ packId: 'p', bestMoves: 15, plays: 1 })
  })

  it('没有 packId 返回 null', () => {
    installFakeStorage()
    expect(saveMemoryResult({ packId: '', moves: 10 })).toBeNull()
  })
})
