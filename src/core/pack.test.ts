import { describe, expect, it } from 'vitest'
import {
  assertPack,
  assertPackMatchesManifest,
  compareVersions,
  type PackManifest,
  type WordPack,
} from './pack'

const poolRef = { ver: '2026.12.5.1', sha256: 'a'.repeat(64) }
const parts = [
  { partId: 'p1', name: 'Part 1', order: 1 },
  { partId: 'p2', name: 'Part 2', theme: 'school', order: 2 },
]
const words = [
  { eid: 'e_aaaaaaaa', order: 1, partId: 'p1' },
  { eid: 'e_aaaaaaab', order: 2, partId: 'p1' },
  { eid: 'e_aaaaaaac', order: 3, partId: 'p2' },
  { eid: 'e_aaaaaaad', order: 4, partId: 'p2' },
]

function pack(overrides: Partial<WordPack> = {}): WordPack {
  return {
    packId: 'demo-pack',
    version: '1.0.0',
    schemaVersion: 1,
    name: 'Demo',
    modules: ['words'],
    poolRef,
    parts,
    words,
    ...overrides,
  }
}

function manifest(overrides: Partial<PackManifest> = {}): PackManifest {
  return {
    packId: 'demo-pack',
    version: '1.0.0',
    schemaVersion: 1,
    count: 4,
    sha256: 'b'.repeat(64),
    rawBytes: 100,
    path: 'pack.json',
    poolRef,
    pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
    ...overrides,
  }
}

describe('pack parts contract', () => {
  it('accepts a pack with ordered parts and assigned words', () => {
    expect(() => assertPack(pack())).not.toThrow()
    expect(() => assertPackMatchesManifest(pack(), manifest())).not.toThrow()
  })

  it('accepts a pack without parts and without word.partId', () => {
    const plain = pack({ parts: undefined, words: words.map(({ partId: _partId, ...word }) => word) })
    expect(() => assertPack(plain)).not.toThrow()
  })

  it('accepts parts with eids and lets one word belong to several parts', () => {
    const eidsPack = pack({
      parts: [
        { partId: 'p1', name: 'Part 1', order: 1, eids: ['e_aaaaaaaa', 'e_aaaaaaab'] },
        { partId: 'p2', name: 'Part 2', order: 2, eids: ['e_aaaaaaab', 'e_aaaaaaac'] },
      ],
      words: words.map(({ partId: _partId, ...word }) => word),
    })
    expect(() => assertPack(eidsPack)).not.toThrow()
  })

  it('rejects parts.eids with unknown or duplicate eids', () => {
    const withoutPartId = words.map(({ partId: _partId, ...word }) => word)
    const unknown = pack({
      parts: [{ partId: 'p1', name: 'Part 1', order: 1, eids: ['e_zzzzzzzz'] }],
      words: withoutPartId,
    })
    expect(() => assertPack(unknown)).toThrow(/unknown eid/)
    const duplicated = pack({
      parts: [{ partId: 'p1', name: 'Part 1', order: 1, eids: ['e_aaaaaaaa', 'e_aaaaaaaa'] }],
      words: withoutPartId,
    })
    expect(() => assertPack(duplicated)).toThrow(/duplicate eid in pack.parts/)
  })

  it('rejects a word without partId when parts exist', () => {
    const broken = pack({ words: words.map((word, index) => (index === 0 ? { ...word, partId: undefined } : word)) })
    expect(() => assertPack(broken)).toThrow(/missing partId/)
  })

  it('rejects an unknown or invalid partId', () => {
    expect(() => assertPack(pack({ words: [{ ...words[0], partId: 'p9' }, ...words.slice(1)] }))).toThrow(
      /unknown partId/,
    )
    expect(() => assertPack(pack({ parts: [{ partId: 'P1', name: 'Bad', order: 1 }], words: [] }))).toThrow(
      /invalid partId|words must be non-empty/,
    )
  })

  it('rejects schemaVersion mismatch between pack and manifest', () => {
    expect(() => assertPackMatchesManifest(pack({ schemaVersion: 2 }), manifest())).toThrow(/schemaVersion mismatch/)
  })

  it('compares numeric versions with missing segments as zero', () => {
    expect(compareVersions('2026.12.10', '2026.12.5')).toBe(1)
    expect(compareVersions('2026.12', '2026.12.0')).toBe(0)
    expect(compareVersions('2026.11.9', '2026.12.0')).toBe(-1)
    expect(() => compareVersions('2026.a.1', '2026.12.1')).toThrow(/numeric/)
  })
})
