/**
 * 数据保留与清理（spec 09 §2.3 / AC-T05，D-219）。
 *
 * 口径：
 * - 详细答题日志（逐题作答 / 查词 / 播放失败 / 会话开始等过程事件）保留 1 年，之后清理；
 * - 学习卡片、复习记录、宠物结算、各模块汇总（submit / complete / turn / read-aloud /
 *   spelling / session）永久保留，保证 FSRS 状态、统计汇总与同步重放不受影响；
 * - 每天最多执行一次，记录在 meta.retention；失败不阻断学习。
 */
import { localDayKey } from '@/kernel/day'
import { idbRequest, txDone } from '@/platform/idb'

export const RETENTION_DAYS = 365
const RETENTION_META_KEY = 'retention'
const DAY_MS = 24 * 60 * 60 * 1000

/** 保留这些汇总事件，不随 1 年明细清理删除（统计 / 日历 / 宠物重放需要）。 */
const KEEP_EVENT_TYPES = new Set([
  'pet:settlement',
  'words:session',
  'words:spelling',
  'quiz:submit',
  'passage:complete',
  'passage:read-aloud',
  'speaking:complete',
  'speaking:turn',
  'speaking:degrade',
])

interface EventRecord {
  opId?: string
  ts?: number
  module?: string
  type?: string
}

export interface RetentionResult {
  skipped: boolean
  cutoff: number
  scanned: number
  deleted: number
}

export function retentionCutoff(now: number): number {
  return now - RETENTION_DAYS * DAY_MS
}

export async function runRetentionCleanup(
  db: IDBDatabase,
  now = Date.now(),
): Promise<RetentionResult> {
  const day = localDayKey(new Date(now))
  const cutoff = retentionCutoff(now)
  const tx = db.transaction(['events', 'meta'], 'readwrite')
  const done = txDone(tx)
  try {
    const meta = tx.objectStore('meta')
    const marker = (await idbRequest(meta.get(RETENTION_META_KEY))) as
      | { k?: string; day?: string }
      | undefined
    if (marker?.day === day) {
      await done
      return { skipped: true, cutoff, scanned: 0, deleted: 0 }
    }

    const events = tx.objectStore('events')
    const index = events.index('ts')
    let scanned = 0
    let deleted = 0
    await new Promise<void>((resolve, reject) => {
      const req = index.openCursor(IDBKeyRange.upperBound(cutoff, true))
      req.onerror = () => reject(req.error ?? new Error('retention cursor failed'))
      req.onsuccess = () => {
        const cursor = req.result
        if (!cursor) {
          resolve()
          return
        }
        const record = cursor.value as EventRecord
        scanned += 1
        const kind = `${record.module ?? ''}:${record.type ?? ''}`
        if (!KEEP_EVENT_TYPES.has(kind)) {
          cursor.delete()
          deleted += 1
        }
        cursor.continue()
      }
    })

    await idbRequest(
      meta.put({
        k: RETENTION_META_KEY,
        day,
        cutoff,
        updatedAt: now,
        scanned,
        deleted,
      }),
    )
    await done
    return { skipped: false, cutoff, scanned, deleted }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // 已完成或已中止
    }
    await done.catch(() => undefined)
    throw error
  }
}
