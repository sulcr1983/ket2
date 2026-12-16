import { openDatabase } from '@/platform/idb'
import { listVocabulary } from './library'
import type { VocabWorkerRequest, VocabWorkerResponse } from './vocab-worker-client'

/**
 * 词汇表 Worker（D-212）：module Worker 内持有单条 DB 连接，
 * entries 缓存按该连接保存在 library.ts 的 WeakMap 中，卡片每次仍实时读取。
 */
const scope = globalThis as unknown as {
  postMessage: (message: VocabWorkerResponse) => void
  onmessage: ((event: MessageEvent<VocabWorkerRequest>) => void) | null
}

let dbPromise: Promise<IDBDatabase> | undefined

function getDb(): Promise<IDBDatabase> {
  if (!dbPromise) dbPromise = openDatabase()
  return dbPromise
}

scope.onmessage = (event) => {
  const request = event.data
  if (!request || typeof request.id !== 'number') return
  void (async () => {
    try {
      const db = await getDb()
      const items = await listVocabulary(db, request.options ?? {})
      scope.postMessage({ id: request.id, ok: true, items })
    } catch (error) {
      // 连接异常（如被其他标签页升级关闭）时不复用到下一次请求
      dbPromise = undefined
      scope.postMessage({
        id: request.id,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  })()
}
