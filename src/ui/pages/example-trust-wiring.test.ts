import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const cardPage = readFileSync(resolve(process.cwd(), 'src/ui/pages/CardPage.vue'), 'utf8')

describe('card example trust wiring', () => {
  it('hides kidSrc=auto template examples (D-137)', () => {
    expect(cardPage).toContain("if (src === 'auto') return null")
    expect(cardPage).toContain('const kidExTrusted = computed')
  })

  it('falls back to V1 tip/tipZh when the teaching example is untrusted (D-137)', () => {
    expect(cardPage).toContain('const tip = str(raw.tip)')
    expect(cardPage).toContain('return { en: tip, zh: str(raw.tipZh) }')
  })

  it('only shows the example audio button for trusted examples (D-137)', () => {
    expect(cardPage).toContain('media?.exampleAudio && exampleAudioTrusted')
  })

  it('trusts hand / v1-tip / gloss sources (D-147)', () => {
    expect(cardPage).toContain("new Set(['hand', '', 'v1-tip', 'gloss'])")
    expect(cardPage).not.toContain("new Set(['hand', ''])")
  })
})
