import { DB_NAME } from '@/kernel/constants'

export const DB_VERSION = 5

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
      /** 同步增量游标 `(updatedAt, key)` 用（D-201）。 */
      ['updatedAt', 'updatedAt'],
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
      ['type', 'type'],
    ],
  },
  /** 真题题目物化（内容平面）：键 `packId@version:qid`，旧会话按自己的版本读题。 */
  quizQuestions: { keyPath: 'key' },
  quizSessions: {
    keyPath: 'sessionId',
    indexes: [
      ['packId', 'packId'],
      ['status', 'status'],
    ],
  },
  quizResults: { keyPath: 'sessionId' },
  /** 课文物化（内容平面）：键 `passageId`（docs/spec/04 §10.3）；不写 `entries`。 */
  readingPassages: { keyPath: 'passageId', indexes: [['packId', 'packId']] },
  /** 阅读进度：键 `packId:passageId`；位置 / 完成时间 / 跟读摘要。 */
  readingProgress: { keyPath: 'key', indexes: [['packId', 'packId']] },
  /** 口语场景物化（内容平面）：键 `sceneId`（docs/spec/03 §10.3）；不写 `entries`。 */
  speakingScenes: { keyPath: 'sceneId', indexes: [['packId', 'packId']] },
  /** 口语会话：键 `sp_<opId>`；答案只存评分摘要与文字，原始录音不落库。 */
  speakingSessions: {
    keyPath: 'sessionId',
    indexes: [
      ['sceneId', 'sceneId'],
      ['packId', 'packId'],
      ['status', 'status'],
    ],
  },
  /** 口语成绩：键 `sessionId`；评分汇总 + 逐轮摘要，卸载口语包后仍可查看。 */
  speakingResults: { keyPath: 'sessionId' },
  pet: { keyPath: 'k' },
  settings: { keyPath: 'k' },
  secrets: { keyPath: 'k' },
  backups: { keyPath: 'k' },
  /** 同步本机状态（D-201）：`state` 检查点、`q:<kind>:<id>` 待同步引用、`lock` 租约、`report` 冲突。 */
  sync: { keyPath: 'k' },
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
      const upgrade = open.transaction
      for (const [storeName, rawDef] of Object.entries(STORES)) {
        const def = rawDef as StoreDefinition
        // 已存在的店只补缺失索引，不动既有数据。
        const store = db.objectStoreNames.contains(storeName)
          ? upgrade!.objectStore(storeName)
          : db.createObjectStore(storeName, { keyPath: def.keyPath })
        for (const [indexName, keyPath, options] of def.indexes ?? []) {
          if (!store.indexNames.contains(indexName)) store.createIndex(indexName, keyPath, options)
        }
      }
    }
    open.onsuccess = () => {
      // 别的标签页要升级库版本时让路，否则升级会被旧连接一直挡住。
      open.result.onversionchange = () => open.result.close()
      resolve(open.result)
    }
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
