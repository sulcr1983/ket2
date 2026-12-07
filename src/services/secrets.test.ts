import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, get, openDatabase } from '@/platform/idb'
import { clearIseKeys, getIseKeys, saveIseKeys } from './secrets'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-secrets-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('device-local ISE secrets', () => {
  it('stores trimmed keys under the ise partition', async () => {
    expect(await getIseKeys(db)).toBeNull()

    const saved = await saveIseKeys(db, {
      appid: '  app-1  ',
      apikey: ' key-1 ',
      apisecret: ' secret-1 ',
    })
    expect(saved).toMatchObject({ appid: 'app-1', apikey: 'key-1', apisecret: 'secret-1' })
    expect(await getIseKeys(db)).toEqual({
      appid: 'app-1',
      apikey: 'key-1',
      apisecret: 'secret-1',
    })
    expect(await get<Record<string, unknown>>(db, 'secrets', 'ise')).toMatchObject({ k: 'ise' })
  })

  it('clears keys', async () => {
    await saveIseKeys(db, { appid: 'a', apikey: 'b', apisecret: 'c' })
    await clearIseKeys(db)
    expect(await getIseKeys(db)).toBeNull()
  })

  it('rejects incomplete keys', async () => {
    await expect(
      saveIseKeys(db, { appid: 'a', apikey: 'b', apisecret: '   ' }),
    ).rejects.toThrow(/appid, apikey and apisecret/)
    expect(await getIseKeys(db)).toBeNull()
  })
})
