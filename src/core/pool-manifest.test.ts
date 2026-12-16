import { describe, expect, it } from 'vitest'
import { assertPoolManifest } from './pack'

describe('pool manifest gzipBytes validation', () => {
  const base = {
    ver: '2026.12.11.3',
    count: 1,
    sha256: 'a'.repeat(64),
    rawBytes: 100,
  }

  it('accepts a positive gzipBytes and rejects non-positive values', () => {
    expect(() => assertPoolManifest({ ...base, gzipBytes: 60 })).not.toThrow()
    expect(() => assertPoolManifest({ ...base, gzipBytes: 0 })).toThrow(/gzipBytes/)
    expect(() => assertPoolManifest({ ...base, gzipBytes: -1 })).toThrow(/gzipBytes/)
  })
})
