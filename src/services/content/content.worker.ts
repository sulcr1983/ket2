import { assertPool, type PoolData } from '@/core/pack'
import { fetchBytes, gunzip, sha256Hex } from '@/platform/http'
import { openDatabase, put } from '@/platform/idb'
import { installPackData, installPoolFromUrl } from './install'
import type { ContentWorkerRequest, ContentWorkerResponse } from './content-worker-client'

/**
 * 内容 Worker（D-212）：串行处理池安装与「包 + 新词池」安装。
 *
 * 全部重活（pool fetch/校验/JSON.parse/assert/entries 分批写 IDB/暂存更新）
 * 在这里完成，主线程只收进度和结果；abort 消息即时取消 pool 下载，
 * 并在解析/安装前再次检查，取消后不开始安装事务。
 */
const scope = globalThis as unknown as {
  postMessage: (message: ContentWorkerResponse) => void
  onmessage: ((event: MessageEvent<ContentWorkerRequest>) => void) | null
}

let dbPromise: Promise<IDBDatabase> | undefined
const controllers = new Map<number, AbortController>()
const queuedIds = new Set<number>()
const abortedIds = new Set<number>()
let chain: Promise<void> = Promise.resolve()

function getDb(): Promise<IDBDatabase> {
  if (!dbPromise) dbPromise = openDatabase()
  return dbPromise
}

function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
}

async function handleInstallPool(
  request: Extract<ContentWorkerRequest, { kind: 'installPool' }>,
): Promise<void> {
  const db = await getDb()
  let lastPosted: { loaded: number; total: number } | null = null
  let lastAt = 0
  const result = await installPoolFromUrl(db, {
    ...(request.manifestPath ? { manifestPath: request.manifestPath } : {}),
    ...(request.now !== undefined ? { now: request.now } : {}),
    onProgress: (p) => {
      const now = Date.now()
      lastPosted = { loaded: p.loaded, total: p.total }
      // 节流：主线程只处理少量进度消息（每 100ms 最多一条）
      if (now - lastAt < 100) return
      lastAt = now
      scope.postMessage({ id: request.id, kind: 'pool-progress', progress: lastPosted })
    },
    onWriteProgress: (p) => {
      scope.postMessage({ id: request.id, kind: 'write-progress', progress: { done: p.done, total: p.total } })
    },
  })
  // 最后一条可能已被节流跳过：补发一次确保进度到达 100%
  if (lastPosted) scope.postMessage({ id: request.id, kind: 'pool-progress', progress: lastPosted })
  scope.postMessage({ id: request.id, kind: 'done', result })
}

async function handleInstallPackWithPool(
  request: Extract<ContentWorkerRequest, { kind: 'installPackWithPool' }>,
): Promise<void> {
  const controller = new AbortController()
  controllers.set(request.id, controller)
  try {
    if (abortedIds.has(request.id)) throw new DOMException('Aborted', 'AbortError')
    const { pack, packManifest, poolManifest, poolPath, deferApply } = request
    // D-242：池以 gzip 发布；下载 .gz 后透明解压，校验仍对解压后的原始字节
    const gzipped = poolManifest.encoding === 'gzip'
    const poolBytes = await fetchBytes(
      gzipped ? `${poolPath}.gz` : poolPath,
      (p) => {
        scope.postMessage({
          id: request.id,
          kind: 'download-progress',
          progress: {
            phase: 'pool',
            received: p.loaded,
            total: gzipped ? p.total || poolManifest.gzipBytes || poolManifest.rawBytes : poolManifest.rawBytes,
          },
        })
      },
      controller.signal,
    )
    throwIfAborted(controller.signal)
    const rawPoolBytes = gzipped ? await gunzip(poolBytes) : poolBytes
    if (rawPoolBytes.byteLength !== poolManifest.rawBytes) throw new Error('pool rawBytes mismatch')
    if ((await sha256Hex(rawPoolBytes)) !== poolManifest.sha256) throw new Error('pool sha256 mismatch')
    throwIfAborted(controller.signal)
    const pool = JSON.parse(new TextDecoder().decode(rawPoolBytes)) as PoolData
    assertPool(pool)
    throwIfAborted(controller.signal)

    const db = await getDb()
    const now = request.now ?? Date.now()
    if (deferApply) {
      await put(db, 'backups', {
        k: `pendingUpdate:${pack.packId}`,
        packId: pack.packId,
        version: pack.version,
        downloadedAt: now,
        pack,
        packManifest,
        pool,
        poolManifest,
      })
      scope.postMessage({
        id: request.id,
        kind: 'done',
        result: {
          installed: false,
          skipped: false,
          staged: true,
          packId: pack.packId,
          version: pack.version,
        },
      })
      return
    }
    const result = await installPackData(db, {
      pack,
      packManifest,
      pool,
      poolManifest,
      now,
      onProgress: (p) =>
        scope.postMessage({
          id: request.id,
          kind: 'download-progress',
          progress: { phase: 'entries', received: p.done, total: p.total },
        }),
    })
    scope.postMessage({
      id: request.id,
      kind: 'done',
      result: {
        installed: result.installed,
        skipped: false,
        packId: result.packId,
        version: result.version,
        entries: result.entries,
      },
    })
  } finally {
    controllers.delete(request.id)
  }
}

scope.onmessage = (event) => {
  const message = event.data
  if (!message || typeof message.id !== 'number') return
  if (message.kind === 'abort') {
    if (queuedIds.has(message.id)) {
      abortedIds.add(message.id)
      controllers.get(message.id)?.abort()
    }
    return
  }
  queuedIds.add(message.id)
  chain = chain.then(async () => {
    const id = message.id
    try {
      if (abortedIds.has(id)) {
        throw new DOMException('Aborted', 'AbortError')
      }
      if (message.kind === 'installPool') await handleInstallPool(message)
      else await handleInstallPackWithPool(message)
    } catch (error) {
      if (error instanceof Error && error.name === 'InvalidStateError') dbPromise = undefined
      const name = error instanceof Error ? error.name : undefined
      if (name !== 'AbortError') {
        scope.postMessage({
          id,
          kind: 'error',
          ...(name ? { name } : {}),
          message: error instanceof Error ? error.message : String(error),
        })
      }
    } finally {
      queuedIds.delete(id)
      abortedIds.delete(id)
    }
  })
}
