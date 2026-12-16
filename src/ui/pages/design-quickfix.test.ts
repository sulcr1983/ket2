import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

/**
 * 设计系统体检 + 快改样板（D-217 / T-176）
 *
 * 列表页 VocabPage 与设置页 MePage 是后续推广的样板：
 * 交互 hover 只在指针设备生效、列表摘要条、操作错误不顶掉列表、
 * 保存反馈区分 ok/error 语义、待确认导入不出现第二个主按钮。
 */
describe('design system quick-fix samples (D-217 / T-176)', () => {
  const components = read('src/ui/components.css')
  const vocab = read('src/ui/pages/VocabPage.vue')
  const me = read('src/ui/pages/MePage.vue')
  const spec = read('docs/spec/14-UI设计规范.md')

  it('adds hover feedback for hover-capable pointers and disabled cursors', () => {
    expect(components).toContain('@media (hover: hover)')
    for (const selector of [
      '.btn--primary:hover',
      '.btn--secondary:hover',
      '.list__item:hover',
      '.vlist--rows .vlist__row:hover',
      '.wrong-row:hover',
      '.chip--outline:hover:not(.is-on):not(:disabled)',
    ]) {
      expect(components).toContain(selector)
    }
    expect(components).toContain('cursor: not-allowed;')
  })

  it('registers the list summary bar and tint-card ok banner contrast', () => {
    expect(components).toContain('.list-summary {')
    expect(components).toContain('.card--tint .banner--ok {')
    expect(components).toContain('.banner--stack {')
    expect(spec).toContain('#### 3.6.8 列表摘要条 `.list-summary`（D-217')
  })

  it('vocabulary list shows summary bar, keeps action errors inline and adds aria state', () => {
    expect(vocab).toContain('class="list-summary"')
    expect(vocab).toContain('筛选后 ${filtered.length} / 共 ${items.length} 词')
    expect(vocab).toContain('@click="resetVocabFilters()"')
    expect(vocab).toContain('actionError.value = userText(e)')
    expect(vocab).toContain(':aria-pressed="bucket === b[0]"')
    expect(vocab).toContain(':aria-pressed="letter === l"')
    expect(vocab).toContain('function rowLabel(')
    expect(vocab).toContain(':aria-label="rowLabel(row.item)"')
    expect(vocab).toContain('class="empty" role="alert"')
    expect(vocab).not.toContain('共 {{ filtered.length }} 词')
  })

  it('settings page exposes typed feedback and keeps a single primary action', () => {
    expect(me).toContain('function showMessage(')
    expect(me).toContain(":class=\"messageTone === 'error' ? 'banner--error' : 'banner--ok'\"")
    expect(me).toContain(":role=\"messageTone === 'error' ? 'alert' : 'status'\"")
    expect(me).toContain(':aria-pressed="settings?.wordPerDay === n"')
    expect(me).toContain(':aria-pressed="settings?.revLimit === o.value"')
    expect(me).toContain(":class=\"importMode === 'replace' ? 'btn--danger' : 'btn--list'\"")
    expect(me).toContain('class="banner banner--warn banner--stack"')
    expect(me).toContain('class="banner banner--error" role="alert"')
    expect(me).toContain('class="banner banner--ok" role="status"')
  })
})
