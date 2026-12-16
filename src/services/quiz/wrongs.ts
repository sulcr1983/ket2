import type { QuizWrongItem } from '@/core/quiz'
import { getAll } from '@/platform/idb'

export interface QuizWrongEntry {
  qid: string
  packId: string
  packVersion: string
  partId: string
  /** 累计答错次数（按提交次数计）。 */
  count: number
  lastAt: number
  /** 最近一次答错时的原题快照。 */
  item: QuizWrongItem
}

interface SubmitEventRecord {
  ts?: number
  module?: string
  type?: string
  payload?: { packId?: unknown; packVersion?: unknown; wrongs?: unknown }
}

function isWrongItem(value: unknown): value is QuizWrongItem {
  const item = value as QuizWrongItem | null | undefined
  return typeof item?.qid === 'string' && typeof item.no === 'number'
}

/**
 * 真题错题本：不新建表，按 `events(quiz/submit)` 里的错题快照聚合，查询时按 qid 归并
 * （docs/spec/02 §10.3）。移出规则只对 `w:` 卡生效，真题错题没有移出。
 */
export async function listQuizWrongs(
  db: IDBDatabase,
  options: { packId?: string } = {},
): Promise<QuizWrongEntry[]> {
  const events = await getAll<SubmitEventRecord>(db, 'events', 'submit', 'type')
  const byQid = new Map<string, QuizWrongEntry>()

  for (const event of events) {
    if (event.module !== 'quiz' || typeof event.ts !== 'number') continue
    const packId = event.payload?.packId
    if (typeof packId !== 'string') continue
    if (options.packId && packId !== options.packId) continue
    const packVersion = typeof event.payload?.packVersion === 'string' ? event.payload.packVersion : ''
    const wrongs = event.payload?.wrongs
    if (!Array.isArray(wrongs)) continue

    for (const raw of wrongs) {
      if (!isWrongItem(raw)) continue
      const key = `${packId}:${raw.qid}`
      const current = byQid.get(key)
      if (current && current.lastAt >= event.ts) {
        current.count += 1
        continue
      }
      byQid.set(key, {
        qid: raw.qid,
        packId,
        packVersion,
        partId: raw.partId,
        count: (current?.count ?? 0) + 1,
        lastAt: event.ts,
        item: raw,
      })
    }
  }

  return [...byQid.values()].sort((a, b) => b.lastAt - a.lastAt || a.qid.localeCompare(b.qid))
}
