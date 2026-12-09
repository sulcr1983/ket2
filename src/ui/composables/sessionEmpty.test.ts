import { describe, expect, it } from 'vitest'
import { emptyActionRoute, emptySessionCopy } from '@/ui/composables/sessionEmpty'

describe('emptySessionCopy', () => {
  it('sends a finished new-word session to review', () => {
    const copy = emptySessionCopy('new')
    expect(copy.action).toBe('review')
    expect(copy.title).toContain('学完')
  })

  it('sends a review session with no due words to new words', () => {
    const copy = emptySessionCopy('review')
    expect(copy.action).toBe('new')
    expect(copy.title).toContain('没有到期')
  })

  it('sends drill and browse with nothing to practise back', () => {
    for (const kind of ['drill', 'browse']) {
      const copy = emptySessionCopy(kind)
      expect(copy.action).toBe('back')
      expect(copy.hint).not.toContain('错误')
    }
  })

  it('falls back to the new-word copy for unknown kinds', () => {
    for (const kind of [undefined, null, '', 'somethingElse']) {
      expect(emptySessionCopy(kind).action).toBe('review')
    }
  })

  it('never describes an empty session as an error', () => {
    // 契约 §1.4：三种空态都不是错误，文案不得出现惩罚/报错措辞
    for (const kind of ['new', 'review', 'drill', 'browse'] as const) {
      const copy = emptySessionCopy(kind)
      expect(`${copy.title}${copy.hint}${copy.actionLabel}`).not.toMatch(/失败|错误|异常/)
    }
  })
})

describe('emptyActionRoute', () => {
  it('routes a finished new-word session to review', () => {
    expect(emptyActionRoute(emptySessionCopy('new'), 'p1')).toEqual({
      name: 'quiz',
      params: { packId: 'p1' },
      query: { kind: 'review' },
    })
  })

  it('routes an empty review session to new words', () => {
    expect(emptyActionRoute(emptySessionCopy('review'), 'p1')).toEqual({
      name: 'quiz',
      params: { packId: 'p1' },
      query: { kind: 'new' },
    })
  })

  it('returns null for back so the page keeps its own exit', () => {
    expect(emptyActionRoute(emptySessionCopy('drill'), 'p1')).toBeNull()
  })

  it('returns null when there is no pack to navigate into', () => {
    expect(emptyActionRoute(emptySessionCopy('new'), '')).toBeNull()
  })
})
