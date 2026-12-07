import { get, put, remove } from '@/platform/idb'

export interface IseKeys {
  appid: string
  apikey: string
  apisecret: string
}

export interface StoredIseKeys extends IseKeys {
  updatedAt: number
}

interface SecretRecord {
  k: string
  appid?: string
  apikey?: string
  apisecret?: string
  updatedAt?: number
}

function normalize(record: SecretRecord | undefined): IseKeys | null {
  if (!record?.appid || !record.apikey || !record.apisecret) return null
  return { appid: record.appid, apikey: record.apikey, apisecret: record.apisecret }
}

export async function getIseKeys(db: IDBDatabase): Promise<IseKeys | null> {
  return normalize(await get<SecretRecord>(db, 'secrets', 'ise'))
}

export async function saveIseKeys(db: IDBDatabase, keys: IseKeys): Promise<StoredIseKeys> {
  const appid = String(keys.appid ?? '').trim()
  const apikey = String(keys.apikey ?? '').trim()
  const apisecret = String(keys.apisecret ?? '').trim()
  if (!appid || !apikey || !apisecret) {
    throw new Error('ISE keys require appid, apikey and apisecret')
  }
  const record: StoredIseKeys = { appid, apikey, apisecret, updatedAt: Date.now() }
  await put(db, 'secrets', { k: 'ise', ...record })
  return record
}

export async function clearIseKeys(db: IDBDatabase): Promise<void> {
  await remove(db, 'secrets', 'ise')
}
