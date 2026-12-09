import { beforeEach, describe, expect, it } from 'vitest'
import { resetVocabFilters, useVocabFilters } from '@/ui/composables/vocabFilters'

describe('vocab filters', () => {
  beforeEach(() => {
    resetVocabFilters()
  })

  it('starts from the default filter state', () => {
    const { keyword, bucket, letter, expanded } = useVocabFilters()
    expect(keyword.value).toBe('')
    expect(bucket.value).toBe('all')
    expect(letter.value).toBe('')
    expect(expanded.value).toBeNull()
  })

  it('keeps the filters across separate callers (survives page remount)', () => {
    const first = useVocabFilters()
    first.keyword.value = 'apple'
    first.bucket.value = 'mastered'
    first.letter.value = 'A'
    first.expanded.value = 'e_1'

    // 第二次调用模拟"返回页面后重新 setup"
    const second = useVocabFilters()
    expect(second.keyword.value).toBe('apple')
    expect(second.bucket.value).toBe('mastered')
    expect(second.letter.value).toBe('A')
    expect(second.expanded.value).toBe('e_1')
  })

  it('resets every field', () => {
    const f = useVocabFilters()
    f.keyword.value = 'x'
    f.bucket.value = 'new'
    f.letter.value = 'B'
    f.expanded.value = 'e_2'
    resetVocabFilters()
    expect(f.keyword.value).toBe('')
    expect(f.bucket.value).toBe('all')
    expect(f.letter.value).toBe('')
    expect(f.expanded.value).toBeNull()
  })
})
