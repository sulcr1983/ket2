import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

const parts = read('src/ui/pages/PartsPage.vue')
const css = read('src/ui/patterns.css')

/**
 * D-234：已完成 Part 的「重学这个 Part」——整段 drill 重练，零 FSRS。
 * 只校验接线与结构，不改 new/review 队列与 FSRS 语义。
 */
describe('PartsPage 已完成 Part 重学（D-234）', () => {
  it('重学按钮走 drill + 全量 eids（零 FSRS）', () => {
    expect(parts).toContain('function openRestart')
    expect(parts).toContain("kind: 'drill'")
    expect(parts).toContain('eids: eids.join')
    expect(parts).toContain('partWords(pack, partId).map')
  })

  it('仅已完成 Part 显示重学按钮，主点击区仍是 new', () => {
    expect(parts).toContain('v-if="p.done"')
    expect(parts).toContain('重学这个 Part')
    expect(parts).toContain('@click="openPart(p.partId)"')
  })

  it('侧栏接下来学在 focusPart.done 时走 openRestart', () => {
    expect(parts).toContain(
      'focusPart.done ? openRestart(focusPart.partId) : openPart(focusPart.partId)',
    )
  })

  it('卡片用外层容器避免 button 嵌套，且样式用 parts-grid--restart 隔离', () => {
    expect(parts).toContain('parts-grid parts-grid--restart')
    expect(parts).toContain('class="part-item"')
    expect(css).toContain('.parts-grid--restart > .part-item')
  })
})
