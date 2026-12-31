import { beforeEach, describe, expect, it } from 'vitest'
import {
  GAME_COVERAGE_MAX_EIDS,
  addGameCoverage,
  loadGameCoverage,
  orderByCoverage,
  pickByCoverage,
  resetGameCoverage,
} from './coverage'

class MemoryStorage implements Storage {
  private map = new Map<string, string>()
  get length(): number {
    return this.map.size
  }
  clear(): void {
    this.map.clear()
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null
  }
  removeItem(key: string): void {
    this.map.delete(key)
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value)
  }
}

describe('game coverage', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: new MemoryStorage(),
      configurable: true,
      writable: true,
    })
  })

  it('没有记录时返回空集', () => {
    const c = loadGameCoverage('whack-a-mole', 'ket-core-parts')
    expect(c.covered).toBe(0)
    expect(c.eids.size).toBe(0)
  })

  it('累加时去重，并持久化到 localStorage', () => {
    expect(addGameCoverage('whack-a-mole', 'p1', ['a', 'b', 'a'])).toBe(2)
    expect(addGameCoverage('whack-a-mole', 'p1', ['b', 'c'])).toBe(3)
    const c = loadGameCoverage('whack-a-mole', 'p1')
    expect([...c.eids].sort()).toEqual(['a', 'b', 'c'])
  })

  it('不同游戏 / 不同词库互不影响', () => {
    addGameCoverage('whack-a-mole', 'p1', ['a'])
    addGameCoverage('memory-match', 'p1', ['b'])
    addGameCoverage('whack-a-mole', 'p2', ['c'])
    expect(loadGameCoverage('whack-a-mole', 'p1').covered).toBe(1)
    expect(loadGameCoverage('memory-match', 'p1').covered).toBe(1)
    expect(loadGameCoverage('whack-a-mole', 'p2').covered).toBe(1)
  })

  it('reset 后清空', () => {
    addGameCoverage('town-3d', 'p1', ['a', 'b'])
    resetGameCoverage('town-3d', 'p1')
    expect(loadGameCoverage('town-3d', 'p1').covered).toBe(0)
  })

  it('空 id 或坏数据不抛错', () => {
    expect(addGameCoverage('', 'p1', ['a'])).toBe(0)
    expect(loadGameCoverage('x', 'y').covered).toBe(0)
    localStorage.setItem('ket2:game:coverage:x:y', '{bad json')
    expect(loadGameCoverage('x', 'y').covered).toBe(0)
  })

  it('限制记录数量', () => {
    const many = Array.from({ length: GAME_COVERAGE_MAX_EIDS + 50 }, (_, i) => `e${i}`)
    expect(addGameCoverage('listen-match', 'p', many)).toBe(GAME_COVERAGE_MAX_EIDS)
  })

  it('orderByCoverage 把未练过的词排前面且不修改入参', () => {
    const words = [{ eid: 'a' }, { eid: 'b' }, { eid: 'c' }, { eid: 'd' }]
    const out = orderByCoverage(words, new Set(['a', 'c']))
    expect(out.map((w) => w.eid)).toEqual(['b', 'd', 'a', 'c'])
    expect(words.map((w) => w.eid)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('pickByCoverage 优先未练过的词，数量不足才用练过的补', () => {
    const words = [{ eid: 'a' }, { eid: 'b' }, { eid: 'c' }, { eid: 'd' }]
    const covered = new Set(['a', 'b'])
    const picked = pickByCoverage(words, covered, 2, () => 0)
    expect(picked.map((w) => w.eid).sort()).toEqual(['c', 'd'])
    const picked3 = pickByCoverage(words, covered, 3, () => 0)
    expect(picked3).toHaveLength(3)
    expect(picked3.slice(0, 2).map((w) => w.eid).sort()).toEqual(['c', 'd'])
  })

  it('pickByCoverage 在同一个池上连续两局给出不同的词（下一关换词）', () => {
    const words = Array.from({ length: 40 }, (_, i) => ({ eid: `e${i}` }))
    const first = pickByCoverage(words, new Set(), 6, mulberry(1))
    const covered = new Set(first.map((w) => w.eid))
    const second = pickByCoverage(words, covered, 6, mulberry(2))
    expect(second).toHaveLength(6)
    // 上一局练过的 6 个词不应再出现在下一局（池子足够大时）
    expect(second.some((w) => covered.has(w.eid))).toBe(false)
    expect(first.map((w) => w.eid)).not.toEqual(second.map((w) => w.eid))
  })

  it('pickByCoverage 计数为 0 或空池返回空数组', () => {
    expect(pickByCoverage([{ eid: 'a' }], new Set(), 0)).toEqual([])
    expect(pickByCoverage([], new Set(), 5)).toEqual([])
  })
})

/** 确定性随机源，避免测试依赖 Math.random。 */
function mulberry(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
