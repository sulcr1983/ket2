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
    expect(spellPage).toContain("import { spellTarget } from '@/core/spelling'")
    expect(spellPage).toContain("const answerLength = computed(() => spellTarget")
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
    expect(spellPage).toContain('@click="unfill(i)"')
    expect(spellPage).not.toContain('function backspace()')
    expect(spellPage).toContain('function peek()')
  })

  it('lets a short phrase switch back from keyboard to tiles (D-141)', () => {
    expect(spellPage).toContain('const modeOverride = ref')
    expect(spellPage).toContain('const effectiveMode = computed')
    expect(spellPage).toContain('modeOverride.value = effectiveMode.value')
    expect(spellPage).not.toContain('const mode = ref')
    expect(spellPage).not.toContain('mode.value')
    expect(spellPage).not.toContain('{{ mode ===')
    expect(spellPage).toContain('effectiveMode === \'tiles\'')
  })
})
