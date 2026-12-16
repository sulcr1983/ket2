import type { PackManifest, PoolManifest, WordPack } from '@/core/pack'
import type { DownloadProgress } from './download'
import type { PoolInstallResult } from './install'

/**
 * 内容 Worker 客户端（D-212）。
 *
 * 把 13.58MB 词池的下载/校验/解析/写 IDB（首启池安装与 downloadPack 非 reusePool 路径）
 * 放到 module Worker，避免主线程长任务；无 Worker 环境由调用方回退主线程原路径。
 */
export interface ContentPoolProgress {
  loaded: number
  total: number
}

export interface ContentWriteProgress {
  done: number
  total: number
}

export type ContentWorkerRequest =
  | { id: number; kind: 'installPool'; manifestPath?: string; now?: number }
  | {
      id: number
      kind: 'installPackWithPool'
      pack: WordPack
      packManifest: PackManifest
      poolManifest: PoolManifest
      poolPath: string
      deferApply: boolean
      now?: number
    }
  | { id: number; kind: 'abort' }

export interface InstallPackWithPoolWorkerResult {
  installed: boolean
  skipped: boolean
  staged?: boolean
  packId: string
  version: string
  entries?: number
}

export type ContentWorkerResponse =
  | { id: number; kind: 'pool-progress'; progress: ContentPoolProgress }
  | { id: number; kind: 'write-progress'; progress: ContentWriteProgress }
  | { id: number; kind: 'download-progress'; progress: DownloadProgress }
  | { id: number; kind: 'done'; result: unknown }
  | { id: number; kind: 'error'; name?: string; message: string }

interface Pending {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  onMessage: (message: ContentWorkerResponse) => void
}

const WORKER_UNAVAILABLE = 'WorkerUnavailableError'

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, Pending>()

export function canUseContentWorker(): boolean {
  return typeof Worker !== 'undefined'
}

export function isContentWorkerUnavailable(error: unknown): boolean {
  return error instanceof Error && error.name === WORKER_UNAVAILABLE
}

function rejectPending(error: Error): void {
  for (const entry of pending.values()) entry.reject(error)
  pending.clear()
}

function ensureWorker(): Worker {
  if (worker) return worker
  let created: Worker
  try {
    created = new Worker(new URL('./content.worker.ts', import.meta.url), { type: 'module' })
  } catch (cause) {
    const error = new Error(cause instanceof Error ? cause.message : String(cause))
    error.name = WORKER_UNAVAILABLE
    throw error
  }
  created.onmessage = (event: MessageEvent<ContentWorkerResponse>) => {
    const message = event.data
    const entry = pending.get(message.id)
    if (!entry) return
    if (message.kind === 'done' || message.kind === 'error') pending.delete(message.id)
    entry.onMessage(message)
  }
  const fail = (message: string): void => {
    if (worker === created) worker = null
    created.terminate()
    rejectPending(new Error(message))
  }
  created.onerror = (event) => {
    event.preventDefault()
    fail(event.message || 'content worker error')
  }
  created.onmessageerror = () => fail('content worker message error')
  worker = created
  return created
}

export function installPoolInWorker(
  options: {
    manifestPath?: string
    now?: number
    onProgress?: (p: ContentPoolProgress) => void
    onWriteProgress?: (p: ContentWriteProgress) => void
  } = {},
): Promise<PoolInstallResult> {
  if (!canUseContentWorker()) {
    const error = new Error('Worker is not available')
    error.name = WORKER_UNAVAILABLE
    return Promise.reject(error)
  }
  let target: Worker
  try {
    target = ensureWorker()
  } catch (error) {
    return Promise.reject(error instanceof Error ? error : new Error(String(error)))
  }
  const id = nextId
  nextId += 1
  return new Promise<PoolInstallResult>((resolve, reject) => {
    pending.set(id, {
      resolve: (value) => resolve(value as PoolInstallResult),
      reject,
      onMessage: (message) => {
        if (message.kind === 'pool-progress') {
          options.onProgress?.(message.progress)
          return
        }
        if (message.kind === 'write-progress') {
          options.onWriteProgress?.(message.progress)
          return
        }
        if (message.kind === 'done') {
          resolve(message.result as PoolInstallResult)
          return
        }
        if (message.kind === 'error') reject(new Error(message.message))
      },
    })
    try {
      const request: ContentWorkerRequest = {
        id,
        kind: 'installPool',
        ...(options.manifestPath ? { manifestPath: options.manifestPath } : {}),
        ...(options.now !== undefined ? { now: options.now } : {}),
      }
      target.postMessage(request)
    } catch (error) {
      pending.delete(id)
      reject(error instanceof Error ? error : new Error(String(error)))
    }
  })
}

export function installPackWithPoolInWorker(input: {
  pack: WordPack
  packManifest: PackManifest
  poolManifest: PoolManifest
  poolPath: string
  deferApply: boolean
  now?: number
  signal?: AbortSignal
  onProgress?: (progress: DownloadProgress) => void
}): Promise<InstallPackWithPoolWorkerResult> {
  if (!canUseContentWorker()) {
    const error = new Error('Worker is not available')
    error.name = WORKER_UNAVAILABLE
    return Promise.reject(error)
  }
  if (input.signal?.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'))
  let target: Worker
  try {
    target = ensureWorker()
  } catch (error) {
    return Promise.reject(error instanceof Error ? error : new Error(String(error)))
  }
  const id = nextId
  nextId += 1
  return new Promise<InstallPackWithPoolWorkerResult>((resolvePromise, rejectPromise) => {
    let settled = false
    const finish = (settle: () => void): void => {
      if (settled) return
      settled = true
      input.signal?.removeEventListener('abort', onAbort)
      settle()
    }
    const onAbort = (): void => {
      try {
        const abortRequest: ContentWorkerRequest = { id, kind: 'abort' }
        target.postMessage(abortRequest)
      } catch {
        // worker 已不可用
      }
      pending.delete(id)
      finish(() => rejectPromise(new DOMException('Aborted', 'AbortError')))
    }
    pending.set(id, {
      resolve: (value) => finish(() => resolvePromise(value as InstallPackWithPoolWorkerResult)),
      reject: (error) => finish(() => rejectPromise(error)),
      onMessage: (message) => {
        if (message.kind === 'download-progress') {
          input.onProgress?.(message.progress)
          return
        }
        if (message.kind === 'done') {
          finish(() => resolvePromise(message.result as InstallPackWithPoolWorkerResult))
          return
        }
        if (message.kind === 'error') {
          finish(() => rejectPromise(new Error(message.message)))
        }
      },
    })
    input.signal?.addEventListener('abort', onAbort, { once: true })
    try {
      const request: ContentWorkerRequest = {
        id,
        kind: 'installPackWithPool',
        pack: input.pack,
        packManifest: input.packManifest,
        poolManifest: input.poolManifest,
        poolPath: input.poolPath,
        deferApply: input.deferApply,
        ...(input.now !== undefined ? { now: input.now } : {}),
      }
      target.postMessage(request)
    } catch (error) {
      pending.delete(id)
      finish(() => rejectPromise(error instanceof Error ? error : new Error(String(error))))
    }
  })
}
