import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, getAll, openDatabase, put } from '@/platform/idb'
import { getCloudStatus, syncWithCloud } from './cloud'
import { saveSyncBinding } from './family'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-cloud-sync-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await saveSyncBinding(db, {
    familyId: 'fam_1234567890abcdefgh',
    deviceId: 'dev-1',
    deviceToken: 'fam_1234567890abcdefgh.secret',
    deviceName: '平板',
    boundAt: 1000,
  })
  await put(db, 'reviews', { opId: 'op-1', cardKey: 'w:p:e', ts: 10, rating: 'good' })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

const ok = (body: unknown): Response =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

describe('cloud sync orchestration (T-104b / D-207)', () => {
  it('does nothing without a binding and never calls the network', async () => {
    await deleteDatabase(name)
    const fresh = await openDatabase(name)
    let called = 0
    const fetchImpl: typeof globalThis.fetch = async () => {
      called += 1
      return ok({})
    }
    const result = await syncWithCloud(fresh, { fetch: fetchImpl, now: 2000 })
    expect(result).toMatchObject({ bound: false, ok: false })
    expect(called).toBe(0)
    closeDatabase(fresh)
  })

  it('keeps the queue when the network fails; sync never throws', async () => {
    const fetchImpl: typeof globalThis.fetch = async () => {
      throw new Error('fetch failed: offline')
    }
    const result = await syncWithCloud(db, { fetch: fetchImpl, now: 2000 })
    expect(result).toMatchObject({ bound: true, ok: false, authFailed: false })
    expect(result.error).toContain('fetch failed')
    expect(result.pending).toBeGreaterThan(0)
    expect(await getAll(db, 'reviews')).toHaveLength(1)
  })

  it('stops with authFailed when the token is rejected', async () => {
    const fetchImpl: typeof globalThis.fetch = async () => new Response('unauthorized', { status: 401 })
    const result = await syncWithCloud(db, { fetch: fetchImpl, now: 2000 })
    expect(result).toMatchObject({ ok: false, authFailed: true })
  })

  it('reports backup failure without failing the sync, and records it for the UI', async () => {
    const fetchImpl: typeof globalThis.fetch = async (input) => {
      const path = new URL(String(input)).pathname
      if (path === '/v1/sync/pull') return ok({ rev: 0, records: [], hasMore: false })
      if (path === '/v1/sync/push') return ok({ rev: 0, accepted: 0 })
      return new Response(JSON.stringify({ error: 'busy' }), { status: 503 })
    }
    const result = await syncWithCloud(db, { fetch: fetchImpl, now: 2000 })
    expect(result.ok).toBe(true)
    expect(result.backup).toMatchObject({ uploaded: false, skipped: false, error: 'sync http 503: busy' })
    const status = await getCloudStatus(db)
    expect(status).toMatchObject({ bound: true, deviceName: '平板' })
    expect(status.backup.lastError).toBe('sync http 503: busy')
  })
})
