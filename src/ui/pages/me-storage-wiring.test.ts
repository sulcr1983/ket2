import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(
  resolve(process.cwd(), 'src/ui/pages/MePage.vue'),
  'utf8',
)

describe('settings storage and information architecture', () => {
  it('shows persistence feedback inside the storage card', () => {
    expect(source).toContain('storageNote')
    expect(source).toContain('requestPersistentStorage')
    expect(source).toContain("storage?.persisted === true")
  })

  it('does not duplicate learning navigation inside settings', () => {
    expect(source).not.toContain("router.push({ name: 'packs' })")
    expect(source).not.toContain("router.push({ name: 'vocab' })")
    expect(source).not.toContain("router.push({ name: 'wrongbook' })")
    expect(source).toContain("router.push({ name: 'xunfei' })")
  })

  it('offers Anki CSV export for the current word pack and the wrong book (D-250)', () => {
    expect(source).toContain('buildAnkiCsv')
    expect(source).toContain('listVocabulary(db)')
    expect(source).toContain('listWrongBook(db)')
    expect(source).toContain("doExportAnkiCsv('words')")
    expect(source).toContain("doExportAnkiCsv('wrong')")
  })
})
