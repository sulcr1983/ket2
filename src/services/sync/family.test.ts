import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { exportBackup, serializeBackup } from '@/services/backup'
import {
  bindFamily,
  clearSyncBinding,
  createFamily,
  defaultDeviceName,
  deleteCloudData,
  fetchFamilyInfo,
  getSyncBinding,
  regenerateBindCode,
  revokeDevice,
  rotateDeviceToken,
  saveSyncBinding,
  type SyncBinding,
} from './family'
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

const ok = (body: unknown): Response =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

const bodyOf = (init: RequestInit): Record<string, unknown> => JSON.parse(String(init.body))

const BINDING: SyncBinding = {
  familyId: 'fam_1234567890abcdefgh',
  deviceId: 'dev-1',
  deviceToken: 'fam_1234567890abcdefgh.secret',
  deviceName: '平板',
  boundAt: 1000,
}

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-family-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('sync binding storage (D-207 / spec 08 §3.2)', () => {
  it('persists, reads and clears the binding in the secrets store', async () => {
    expect(await getSyncBinding(db)).toBeNull()
    await saveSyncBinding(db, BINDING)
    expect(await getSyncBinding(db)).toEqual(BINDING)
    await clearSyncBinding(db)
    expect(await getSyncBinding(db)).toBeNull()
  })

  it('never exports the device token in a backup (AC-Y08)', async () => {
    await saveSyncBinding(db, BINDING)
    await put(db, 'secrets', { k: 'ise', apisecret: 'SECRET' })
    const text = serializeBackup(await exportBackup(db, 2000))
    expect(text).not.toContain(BINDING.deviceToken)
    expect(text).not.toContain('SECRET')
    expect(text).not.toContain('"k":"sync"')
  })

  it('derives a readable default device name', () => {
    expect(defaultDeviceName()).toBeTypeOf('string')
    expect(defaultDeviceName().length).toBeGreaterThan(0)
  })
})

describe('family API client (D-207)', () => {
  it('creates a family and binds a second device', async () => {
    const { api, calls } = fakeApi((call) =>
      call.path === '/v1/family/create'
        ? ok({
            familyId: BINDING.familyId,
            deviceId: 'dev-1',
            deviceToken: BINDING.deviceToken,
            bindCode: 'ABCD-EFGH',
            bindCodeExpiresAt: 5000,
          })
        : ok({ familyId: BINDING.familyId, deviceId: 'dev-2', deviceToken: 'fam.secret2', rev: 3 }),
    )
    const created = await createFamily('平板', api)
    expect(created.bindCode).toBe('ABCD-EFGH')
    expect(bodyOf(calls[0].init)).toEqual({ deviceName: '平板' })

    const joined = await bindFamily('abcd efgh', '手机', api)
    expect(joined).toEqual({ familyId: BINDING.familyId, deviceId: 'dev-2', deviceToken: 'fam.secret2', rev: 3 })
    expect(bodyOf(calls[1].init)).toEqual({ bindCode: 'abcd efgh', deviceName: '手机' })
  })

  it('reads family info with devices and bind state', async () => {
    const { api, calls } = fakeApi(() =>
      ok({
        familyId: BINDING.familyId,
        rev: 9,
        devices: [
          { id: 'dev-1', name: '平板', createdAt: 1, lastSeenAt: 2, revokedAt: null, current: true },
          { id: 'dev-2', name: '手机', createdAt: 3, lastSeenAt: 4, revokedAt: 5, current: false },
        ],
        bind: { expiresAt: 6000 },
      }),
    )
    const info = await fetchFamilyInfo('token', api)
    expect(info.rev).toBe(9)
    expect(info.devices.map((device) => device.revokedAt)).toEqual([null, 5])
    expect(info.bind).toEqual({ expiresAt: 6000 })
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer token')
  })

  it('sends the expected payloads for bind codes, revoke, rotate and delete', async () => {
    const { api, calls } = fakeApi((call) => {
      if (call.path === '/v1/family/rotate') return ok({ deviceToken: 'fam.newsecret' })
      if (call.path === '/v1/family/data') return ok({ deleted: 12, remaining: false })
      if (call.path === '/v1/family/bindcode') return ok({ bindCode: null, bindCodeExpiresAt: null })
      return ok({ revoked: 'dev-2', rev: 1 })
    })
    expect(await regenerateBindCode('token', { ...api, clear: true })).toEqual({
      bindCode: null,
      bindCodeExpiresAt: null,
    })
    expect(bodyOf(calls[0].init)).toEqual({ clear: true })
    await revokeDevice('token', 'dev-2', api)
    expect(bodyOf(calls[1].init)).toEqual({ deviceId: 'dev-2' })
    expect(await rotateDeviceToken('token', api)).toBe('fam.newsecret')
    expect(calls[2].init.method).toBe('POST')
    expect(await deleteCloudData('token', BINDING.familyId, api)).toEqual({ deleted: 12, remaining: false })
    expect(calls[3].init.method).toBe('DELETE')
    expect(bodyOf(calls[3].init)).toEqual({ confirm: BINDING.familyId })
  })

  it('surfaces 401 as an auth failure and rejects malformed responses', async () => {
    const unauthorized = fakeApi(() => new Response('nope', { status: 401 }))
    await expect(fetchFamilyInfo('token', unauthorized.api)).rejects.toBeInstanceOf(SyncAuthError)

    const malformed = fakeApi(() => ok({ familyId: 42 }))
    await expect(createFamily('平板', malformed.api)).rejects.toThrow('sync response invalid')
  })
})
