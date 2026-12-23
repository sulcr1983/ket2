import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

describe('word card full-detail shortcut (D-242)', () => {
  it('routes vocabulary taps and the word card to a standalone full-detail page', () => {
    const card = read('src/ui/pages/CardPage.vue')
    const vocab = read('src/ui/pages/VocabPage.vue')
    const detail = read('src/ui/pages/WordDetailPage.vue')
    // 词卡「查看详情」跳独立详情页（D-260：带 from=learn + packId，详情页据此显示「接下一个」）
    expect(card).toContain('aria-label="查看详情"')
    expect(card).toContain('@click="openFullDetail"')
    expect(card).toContain("router.push({ name: 'wordDetail', query: q })")
    expect(card).toContain("from: 'learn'")
    // 词汇表点词跳同一独立详情页，且不再内嵌 Sheet / 右侧详情栏
    expect(vocab).toContain("router.push({ name: 'wordDetail', query: { eid } })")
    expect(vocab).not.toContain('SheetShell')
    expect(vocab).not.toContain('<WordDetailPanel')
    // 独立详情页读 route.query.eid 并复用 WordDetailPanel 展示全字段
    expect(detail).toContain('route.query.eid')
    expect(detail).toContain('<WordDetailPanel')
  })

  it('keeps the primary learning action on the right side of the bottom bar', () => {
    const shell = read('src/ui/components/LearnShell.vue')
    const css = read('src/ui/components.css')
    expect(shell).toContain('class="learn-foot__spacer"')
    expect(shell).toContain('class="btn btn--primary"')
    expect(shell).not.toContain('class="btn btn--primary btn--block"')
    expect(css).toContain('.learn-foot__spacer {')
    expect(css).toContain('flex: 1 1 auto;')
  })
})
