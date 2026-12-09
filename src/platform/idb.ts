import { DB_NAME } from '@/kernel/constants'

export const DB_VERSION = 1

interface StoreDefinition {
  keyPath: string
  indexes?: Array<[name: string, keyPath: string, options?: IDBIndexParameters]>
}

export const STORES = {
  meta: { keyPath: 'k' },
  entries: {
    keyPath: 'eid',
    indexes: [
      ['w', 'w'],
      ['aliases', 'aliases', { multiEntry: true }],
    ],
  },
  packs: { keyPath: 'packId', indexes: [['status', 'status']] },
  cards: {
    keyPath: 'key',
    indexes: [
      ['due', 'due'],
      ['state', 'state'],
      ['archived', 'archived'],
    ],
  },
  reviews: {
    keyPath: 'opId',
    indexes: [
      ['cardKey', 'cardKey'],
      ['ts', 'ts'],
    ],
  },
  events: {
    keyPath: 'opId',
    indexes: [
      ['ts', 'ts'],
      ['module', 'module'],
    ],
  },
  pet: { keyPath: 'k' },
  settings: { keyPath: 'k' },
  secrets: { keyPath: 'k' },
  backups: { keyPath: 'k' },
} satisfies Record<string, StoreDefinition>

export type StoreName = keyof typeof STORES

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'))
  })
}

export const idbRequest = request

export function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'))
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'))
  })
}

export function openDatabase(
  name = DB_NAME,
  factory: IDBFactory | undefined = globalThis.indexedDB,
): Promise<IDBDatabase> {
  if (!factory) return Promise.reject(new Error('IndexedDB is not available'))
  return new Promise((resolve, reject) => {
    const open = factory.open(name, DB_VERSION)
    open.onupgradeneeded = () => {
      const db = open.result
      for (const [storeName, rawDef] of Object.entries(STORES)) {
        if (db.objectStoreNames.contains(storeName)) continue
        const def = rawDef as StoreDefinition
        const store = db.createObjectStore(storeName, { keyPath: def.keyPath })
        for (const [indexName, keyPath, options] of def.indexes ?? []) {
          store.createIndex(indexName, keyPath, options)
        }
      }
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error ?? new Error('IndexedDB open failed'))
  })
}

export async function get<T>(
  db: IDBDatabase,
  storeName: StoreName,
  key: IDBValidKey,
): Promise<T | undefined> {
  const tx = db.transaction(storeName, 'readonly')
  const done = txDone(tx)
  const result = await request(tx.objectStore(storeName).get(key) as IDBRequest<T | undefined>)
  await done
  return result
}

export async function put<T>(
  db: IDBDatabase,
  storeName: StoreName,
  value: T,
): Promise<void> {
  const tx = db.transaction(storeName, 'readwrite')
  const done = txDone(tx)
  await request(tx.objectStore(storeName).put(value))
  await done
}

export async function remove(
  db: IDBDatabase,
  storeName: StoreName,
  key: IDBValidKey,
): Promise<void> {
  const tx = db.transaction(storeName, 'readwrite')
  const done = txDone(tx)
  await request(tx.objectStore(storeName).delete(key))
  await done
}

export async function count(db: IDBDatabase, storeName: StoreName): Promise<number> {
  const tx = db.transaction(storeName, 'readonly')
  const done = txDone(tx)
  const result = await request(tx.objectStore(storeName).count())
  await done
  return result
}

/** 同一事务内批量 get，避免逐词开事务（词汇表大包性能）。 */
export async function getMany<T>(
  db: IDBDatabase,
  storeName: StoreName,
  keys: readonly IDBValidKey[],
): Promise<Array<T | undefined>> {
  if (keys.length === 0) return []
  const tx = db.transaction(storeName, 'readonly')
  const done = txDone(tx)
  const store = tx.objectStore(storeName)
  const results = await Promise.all(
    keys.map((key) => request(store.get(key) as IDBRequest<T | undefined>)),
  )
  await done
  return results
}

export async function getAll<T>(
  db: IDBDatabase,
  storeName: StoreName,
  query?: IDBValidKey | IDBKeyRange | null,
  indexName?: string,
): Promise<T[]> {
  const tx = db.transaction(storeName, 'readonly')
  const done = txDone(tx)
  const store = tx.objectStore(storeName)
  const source = indexName ? store.index(indexName) : store
  const result = await request(source.getAll(query) as IDBRequest<T[]>)
  await done
  return result
}

export function closeDatabase(db: IDBDatabase): void {
  db.close()
}

export function deleteDatabase(
  name = DB_NAME,
  factory: IDBFactory | undefined = globalThis.indexedDB,
): Promise<void> {
  if (!factory) return Promise.reject(new Error('IndexedDB is not available'))
  return new Promise((resolve, reject) => {
    const req = factory.deleteDatabase(name)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error ?? new Error('IndexedDB delete failed'))
    req.onblocked = () => reject(new Error('IndexedDB delete blocked'))
  })
}
