import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const packs = readFileSync(resolve(root, 'src/ui/pages/PacksPage.vue'), 'utf8')
const vocab = readFileSync(resolve(root, 'src/ui/pages/VocabPage.vue'), 'utf8')

/**
 * spec 12 §4.3：词库商店每次重新进入必须恢复默认筛选，不保留上次搜索条件。
 * 实现口径：筛选状态必须是页面内 ref（页面重挂载即重置），
 * 不能放进模块级单例，也不能落 localStorage。
 */
describe('packs page filter reset', () => {
  it('keeps keyword / tab / sort as page-local refs', () => {
    expect(packs).toContain("const keyword = ref('')")
    expect(packs).toContain("const tab = ref<'all' | 'installed' | 'available'>('all')")
    expect(packs).toContain("const sort = ref<'default' | 'name' | 'recent'>('default')")
  })

  it('does not pull filters from a shared store', () => {
    expect(packs).not.toContain('useVocabFilters')
  })

  it('does not persist filters across visits', () => {
    expect(packs).not.toContain('localStorage')
    expect(packs).not.toContain('sessionStorage')
  })
})

/**
 * 词汇表没有「恢复默认筛选」的约束；它的筛选与滚动位置必须一致地保留，
 * 否则返回时会出现「换了内容却停在中间」的割裂状态。
 */
describe('vocab page filter persistence', () => {
  it('takes filters from the shared module-level store', () => {
    expect(vocab).toContain('useVocabFilters')
    expect(vocab).not.toContain("const keyword = ref('')")
  })
})
