import {
  assertPack,
  assertPackCoverage,
  assertPackManifest,
  assertPackMatchesManifest,
  assertPool,
  assertPoolManifest,
  type PackManifest,
  type PoolData,
  type PoolManifest,
  type WordPack,
} from '@/core/pack'
import { idbRequest, txDone } from '@/platform/idb'
import { fetchBytes, fetchJson, gunzip, sha256Hex, type FetchProgress } from '@/platform/http'
import { contentUrl } from '@/platform/content-base'

export interface InstallData {
  pack: WordPack
  packManifest: PackManifest
  /** 首次安装/池版本变化时必须提供；reusePool=true 时可省略 */
  pool?: PoolData
  poolManifest: PoolManifest
  /** 本地 meta.pool 已与目标池 SHA/版本/条数一致：跳过池下载与 entries 重写 */
  reusePool?: boolean
  now?: number
  faultAfterEntries?: boolean
  snapshot?: boolean
  /** D-112：entries 分批写入进度（不改变事务原子性） */
  onProgress?: (p: { phase: 'entries'; done: number; total: number }) => void
}

/**
 * D-112：entries 分批泵入。
 *
 * 一次性创建 24k 个 put 请求会造成长任务与内存峰值；这里在上一批最后一次
 * put 的 onsuccess 中创建下一批，事务始终保持活跃，原子性不变。
 */
function writeEntriesInBatches<T>(
  store: IDBObjectStore,
  items: T[],
  onProgress?: (p: { phase: 'entries'; done: number; total: number }) => void,
  // D-211：2000 → 500，缩短单次 pump 主线程任务，同时保持 IDB 事务原子性（D-112）
  batchSize = 500,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let index = 0
    const total = items.length
    const pump = (): void => {
      if (index >= total) {
        resolve()
        return
      }
      const end = Math.min(index + batchSize, total)
      let last: IDBRequest | undefined
      for (; index < end; index++) last = store.put(items[index])
      if (!last) {
        resolve()
        return
      }
      last.onsuccess = () => {
        onProgress?.({ phase: 'entries', done: end, total })
        pump()
      }
      last.onerror = () => reject(last?.error ?? new Error('entries write failed'))
    }
    pump()
  })
}

export interface InstallResult {
  installed: boolean
  duplicate: boolean
  aborted?: boolean
  packId: string
  version: string
  entries: number
}

function verifyManifestLinks(
  pack: WordPack,
  packManifest: PackManifest,
  pool: PoolData,
  poolManifest: PoolManifest,
): void {
  assertPackMatchesManifest(pack, packManifest)
  assertPackCoverage(pack, pool)
  if (pool.ver !== pack.poolRef.ver) throw new Error('pool version mismatch')
  if (pool.count !== poolManifest.count) throw new Error('pool count mismatch')
  if (poolManifest.sha256 !== pack.poolRef.sha256) throw new Error('pool sha mismatch')
}

