import { getAll, get } from '@/platform/idb'
import { installPackFromUrl, type InstallResult } from './install'

export const DEFAULT_STARTER_BASE_URL = '/content/packs/ket-core-parts/2026.12.7.1'

export interface StarterOptions {
  baseUrl?: string
  now?: number
}

export interface StarterResult {
  installed: boolean
  skipped: boolean
  reason?: 'present' | 'deferred'
  packId: string
  version?: string
  entries?: number
}

export async function ensureStarterPack(
  db: IDBDatabase,
  options: StarterOptions = {},
): Promise<StarterResult> {
  const packs = await getAll<{ packId?: string; version?: string; status?: string }>(db, 'packs')
  const installed = packs.find((pack) => pack.status === 'installed')
  if (installed?.packId) {
    const settings = await get<{ currentPackId?: string }>(db, 'settings', 'learning')
    return {
      installed: false,
      skipped: true,
      reason: 'present',
      packId: settings?.currentPackId ?? installed.packId,
      version: installed.version,
    }
  }

  const result: InstallResult = await installPackFromUrl(db, {
    baseUrl: options.baseUrl ?? DEFAULT_STARTER_BASE_URL,
    now: options.now,
  })
  return {
    installed: result.installed,
    skipped: false,
    packId: result.packId,
    version: result.version,
    entries: result.entries,
  }
}
