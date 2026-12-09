import { assertPackManifest, compareVersions, type PackManifest } from '@/core/pack'
import { fetchJson } from '@/platform/http'
import { get, idbRequest, remove, txDone } from '@/platform/idb'
import { installPackData, type InstallData, type InstallResult } from './install'

export interface UpdateCheck {
  updateAvailable: boolean
  packId: string
  localVersion?: string
  remoteVersion: string
  manifest: PackManifest
}

export interface RollbackResult {
  rolledBack: boolean
  reason?: 'no-snapshot'
  packId: string
  version?: string
}

export interface UninstallResult {
  uninstalled: boolean
  reason?: 'not-installed'
  packId: string
}

export interface ApplyPendingResult {
  applied: boolean
  reason?: 'no-staged'
  packId: string
  version?: string
  entries?: number
}

export async function checkPackUpdate(
  db: IDBDatabase,
  packId: string,
  manifestUrl: string,
): Promise<UpdateCheck> {
  const manifest = await fetchJson<PackManifest>(manifestUrl)
  assertPackManifest(manifest)
  if (manifest.packId !== packId) throw new Error('manifest packId mismatch')
  const local = await get<{ version?: string; status?: string }>(db, 'packs', packId)
  const localVersion = local?.status === 'installed' ? local.version : undefined
  return {
    updateAvailable: localVersion ? compareVersions(manifest.version, localVersion) > 0 : true,
    packId,
    localVersion,
    remoteVersion: manifest.version,
    manifest,
  }
}

export async function applyPackUpdate(
  db: IDBDatabase,
  input: Omit<InstallData, 'snapshot'>,
): Promise<InstallResult> {
  return installPackData(db, { ...input, snapshot: true })
}

interface PoolSnapshotRecord {
  k: string
  packId: string
  createdAt: number
  pack: Record<string, unknown>
  pool?: Record<string, unknown>
  entries: unknown[]
  /** 池未变化：回滚只恢复 pack/settings，不重写 entries */
  reusePool?: boolean
  settingsCurrentPackId?: string
}

export async function rollbackPackUpdate(
  db: IDBDatabase,
  packId: string,
): Promise<RollbackResult> {
  const tx = db.transaction(['backups', 'entries', 'packs', 'meta', 'settings'], 'readwrite')
  const done = txDone(tx)
  const backups = tx.objectStore('backups')
  const entries = tx.objectStore('entries')
  const packs = tx.objectStore('packs')
  const meta = tx.objectStore('meta')
  const settings = tx.objectStore('settings')

  try {
    const snapshot = (await idbRequest(backups.get(`poolSnapshot:${packId}`))) as
      | PoolSnapshotRecord
      | undefined
    if (!snapshot) {
      await done
      return { rolledBack: false, reason: 'no-snapshot', packId }
    }

    if (!snapshot.reusePool) {
      await idbRequest(entries.clear())
      for (const entry of snapshot.entries) {
        await idbRequest(entries.put(entry))
      }
    }
    await idbRequest(packs.put(snapshot.pack))
    if (snapshot.pool) await idbRequest(meta.put(snapshot.pool))
    else await idbRequest(meta.delete('pool'))

    const learning =
      ((await idbRequest(settings.get('learning'))) as Record<string, unknown> | undefined) ?? {
        k: 'learning',
      }
    const next: Record<string, unknown> = { ...learning, k: 'learning' }
    if (snapshot.settingsCurrentPackId) next.currentPackId = snapshot.settingsCurrentPackId
    else delete next.currentPackId
    await idbRequest(settings.put(next))
    await idbRequest(backups.delete(snapshot.k))
    await done

    return {
      rolledBack: true,
      packId,
      version: typeof snapshot.pack.version === 'string' ? snapshot.pack.version : undefined,
    }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already completed/aborted
    }
    await done.catch(() => {})
    throw error
  }
}

export async function uninstallPack(
  db: IDBDatabase,
  packId: string,
): Promise<UninstallResult> {
  const tx = db.transaction(['packs', 'settings'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const settings = tx.objectStore('settings')

  try {
    const pack = (await idbRequest(packs.get(packId))) as Record<string, unknown> | undefined
    if (!pack) {
      await done
      return { uninstalled: false, reason: 'not-installed', packId }
    }
    await idbRequest(packs.delete(packId))

    const learning = (await idbRequest(settings.get('learning'))) as
      | Record<string, unknown>
      | undefined
    if (learning?.currentPackId === packId) {
      const next: Record<string, unknown> = { ...learning, k: 'learning' }
      delete next.currentPackId
      await idbRequest(settings.put(next))
    }
    await done
    return { uninstalled: true, packId }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already completed/aborted
    }
    await done.catch(() => {})
    throw error
  }
}

interface StagedUpdateRecord {
  k: string
  packId: string
  version: string
  downloadedAt: number
}

export async function applyPendingUpdate(
  db: IDBDatabase,
  packId: string,
): Promise<ApplyPendingResult> {
  const staged = await get<StagedUpdateRecord & InstallData>(db, 'backups', `pendingUpdate:${packId}`)
  if (!staged) return { applied: false, reason: 'no-staged', packId }

  const result = await applyPackUpdate(db, {
    pack: staged.pack,
    packManifest: staged.packManifest,
    ...(staged.reusePool ? { reusePool: true } : { pool: staged.pool }),
    poolManifest: staged.poolManifest,
    now: staged.downloadedAt,
  })
  await remove(db, 'backups', staged.k)
  return {
    applied: result.installed,
    packId,
    version: result.version,
    entries: result.entries,
  }
}

export async function discardPendingUpdate(db: IDBDatabase, packId: string): Promise<boolean> {
  const key = `pendingUpdate:${packId}`
  const staged = await get<Record<string, unknown>>(db, 'backups', key)
  if (!staged) return false
  await remove(db, 'backups', key)
  return true
}
