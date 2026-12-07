import {
  assertPack,
  assertPackManifest,
  assertPackMatchesManifest,
  assertPool,
  assertPoolManifest,
  type PackManifest,
  type PoolData,
  type PoolManifest,
  type WordPack,
} from '@/core/pack'
import { fetchJson, sha256Hex } from '@/platform/http'
import { get, put } from '@/platform/idb'
import { getStorageInfo } from '@/services/system/storage'
import { installPackData, type InstallResult } from './install'

export type NetworkKind = 'wifi' | 'cellular' | 'unknown'
export type DownloadPhase = 'pack' | 'pool'

export interface DownloadProgress {
  phase: DownloadPhase
  received: number
  total?: number
}

export interface StorageEstimate {
  quota?: number
  usage?: number
}

export interface DownloadOptions {
  packId: string
  version: string
  baseUrl?: string
  network?: NetworkKind
  allowCellular?: boolean
  deferApply?: boolean
  estimate?: () => Promise<StorageEstimate | undefined>
  onProgress?: (progress: DownloadProgress) => void
  now?: number
}

export type DownloadSkipReason = 'installed' | 'cellular-confirmation' | 'insufficient-space'

export interface DownloadResult {
  installed: boolean
  skipped: boolean
  staged?: boolean
  reason?: DownloadSkipReason
  packId: string
  version: string
  entries?: number
  requiredBytes?: number
  freeBytes?: number
}

async function defaultEstimate(): Promise<StorageEstimate | undefined> {
  const info = await getStorageInfo()
  if (!info.supported) return undefined
  return { quota: info.quota, usage: info.usage }
}

async function fetchWithProgress(
  url: string,
  phase: DownloadPhase,
  expectedTotal: number | undefined,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<Uint8Array> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`fetch failed ${response.status}: ${url}`)
  const headerTotal = Number(response.headers.get('content-length')) || 0
  const total = expectedTotal ?? (headerTotal || undefined)

  if (!response.body) {
    const bytes = new Uint8Array(await response.arrayBuffer())
    onProgress?.({ phase, received: bytes.length, total: total ?? bytes.length })
    return bytes
  }

  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let received = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    onProgress?.({ phase, received, total })
  }
  const bytes = new Uint8Array(received)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  return bytes
}

function assertBytes(bytes: Uint8Array, rawBytes: number, label: string): void {
  if (bytes.byteLength !== rawBytes) throw new Error(`${label} rawBytes mismatch`)
}

export async function downloadPack(
  db: IDBDatabase,
  options: DownloadOptions,
): Promise<DownloadResult> {
  const baseUrl = (
    options.baseUrl ?? `/content/packs/${options.packId}/${options.version}`
  ).replace(/\/$/, '')
  const installed = await get<{ version?: string; status?: string }>(
    db,
    'packs',
    options.packId,
  )
  if (installed?.status === 'installed' && installed.version === options.version) {
    return {
      installed: true,
      skipped: true,
      reason: 'installed',
      packId: options.packId,
      version: options.version,
    }
  }

  const network = options.network ?? 'wifi'
  if (network !== 'wifi' && !options.allowCellular) {
    return {
      installed: false,
      skipped: true,
      reason: 'cellular-confirmation',
      packId: options.packId,
      version: options.version,
    }
  }

  const manifest = await fetchJson<PackManifest>(`${baseUrl}/manifest.json`)
  assertPackManifest(manifest)
  const poolManifest = await fetchJson<PoolManifest>(manifest.pool.manifestPath)
  assertPoolManifest(poolManifest)

  const estimate = await (options.estimate ?? defaultEstimate)()
  if (estimate && Number.isFinite(estimate.quota)) {
    const freeBytes = Math.max(0, Number(estimate.quota) - Number(estimate.usage ?? 0))
    if (freeBytes < poolManifest.rawBytes) {
      return {
        installed: false,
        skipped: true,
        reason: 'insufficient-space',
        packId: options.packId,
        version: options.version,
        requiredBytes: poolManifest.rawBytes,
        freeBytes,
      }
    }
  }

  const packBytes = await fetchWithProgress(
    `${baseUrl}/${manifest.path}`,
    'pack',
    manifest.rawBytes,
    options.onProgress,
  )
  assertBytes(packBytes, manifest.rawBytes, 'pack')
  if ((await sha256Hex(packBytes)) !== manifest.sha256) throw new Error('pack sha256 mismatch')
  const pack = JSON.parse(new TextDecoder().decode(packBytes)) as WordPack
  assertPack(pack)
  assertPackMatchesManifest(pack, manifest)

  const poolBytes = await fetchWithProgress(
    manifest.pool.path,
    'pool',
    poolManifest.rawBytes,
    options.onProgress,
  )
  assertBytes(poolBytes, poolManifest.rawBytes, 'pool')
  if ((await sha256Hex(poolBytes)) !== poolManifest.sha256) throw new Error('pool sha256 mismatch')
  const pool = JSON.parse(new TextDecoder().decode(poolBytes)) as PoolData
  assertPool(pool)

  if (options.deferApply) {
    await put(db, 'backups', {
      k: `pendingUpdate:${pack.packId}`,
      packId: pack.packId,
      version: pack.version,
      downloadedAt: options.now ?? Date.now(),
      pack,
      packManifest: manifest,
      pool,
      poolManifest,
    })
    return {
      installed: false,
      skipped: false,
      staged: true,
      packId: pack.packId,
      version: pack.version,
    }
  }

  const result: InstallResult = await installPackData(db, {
    pack,
    packManifest: manifest,
    pool,
    poolManifest,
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

export interface DownloadQueue {
  enqueue: (db: IDBDatabase, options: DownloadOptions) => Promise<DownloadResult>
}

export function createDownloadQueue(): DownloadQueue {
  let tail: Promise<unknown> = Promise.resolve()
  return {
    enqueue(db, options) {
      const run = tail.then(() => downloadPack(db, options))
      tail = run.then(
        () => undefined,
        () => undefined,
      )
      return run
    },
  }
}
