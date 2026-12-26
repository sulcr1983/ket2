import { openDatabase } from '@/platform/idb'
import { getStatsDashboard } from './stats'
import type { StatsWorkerRequest, StatsWorkerResponse } from './stats-worker-client'

/**
 * 统计 Worker（P2）：module Worker 内持有单条 DB 连接，跑与主线程相同的
 * `getStatsDashboard`。连接异常（如被其他标签页升级关闭）时丢弃复用。
 */
const scope = globalThis as unknown as {
  postMessage: (message: StatsWorkerResponse) => void
  onmessage: ((event: MessageEvent<StatsWorkerRequest>) => void) | null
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
      const dashboard = await getStatsDashboard(db, request.options ?? {})
      scope.postMessage({ id: request.id, ok: true, dashboard })
    } catch (error) {
      dbPromise = undefined
      scope.postMessage({
        id: request.id,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  })()
}
