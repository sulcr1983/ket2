/**
 * 同步引擎（D-201 / spec 08 §4.1）。
 *
 * 流程：收集脏记录 → 推送（失败留队列退避重试）→ 拉取并合并。
 * 任何失败都只返回 `ok:false + error`，**不抛给调用方**：同步不阻断学习。
 * 条件写冲突（服务端 revision 已前进）时先拉取合并，再重传一次。
 */
import { applyRemoteRecords } from './apply'
import {
  acquireSyncLock,
  ackPushed,
  buildPushBatch,
  collectDirty,
  dueQueueItems,
  getSyncState,
  listQueue,
  markQueueFailed,
  releaseSyncLock,
  saveSyncState,
} from './queue'
import { SyncAuthError, SyncRevisionConflictError, type SyncTransport } from './transport'

export interface SyncOptions {
  now?: number
  /** 单次推送的最大记录数（默认 500）。 */
  batchSize?: number
  /** 忽略游标，整店重扫（服务端按 `(kind,id,canonical)` 幂等）。 */
  forceFull?: boolean
  /** 先拉取再推送（T-104b 云端用）：把游标刷新到服务端最新，避免可预见的 412。 */
  pullFirst?: boolean
  /** 租约持有者标识；默认随机。 */
  owner?: string
}

export interface SyncResult {
  ok: boolean
  skipped?: 'locked'
  pushed: number
  pulled: number
  conflicts: number
  /** 仍在待同步队列里的记录数。 */
  pending: number
  rev: number
  error?: string
  /** 令牌失效或设备被撤销：调用方应停止自动同步并提示重新绑定（本地数据保留）。 */
  authFailed?: boolean
}

/** 单次同步最多拉取的分页数；超过则留给下一次同步继续（不丢记录）。 */
const MAX_PULL_ROUNDS = 100

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

async function pushPending(
  db: IDBDatabase,
  transport: SyncTransport,
  now: number,
  batchSize: number,
): Promise<number> {
  const items = await dueQueueItems(db, now, batchSize)
  if (!items.length) return 0
  const batch = await buildPushBatch(db, items)
  const state = await getSyncState(db)
  try {
    await transport.push({ baseRev: state.rev, records: batch.records })
  } catch (error) {
    // 条件写冲突不是失败：引擎会先拉取合并再立即重传，不能进退避。
    // 401 也不进退避：重新绑定后这批记录要立刻重试。
    if (!(error instanceof SyncRevisionConflictError) && !(error instanceof SyncAuthError)) {
      await markQueueFailed(db, batch.items, now)
    }
    throw error
  }
  await ackPushed(db, batch, now)
  return batch.records.length
}

async function pullAndApply(
  db: IDBDatabase,
  transport: SyncTransport,
  now: number,
): Promise<{ pulled: number; conflicts: number }> {
  let rev = (await getSyncState(db)).rev
  let pulled = 0
  let conflicts = 0
  for (let round = 0; round < MAX_PULL_ROUNDS; round += 1) {
    const result = await transport.pull({ since: rev })
    if (result.records.length) {
      const applied = await applyRemoteRecords(db, result.records, now)
      conflicts += applied.conflicts.length
      pulled += result.records.length
    }
    // 游标跟随服务端（D-207）：服务端只会前进；云端数据被清空重建时也不卡在旧游标上。
    rev = Math.max(0, Math.floor(Number(result.rev) || 0))
    if (!result.hasMore) break
  }
  const current = await getSyncState(db)
  await saveSyncState(db, { ...current, rev, lastPullAt: now, updatedAt: now })
  return { pulled, conflicts }
}

/** 跑一次同步；返回结果摘要，不抛错。 */
export async function syncOnce(
  db: IDBDatabase,
  transport: SyncTransport,
  options: SyncOptions = {},
): Promise<SyncResult> {
  const now = options.now ?? Date.now()
  const owner = options.owner ?? `sync-${Math.random().toString(36).slice(2, 10)}`
  const batchSize = options.batchSize ?? 500

  if (!(await acquireSyncLock(db, owner, now))) {
    const state = await getSyncState(db)
    return {
      ok: false,
      skipped: 'locked',
      pushed: 0,
      pulled: 0,
      conflicts: 0,
      pending: (await listQueue(db)).length,
      rev: state.rev,
    }
  }

  let pushed = 0
  let pulled = 0
  let conflicts = 0
  let error: string | undefined
  let authFailed = false
  const fail = (cause: unknown): void => {
    error ??= message(cause)
    if (cause instanceof SyncAuthError) authFailed = true
  }

  try {
    await collectDirty(db, now, { forceFull: options.forceFull })

    // 先拉后推：刚绑定/久未同步的设备先把游标追平，再推就不会撞上「baseRev 落后」。
    if (options.pullFirst && !authFailed) {
      try {
        const pre = await pullAndApply(db, transport, now)
        pulled += pre.pulled
        conflicts += pre.conflicts
      } catch (preError) {
        fail(preError)
      }
    }

    try {
      pushed = await pushPending(db, transport, now, batchSize)
    } catch (pushError) {
      if (pushError instanceof SyncRevisionConflictError) {
        try {
          const merged = await pullAndApply(db, transport, now)
          pulled += merged.pulled
          conflicts += merged.conflicts
          pushed = await pushPending(db, transport, now, batchSize)
        } catch (retryError) {
          fail(retryError)
        }
      } else {
        fail(pushError)
      }
    }

    // 拉取与推送互不依赖：推送失败也要把远端记录合并进来（401 除外：令牌已失效，不再多打一次）。
    if (!authFailed) {
      try {
        const result = await pullAndApply(db, transport, now)
        pulled += result.pulled
        conflicts += result.conflicts
      } catch (pullError) {
        fail(pullError)
      }
    }
  } catch (unexpected) {
    fail(unexpected)
  } finally {
    await releaseSyncLock(db, owner)
  }

  const state = await getSyncState(db)
  return {
    ok: !error,
    pushed,
    pulled,
    conflicts,
    pending: (await listQueue(db)).length,
    rev: state.rev,
    ...(error ? { error } : {}),
    ...(authFailed ? { authFailed: true } : {}),
  }
}
