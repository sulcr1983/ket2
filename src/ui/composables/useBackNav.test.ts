import { describe, expect, it } from 'vitest'
import {
  clearScrollMemory,
  getScrollMemory,
  resolveBackTarget,
  shouldRememberScroll,
} from '@/ui/composables/useBackNav'

describe('resolveBackTarget', () => {
  it('uses history when the app has an in-app back entry', () => {
    // null 表示调用方执行 router.back()
    expect(resolveBackTarget(true, { name: 'words' })).toBeNull()
  })

  it('falls back to the declared target on a fresh landing', () => {
    const fallback = { name: 'packs' }
    expect(resolveBackTarget(false, fallback)).toEqual(fallback)
  })

  it('keeps the fallback object identity so callers can pass route objects', () => {
    const fallback = { name: 'pack', params: { packId: 'p1' } }
    expect(resolveBackTarget(false, fallback)).toBe(fallback)
  })
})

describe('scroll restoration whitelist', () => {
  it('remembers list and settings pages', () => {
    for (const name of [
      'home',
      'words',
      'stats',
      'packs',
      'pack',
      'parts',
      'vocab',
      'wrongbook',
      'me',
      'wordSettings',
    ]) {
      expect(shouldRememberScroll(name)).toBe(true)
    }
  })

  it('never restores scroll inside the four learning gates', () => {
    // 换词时页面结构会变，恢复旧位置会让用户看到上一词的残留滚动
    for (const name of ['quiz', 'card', 'read', 'spell', 'result', 'reward']) {
      expect(shouldRememberScroll(name)).toBe(false)
    }
  })

  it('treats missing or unknown route names as not rememberable', () => {
    expect(shouldRememberScroll(undefined)).toBe(false)
    expect(shouldRememberScroll(null)).toBe(false)
    expect(shouldRememberScroll('someFuturePage')).toBe(false)
  })
})

describe('scroll memory store', () => {
  it('starts empty and can be cleared', () => {
    clearScrollMemory()
    expect(getScrollMemory().size).toBe(0)
  })

  it('returns a copy so callers cannot mutate internal state', () => {
    const snapshot = getScrollMemory()
    expect(snapshot).toBeInstanceOf(Map)
    expect(snapshot.size).toBe(0)
  })
})
