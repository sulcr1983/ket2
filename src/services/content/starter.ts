import { hasWordModule } from '@/core/pack'
import { getAll, get } from '@/platform/idb'
import { installPackFromUrl, type InstallResult } from './install'

export const STARTER_PACK_ID = 'ket-core-parts'
export const STARTER_VERSION = '2026.12.22.6'
export const DEFAULT_STARTER_BASE_URL = `/content/packs/${STARTER_PACK_ID}/${STARTER_VERSION}`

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
  // 只看词包：装了真题包不代表首启词库已经就绪
  const installed = packs.find((pack) => pack.status === 'installed' && hasWordModule(pack))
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
