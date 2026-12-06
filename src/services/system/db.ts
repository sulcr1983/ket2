import { idbRequest, openDatabase, txDone } from '@/platform/idb'

let dbPromise: Promise<IDBDatabase> | undefined

export function appDb(): Promise<IDBDatabase> {
  dbPromise ??= openDatabase()
  return dbPromise
}

export async function getOrCreateDeviceId(db: IDBDatabase): Promise<string> {
  const readTx = db.transaction('meta', 'readonly')
  const readDone = txDone(readTx)
  const existing = (await idbRequest(readTx.objectStore('meta').get('device'))) as
    | { k: string; deviceId?: string }
    | undefined
  await readDone
  if (existing?.deviceId) return existing.deviceId

  const deviceId = `dev-${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`
  const writeTx = db.transaction('meta', 'readwrite')
  const writeDone = txDone(writeTx)
  await idbRequest(writeTx.objectStore('meta').put({ k: 'device', deviceId, createdAt: Date.now() }))
  await writeDone
  return deviceId
}
