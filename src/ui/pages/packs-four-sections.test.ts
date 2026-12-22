import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

const packs = read('src/ui/pages/PacksPage.vue')
const css = read('src/ui/components.css')
const spec12 = read('docs/spec/12-前端UI设计.md')
const spec15 = read('docs/spec/15-服务层UI契约.md')

/**
 * D-226：词库商店四个模块分区（背单词 / 真题 / 读课文 / 口语）。
 * 只校验接线与文案口径，不动安装链路与 store-source 契约。
 */
describe('packs page four module sections (D-226)', () => {
  it('defines exactly four sections with distinct names and function hints', () => {
    for (const id of ['words', 'quiz', 'reading', 'speaking']) {
      expect(packs).toContain(`id: '${id}'`)
    }
    for (const name of ['背单词', '真题', '读课文', '口语']) {
      expect(packs).toContain(`name: '${name}'`)
    }
    // 四个分区各带功能说明，不是空壳入口
    expect(packs).toContain("desc: '词库 · 识别 / 词卡 / 朗读 / 拼写'")
    expect(packs).toContain("desc: '按真实题型练习与模拟考'")
    expect(packs).toContain("desc: '双语课文 · 逐句音频 · 点词查义'")
    expect(packs).toContain("desc: 'KET 场景对话 · 录音回答 · 逐轮反馈'")
  })

  it('keeps section state page-local and can start from ?section=', () => {
    expect(packs).toContain('route.query.section')
    expect(packs).toContain(": 'words',")
    expect(packs).not.toContain('localStorage')
    expect(packs).not.toContain('sessionStorage')
  })

  it('scopes packs and groups to the selected section', () => {
    expect(packs).toContain('const sectionPacks = computed(')
    expect(packs).toContain('? packs.value.filter((p) => !p.module)')
    expect(packs).toContain(': packs.value.filter((p) => p.module === section.value)')
    expect(packs).toContain('const sectionGroupDefs = computed<GroupDef[]>(')
    expect(packs).toContain('if (section.value === \'words\') return [...GROUP_DEFS, OTHER_GROUP]')
    expect(packs).toContain('let rows = sectionPacks.value')
    expect(packs).toContain('for (const p of sectionPacks.value)')
    // 模块分区只显示一个分组，词包分区沿用五大类
    expect(packs).toContain('if (section.value !== \'words\') return `section-${section.value}`')
  })

  it('renders the switcher with tablist semantics and registered classes', () => {
    expect(packs).toContain('class="section-switch" role="tablist" aria-label="内容模块"')
    expect(packs).toContain('class="section-switch__item"')
    expect(packs).toContain(':aria-selected="section === s.id"')
    expect(css).toContain('.section-switch {')
    expect(css).toContain('.section-switch__item {')
    expect(css).toContain('.section-switch__item.is-on {')
  })

  it('does not pin a default detail rail on the store page (audit follow-up 2026-12-17)', () => {
    // 原横屏右侧固定「当前词包（强化词）」卡片：未选中也占 260px，已移除；
    // 详情走卡片的 查看 Part / 详情 按钮。
    expect(packs).not.toContain('col-b--detail')
    expect(packs).toContain('content content--float content--split content--packs')
  })

  it('expands module groups by default so packs are installable (audit 2026-12-17)', () => {
    // 回归：section-* 分组 id 不在初始 expanded 表里，旧模板 v-if="expanded[g.id]"
    // 让模块分区「共 1 个包」却看不到卡片，用户无法安装 / 打开。
    expect(packs).toContain('function isExpanded(id: string): boolean')
    expect(packs).toContain("return expanded.value[id] !== false")
    expect(packs).toContain('v-if="isExpanded(g.id)"')
    expect(packs).toContain(':aria-expanded="isExpanded(g.id)"')
  })

  it('keeps the four-section scope in the specs', () => {
    expect(spec12).toContain('四个分区')
    expect(spec15).toContain('四个分区')
  })
})
