import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const home = readFileSync(resolve(root, 'src/ui/pages/HomePage.vue'), 'utf8')

describe('home library entry visual', () => {
  it('uses the prototype three-row list for vocabulary and wrong-book entries', () => {
    expect(home).toContain('class="card list list--compact"')
    expect(home).toContain('class="list__item"')
    expect(home).toContain('>词汇表<')
    expect(home).toContain('>错题本<')
  })

  it('does not use the retired QuickLinkCard or tile grid', () => {
    expect(home).not.toContain('QuickLinkCard')
    expect(home).not.toContain('quick-grid')
    expect(home).not.toContain('card--tile')
  })

  it('keeps all three navigation targets', () => {
    expect(home).toContain("router.push({ name: 'packs' })")
    expect(home).toContain("router.push({ name: 'vocab' })")
    expect(home).toContain("router.push({ name: 'wrongbook' })")
    expect(home).not.toContain('class="stats"')
  })
})
