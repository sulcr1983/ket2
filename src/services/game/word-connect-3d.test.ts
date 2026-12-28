import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  loadWordConnectRecord,
  saveWordConnectResult,
  WORD_CONNECT_RECORD_PREFIX,
} from './word-connect-3d'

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

describe('word-connect-3d record service (localStorage A)', () => {
  it('保存并读取记录：多次结果取最高分，按 packId 隔离', () => {
    const map = installFakeStorage()
    const first = saveWordConnectResult({
      packId: 'ket-core-parts',
      score: 100,
      status: 'completed',
      playedAt: 1000,
      durationMs: 30000,
    })
    expect(first?.bestScore).toBe(100)
    const second = saveWordConnectResult({
      packId: 'ket-core-parts',
      score: 250,
      status: 'completed',
      playedAt: 2000,
      durationMs: 42000,
    })
    expect(second).toMatchObject({ bestScore: 250, plays: 2, lastScore: 250, lastPlayedAt: 2000 })
    const lower = saveWordConnectResult({
      packId: 'ket-core-parts',
      score: 50,
      status: 'abandoned',
      playedAt: 3000,
    })
    expect(lower?.bestScore).toBe(250)
    expect(lower?.lastStatus).toBe('abandoned')
    expect(lower?.plays).toBe(3)
    expect(map.has(WORD_CONNECT_RECORD_PREFIX + 'ket-core-parts')).toBe(true)
    expect(loadWordConnectRecord('ket-core-parts')).toMatchObject({ bestScore: 250, plays: 3 })
    expect(loadWordConnectRecord('other-pack')).toBeNull()
  })

  it('损坏 JSON 返回 null，不抛错', () => {
    const map = installFakeStorage()
    map.set(WORD_CONNECT_RECORD_PREFIX + 'ket-core-parts', '{bad json')
    expect(loadWordConnectRecord('ket-core-parts')).toBeNull()
  })

  it('localStorage 写失败（配额/隐私模式）不抛错，仍返回内存记录', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota')
      },
    })
    const rec = saveWordConnectResult({
      packId: 'ket-core-parts',
      score: 120,
      status: 'completed',
      playedAt: 1000,
    })
    expect(rec).toMatchObject({ packId: 'ket-core-parts', bestScore: 120, plays: 1 })
  })

  it('没有 packId 返回 null', () => {
    installFakeStorage()
    expect(saveWordConnectResult({ packId: '', score: 1, status: 'completed', playedAt: 1 })).toBeNull()
  })
})
