import type { LibraryOptions, VocabularyItem } from './library'

/**
 * 词汇表 Worker 客户端（D-212）。
 *
 * 词表数据加载（读当前包 cards + entries 缓存 + 排序）放到 module Worker，
 * 避免 1711 词进入页面时占用主线程；无 Worker 环境（Node/vitest 或极旧浏览器）
 * 由调用方回退到主线程 listVocabulary(db)。
 */
export interface VocabWorkerRequest {
  id: number
  options: LibraryOptions
}

export type VocabWorkerResponse =
  | { id: number; ok: true; items: VocabularyItem[] }
  | { id: number; ok: false; error: string }

interface Pending {
  resolve: (items: VocabularyItem[]) => void
  reject: (error: Error) => void
}

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, Pending>()

export function canUseVocabWorker(): boolean {
  return typeof Worker !== 'undefined'
}

function rejectPending(error: Error): void {
  for (const entry of pending.values()) entry.reject(error)
  pending.clear()
}

function ensureWorker(): Worker {
  if (worker) return worker
  const created = new Worker(new URL('./vocab.worker.ts', import.meta.url), { type: 'module' })
  created.onmessage = (event: MessageEvent<VocabWorkerResponse>) => {
    const response = event.data
    const entry = pending.get(response.id)
    if (!entry) return
    pending.delete(response.id)
    if (response.ok) entry.resolve(response.items)
    else entry.reject(new Error(response.error))
  }
  const fail = (message: string): void => {
    if (worker === created) worker = null
    created.terminate()
    rejectPending(new Error(message))
  }
  created.onerror = (event) => {
    event.preventDefault()
    fail(event.message || 'vocab worker error')
  }
  created.onmessageerror = () => fail('vocab worker message error')
  worker = created
  return created
}

export function listVocabularyInWorker(
  options: LibraryOptions = {},
): Promise<VocabularyItem[]> {
  if (!canUseVocabWorker()) return Promise.reject(new Error('Worker is not available'))
  let target: Worker
  try {
    target = ensureWorker()
  } catch (error) {
    return Promise.reject(error instanceof Error ? error : new Error(String(error)))
  }
  const id = nextId
  nextId += 1
  return new Promise<VocabularyItem[]>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    try {
      const request: VocabWorkerRequest = { id, options }
      target.postMessage(request)
    } catch (error) {
      pending.delete(id)
      reject(error instanceof Error ? error : new Error(String(error)))
    }
  })
}
