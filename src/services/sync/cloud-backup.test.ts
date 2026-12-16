import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, getAll, openDatabase, put } from '@/platform/idb'
import { BACKUP_VERSION } from '@/services/backup'
import {
  fetchCloudBackupIndex,
  getCloudBackupState,
  recordCloudBackupError,
  restoreCloudBackup,
  uploadCloudBackup,
} from './cloud-backup'
import { SyncAuthError } from './transport'
interface Call {
  path: string
  init: RequestInit
}

function fakeApi(handler: (call: Call) => Response) {
  const calls: Call[] = []
  const fetchImpl: typeof globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
    const call = { path: url.pathname + url.search, init: (init ?? {}) as RequestInit }
    calls.push(call)
    return handler(call)
  }
  return { api: { baseUrl: 'https://sync.test', fetch: fetchImpl }, calls }
}

const ok = (body: unknown, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...headers },
  })

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-cloud-backup-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await put(db, 'reviews', { opId: 'op-1', cardKey: 'w:p:e', ts: 10, rating: 'good' })
  await put(db, 'secrets', { k: 'ise', apisecret: 'SECRET' })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('cloud backup (T-104b / spec 08 §5)', () => {
  it('uploads the whitelisted export, skips unchanged content, and forces on demand', async () => {
    const { api, calls } = fakeApi(() =>
      ok({ latest: { id: 'b1', bytes: 10, at: 5000 }, prev: null }),
    )
    const first = await uploadCloudBackup(db, 'token', { ...api, now: 5000 })
    expect(first).toEqual({ skipped: false, index: { latest: { id: 'b1', bytes: 10, at: 5000 }, prev: null } })
    expect(calls[0].path).toBe('/v1/backup')
    expect(calls[0].init.method).toBe('PUT')
    const uploaded = JSON.parse(String(calls[0].init.body)) as { version: number }
    expect(uploaded.version).toBe(BACKUP_VERSION)
    expect(String(calls[0].init.body)).not.toContain('SECRET')

    const unchanged = await uploadCloudBackup(db, 'token', { ...api, now: 9000 })
    expect(unchanged).toEqual({ skipped: true, index: null })
    expect(calls).toHaveLength(1)

    const forced = await uploadCloudBackup(db, 'token', { ...api, now: 9500, force: true })
    expect(forced.skipped).toBe(false)
    expect(calls).toHaveLength(2)
    expect((await getCloudBackupState(db)).fingerprint).toBeTypeOf('string')
  })

  it('reads the backup index and treats 404 as no backup', async () => {
    const empty = fakeApi(() => new Response(JSON.stringify({ error: 'no-backup' }), { status: 404 }))
    expect(await fetchCloudBackupIndex('token', empty.api)).toBeNull()

    const present = fakeApi(() =>
      ok({ latest: { id: 'b2', bytes: 20, at: 7000 }, prev: { id: 'b1', bytes: 10, at: 5000 } }),
    )
    expect(await fetchCloudBackupIndex('token', present.api)).toEqual({
      latest: { id: 'b2', bytes: 20, at: 7000 },
      prev: { id: 'b1', bytes: 10, at: 5000 },
    })
  })

  it('restores from the cloud and imports locally after an automatic snapshot', async () => {
    const document = {
      format: 'xiaos3-backup',
      version: BACKUP_VERSION,
      exportedAt: 5000,
      meta: {},
      cards: [{ key: 'w:p:e', state: 2 }],
      reviews: [{ opId: 'op-9', cardKey: 'w:p:e', ts: 50, rating: 'good' }],
      events: [],
      pet: null,
      settings: [],
      wordDay: [],
      partProgress: [],
    }
    const { api, calls } = fakeApi((call) =>
      call.path === '/v1/backup/restore'
        ? new Response(JSON.stringify(document), {
            status: 200,
            headers: { 'Content-Type': 'application/json', 'X-Backup-Id': 'b2', 'X-Backup-At': '5000' },
          })
        : ok({}),
    )
    const restored = await restoreCloudBackup(db, 'token', 'latest', { ...api, now: 8000 })
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ which: 'latest' })
    expect(restored.result.reviews).toBe(1)
    expect(restored.meta.id).toBe('b2')
    // 合并恢复：本机原有的 op-1 与云端的 op-9 都在
    expect(await getAll(db, 'reviews')).toHaveLength(2)
    expect(await getAll(db, 'backups')).toHaveLength(1)
  })

  it('records backup errors for the UI and maps 401 to an auth failure', async () => {
    await recordCloudBackupError(db, 'sync http 503: busy', 6000)
    expect(await getCloudBackupState(db)).toMatchObject({ lastError: 'sync http 503: busy', lastErrorAt: 6000 })

    const { api } = fakeApi(() => new Response('nope', { status: 401 }))
    await expect(uploadCloudBackup(db, 'token', api)).rejects.toBeInstanceOf(SyncAuthError)
    await expect(restoreCloudBackup(db, 'token', 'latest', api)).rejects.toBeInstanceOf(SyncAuthError)
  })
})
