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