export async function installPackData(db: IDBDatabase, input: InstallData): Promise<InstallResult> {
  const {
    pack,
    packManifest,
    pool,
    poolManifest,
    reusePool = false,
    now = Date.now(),
    faultAfterEntries = false,
    snapshot = false,
  } = input
  assertPack(pack)
  assertPackManifest(packManifest)
  assertPoolManifest(poolManifest)
  if (!reusePool) {
    if (!pool) throw new Error('pool data is required when reusePool is false')
    assertPool(pool)
    verifyManifestLinks(pack, packManifest, pool, poolManifest)
  }

  const tx = db.transaction(['packs', 'entries', 'meta', 'settings', 'backups'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const entries = tx.objectStore('entries')
  const meta = tx.objectStore('meta')
  const settings = tx.objectStore('settings')
  const backups = tx.objectStore('backups')

  const existing = (await idbRequest(packs.get(pack.packId))) as
    | (Record<string, unknown> & { version?: string; status?: string })
    | undefined
  const currentPool = (await idbRequest(meta.get('pool'))) as
    | (Record<string, unknown> & { ver?: string; sha256?: string; count?: number })
    | undefined

  if (reusePool) {
    if (
      !currentPool ||
      currentPool.ver !== pack.poolRef.ver ||
      currentPool.sha256 !== poolManifest.sha256 ||
      Number(currentPool.count ?? -1) !== poolManifest.count
    ) {
      throw new Error('local pool does not match manifest; cannot reuse')
    }
  }
  const poolVer = reusePool ? currentPool?.ver : pool?.ver
  const poolSha = reusePool ? currentPool?.sha256 : poolManifest.sha256
  const poolCount = reusePool ? Number(currentPool?.count ?? 0) : Number(pool?.count ?? 0)

  if (
    existing?.version === pack.version &&
    existing.status === 'installed' &&
    currentPool?.ver === poolVer &&
    currentPool?.sha256 === poolSha
  ) {
    await done
    return {
      installed: true,
      duplicate: true,
      packId: pack.packId,
      version: pack.version,
      entries: poolCount,
    }
  }

  const learning = ((await idbRequest(settings.get('learning'))) as Record<string, unknown> | undefined) ?? {
    k: 'learning',
  }

  if (snapshot && existing) {
    // reusePool 时池未变化，快照不再复制 24k entries；回滚也跳过 entries 重写。
    const previousEntries = reusePool ? [] : ((await idbRequest(entries.getAll())) as unknown[])
    await idbRequest(
      backups.put({
        k: `poolSnapshot:${pack.packId}`,
        packId: pack.packId,
        createdAt: now,
        pack: existing,
        pool: currentPool,
        entries: previousEntries,
        reusePool,
        settingsCurrentPackId:
          typeof learning.currentPackId === 'string' ? learning.currentPackId : undefined,
      }),
    )
  }

  const requests: IDBRequest[] = []

  if (faultAfterEntries && !reusePool) {
    tx.abort()
    try {
      await done
    } catch {
      // expected abort
    }
    return { installed: false, duplicate: false, aborted: true, packId: pack.packId, version: pack.version, entries: 0 }
  }

  if (!reusePool) {
    await idbRequest(entries.clear())
    // D-112：分批泵入，避免一次性创建 24k 请求；事务仍保持原子性
    await writeEntriesInBatches(entries, pool!.entries, input.onProgress)
  }

  const installedAt = now
  requests.push(
    packs.put({
      packId: pack.packId,
      version: pack.version,
      schemaVersion: pack.schemaVersion ?? 1,
      name: pack.name,
      modules: pack.modules,
      poolRef: pack.poolRef,
      parts: pack.parts,
      words: pack.words,
      status: 'installed',
      installedAt,
    }),
  )
  if (!reusePool) {
    requests.push(
      meta.put({
        k: 'pool',
        ver: pool!.ver,
        sha256: poolManifest.sha256,
        count: pool!.count,
        importedAt: installedAt,
        deprecatedCount: pool!.entries.filter((entry) => entry.deprecated).length,
      }),
    )
  }
  // D-109：安装 ≠ 使用。只有本机还没有当前包时才自动设为当前包；
  // 已有当前包时保持不动，由用户点「使用」显式切换。
  const hasCurrentPack =
    typeof learning.currentPackId === 'string' && learning.currentPackId.length > 0
  if (!hasCurrentPack) {
    requests.push(
      settings.put({
        ...learning,
        k: 'learning',
        currentPackId: pack.packId,
      }),
    )
  }

  try {
    await Promise.all(requests.map((request) => idbRequest(request)))
    await done
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    throw error
  }

  return {
    installed: true,
    duplicate: false,
    packId: pack.packId,
    version: pack.version,
    entries: poolCount,
  }
}

export interface InstallFromUrlOptions {
  baseUrl?: string
  now?: number
  /** 下载进度（可选）：pack 小、pool 大，首页首次安装用它显示真实进度 */
  onProgress?: (p: { phase: 'pack' | 'pool'; loaded: number; total: number }) => void
}

export async function installPackFromUrl(
  db: IDBDatabase,
  options: InstallFromUrlOptions = {},
): Promise<InstallResult> {
  const baseUrl = (options.baseUrl ?? '/content/packs/ket-core/2026.12.6.1').replace(/\/$/, '')
  const manifest = await fetchJson<PackManifest>(contentUrl(`${baseUrl}/manifest.json`))
  assertPackManifest(manifest)

  const packBytes = await fetchBytes(contentUrl(`${baseUrl}/${manifest.path}`), (p) =>
    options.onProgress?.({ phase: 'pack', ...p }),
  )
  if (packBytes.byteLength !== manifest.rawBytes) throw new Error('pack rawBytes mismatch')
  if ((await sha256Hex(packBytes)) !== manifest.sha256) throw new Error('pack sha256 mismatch')
  const pack = JSON.parse(new TextDecoder().decode(packBytes)) as WordPack
  assertPack(pack)
  assertPackMatchesManifest(pack, manifest)

  const poolManifest = await fetchJson<PoolManifest>(contentUrl(manifest.pool.manifestPath))
  assertPoolManifest(poolManifest)
  // D-242：池以 gzip 发布（绕开 Pages 单文件 25MiB 上限）；下载 .gz 后透明解压，校验仍对原始字节
  const gzipped = poolManifest.encoding === 'gzip'
  const poolBytes = await fetchBytes(
    contentUrl(gzipped ? `${manifest.pool.path}.gz` : manifest.pool.path),
    (p) => options.onProgress?.({ phase: 'pool', ...p }),
  )
  const rawPoolBytes = gzipped ? await gunzip(poolBytes) : poolBytes
  if (rawPoolBytes.byteLength !== poolManifest.rawBytes) throw new Error('pool rawBytes mismatch')
  if ((await sha256Hex(rawPoolBytes)) !== poolManifest.sha256) throw new Error('pool sha256 mismatch')
  const pool = JSON.parse(new TextDecoder().decode(rawPoolBytes)) as PoolData
  assertPool(pool)

  return installPackData(db, {
    pack,
    packManifest: manifest,
    pool,
    poolManifest,
    now: options.now,
  })
}

/* ============================================================
   只装基础词池（D-094：首启只装池，不自动装任何默认包）
   ============================================================ */

export interface PoolInstallResult {
  ver: string
  count: number
  sha256: string
}

export interface InstallPoolOptions {
  /** 池 manifest 路径；默认按当前验证版 */
  manifestPath?: string
  /**
   * 下载进度。分母用 manifest 的 `rawBytes`（解压后字节数）：
   * 线上是 brotli 压缩传输，`content-length` 是压缩后大小，直接拿它当分母会让进度条瞬间顶到 100%。
   */
  onProgress?: (p: FetchProgress) => void
  /** 写入词条的进度（与下载分开，UI 才能分阶段显示）。 */
  onWriteProgress?: (p: { done: number; total: number }) => void
  now?: number
}

/** 首启基础池必须与当前商店目录引用的池版本一致，避免旧内容与重复下载。 */
export const DEFAULT_POOL_MANIFEST = '/content/pool/2026.12.22.6.manifest.json'

/**
 * 下载并安装基础词池：只写 `entries` + `meta.pool`，**不写 packs/settings**。
 *
 * 首启用它把 24,079 词的字典准备好，之后用户在词库商店选包；
 * 装包时 `installPackData` 会用同一个池覆盖 entries，不会重复下载。
 */
export async function installPoolFromUrl(
  db: IDBDatabase,
  options: InstallPoolOptions = {},
): Promise<PoolInstallResult> {
  const manifestPath = options.manifestPath ?? DEFAULT_POOL_MANIFEST
  const poolManifest = await fetchJson<PoolManifest>(contentUrl(manifestPath))
  assertPoolManifest(poolManifest)

  const explicitPath = (poolManifest as { path?: unknown }).path
  const poolPath =
    typeof explicitPath === 'string' && explicitPath.length > 0
      ? explicitPath
      : manifestPath.replace(/\.manifest\.json$/, '.json')

  // D-242：池以 gzip 发布（绕开 Pages 单文件 25MiB 上限）；下载 .gz 后透明解压，校验仍对原始字节
  const gzipped = poolManifest.encoding === 'gzip'
  const poolBytes = await fetchBytes(contentUrl(gzipped ? `${poolPath}.gz` : poolPath), (p) =>
    options.onProgress?.({
      loaded: p.loaded,
      total: gzipped ? p.total || poolManifest.gzipBytes || poolManifest.rawBytes : poolManifest.rawBytes,
    }),
  )
  const rawPoolBytes = gzipped ? await gunzip(poolBytes) : poolBytes
  if (rawPoolBytes.byteLength !== poolManifest.rawBytes) throw new Error('pool rawBytes mismatch')
  if ((await sha256Hex(rawPoolBytes)) !== poolManifest.sha256) throw new Error('pool sha256 mismatch')

  const pool = JSON.parse(new TextDecoder().decode(rawPoolBytes)) as PoolData
  assertPool(pool)

  const now = options.now ?? Date.now()
  const tx = db.transaction(['entries', 'meta'], 'readwrite')
  const done = txDone(tx)
  const entries = tx.objectStore('entries')
  const meta = tx.objectStore('meta')

  entries.clear()
  await writeEntriesInBatches(entries, pool.entries, (p) => {
    options.onWriteProgress?.(p)
    // 兼容旧调用方：没有传 onWriteProgress 时，下载回调继续兼报写入进度。
    if (!options.onWriteProgress) options.onProgress?.({ loaded: p.done, total: p.total })
  })
  meta.put({
    k: 'pool',
    ver: pool.ver,
    sha256: poolManifest.sha256,
    count: pool.count,
    importedAt: now,
    deprecatedCount: pool.entries.filter((entry) => entry.deprecated).length,
  })

  await done
  return { ver: pool.ver, count: pool.count, sha256: poolManifest.sha256 }
}
