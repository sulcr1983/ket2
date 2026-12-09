import 'fake-indexeddb/auto'
import { createHash } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { closeDatabase, count, deleteDatabase, get, openDatabase } from '@/platform/idb'
import { createDownloadQueue, downloadPack, type DownloadProgress } from './download'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-download-${Date.now()}-${Math.random()}`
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

function makeFixture(packId: string, version: string) {
  const pool = {
    ver: '2026.12.7.1',
    count: 2,
    entries: [
      { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
      { eid: 'e_aaaaaaab', slug: 'pear', w: 'pear', senses: [{ sid: 's_aaab', zh: '梨' }] },
    ],
  }
  const poolBytes = bytesOf(pool)
  const poolManifest = {
    ver: pool.ver,
    count: pool.count,
    sha256: sha(poolBytes),
    rawBytes: poolBytes.length,
  }
  const poolManifestBytes = bytesOf(poolManifest)
  const poolRoutes = {
    manifestPath: `/content/pool/${packId}.manifest.json`,
    path: `/content/pool/${packId}.json`,
  }
  const pack = {
    packId,
    version,
    schemaVersion: 1,
    name: `Download ${packId}`,
    modules: ['words'],
    poolRef: { ver: pool.ver, sha256: poolManifest.sha256 },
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
    routes,
    packId,
    version,
    poolBytes,
    base,
    poolPath: poolRoutes.path,
  }
}

interface StubOptions {
  delayMs?: number
  failFirst?: Set<string>
  counter?: { active: number; max: number }
  fetched?: string[]
}

function stubRoutes(routes: Map<string, Uint8Array>, options: StubOptions = {}): void {
  const failed = new Set<string>()
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const path = new URL(raw, 'http://localhost').pathname
    options.fetched?.push(path)
    if (options.counter) {
      options.counter.active += 1
      options.counter.max = Math.max(options.counter.max, options.counter.active)
    }
    try {
      if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs))
      if (options.failFirst?.has(path) && !failed.has(path)) {
        failed.add(path)
        return new Response('fail', { status: 500 })
      }
      const data = routes.get(path)
      if (!data) return new Response('missing', { status: 404 })
      return new Response(new TextDecoder().decode(data), { status: 200 })
    } finally {
      if (options.counter) options.counter.active -= 1
    }
  })
}

describe('pack download service', () => {
  it('downloads, verifies and installs a pack with progress', async () => {
    const fixture = makeFixture('dl-test', '1.0.0')
    stubRoutes(fixture.routes)
    const progress: DownloadProgress[] = []

    const result = await downloadPack(db, {
      packId: fixture.packId,
      version: fixture.version,
      estimate: async () => ({ quota: 10_000_000, usage: 0 }),
      onProgress: (item) => progress.push(item),
    })

    expect(result).toMatchObject({ installed: true, skipped: false, entries: 2 })
    expect(progress.map((item) => item.phase)).toContain('pack')
    expect(progress.map((item) => item.phase)).toContain('pool')
    expect(await get<Record<string, unknown>>(db, 'packs', 'dl-test')).toMatchObject({
      status: 'installed',
      version: '1.0.0',
    })
    expect(await get<Record<string, unknown>>(db, 'settings', 'learning')).toMatchObject({
      currentPackId: 'dl-test',
    })

    vi.stubGlobal('fetch', async () => {
      throw new Error('must not fetch')
    })
    const again = await downloadPack(db, { packId: 'dl-test', version: '1.0.0' })
    expect(again).toMatchObject({ installed: true, skipped: true, reason: 'installed' })
  })

  it('reuses the installed pool instead of downloading and rewriting it again', async () => {
    const first = makeFixture('dl-reuse-a', '1.0.0')
    const second = makeFixture('dl-reuse-b', '1.0.0')
    const routes = new Map([...first.routes, ...second.routes])
    const fetched: string[] = []
    stubRoutes(routes, { fetched })

    await downloadPack(db, { packId: first.packId, version: first.version })
    fetched.length = 0

    const result = await downloadPack(db, { packId: second.packId, version: second.version })
    expect(result).toMatchObject({ installed: true, entries: 2 })
    expect(fetched).toContain(`/content/packs/${second.packId}/${second.version}/pack.json`)
    // 关键：同 SHA 池不再下载、不再重写 entries
    expect(fetched).not.toContain(second.poolPath)
    expect(await count(db, 'entries')).toBe(2)
    expect(await count(db, 'packs')).toBe(2)
    expect(await get<Record<string, unknown>>(db, 'meta', 'pool')).toMatchObject({ count: 2 })
  })

  it('does not write anything when the user cancels before install', async () => {
    const fixture = makeFixture('dl-cancel', '1.0.0')
    stubRoutes(fixture.routes)
    const controller = new AbortController()
    controller.abort()

    await expect(
      downloadPack(db, {
        packId: fixture.packId,
        version: fixture.version,
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(await count(db, 'packs')).toBe(0)
    expect(await get(db, 'settings', 'learning')).toBeUndefined()
  })

  it('waits for confirmation on cellular or unknown networks', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('must not fetch')
    })

    for (const network of ['cellular', 'unknown'] as const) {
      const result = await downloadPack(db, {
        packId: 'dl-test',
        version: '1.0.0',
        network,
      })
      expect(result).toMatchObject({ skipped: true, reason: 'cellular-confirmation' })
    }
    expect(await count(db, 'packs')).toBe(0)
  })

  it('refuses to download when free space is below the pool size', async () => {
    const fixture = makeFixture('dl-space', '1.0.0')
    const fetched: string[] = []
    stubRoutes(fixture.routes, { fetched })

    const result = await downloadPack(db, {
      packId: fixture.packId,
      version: fixture.version,
      estimate: async () => ({ quota: 10, usage: 0 }),
    })

    expect(result).toMatchObject({
      skipped: true,
      reason: 'insufficient-space',
      requiredBytes: fixture.poolBytes.length,
      freeBytes: 10,
    })
    expect(fetched).not.toContain(`${fixture.base}/pack.json`)
    expect(await count(db, 'packs')).toBe(0)
  })

  it('writes nothing on failure and retries the whole pack', async () => {
    const fixture = makeFixture('dl-retry', '1.0.0')
    stubRoutes(fixture.routes, { failFirst: new Set([`${fixture.base}/pack.json`]) })

    await expect(
      downloadPack(db, { packId: fixture.packId, version: fixture.version }),
    ).rejects.toThrow(/fetch failed 500/)
    expect(await count(db, 'packs')).toBe(0)
    expect(await get<Record<string, unknown>>(db, 'settings', 'learning')).toBeUndefined()

    stubRoutes(fixture.routes)
    const retry = await downloadPack(db, { packId: fixture.packId, version: fixture.version })
    expect(retry).toMatchObject({ installed: true, skipped: false, entries: 2 })
  })

  it('runs queued downloads one at a time', async () => {
    const first = makeFixture('dl-a', '1.0.0')
    const second = makeFixture('dl-b', '1.0.0')
    const routes = new Map([...first.routes, ...second.routes])
    const counter = { active: 0, max: 0 }
    stubRoutes(routes, { delayMs: 10, counter })
    const queue = createDownloadQueue()

    const [a, b] = await Promise.all([
      queue.enqueue(db, { packId: 'dl-a', version: '1.0.0' }),
      queue.enqueue(db, { packId: 'dl-b', version: '1.0.0' }),
    ])

    expect(a.installed).toBe(true)
    expect(b.installed).toBe(true)
    expect(counter.max).toBe(1)
  })
})
