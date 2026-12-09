import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  assertPack,
  assertPackCoverage,
  assertPackManifest,
  assertPackMatchesManifest,
  type PackManifest,
  type PoolData,
  type PoolManifest,
  type WordPack,
} from '@/core/pack'

const root = process.cwd()
const packsRoot = resolve(root, 'public/content/packs')

function listPackDirs(): string[] {
  const dirs: string[] = []
  for (const packId of readdirSync(packsRoot)) {
    const packDir = join(packsRoot, packId)
    let versions: string[]
    try {
      versions = readdirSync(packDir)
    } catch {
      continue
    }
    for (const version of versions) {
      const dir = join(packDir, version)
      if (existsSync(join(dir, 'manifest.json'))) dirs.push(dir)
    }
  }
  return dirs
}

describe('shipped content packs', () => {
  it('are reference-only and match the immutable pool', { timeout: 30_000 }, () => {
    const pool = JSON.parse(
      readFileSync(resolve(root, 'content/pool/2026.12.5.1.json'), 'utf8'),
    ) as PoolData
    const poolManifest = JSON.parse(
      readFileSync(resolve(root, 'public/content/pool/2026.12.5.1.manifest.json'), 'utf8'),
    ) as PoolManifest
    const dirs = listPackDirs()
    expect(dirs.length).toBeGreaterThanOrEqual(14)

    for (const dir of dirs) {
      const manifest = JSON.parse(
        readFileSync(join(dir, 'manifest.json'), 'utf8'),
      ) as PackManifest
      assertPackManifest(manifest)
      const packBytes = readFileSync(join(dir, manifest.path))
      expect(packBytes.byteLength).toBe(manifest.rawBytes)
      expect(createHash('sha256').update(packBytes).digest('hex')).toBe(manifest.sha256)

      const pack = JSON.parse(packBytes.toString('utf8')) as WordPack
      assertPack(pack)
      assertPackMatchesManifest(pack, manifest)
      expect(pack.poolRef.ver).toBe(poolManifest.ver)
      expect(pack.poolRef.sha256).toBe(poolManifest.sha256)
      assertPackCoverage(pack, pool)

      for (const word of pack.words) {
        const extra = Object.keys(word).filter(
          (key) => !['eid', 'order', 'task', 'partId'].includes(key),
        )
        expect(extra, `${manifest.packId} embeds teaching fields: ${extra.join(',')}`).toEqual([])
      }
    }
  })
})
