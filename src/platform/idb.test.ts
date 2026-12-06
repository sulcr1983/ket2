import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import {
  STORES,
  closeDatabase,
  count,
  deleteDatabase,
  get,
  openDatabase,
  put,
} from '@/platform/idb'

const opened: Array<{ db: IDBDatabase; name: string }> = []

afterEach(async () => {
  for (const { db, name } of opened.splice(0)) {
    closeDatabase(db)
    await deleteDatabase(name)
  }
})

describe('production IndexedDB entry', () => {
  it('creates all phase1 stores and card indexes', async () => {
    const name = `ket2-test-${Date.now()}`
    const db = await openDatabase(name)
    opened.push({ db, name })

    expect([...db.objectStoreNames]).toEqual(expect.arrayContaining(Object.keys(STORES)))
    const cardStore = db.transaction('cards', 'readonly').objectStore('cards')
    expect([...cardStore.indexNames]).toEqual(expect.arrayContaining(['due', 'state', 'archived']))
  })

  it('performs a production put/get/count round-trip', async () => {
    const name = `ket2-test-${Date.now()}-crud`
    const db = await openDatabase(name)
    opened.push({ db, name })

    await put(db, 'meta', { k: 'schema', dataSchemaVersion: 1 })
    expect(await get(db, 'meta', 'schema')).toEqual({ k: 'schema', dataSchemaVersion: 1 })
    expect(await count(db, 'meta')).toBe(1)
  })
})
