import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PackManifest, PoolData, PoolManifest, WordPack } from '@/core/pack'
import { closeDatabase, count, deleteDatabase, get, openDatabase } from '@/platform/idb'
import { getPackDetail } from '@/services/content/catalog'
import { installPackData } from '@/services/content/install'
import { buildNewSessionPlan } from '@/services/learning/queue'
import { ensureStarterPack } from './starter'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-starter-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
  vi.unstubAllGlobals()
})

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(resolve(process.cwd(), path), 'utf8')) as T
}

function stubPublicFetch(): void {
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const pathname = new URL(raw, 'http://localhost').pathname
    const data = readFileSync(resolve(process.cwd(), 'public', `.${pathname}`))
    return new Response(data, { status: 200 })
  })
}

describe('starter pack bootstrap', () => {
  it('installs the bundled multi-part pack on an empty database', async () => {
    stubPublicFetch()
    const result = await ensureStarterPack(db)

    expect(result).toMatchObject({
      installed: true,
      skipped: false,
      packId: 'ket-core-parts',
      version: '2026.12.7.1',
      entries: 24079,
    })
    const pack = await get<Record<string, unknown>>(db, 'packs', 'ket-core-parts')
    expect(pack).toMatchObject({ schemaVersion: 1, status: 'installed' })
    const parts = pack?.parts as Array<{ partId: string }>
    expect(parts.map((part) => part.partId)).toEqual(['p1', 'p2'])
    const words = pack?.words as Array<{ partId?: string }>
    expect(words).toHaveLength(82)
    expect(words.every((word) => word.partId === 'p1' || word.partId === 'p2')).toBe(true)
    expect(await get<Record<string, unknown>>(db, 'settings', 'learning')).toMatchObject({
      currentPackId: 'ket-core-parts',
    })

    const detail = await getPackDetail(db, 'ket-core-parts')
    expect(detail?.parts).toHaveLength(2)

    const again = await ensureStarterPack(db)
    expect(again).toMatchObject({
      installed: false,
      skipped: true,
      reason: 'present',
      packId: 'ket-core-parts',
    })
  })

  it('keeps an already installed pack instead of replacing it', async () => {
    const pack = readJson<WordPack>('public/content/packs/ket-core/2026.12.6.1/pack.json')
    const packManifest = readJson<PackManifest>(
      'public/content/packs/ket-core/2026.12.6.1/manifest.json',
    )
    const pool = readJson<PoolData>('public/content/pool/2026.12.5.1.json')
    const poolManifest = readJson<PoolManifest>('public/content/pool/2026.12.5.1.manifest.json')
    await installPackData(db, { pack, packManifest, pool, poolManifest })

    vi.stubGlobal('fetch', async () => {
      throw new Error('starter install must not run')
    })
    const result = await ensureStarterPack(db)

    expect(result).toMatchObject({ installed: false, skipped: true, packId: 'ket-core' })
    expect(await count(db, 'packs')).toBe(1)
    expect(await get<Record<string, unknown>>(db, 'packs', 'ket-core')).toMatchObject({
      status: 'installed',
    })
  })

  it('builds new-word queues from the requested Part only', async () => {
    stubPublicFetch()
    await ensureStarterPack(db)

    const part1 = await buildNewSessionPlan(db, 'ket-core-parts', { partId: 'p1', now: 1000 })
    const part2 = await buildNewSessionPlan(db, 'ket-core-parts', { partId: 'p2', now: 1000 })

    expect(part1.remainingQuota).toBe(15)
    expect(part1.items).toHaveLength(15)
    expect(part1.items.every((item) => item.word.partId === 'p1')).toBe(true)
    expect(part2.items).toHaveLength(15)
    expect(part2.items.every((item) => item.word.partId === 'p2')).toBe(true)
  })
})
