/**
 * Part 复习轮次（D-333 / T-234）
 *
 * 把「本轮复习」的起点写进 `partProgress:<packId>` 的 `roundStartedAt`。
 * 只改这一个时间戳：可逆（再点一次就是新起点）、不删卡片、不写 FSRS / review。
 */
import type { PartProgressMeta } from '@/core/part'
import { get, put } from '@/platform/idb'

export function partProgressKey(packId: string): string {
  return `partProgress:${packId}`
}

/** 开始新一轮复习：`roundStartedAt = now`；已有各 Part 的进度记录原样保留。 */
export async function startReviewRound(
  db: IDBDatabase,
  packId: string,
  now: number = Date.now(),
): Promise<PartProgressMeta> {
  if (!packId) throw new Error('packId is required')
  const key = partProgressKey(packId)
  const existing = await get<PartProgressMeta>(db, 'meta', key)
  const next: PartProgressMeta = {
    ...(existing ?? {}),
    k: key,
    packId,
    roundStartedAt: now,
    parts: existing?.parts ?? {},
    updatedAt: now,
  }
  await put(db, 'meta', next)
  return next
}
