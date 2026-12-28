import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  loadTown3DRecord,
  saveTown3DProgress,
  TOWN3D_RECORD_PREFIX,
} from './town-3d'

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

describe('town-3d record service (localStorage A)', () => {
  it('保存并读取记录：delivered / bestStreak 取历史最大值，按 packId 隔离', () => {
    const map = installFakeStorage()
    const first = saveTown3DProgress({
      packId: 'ket-core-parts',
      delivered: 3,
      streak: 2,
      bestStreak: 2,
      at: 1000,
    })
    expect(first).toMatchObject({ delivered: 3, bestStreak: 2, lastPlayedAt: 1000 })
    const second = saveTown3DProgress({
      packId: 'ket-core-parts',
      delivered: 5,
      streak: 1,
      bestStreak: 3,
      at: 2000,
    })
    expect(second).toMatchObject({ delivered: 5, bestStreak: 3, lastPlayedAt: 2000 })
    // 较小的值不会把历史最大值拉低
    const lower = saveTown3DProgress({
      packId: 'ket-core-parts',
      delivered: 1,
      streak: 0,
      bestStreak: 0,
      at: 3000,
    })
    expect(lower).toMatchObject({ delivered: 5, bestStreak: 3, lastPlayedAt: 3000 })
    expect(map.has(TOWN3D_RECORD_PREFIX + 'ket-core-parts')).toBe(true)
    expect(loadTown3DRecord('ket-core-parts')).toMatchObject({ delivered: 5, bestStreak: 3 })
    expect(loadTown3DRecord('other-pack')).toBeNull()
  })

  it('损坏 JSON 返回 null，不抛错', () => {
    const map = installFakeStorage()
    map.set(TOWN3D_RECORD_PREFIX + 'ket-core-parts', '{bad json')
    expect(loadTown3DRecord('ket-core-parts')).toBeNull()
  })

  it('localStorage 写失败（配额/隐私模式）不抛错，仍返回内存记录', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota')
      },
    })
    const rec = saveTown3DProgress({
      packId: 'ket-core-parts',
      delivered: 2,
      streak: 1,
      bestStreak: 1,
      at: 1000,
    })
    expect(rec).toMatchObject({ packId: 'ket-core-parts', delivered: 2, bestStreak: 1 })
  })

  it('没有 packId 返回 null', () => {
    installFakeStorage()
    expect(saveTown3DProgress({ packId: '', delivered: 1, streak: 0, bestStreak: 0 })).toBeNull()
  })
})
