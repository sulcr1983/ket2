import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const home = readFileSync(resolve(root, 'src/ui/pages/HomePage.vue'), 'utf8')

describe('home library entry visual', () => {
  it('uses the shared QuickLinkCard for vocabulary and wrong-book entries', () => {
    expect(home).toContain("import QuickLinkCard from '@/ui/components/QuickLinkCard.vue'")
    expect(home).toContain('class="quick-grid"')
    expect(home).toContain('title="词汇表"')
    expect(home).toContain('title="错题本"')
    expect(home).not.toContain('card--tile')
  })

  it('keeps the store entry as a current-pack row, not a hardcoded tile', () => {
    expect(home).toContain('card card--row card--current')
    expect(home).not.toContain('class="stats"')
  })

  it('keeps all three navigation targets', () => {
    expect(home).toContain("router.push({ name: 'packs' })")
    expect(home).toContain("router.push({ name: 'vocab' })")
    expect(home).toContain("router.push({ name: 'wrongbook' })")
  })
})
