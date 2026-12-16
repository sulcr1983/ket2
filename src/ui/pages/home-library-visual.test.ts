import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const home = readFileSync(resolve(root, 'src/ui/pages/HomePage.vue'), 'utf8')

describe('home library entry visual', () => {
  it('uses the D-197 tool grid for vocabulary and wrong-book entries', () => {
    expect(home).toContain('class="card vocab-card"')
    expect(home).toContain('class="tools"')
    expect(home).toContain('class="tool"')
    expect(home).toContain('>词汇表<')
    expect(home).toContain('>错题本<')
  })

  it('shows real numbers instead of static copy', () => {
    expect(home).toContain('已学 {{ seenCount }} 词')
    expect(home).toContain('{{ wrongLabel }}')
    expect(home).toContain('listWrongBook')
  })

  it('hides the two data entries until a pack is chosen (D-087)', () => {
    const dataEntries = home.match(/<button\s+v-if="hasPack"[\s\S]*?<\/button>/g) ?? []
    expect(dataEntries).toHaveLength(2)
    expect(home).toContain('选好词库后，这里会出现词汇表和错题本。')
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
