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
import { contentUrl } from '@/platform/content-base'
import { getStorageInfo } from '@/services/system/storage'
import {
  canUseContentWorker,
  installPackWithPoolInWorker,
  isContentWorkerUnavailable,
} from './content-worker-client'
import { installPackData, type InstallResult } from './install'
import { prefetchPackMedia } from './media-warm'

export type NetworkKind = 'wifi' | 'cellular' | 'unknown'
export type DownloadPhase = 'pack' | 'pool' | 'entries'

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
  /** 用户取消下载：中止 fetch/流读取；已下载字节不写库，安装事务不会开始。 */
  signal?: AbortSignal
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

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
}

async function fetchWithProgress(
  url: string,
  phase: DownloadPhase,
  expectedTotal: number | undefined,
  onProgress?: (progress: DownloadProgress) => void,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  throwIfAborted(signal)
  const response = await fetch(url, signal ? { signal } : undefined)
  if (!response.ok) throw new Error(`fetch failed ${response.status}: ${url}`)
  const headerTotal = Number(response.headers.get('content-length')) || 0
  const total = expectedTotal ?? (headerTotal || undefined)

  if (!response.body) {
    const bytes = new Uint8Array(await response.arrayBuffer())
    throwIfAborted(signal)
    onProgress?.({ phase, received: bytes.length, total: total ?? bytes.length })
    return bytes
  }

  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let received = 0
  try {
    for (;;) {
      throwIfAborted(signal)
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      received += value.length
      onProgress?.({ phase, received, total })
    }
  } catch (error) {
    await reader.cancel().catch(() => {})
    throw error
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

  throwIfAborted(options.signal)
  const manifest = await fetchJson<PackManifest>(contentUrl(`${baseUrl}/manifest.json`), options.signal)
  assertPackManifest(manifest)
  const poolManifest = await fetchJson<PoolManifest>(contentUrl(manifest.pool.manifestPath), options.signal)
  assertPoolManifest(poolManifest)
  throwIfAborted(options.signal)

  /**
   * 词池已经是同一版本时不再重复下载 3.5MB，也不重写 24k entries。
   * 这是“每装一个词库都要等很久”的主因。
   */
  const localPool = await get<{ ver?: string; sha256?: string; count?: number }>(db, 'meta', 'pool')
  const reusePool =
    localPool?.ver === poolManifest.ver &&
    localPool.sha256 === poolManifest.sha256 &&
    Number(localPool.count ?? -1) === poolManifest.count

  if (!reusePool) {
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
  }

  const packBytes = await fetchWithProgress(
    contentUrl(`${baseUrl}/${manifest.path}`),
    'pack',
    manifest.rawBytes,
    options.onProgress,
    options.signal,
  )
  throwIfAborted(options.signal)
  assertBytes(packBytes, manifest.rawBytes, 'pack')
  if ((await sha256Hex(packBytes)) !== manifest.sha256) throw new Error('pack sha256 mismatch')
  const pack = JSON.parse(new TextDecoder().decode(packBytes)) as WordPack
  assertPack(pack)
  assertPackMatchesManifest(pack, manifest)

  let pool: PoolData | undefined
  if (!reusePool && canUseContentWorker()) {
    // D-212：池下载/校验/解析 + 暂存或安装整体交给 content worker（主线程只收进度）。
    // 仅在 Worker 无法创建时回退主线程路径；取消/网络/校验错误原样抛出。
    try {
      const result = await installPackWithPoolInWorker({
        pack,
        packManifest: manifest,
        poolManifest,
        poolPath: contentUrl(manifest.pool.path),
        deferApply: options.deferApply === true,
        onProgress: options.onProgress,
        ...(options.signal ? { signal: options.signal } : {}),
        ...(options.now !== undefined ? { now: options.now } : {}),
      })
      if (result.installed) void prefetchPackMedia(db, result.packId, { lowPriority: true }).catch(() => {})
      return {
        installed: result.installed,
        skipped: false,
        ...(result.staged ? { staged: true } : {}),
        packId: result.packId,
        version: result.version,
        ...(result.entries !== undefined ? { entries: result.entries } : {}),
      }
    } catch (error) {
      if (!isContentWorkerUnavailable(error)) throw error
    }
  }
  if (!reusePool) {
    const poolBytes = await fetchWithProgress(
      contentUrl(manifest.pool.path),
      'pool',
      poolManifest.rawBytes,
      options.onProgress,
      options.signal,
    )
    throwIfAborted(options.signal)
    assertBytes(poolBytes, poolManifest.rawBytes, 'pool')
    if ((await sha256Hex(poolBytes)) !== poolManifest.sha256) throw new Error('pool sha256 mismatch')
    pool = JSON.parse(new TextDecoder().decode(poolBytes)) as PoolData
    assertPool(pool)
  }

  throwIfAborted(options.signal)
  if (options.deferApply) {
    await put(db, 'backups', {
      k: `pendingUpdate:${pack.packId}`,
      packId: pack.packId,
      version: pack.version,
      downloadedAt: options.now ?? Date.now(),
      pack,
      packManifest: manifest,
      ...(reusePool ? { reusePool: true } : { pool }),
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

  throwIfAborted(options.signal)
  const result: InstallResult = await installPackData(db, {
    pack,
    packManifest: manifest,
    ...(reusePool ? { reusePool: true } : { pool: pool! }),
    poolManifest,
    now: options.now,
    // D-112：写入 entries 的阶段进度，页面映射到 90–99%
    onProgress: (p) =>
      options.onProgress?.({ phase: 'entries', received: p.done, total: p.total }),
  })
  if (result.installed) void prefetchPackMedia(db, result.packId, { lowPriority: true }).catch(() => {})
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
