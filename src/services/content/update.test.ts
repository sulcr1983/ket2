import 'fake-indexeddb/auto'
import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PackManifest, PoolData, PoolManifest, WordPack } from '@/core/pack'
import { closeDatabase, count, deleteDatabase, get, openDatabase, put } from '@/platform/idb'
import { downloadPack } from './download'
import { installPackData } from './install'
import {
  applyPackUpdate,
  applyPendingUpdate,
  checkPackUpdate,
  discardPendingUpdate,
  rollbackPackUpdate,
  uninstallPack,
} from './update'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-update-${Date.now()}-${Math.random()}`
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

interface VersionFixture {
  pack: WordPack
  packManifest: PackManifest
  pool: PoolData
  poolManifest: PoolManifest
  routes: Map<string, Uint8Array>
  base: string
  poolBytes: Uint8Array
}

function makeVersion(
  packId: string,
  version: string,
  poolVer: string,
  zh: string,
): VersionFixture {
  const pool = {
    ver: poolVer,
    count: 2,
    entries: [
      { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh }] },
      { eid: 'e_aaaaaaab', slug: 'pear', w: 'pear', senses: [{ sid: 's_aaab', zh: '梨' }] },
    ],
  }
  const poolBytes = bytesOf(pool)
  const poolManifest = {
    ver: poolVer,
    count: pool.count,
    sha256: sha(poolBytes),
    rawBytes: poolBytes.length,
  }
  const poolManifestBytes = bytesOf(poolManifest)
  const poolRoutes = {
    manifestPath: `/content/pool/${packId}-${version}.manifest.json`,
    path: `/content/pool/${packId}-${version}.json`,
  }
  const pack = {
    packId,
    version,
    schemaVersion: 1,
    name: 'Update Fixture',
    modules: ['words'],
    poolRef: { ver: poolVer, sha256: poolManifest.sha256 },
    words: [
      { eid: 'e_aaaaaaaa', order: 1 },
      { eid: 'e_aaaaaaab', order: 2 },
    ],
  }
  const packBytes = bytesOf(pack)
  const manifest = {
    packId,
    version,
    schemaVersion: 1,
    name: pack.name,
    count: pack.words.length,
    sha256: sha(packBytes),
    rawBytes: packBytes.length,
    path: 'pack.json',
    poolRef: pack.poolRef,
    pool: poolRoutes,
  }
  const manifestBytes = bytesOf(manifest)
  const base = `/content/packs/${packId}/${version}`
  const routes = new Map<string, Uint8Array>([
    [`${base}/manifest.json`, manifestBytes],
    [`${base}/pack.json`, packBytes],
    [poolRoutes.manifestPath, poolManifestBytes],
    [poolRoutes.path, poolBytes],
  ])
  return {
    pack: pack as WordPack,
    packManifest: manifest as PackManifest,
    pool: pool as PoolData,
    poolManifest: poolManifest as PoolManifest,
    routes,
    base,
    poolBytes,
  }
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

async function installVersion(fixture: VersionFixture): Promise<void> {
  await installPackData(db, {
    pack: fixture.pack,
    packManifest: fixture.packManifest,
    pool: fixture.pool,
    poolManifest: fixture.poolManifest,
  })
}

describe('pack update service', () => {
  it('detects updates by numeric version comparison', async () => {
    const v1 = makeVersion('up-test', '1.0.0', '2026.12.7.1', '苹果')
    const v2 = makeVersion('up-test', '1.1.0', '2026.12.7.2', '苹果（新）')
    await installVersion(v1)
    stubRoutes(new Map([...v1.routes, ...v2.routes]))

    const update = await checkPackUpdate(db, 'up-test', `${v2.base}/manifest.json`)
    expect(update).toMatchObject({
      updateAvailable: true,
      localVersion: '1.0.0',
      remoteVersion: '1.1.0',
    })
    const current = await checkPackUpdate(db, 'up-test', `${v1.base}/manifest.json`)
    expect(current.updateAvailable).toBe(false)
  })

  it('switches with a snapshot and rolls back to the old pool', async () => {
    const v1 = makeVersion('up-test', '1.0.0', '2026.12.7.1', '苹果')
    const v2 = makeVersion('up-test', '1.1.0', '2026.12.7.2', '苹果（新）')
    await installVersion(v1)

    const applied = await applyPackUpdate(db, {
      pack: v2.pack,
      packManifest: v2.packManifest,
      pool: v2.pool,
      poolManifest: v2.poolManifest,
    })
    expect(applied.installed).toBe(true)
    expect(await get<Record<string, unknown>>(db, 'packs', 'up-test')).toMatchObject({
      version: '1.1.0',
    })
    expect(await get<Record<string, unknown>>(db, 'entries', 'e_aaaaaaaa')).toMatchObject({
      senses: [{ sid: 's_aaaa', zh: '苹果（新）' }],
    })
    expect(await get<Record<string, unknown>>(db, 'meta', 'pool')).toMatchObject({
      ver: '2026.12.7.2',
    })
    const snapshot = await get<Record<string, unknown>>(db, 'backups', 'poolSnapshot:up-test')
    expect(snapshot).toMatchObject({ packId: 'up-test' })
    expect((snapshot?.pack as Record<string, unknown>).version).toBe('1.0.0')
    expect(snapshot?.entries).toHaveLength(2)

    const rolledBack = await rollbackPackUpdate(db, 'up-test')
    expect(rolledBack).toMatchObject({ rolledBack: true, version: '1.0.0' })
    expect(await get<Record<string, unknown>>(db, 'packs', 'up-test')).toMatchObject({
      version: '1.0.0',
    })
    expect(await get<Record<string, unknown>>(db, 'entries', 'e_aaaaaaaa')).toMatchObject({
      senses: [{ sid: 's_aaaa', zh: '苹果' }],
    })
    expect(await get<Record<string, unknown>>(db, 'meta', 'pool')).toMatchObject({
      ver: '2026.12.7.1',
    })
    expect(await get(db, 'backups', 'poolSnapshot:up-test')).toBeUndefined()
    expect(await get<Record<string, unknown>>(db, 'settings', 'learning')).toMatchObject({
      currentPackId: 'up-test',
    })
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)
    expect(await count(db, 'events')).toBe(0)
  })

  it('keeps the old version when the update transaction aborts', async () => {
    const v1 = makeVersion('up-test', '1.0.0', '2026.12.7.1', '苹果')
    const v2 = makeVersion('up-test', '1.1.0', '2026.12.7.2', '苹果（新）')
    await installVersion(v1)

    const result = await applyPackUpdate(db, {
      pack: v2.pack,
      packManifest: v2.packManifest,
      pool: v2.pool,
      poolManifest: v2.poolManifest,
      faultAfterEntries: true,
    })
    expect(result.aborted).toBe(true)
    expect(await get<Record<string, unknown>>(db, 'packs', 'up-test')).toMatchObject({
      version: '1.0.0',
    })
    expect(await get<Record<string, unknown>>(db, 'entries', 'e_aaaaaaaa')).toMatchObject({
      senses: [{ sid: 's_aaaa', zh: '苹果' }],
    })
    expect(await get(db, 'backups', 'poolSnapshot:up-test')).toBeUndefined()
    expect(await get<Record<string, unknown>>(db, 'settings', 'learning')).toMatchObject({
      currentPackId: 'up-test',
    })
  })

  it('uninstalls only the pack record and keeps learning history', async () => {
    const v1 = makeVersion('up-test', '1.0.0', '2026.12.7.1', '苹果')
    await installVersion(v1)
    await put(db, 'cards', { key: 'w:up-test:e_aaaaaaaa', seen: 1, state: 2 })
    await put(db, 'reviews', { opId: 'op_review_1', cardKey: 'w:up-test:e_aaaaaaaa' })
    await put(db, 'events', { opId: 'op_event_1', module: 'words', type: 'skip' })

    const result = await uninstallPack(db, 'up-test')
    expect(result).toMatchObject({ uninstalled: true })
    expect(await count(db, 'packs')).toBe(0)
    expect(await get<Record<string, unknown>>(db, 'settings', 'learning')).not.toHaveProperty(
      'currentPackId',
    )
    expect(await count(db, 'entries')).toBe(2)
    expect(await count(db, 'cards')).toBe(1)
    expect(await count(db, 'reviews')).toBe(1)
    expect(await count(db, 'events')).toBe(1)

    await installVersion(v1)
    expect(await get<Record<string, unknown>>(db, 'packs', 'up-test')).toMatchObject({
      version: '1.0.0',
    })
    expect(await get<Record<string, unknown>>(db, 'settings', 'learning')).toMatchObject({
      currentPackId: 'up-test',
    })
    expect(await count(db, 'cards')).toBe(1)
  })

  it('stages a deferred update and applies it later', async () => {
    const v1 = makeVersion('up-test', '1.0.0', '2026.12.7.1', '苹果')
    const v2 = makeVersion('up-test', '1.1.0', '2026.12.7.2', '苹果（新）')
    await installVersion(v1)
    stubRoutes(v2.routes)

    const downloaded = await downloadPack(db, {
      packId: 'up-test',
      version: '1.1.0',
      deferApply: true,
    })
    expect(downloaded).toMatchObject({ staged: true, installed: false })
    expect(await get<Record<string, unknown>>(db, 'packs', 'up-test')).toMatchObject({
      version: '1.0.0',
    })
    expect(await get(db, 'backups', 'pendingUpdate:up-test')).toBeTruthy()

    const applied = await applyPendingUpdate(db, 'up-test')
    expect(applied).toMatchObject({ applied: true, version: '1.1.0' })
    expect(await get<Record<string, unknown>>(db, 'packs', 'up-test')).toMatchObject({
      version: '1.1.0',
    })
    expect(await get(db, 'backups', 'pendingUpdate:up-test')).toBeUndefined()
    expect(await get(db, 'backups', 'poolSnapshot:up-test')).toBeTruthy()

    const restaged = await downloadPack(db, {
      packId: 'up-test',
      version: '1.1.0',
      deferApply: true,
    })
    expect(restaged.skipped).toBe(true)
    const discarded = await discardPendingUpdate(db, 'up-test')
    expect(discarded).toBe(false)
  })
})
