import 'fake-indexeddb/auto'
import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { closeDatabase, deleteDatabase, get, openDatabase } from '@/platform/idb'
import { bootstrapApp } from './bootstrap'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-bootstrap-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
  vi.unstubAllGlobals()
})

function sha(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function bytesOf(value: unknown): Uint8Array {
  return Buffer.from(JSON.stringify(value), 'utf8')
}

function makeFixture() {
  const packId = 'boot-test'
  const version = '1.0.0'
  const pool = {
    ver: '2026.12.7.1',
    count: 1,
    entries: [
      { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
    ],
  }
  const poolBytes = bytesOf(pool)
  const poolManifest = {
    ver: pool.ver,
    count: 1,
    sha256: sha(poolBytes),
    rawBytes: poolBytes.length,
  }
  const poolRoutes = {
    manifestPath: `/content/pool/${packId}.manifest.json`,
    path: `/content/pool/${packId}.json`,
  }
  const pack = {
    packId,
    version,
    schemaVersion: 1,
    name: 'Bootstrap Test',
    modules: ['words'],
    poolRef: { ver: pool.ver, sha256: poolManifest.sha256 },
    words: [{ eid: 'e_aaaaaaaa', order: 1 }],
  }
  const packBytes = bytesOf(pack)
  const manifest = {
    packId,
    version,
    schemaVersion: 1,
    name: pack.name,
    count: 1,
    sha256: sha(packBytes),
    rawBytes: packBytes.length,
    path: 'pack.json',
    poolRef: pack.poolRef,
    pool: poolRoutes,
  }
  const base = `/content/packs/${packId}/${version}`
  const routes = new Map<string, Uint8Array>([
    [`${base}/manifest.json`, bytesOf(manifest)],
    [`${base}/pack.json`, packBytes],
    [poolRoutes.manifestPath, bytesOf(poolManifest)],
    [poolRoutes.path, poolBytes],
  ])
  return { base, routes }
}

function stubRoutes(routes: Map<string, Uint8Array>): void {
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const path = new URL(raw, 'http://localhost').pathname
    const data = routes.get(path)
    if (!data) return new Response('missing', { status: 404 })
    return new Response(new TextDecoder().decode(data), { status: 200 })
  })
}

describe('app bootstrap', () => {
  it('creates a stable device id, installs the starter pack and reports storage', async () => {
    const fixture = makeFixture()
    stubRoutes(fixture.routes)

    const result = await bootstrapApp(db, {
      starterBaseUrl: fixture.base,
      now: 1000,
      requestPersist: false,
    })
    expect(result.deviceId).toMatch(/^dev-[a-f0-9]{8}$/)
    expect(result.starter).toMatchObject({
      installed: true,
      skipped: false,
      packId: 'boot-test',
    })
    expect(result.storage.supported).toBe(false)
    expect(result.persisted).toBe(false)
    expect(await get<Record<string, unknown>>(db, 'settings', 'learning')).toMatchObject({
      currentPackId: 'boot-test',
    })

    const again = await bootstrapApp(db, {
      starterBaseUrl: fixture.base,
      now: 2000,
      requestPersist: false,
    })
    expect(again.deviceId).toBe(result.deviceId)
    expect(again.starter).toMatchObject({ skipped: true, reason: 'present' })
  })

  it('keeps existing content when a pack is already installed', async () => {
    const fixture = makeFixture()
    stubRoutes(fixture.routes)
    await bootstrapApp(db, { starterBaseUrl: fixture.base, requestPersist: false })

    vi.stubGlobal('fetch', async () => {
      throw new Error('must not fetch')
    })
    const again = await bootstrapApp(db, {
      starterBaseUrl: fixture.base,
      requestPersist: false,
    })
    expect(again.starter.skipped).toBe(true)
  })
})
