import { describe, expect, it } from 'vitest'
import type { VocabularyItem } from '@/services/learning/library'
import { buildAnkiCsv, csvField, toAnkiRows } from './anki-csv'

function item(partial: Partial<VocabularyItem> & { w: string }): VocabularyItem {
  return {
    packId: 'ket-core',
    eid: 'e_aaaaaaaa',
    zh: '',
    bucket: 'new',
    wrong: false,
    wrongCount: 0,
    fav: false,
    ...partial,
  } as unknown as VocabularyItem
}

describe('Anki CSV export (D-250)', () => {
  it('escapes commas, quotes and newlines per RFC 4180', () => {
    expect(csvField('plain')).toBe('plain')
    expect(csvField('a,b')).toBe('"a,b"')
    expect(csvField('say "hi"')).toBe('"say ""hi"""')
    expect(csvField('line1\nline2')).toBe('"line1\nline2"')
  })

  it('builds Anki-importable CSV with header hints and one row per word', () => {
    const csv = buildAnkiCsv([
      item({ w: 'cat', ph: 'kæt', zh: 'n. 猫', examples: [{ en: 'I have a cat.' }] }),
      item({ w: 'a, b', zh: '含逗号' }),
    ])
    const lines = csv.trimEnd().split('\n')
    expect(lines[0]).toBe('#separator:Comma')
    expect(lines[1]).toBe('#columns:Word,Phonetic,Meaning,Example')
    expect(lines[2]).toBe('cat,kæt,n. 猫,I have a cat.')
    expect(lines[3]).toBe('"a, b",,含逗号,')
  })

  it('falls back to kidEx for the example column', () => {
    const rows = toAnkiRows([
      item({ w: 'dog', zh: 'n. 狗', kidEx: { en: 'A dog runs.', zh: '狗跑。' } }),
    ])
    expect(rows[0]).toEqual({
      word: 'dog',
      phonetic: '',
      meaning: 'n. 狗',
      example: 'A dog runs.',
    })
  })

  it('returns only the two header lines for an empty list', () => {
    expect(buildAnkiCsv([])).toBe('#separator:Comma\n#columns:Word,Phonetic,Meaning,Example\n')
  })
})