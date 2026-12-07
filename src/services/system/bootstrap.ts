import { ensureStarterPack, type StarterResult } from '@/services/content/starter'
import { getStorageInfo, requestPersistentStorage, type StorageInfo } from './storage'
import { getOrCreateDeviceId } from './db'

export interface BootstrapOptions {
  now?: number
  starterBaseUrl?: string
  requestPersist?: boolean
}

export interface BootstrapResult {
  deviceId: string
  starter: StarterResult
  storage: StorageInfo
  persisted: boolean
}

export async function bootstrapApp(
  db: IDBDatabase,
  options: BootstrapOptions = {},
): Promise<BootstrapResult> {
  const deviceId = await getOrCreateDeviceId(db)
  const starter = await ensureStarterPack(db, {
    now: options.now,
    baseUrl: options.starterBaseUrl,
  })
  const persisted =
    options.requestPersist === false ? false : await requestPersistentStorage()
  const storage = await getStorageInfo()
  return { deviceId, starter, storage, persisted }
}
