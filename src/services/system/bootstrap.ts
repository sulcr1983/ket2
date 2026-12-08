import { ensureStarterPack, type StarterResult } from '@/services/content/starter'
import { getStorageInfo, requestPersistentStorage, type StorageInfo } from './storage'
import { getOrCreateDeviceId } from './db'

export interface BootstrapOptions {
  now?: number
  starterBaseUrl?: string
  requestPersist?: boolean
  /**
   * 是否在启动时自动装首启包（默认 true，保持既有行为）。
   * 首页首次引导需要「用户点按钮才开始下载」，此时传 false，
   * 由页面调用 installPackFromUrl 并显示真实进度。
   */
  installStarter?: boolean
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
  // 首页首次引导需要「用户点按钮才开始下载」：此时不自动装，由页面调 installPackFromUrl 并显示进度。
  const starter: StarterResult =
    options.installStarter === false
      ? { installed: false, skipped: true, reason: 'deferred', packId: '' }
      : await ensureStarterPack(db, {
          now: options.now,
          baseUrl: options.starterBaseUrl,
        })
  const persisted =
    options.requestPersist === false ? false : await requestPersistentStorage()
  const storage = await getStorageInfo()
  return { deviceId, starter, storage, persisted }
}
