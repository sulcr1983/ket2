import { describe, expect, it, vi } from 'vitest'
import { watchReveals, type RevealObserverLike } from '@/ui/composables/useReveals'

/** 极简假 DOM：只实现本模块用到的 classList 与查询接口。 */
function makeEl(): { classList: { add(c: string): void; contains(c: string): boolean }; tag: string } {
  const set = new Set<string>()
  return {
    tag: 'div',
    classList: {
      add: (c: string) => void set.add(c),
      contains: (c: string) => set.has(c),
    },
  }
}

function makeRoot(els: ReturnType<typeof makeEl>[]) {
  return {
    querySelectorAll: () => els,
  } as unknown as ParentNode & Node
}

describe('watchReveals', () => {
  it('marks elements visible when IntersectionObserver is unavailable', () => {
    const a = makeEl()
    const b = makeEl()
    const stop = watchReveals({
      root: makeRoot([a, b]),
      createObserver: () => null,
      watchLater: false,
    })
    expect(a.classList.contains('is-in')).toBe(true)
    expect(b.classList.contains('is-in')).toBe(true)
    stop()
  })

  it('observes pending elements and reveals on first intersect only', () => {
    const a = makeEl()
    const observed: Element[] = []
    const unobserved: Element[] = []
    let fire: ((el: Element) => void) | null = null

    const observer: RevealObserverLike = {
      observe: (el) => void observed.push(el),
      unobserve: (el) => void unobserved.push(el),
      disconnect: vi.fn(),
    }

    const stop = watchReveals({
      root: makeRoot([a]),
      createObserver: (onIntersect) => {
        fire = onIntersect
        return observer
      },
      watchLater: false,
    })

    expect(observed).toHaveLength(1)
    fire!(a as unknown as Element)
    expect(a.classList.contains('is-in')).toBe(true)
    expect(unobserved).toHaveLength(1)

    stop()
    expect(observer.disconnect).toHaveBeenCalled()
  })

  it('skips elements that are already revealed', () => {
    const done = makeEl()
    done.classList.add('is-in')
    const fresh = makeEl()
    const observed: Element[] = []

    const stop = watchReveals({
      root: makeRoot([done, fresh]),
      createObserver: () => ({ observe: (el) => void observed.push(el), unobserve: () => {}, disconnect: () => {} }),
      watchLater: false,
    })

    expect(observed).toHaveLength(1)
    stop()
  })

  it('disconnects the mutation observer on cleanup', () => {
    const disconnect = vi.fn()
    const stop = watchReveals({
      root: makeRoot([]),
      createObserver: () => ({ observe: () => {}, unobserve: () => {}, disconnect: () => {} }),
      createMutationObserver: () => ({ disconnect }),
    })
    stop()
    expect(disconnect).toHaveBeenCalled()
  })

  it('reveals on-screen elements after the 2s fallback when the observer never fires', () => {
    const top = makeEl()
    const below = makeEl()
    ;(top as unknown as { getBoundingClientRect: () => { top: number } }).getBoundingClientRect = () => ({ top: 100 })
    ;(below as unknown as { getBoundingClientRect: () => { top: number } }).getBoundingClientRect = () => ({ top: 5000 })

    let fire: (() => void) | null = null
    const cleared: number[] = []

    const stop = watchReveals({
      root: makeRoot([top, below]),
      // 观察器存在但永不回调 —— 最坏情况
      createObserver: () => ({ observe: () => {}, unobserve: () => {}, disconnect: () => {} }),
      watchLater: false,
      setTimer: (fn) => {
        fire = fn
        return 7
      },
      clearTimer: (h) => void cleared.push(h),
      viewportHeight: () => 915,
    })

    expect(top.classList.contains('is-in')).toBe(false)
    fire!()
    expect(top.classList.contains('is-in')).toBe(true)
    expect(below.classList.contains('is-in')).toBe(false)

    stop()
    expect(cleared).toEqual([7])
  })
})
