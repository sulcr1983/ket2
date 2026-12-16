import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import {
  listAvailablePacks,
  loadPackCatalogFromPublic,
  resetPackCatalogCache,
  type CatalogPack,
  type PackCatalog,
} from '@/services/content/catalog-source'

const poolRef = { ver: '2026.12.8.1', sha256: 'd'.repeat(64) }
const pool = {
  ver: '2026.12.8.1',
  count: 2,
  entries: [
    { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
    { eid: 'e_aaaaaaab', slug: 'book', w: 'book', senses: [{ sid: 's_aaab', zh: '书' }] },
  ],
}
const pack = {
  packId: 'store-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Store Test',
  modules: ['words'],
  poolRef,
  words: [
    { eid: 'e_aaaaaaaa', order: 1 },
    { eid: 'e_aaaaaaab', order: 2 },
  ],
}
const packManifest = {
  packId: 'store-test',
  version: '1.0.0',
  schemaVersion: 1,
  count: 2,
  sha256: 'a'.repeat(64),
  rawBytes: 1,
  path: 'pack.json',
  poolRef,
  pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
}
const poolManifest = { ver: '2026.12.8.1', count: 2, sha256: 'd'.repeat(64), rawBytes: 1 }

function entry(overrides: Partial<CatalogPack> = {}): CatalogPack {
  return {
    packId: 'ket-core-parts',
    version: '2026.12.7.1',
    name: '强化词 · KET',
    count: 82,
    partCount: 2,
    baseUrl: '/content/packs/ket-core-parts/2026.12.7.1',
    rawBytes: 4162,
    poolVer: '2026.12.5.1',
    ...overrides,
  }
}

function loader(packs: CatalogPack[]) {
  return async (): Promise<PackCatalog> => ({ schemaVersion: 1, packs })
}

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-store-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
  resetPackCatalogCache()
})

describe('available pack catalog', () => {
  it('lists every pack of the online catalog, not only installed ones', async () => {
    const packs = await listAvailablePacks(db, {
      loadCatalog: loader([entry(), entry({ packId: 'bec-2', name: '商务英语词汇', count: 2752, partCount: undefined })]),
    })
    expect(packs).toHaveLength(2)
    expect(packs.every((pack) => pack.state === 'available')).toBe(true)
    // 词数直接来自目录，页面不需要再算
    expect(packs.find((pack) => pack.packId === 'bec-2')?.count).toBe(2752)
    expect(packs.find((pack) => pack.packId === 'ket-core-parts')?.partCount).toBe(2)
  })

  it('preserves catalog author order and exposes order/updatedAt', async () => {
    const packs = await listAvailablePacks(db, {
      loadCatalog: loader([
        entry({
          packId: 'z-pack',
          name: 'Z Pack',
          generatedAt: '2026-12-11T05:00:00.000Z',
        }),
        entry({
          packId: 'a-pack',
          name: 'A Pack',
          generatedAt: '2026-12-12T05:00:00.000Z',
        }),
      ]),
    })
    expect(packs.map((pack) => pack.packId)).toEqual(['z-pack', 'a-pack'])
    expect(packs.map((pack) => pack.order)).toEqual([0, 1])
    expect(packs[0]?.updatedAt).toBe(Date.parse('2026-12-11T05:00:00.000Z'))
  })

  it('carries stage/category/intro from the catalog for store filters and detail', async () => {
    const packs = await listAvailablePacks(db, {
      loadCatalog: loader([
        entry({
          stage: '剑桥',
          category: '考试备考',
          intro: '从 KET 官方词表抽出的高频核心词。',
          group: 'cambridge',
          sub: 'ket',
        }),
      ]),
    })
    expect(packs[0]).toMatchObject({
      stage: '剑桥',
      category: '考试备考',
      intro: '从 KET 官方词表抽出的高频核心词。',
      group: 'cambridge',
      sub: 'ket',
    })
  })

  it('marks an installed pack as installed and keeps its install time', async () => {
    await installPackData(db, { pack, packManifest, pool, poolManifest })
    const packs = await listAvailablePacks(db, {
      loadCatalog: loader([entry({ packId: 'store-test', version: '1.0.0', name: 'Store Test', count: 2 })]),
    })
    const installed = packs.find((pack) => pack.packId === 'store-test')
    expect(installed?.state).toBe('installed')
    expect(installed?.installedVersion).toBe('1.0.0')
    expect(installed?.installedAt).toBeTypeOf('number')
  })

  it('flags needsUpdate only when the catalog version is strictly newer', async () => {
    await installPackData(db, { pack, packManifest, pool, poolManifest })
    const newer = await listAvailablePacks(db, {
      loadCatalog: loader([entry({ packId: 'store-test', version: '2.0.0', name: 'Store Test', count: 2 })]),
    })
    expect(newer[0]?.state).toBe('needsUpdate')
    expect(newer[0]?.installedVersion).toBe('1.0.0')
    expect(newer[0]?.version).toBe('2.0.0')

    // 目录版本更旧或相同都不算需要更新（不做降级提示）
    const older = await listAvailablePacks(db, {
      loadCatalog: loader([entry({ packId: 'store-test', version: '0.9.0', name: 'Store Test', count: 2 })]),
    })
    expect(older[0]?.state).toBe('installed')
  })

  it('keeps locally installed packs that are missing from the catalog', async () => {
    await installPackData(db, { pack, packManifest, pool, poolManifest })
    const packs = await listAvailablePacks(db, { loadCatalog: loader([entry()]) })
    const localOnly = packs.find((pack) => pack.packId === 'store-test')
    expect(localOnly).toBeDefined()
    expect(localOnly?.state).toBe('installed')
    // 词数回退到本地包的实际词数
    expect(localOnly?.count).toBe(2)
  })

  it('degrades to installed packs when the catalog cannot be loaded', async () => {
    await installPackData(db, { pack, packManifest, pool, poolManifest })
    const packs = await listAvailablePacks(db, { loadCatalog: async () => undefined })
    expect(packs).toHaveLength(1)
    expect(packs[0]).toMatchObject({ packId: 'store-test', state: 'installed' })
  })

  it('skips malformed catalog entries instead of throwing', async () => {
    const packs = await listAvailablePacks(db, {
      loadCatalog: async () =>
        ({
          schemaVersion: 1,
          packs: [
            entry(),
            { packId: 'broken' } as CatalogPack,
            null as unknown as CatalogPack,
            entry({ baseUrl: '' }),
          ],
        }) as PackCatalog,
    })
    expect(packs).toHaveLength(1)
    expect(packs[0]?.packId).toBe('ket-core-parts')
  })

  it('dedupes a pack that appears twice in the catalog', async () => {
    const packs = await listAvailablePacks(db, {
      loadCatalog: loader([entry(), entry({ version: '2026.12.8.0' })]),
    })
    expect(packs).toHaveLength(1)
    expect(packs[0]?.version).toBe('2026.12.7.1')
  })

  it('caches the catalog fetch so repeated calls share one request', async () => {
    let calls = 0
    const original = globalThis.fetch
    globalThis.fetch = (async () => {
      calls += 1
      return {
        ok: true,
        json: async () => ({ schemaVersion: 1, packs: [entry()] }),
      } as unknown as Response
    }) as typeof fetch
    try {
      await loadPackCatalogFromPublic()
      await loadPackCatalogFromPublic()
      expect(calls).toBe(1)
    } finally {
      globalThis.fetch = original
    }
  })
})
