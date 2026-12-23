import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const spellPage = readFileSync(
  resolve(process.cwd(), 'src/ui/pages/SpellPage.vue'),
  'utf8',
)

describe('spelling page tile wiring', () => {
  it('uses the shared deterministic tile builder', () => {
    expect(spellPage).toContain("import { buildSpellingTiles } from '@/core/spelling-tiles'")
    expect(spellPage).toContain('buildSpellingTiles(w, { distractors: 0 })')
    // 2026-12-11：新增 normalizeSpelling 用于词组分段显示（a lot of → a / lot / of）
    expect(spellPage).toContain("import { spellTarget, normalizeSpelling } from '@/core/spelling'")
    expect(spellPage).toContain("const answerLength = computed(() => spellTarget")
    expect(spellPage).toContain('const segments = computed')
  })

  it('does not use the old inline shuffle implementation', () => {
    expect(spellPage).not.toContain('const pool = \'abcdefghijklmnopqrstuvwxyz\'')
    expect(spellPage).not.toContain("const j = (seed + i * 13) % (i + 1)")
  })

  it('requires a full-length answer before submitting tiles', () => {
    expect(spellPage).toContain('typedWord.value.length === answerLength.value')
    expect(spellPage).toContain(':primary-disabled="!revealed && !canSubmit"')
  })

  it('keeps peek and lets filled slots remove letters (D-115)', () => {
    expect(spellPage).toContain('function unfill(')
    // 2026-12-11：改用分段模型的绝对索引（等价于原 v-for 下标，但支持词组分组）
    expect(spellPage).toContain('@click="unfill(s.index)"')
    expect(spellPage).not.toContain('function backspace()')
    expect(spellPage).toContain('function peek()')
  })

  it('reveals the spelling only while the hint button is held (D-254)', () => {
    // 按住显示 / 松手隐藏：指针与键盘两条路径都必须齐备，缺一边就变成「只给鼠标用」
    expect(spellPage).toContain('function unpeek(')
    expect(spellPage).toContain('@pointerdown="peek"')
    expect(spellPage).toContain('@pointerup="unpeek"')
    expect(spellPage).toContain('@pointercancel="unpeek"')
    expect(spellPage).toContain('@pointerleave="unpeek"')
    expect(spellPage).toContain('@keydown.space.prevent="peek"')
    expect(spellPage).toContain('@keyup.space="unpeek"')
    expect(spellPage).toContain('@keydown.enter.prevent="peek"')
    expect(spellPage).toContain('@keyup.enter="unpeek"')
    // D-166 的定时器形态必须彻底移除：留着松手仍会被定时器延后隐藏
    expect(spellPage).not.toContain('PEEK_MS')
    expect(spellPage).not.toContain('clearPeekTimer')
    // disabled 会吞掉 pointerup，按住期间绝不能禁用按钮
    expect(spellPage).not.toContain(':disabled="peeked"')
    // 移动端长按要屏蔽系统手势，否则「按住看」变成「长按选中 / 复制气泡」
    expect(spellPage).toContain('btn--hold')
    const css = readFileSync(resolve(process.cwd(), 'src/ui/components.css'), 'utf8')
    expect(css).toMatch(/\.btn--hold\s*\{[^}]*-webkit-touch-callout:\s*none/)
    expect(css).toMatch(/\.btn--hold\s*\{[^}]*touch-action:\s*manipulation/)
  })

  it('persists the user choice so the next word keeps it (D-162)', () => {
    expect(spellPage).toContain('const modeOverride = ref')
    expect(spellPage).toContain('const effectiveMode = computed')
    // 切换后必须写回设置，否则用户改了之后下一词又变回去（用户实测反馈的 bug）
    expect(spellPage).toContain('await updateLearningSettings(db, { spellMode: next })')
    expect(spellPage).not.toContain('const mode = ref')
    expect(spellPage).not.toContain('mode.value')
    expect(spellPage).not.toContain('{{ mode ===')
    expect(spellPage).toContain('effectiveMode === \'tiles\'')
  })
})
