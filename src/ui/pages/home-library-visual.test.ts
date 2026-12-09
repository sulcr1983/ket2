import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const home = readFileSync(resolve(root, 'src/ui/pages/HomePage.vue'), 'utf8')

describe('home library entry visual', () => {
  it('uses registered compact card and tile classes for library entries', () => {
    expect(home).toContain('card card--row card--current')
    expect(home).toContain('card card--tile card--sky')
    expect(home).toContain('card card--tile card--violet')
    expect(home).toContain('class="stats"')
  })

  it('does not use the old compact list for the home library block', () => {
    expect(home).not.toContain('class="card list list--compact"')
  })

  it('keeps all three navigation targets', () => {
    expect(home).toContain("router.push({ name: 'packs' })")
    expect(home).toContain("router.push({ name: 'vocab' })")
    expect(home).toContain("router.push({ name: 'wrongbook' })")
  })
})
