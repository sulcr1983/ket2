/**
 * 云端备份（T-104b / D-207 / spec 08 §5）。
 *
 * - 备份内容与同步范围一致（复用本地导出白名单）：不含 secrets / deviceId / 媒体 / 录音。
 * - 每次同步成功后自动备份；内容指纹与上次相同则不上传（服务端幂等）。
 * - 服务端只保留最新 + 上一份；恢复时服务端只返回数据，合并/替换与回滚由本地 `importBackup` 负责。
 */
import { exportBackup, importBackup, parseBackupJson, serializeBackup, type ImportResult } from '@/services/backup'
import { get, put } from '@/platform/idb'
import { fingerprint } from './queue'
import { apiBase, apiFetch, errorCode, requestJson, SyncHttpError, type ApiOptions } from './http-transport'
import { SyncAuthError } from './transport'

export interface CloudBackupMeta {
  id: string
  bytes: number
  at: number
}

export interface CloudBackupIndex {
  latest: CloudBackupMeta
  prev: CloudBackupMeta | null
}

export interface CloudBackupState {
  k: 'cloudBackup'
  /** 上次成功上传的备份内容指纹（本地判断是否需要上传）。 */
  fingerprint?: string
  lastAt?: number
  lastError?: string
  lastErrorAt?: number
}

const KEY = 'cloudBackup'

export async function getCloudBackupState(db: IDBDatabase): Promise<CloudBackupState> {
  const stored = await get<CloudBackupState>(db, 'sync', KEY)
  return { k: KEY, ...(stored ?? {}) }
}

async function saveCloudBackupState(db: IDBDatabase, state: CloudBackupState): Promise<void> {
  await put(db, 'sync', { ...state, k: KEY })
}

export async function recordCloudBackupError(
  db: IDBDatabase,
  message: string,
  now = Date.now(),
): Promise<void> {
  const state = await getCloudBackupState(db)
  await saveCloudBackupState(db, { ...state, lastError: message, lastErrorAt: now })
}

function parseMeta(value: unknown): CloudBackupMeta | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const meta = value as Record<string, unknown>
  if (typeof meta.id !== 'string' || typeof meta.at !== 'number') return null
  return { id: meta.id, bytes: Number(meta.bytes ?? 0), at: meta.at }
}

function parseIndex(value: unknown): CloudBackupIndex | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const latest = parseMeta((value as Record<string, unknown>).latest)
  return latest ? { latest, prev: parseMeta((value as Record<string, unknown>).prev) } : null
}

/** 云端备份概况；没有备份返回 null。 */
export async function fetchCloudBackupIndex(
  token: string,
  options: ApiOptions = {},
): Promise<CloudBackupIndex | null> {
  try {
    return parseIndex(await requestJson('/v1/backup/latest', { method: 'GET', token }, options))
  } catch (error) {
    if (error instanceof SyncHttpError && error.status === 404) return null
    throw error
  }
}

export interface UploadBackupResult {
  /** 内容没变、本次没有上传。 */
  skipped: boolean
  index: CloudBackupIndex | null
}

/** 导出并上传备份；内容与上次相同则跳过上传。失败抛错，由调用方记录并提示重试。 */
export async function uploadCloudBackup(
  db: IDBDatabase,
  token: string,
  options: ApiOptions & { now?: number; force?: boolean } = {},
): Promise<UploadBackupResult> {
  const now = options.now ?? Date.now()
  const document = await exportBackup(db, now)
  // 指纹不看导出时间：内容没变就不重复上传。
  const digest = await fingerprint({ ...document, exportedAt: 0 })
  const state = await getCloudBackupState(db)
  if (!options.force && state.fingerprint === digest) return { skipped: true, index: null }

  const response = await apiFetch(options)(`${apiBase(options)}/v1/backup`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: serializeBackup(document),
  })
  if (response.status === 401) throw new SyncAuthError()
  if (!response.ok) throw new SyncHttpError(response.status, await errorCode(response))
  const index = parseIndex(await response.json())
  await saveCloudBackupState(db, { k: KEY, fingerprint: digest, lastAt: now })
  return { skipped: false, index }
}

export interface RestoreBackupResult {
  result: ImportResult
  meta: CloudBackupMeta
}

/**
 * 从云端恢复：服务端只返回数据；本地先自动快照，再按 `mode` 合并或完整替换。
 * 恢复前应先 `fetchCloudBackupIndex` 把备份时间与影响展示给用户（spec 08 §5.3）。
 */
export async function restoreCloudBackup(
  db: IDBDatabase,
  token: string,
  which: 'latest' | 'prev',
  options: ApiOptions & { mode?: 'merge' | 'replace'; now?: number } = {},
): Promise<RestoreBackupResult> {
  const response = await apiFetch(options)(`${apiBase(options)}/v1/backup/restore`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ which }),
  })
  if (response.status === 401) throw new SyncAuthError()
  if (!response.ok) throw new SyncHttpError(response.status, await errorCode(response))
  const document = parseBackupJson(await response.text())
  const result = await importBackup(db, document, { mode: options.mode ?? 'merge', now: options.now })
  const id = response.headers.get('X-Backup-Id') ?? ''
  const at = Number(response.headers.get('X-Backup-At') ?? document.exportedAt ?? 0)
  return { result, meta: { id, bytes: 0, at } }
}
