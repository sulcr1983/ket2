import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { closeDatabase, count, deleteDatabase, get, openDatabase, put } from '@/platform/idb'
import { installPoolFromUrl } from '@/services/content/install'
import { prepareFirstRun } from './first-run'

let name: string
let db: IDBDatabase
let requests: string[]

const POOL_PATH = '/content/pool/2026.12.11.3.json'

function stubPublicFetch(): void {
  requests = []
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const pathname = new URL(raw, 'http://localhost').pathname
    requests.push(pathname)
    const data = readFileSync(resolve(process.cwd(), 'public', `.${pathname}`))
    return new Response(data, { status: 200 })
  })
}

beforeEach(async () => {
  name = `ket2-first-run-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
  vi.unstubAllGlobals()
})

describe('first-run preparation (D-204)', () => {
  it('downloads the pool once and installs the starter pack on an empty database', async () => {
    stubPublicFetch()
    const stages: string[] = []

    const result = await prepareFirstRun(db, { onProgress: (progress) => stages.push(progress.stage) })

    expect(result).toMatchObject({
      poolInstalled: true,
      packInstalled: true,
      packId: 'ket-core-parts',
      version: '2026.12.11.3',
    })
    // 词池只下载一次：装入门词包时复用已装词池，不再拉第二遍 13MB。
    expect(requests.filter((path) => path === POOL_PATH)).toHaveLength(1)
    expect([...new Set(stages)]).toEqual(['pool', 'pool-write', 'pack', 'done'])
    expect(await count(db, 'entries')).toBe(24079)
    expect(await get(db, 'packs', 'ket-core-parts')).toMatchObject({ status: 'installed' })
    expect(await get(db, 'settings', 'learning')).toMatchObject({ currentPackId: 'ket-core-parts' })
  })

  it('does nothing on a device that already has the pool and a pack', async () => {
    stubPublicFetch()
    await prepareFirstRun(db)
    const before = requests.length

    const again = await prepareFirstRun(db)

    expect(again).toMatchObject({ poolInstalled: false, packInstalled: false, packId: 'ket-core-parts' })
    expect(requests).toHaveLength(before)
  })

  it('installs the starter pack without re-downloading the pool when only the pool exists', async () => {
    stubPublicFetch()
    await installPoolFromUrl(db, {})

    const result = await prepareFirstRun(db)

    expect(result).toMatchObject({ poolInstalled: false, packInstalled: true })
    expect(requests.filter((path) => path === POOL_PATH)).toHaveLength(1)
    expect(await get(db, 'packs', 'ket-core-parts')).toMatchObject({ status: 'installed' })
  })

  it('keeps an existing word pack instead of installing the starter', async () => {
    stubPublicFetch()
    await put(db, 'meta', {
      k: 'pool',
      ver: '2026.12.11.3',
      sha256: 'a'.repeat(64),
      count: 24079,
      importedAt: 1,
      deprecatedCount: 0,
    })
    await put(db, 'packs', { packId: 'ket-other', status: 'installed', modules: ['words'], words: [] })

    const result = await prepareFirstRun(db)

    expect(result).toMatchObject({ poolInstalled: false, packInstalled: false, packId: 'ket-other' })
    expect(requests).toEqual([])
  })
})
