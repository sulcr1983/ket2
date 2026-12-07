export interface StorageManagerLike {
  estimate?: () => Promise<{ quota?: number; usage?: number }>
  persisted?: () => Promise<boolean>
  persist?: () => Promise<boolean>
}

export interface StorageInfo {
  supported: boolean
  persisted: boolean | null
  quota?: number
  usage?: number
  free?: number
}

export function getStorageManager(): StorageManagerLike | undefined {
  return globalThis.navigator?.storage
}

export async function getStorageInfo(manager = getStorageManager()): Promise<StorageInfo> {
  if (!manager?.estimate) return { supported: false, persisted: null }

  let quota: number | undefined
  let usage: number | undefined
  try {
    const estimate = await manager.estimate()
    quota = Number.isFinite(estimate.quota) ? estimate.quota : undefined
    usage = Number.isFinite(estimate.usage) ? estimate.usage : undefined
  } catch {
    quota = undefined
    usage = undefined
  }

  let persisted: boolean | null = null
  if (manager.persisted) {
    try {
      persisted = await manager.persisted()
    } catch {
      persisted = null
    }
  }

  return {
    supported: true,
    persisted,
    quota,
    usage,
    free: quota !== undefined ? Math.max(0, quota - (usage ?? 0)) : undefined,
  }
}

export async function requestPersistentStorage(manager = getStorageManager()): Promise<boolean> {
  if (!manager?.persist) return false
  try {
    return await manager.persist()
  } catch {
    return false
  }
}

export function hasSpaceFor(info: StorageInfo, requiredBytes: number): boolean {
  if (!info.supported || info.free === undefined) return true
  return info.free >= Math.max(0, requiredBytes)
}
