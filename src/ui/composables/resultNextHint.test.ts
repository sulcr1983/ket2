import { describe, expect, it } from 'vitest'
import { resultNextHint } from '@/ui/composables/resultNextHint'

describe('resultNextHint', () => {
  it('points at targeted practice when there are weak words', () => {
    expect(resultNextHint({ weakCount: 3, settled: true })).toContain('专项复习')
  })

  it('keeps pointing at targeted practice even when settlement is missing', () => {
    // 薄弱词存在时，无论是否结算都该先补弱项，而不是去看收获
    expect(resultNextHint({ weakCount: 1, settled: false })).toContain('专项复习')
  })

  it('points at the reward page only when it will actually be rendered', () => {
    const hint = resultNextHint({ weakCount: 0, settled: true })
    expect(hint).toContain('收获')
  })

  it('does not promise a reward page that is not rendered', () => {
    const hint = resultNextHint({ weakCount: 0, settled: false })
    expect(hint).not.toContain('收获')
    expect(hint).toContain('继续保持')
  })
})
