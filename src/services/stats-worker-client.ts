import {
  getStatsDashboard,
  type StatsDashboard,
  type StatsDashboardOptions,
} from './stats'

/**
 * 统计 Worker（P2 性能专项，沿用 D-212 的 content/vocab worker 模式）。
 *
 * 统计仪表盘要对 reviews/cards/events 做大量内存分桶（趋势/留存/预测/直方图/连续天数），
 * 记录量大时是主线程长任务。这里把它整体挪到 module Worker：**计算与输出完全不变**，
 * 只是不阻塞 UI；主线程仍保留 `getStatsDashboard` 回退路径。
 */
export interface StatsWorkerRequest {
  id: number
  options: StatsDashboardOptions
}

export type StatsWorkerResponse =
  | { id: number; ok: true; dashboard: StatsDashboard }
  | { id: number; ok: false; error: string }

interface Pending {
  resolve: (dashboard: StatsDashboard) => void
  reject: (error: Error) => void
}

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, Pending>()

export function canUseStatsWorker(): boolean {
  return typeof Worker !== 'undefined'
}

function rejectPending(error: Error): void {
  for (const entry of pending.values()) entry.reject(error)
  pending.clear()
}

function ensureWorker(): Worker {
  if (worker) return worker
  const created = new Worker(new URL('./stats.worker.ts', import.meta.url), { type: 'module' })
  created.onmessage = (event: MessageEvent<StatsWorkerResponse>) => {
    const response = event.data
    const entry = pending.get(response.id)
    if (!entry) return
    pending.delete(response.id)
    if (response.ok) entry.resolve(response.dashboard)
    else entry.reject(new Error(response.error))
  }
  const fail = (message: string): void => {
    if (worker === created) worker = null
    created.terminate()
    rejectPending(new Error(message))
  }
  created.onerror = (event) => {
    event.preventDefault()
    fail(event.message || 'stats worker error')
  }
  created.onmessageerror = () => fail('stats worker message error')
  worker = created
  return created
}

export function statsDashboardInWorker(options: StatsDashboardOptions = {}): Promise<StatsDashboard> {
  if (!canUseStatsWorker()) return Promise.reject(new Error('Worker is not available'))
  let target: Worker
  try {
    target = ensureWorker()
  } catch (error) {
    return Promise.reject(error instanceof Error ? error : new Error(String(error)))
  }
  const id = nextId
  nextId += 1
  return new Promise<StatsDashboard>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    try {
      const request: StatsWorkerRequest = { id, options }
      target.postMessage(request)
    } catch (error) {
      pending.delete(id)
      reject(error instanceof Error ? error : new Error(String(error)))
    }
  })
}

/**
 * 统计页入口：优先 Worker，失败/不可用（Node/vitest 或极旧浏览器）时回退主线程。
 * 回退用调用方传进来的 db（主线程已有连接），保证行为与改造前完全一致。
 */
export async function loadStatsDashboard(
  db: IDBDatabase,
  options: StatsDashboardOptions = {},
): Promise<StatsDashboard> {
  if (canUseStatsWorker()) {
    try {
      return await statsDashboardInWorker(options)
    } catch {
      // Worker 起不来/中途挂掉：退回主线程，页面功能不受影响。
    }
  }
  return getStatsDashboard(db, options)
}
