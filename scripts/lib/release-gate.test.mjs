import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadChangelogEntries } from './changelog-source.mjs'
import { compareVersion, validateRelease } from './release-gate.mjs'

const entry = (over = {}) => ({
  version: '0.1.54',
  date: '2026-12-23',
  title: '更新记录与门禁',
  items: ['完成了新功能'],
  ...over,
})

const passInput = () => ({
  localVersion: '0.1.54',
  entries: [entry(), entry({ version: '0.1.53', date: '2026-12-22' })],
  remoteVersion: '0.1.53',
  remoteDate: '2026-12-22',
})

describe('release gate (D-259)', () => {
  it('passes only when local version is strictly newer and top changelog entry is complete', () => {
    expect(validateRelease(passInput()).ok).toBe(true)
  })

  it('blocks redeploying the same version as production (the missing-changelog case)', () => {
    const result = validateRelease({ ...passInput(), localVersion: '0.1.53', entries: [entry({ version: '0.1.53' }), entry({ version: '0.1.52' })] })
    expect(result.ok).toBe(false)
    expect(result.errors.join(' ')).toMatch(/未高于线上/)
  })

  it('blocks a lower version and numeric compare handles multi-digit parts', () => {
    expect(validateRelease({ ...passInput(), localVersion: '0.1.52' }).ok).toBe(false)
    expect(compareVersion('0.1.54', '0.1.53')).toBeGreaterThan(0)
    expect(compareVersion('0.1.9', '0.1.10')).toBeLessThan(0)
    expect(compareVersion('0.1.53', '0.1.53')).toBe(0)
  })

  it('blocks a missing/incomplete/dated-too-old top changelog entry', () => {
    expect(validateRelease({ ...passInput(), entries: [] }).ok).toBe(false)
    expect(validateRelease({ ...passInput(), entries: [entry({ version: '0.1.53' })] }).ok).toBe(false)
    expect(validateRelease({ ...passInput(), entries: [entry({ title: '  ' })] }).ok).toBe(false)
    expect(validateRelease({ ...passInput(), entries: [entry({ items: [' ', ''] })] }).ok).toBe(false)
    expect(validateRelease({ ...passInput(), entries: [entry({ date: '2026-13-99' })] }).ok).toBe(false)
    expect(validateRelease({ ...passInput(), entries: [entry({ date: '2026-12-21' })] }).ok).toBe(false)
  })

  it('fails closed when the remote version cannot be determined', () => {
    const result = validateRelease({ ...passInput(), remoteVersion: '', remoteDate: '' })
    expect(result.ok).toBe(false)
    expect(result.errors.join(' ')).toMatch(/未取得线上版本/)
  })
})

describe('changelog source loader (D-258/D-259)', () => {
  it('loads APP_CHANGELOG from the real changelog.ts and matches package.json top version', () => {
    const root = process.cwd()
    const entries = loadChangelogEntries(root)
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
    expect(entries.length).toBeGreaterThan(0)
    expect(entries[0].version).toBe(pkg.version)
    expect(entries[0].items.length).toBeGreaterThan(0)
  })
})
