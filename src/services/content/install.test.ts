import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { sha256Hex } from '@/platform/http'
import {
  closeDatabase,
  count,
  deleteDatabase,
  get,
  openDatabase,
  put,
} from '@/platform/idb'
import {
  installPackData,
  type InstallData,
} from '@/services/content/install'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const packPath = `${root}public/content/packs/ket-core/2026.12.6.1/pack.json`
const manifestPath = `${root}public/content/packs/ket-core/2026.12.6.1/manifest.json`
const poolPath = `${root}content/pool/2026.12.5.1.json`
const poolManifestPath = `${root}content/pool/2026.12.5.1.manifest.json`

const packBytes = readFileSync(packPath)
const pack = JSON.parse(packBytes.toString('utf8'))
const packManifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const pool = JSON.parse(readFileSync(poolPath, 'utf8'))
const poolManifest = JSON.parse(readFileSync(poolManifestPath, 'utf8'))

function input(overrides: Partial<InstallData> = {}): InstallData {
  return { pack, packManifest, pool, poolManifest, ...overrides }
}

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-install-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('real ket-core installation', () => {
  it('matches the generated pack manifest SHA/bytes', async () => {
    expect(packManifest.count).toBe(82)
    expect(pack.words).toHaveLength(82)
    expect(await sha256Hex(new Uint8Array(packBytes))).toBe(packManifest.sha256)
    expect(packBytes.byteLength).toBe(packManifest.rawBytes)
  })

  it('installs the full real pool and 82-word pack atomically', async () => {
    const result = await installPackData(db, input())
    expect(result).toMatchObject({ installed: true, duplicate: false, packId: 'ket-core', entries: 24079 })
    expect(await count(db, 'entries')).toBe(24079)
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)
    const installed = await get<{ status: string; words: unknown[] }>(db, 'packs', 'ket-core')
    expect(installed?.status).toBe('installed')
    expect(installed?.words).toHaveLength(82)
    const meta = await get<{ ver: string; count: number }>(db, 'meta', 'pool')
    expect(meta).toMatchObject({ ver: '2026.12.5.1', count: 24079 })
    const settings = await get<{ currentPackId: string }>(db, 'settings', 'learning')
    expect(settings?.currentPackId).toBe('ket-core')
  })

  it('keeps an existing current pack instead of switching on install (D-109)', async () => {
    await put(db, 'settings', { k: 'learning', currentPackId: 'another-pack' })
    await installPackData(db, input())
    const settings = await get<{ currentPackId: string }>(db, 'settings', 'learning')
    expect(settings?.currentPackId).toBe('another-pack')
  })

  it('is idempotent for a repeated install', async () => {
    await installPackData(db, input())
    const second = await installPackData(db, input())
    expect(second).toMatchObject({ installed: true, duplicate: true })
    expect(await count(db, 'entries')).toBe(24079)
  })

  it('rejects a pack with an uncovered eid before writing', async () => {
    const brokenPack = structuredClone(pack)
    brokenPack.words[0].eid = 'e_aaaaaaaa'
    await expect(installPackData(db, input({ pack: brokenPack }))).rejects.toThrow(/missing from pool/)
    expect(await count(db, 'entries')).toBe(0)
    expect(await get(db, 'packs', 'ket-core')).toBeUndefined()
  })

  it('rolls back entries if installation is interrupted', async () => {
    const result = await installPackData(db, input({ faultAfterEntries: true }))
    expect(result.aborted).toBe(true)
    expect(await count(db, 'entries')).toBe(0)
    expect(await get(db, 'packs', 'ket-core')).toBeUndefined()
    expect(await get(db, 'meta', 'pool')).toBeUndefined()
  })
})
