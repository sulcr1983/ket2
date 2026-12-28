import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  loadImageChoiceRecord,
  saveImageChoiceResult,
  IMAGE_CHOICE_RECORD_PREFIX,
} from './image-choice'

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

describe('image-choice record service (localStorage A)', () => {
  it('bestCorrect 取历史最大值，plays 累加，按 packId 隔离', () => {
    const map = installFakeStorage()
    const first = saveImageChoiceResult({ packId: 'ket-core-parts', correct: 5, total: 8, at: 1000 })
    expect(first).toMatchObject({ bestCorrect: 5, plays: 1, lastCorrect: 5, lastTotal: 8 })
    const better = saveImageChoiceResult({ packId: 'ket-core-parts', correct: 8, total: 8, at: 2000 })
    expect(better).toMatchObject({ bestCorrect: 8, plays: 2 })
    const worse = saveImageChoiceResult({ packId: 'ket-core-parts', correct: 2, total: 8, at: 3000 })
    expect(worse).toMatchObject({ bestCorrect: 8, plays: 3, lastCorrect: 2 })
    expect(map.has(IMAGE_CHOICE_RECORD_PREFIX + 'ket-core-parts')).toBe(true)
    expect(loadImageChoiceRecord('ket-core-parts')).toMatchObject({ bestCorrect: 8, plays: 3 })
    expect(loadImageChoiceRecord('other-pack')).toBeNull()
  })

  it('损坏 JSON 返回 null，不抛错', () => {
    const map = installFakeStorage()
    map.set(IMAGE_CHOICE_RECORD_PREFIX + 'p', '{bad json')
    expect(loadImageChoiceRecord('p')).toBeNull()
  })

  it('localStorage 写失败不抛错，仍返回内存记录', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota')
      },
    })
    const rec = saveImageChoiceResult({ packId: 'p', correct: 4, total: 6, at: 1000 })
    expect(rec).toMatchObject({ packId: 'p', bestCorrect: 4, plays: 1 })
  })

  it('没有 packId 返回 null', () => {
    installFakeStorage()
    expect(saveImageChoiceResult({ packId: '', correct: 1, total: 1 })).toBeNull()
  })
})
