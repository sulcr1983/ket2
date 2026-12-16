/**
 * 云同步编排（T-104b / D-207 / spec 08 §4.1、§5.1）。
 *
 * `syncWithCloud` = 读绑定 → HTTP 传输 → `syncOnce`（有界多轮，把积压一次推完）→ 成功后自动备份。
 * 任何失败都只体现在返回值里：同步不阻断学习。
 */
import { createHttpTransport, type ApiOptions } from './http-transport'
import { getSyncBinding } from './family'
import {
  getCloudBackupState,
  recordCloudBackupError,
  uploadCloudBackup,
  type CloudBackupState,
} from './cloud-backup'
import { syncOnce, type SyncResult } from './engine'
import { getSyncReport, getSyncState, listQueue } from './queue'

/** 服务端单次 push 上限 200 条（D-207）。 */
export const CLOUD_BATCH_SIZE = 200
/** 单次调用最多跑几轮（每轮 200 条）：首启积压不必一次推完。 */
const DEFAULT_MAX_ROUNDS = 20

export interface CloudSyncOptions extends ApiOptions {
  now?: number
  /** 同步成功后是否自动备份（默认 true）。 */
  backup?: boolean
  maxRounds?: number
}

export interface CloudSyncResult {
  /** 这台设备还没绑定家庭空间。 */
  bound: boolean
  ok: boolean
  skipped?: 'locked'
  pushed: number
  pulled: number
  conflicts: number
  pending: number
  rev: number
  rounds: number
  authFailed: boolean
  error?: string
  backup?: { uploaded: boolean; skipped: boolean; error?: string }
}

export interface CloudStatus {
  bound: boolean
  familyId?: string
  deviceName?: string
  rev: number
  lastPushAt?: number
  lastPullAt?: number
  pending: number
  conflicts: number
  backup: CloudBackupState
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export async function syncWithCloud(
  db: IDBDatabase,
  options: CloudSyncOptions = {},
): Promise<CloudSyncResult> {
  const binding = await getSyncBinding(db)
  if (!binding) {
    return {
      bound: false,
      ok: false,
      pushed: 0,
      pulled: 0,
      conflicts: 0,
      pending: (await listQueue(db)).length,
      rev: (await getSyncState(db)).rev,
      rounds: 0,
      authFailed: false,
    }
  }

  const transport = createHttpTransport({ baseUrl: options.baseUrl, fetch: options.fetch, token: binding.deviceToken })
  const maxRounds = Math.max(1, options.maxRounds ?? DEFAULT_MAX_ROUNDS)
  const total = { pushed: 0, pulled: 0, conflicts: 0 }
  let last: SyncResult | undefined
  let rounds = 0

  for (; rounds < maxRounds; rounds += 1) {
    last = await syncOnce(db, transport, {
      now: options.now,
      batchSize: CLOUD_BATCH_SIZE,
      // 先拉后推：两台设备交替时把可预见的 412 降到最少（只有真正并发才冲突）。
      pullFirst: true,
    })
    total.pushed += last.pushed
    total.pulled += last.pulled
    total.conflicts += last.conflicts
    // 推送失败/被锁/令牌失效就停；队列里还有到期记录且刚推满一批才继续。
    if (!last.ok || last.skipped === 'locked') break
    if (last.pending === 0 || last.pushed < CLOUD_BATCH_SIZE) break
  }

  const result: CloudSyncResult = {
    bound: true,
    ok: Boolean(last?.ok),
    ...(last?.skipped ? { skipped: last.skipped } : {}),
    pushed: total.pushed,
    pulled: total.pulled,
    conflicts: total.conflicts,
    pending: last?.pending ?? 0,
    rev: last?.rev ?? 0,
    rounds,
    authFailed: last?.authFailed === true,
    ...(last?.error ? { error: last.error } : {}),
  }

  // §5.1：同步成功后自动备份；备份失败不影响同步成功状态，但要可见、可重试。
  if (result.ok && options.backup !== false) {
    try {
      const uploaded = await uploadCloudBackup(db, binding.deviceToken, {
        baseUrl: options.baseUrl,
        fetch: options.fetch,
        now: options.now,
      })
      result.backup = { uploaded: !uploaded.skipped, skipped: uploaded.skipped }
    } catch (error) {
      const text = message(error)
      await recordCloudBackupError(db, text, options.now)
      result.backup = { uploaded: false, skipped: false, error: text }
    }
  }
  return result
}

export async function getCloudStatus(db: IDBDatabase): Promise<CloudStatus> {
  const [binding, state, pending, report, backup] = await Promise.all([
    getSyncBinding(db),
    getSyncState(db),
    listQueue(db),
    getSyncReport(db),
    getCloudBackupState(db),
  ])
  return {
    bound: Boolean(binding),
    ...(binding ? { familyId: binding.familyId, deviceName: binding.deviceName } : {}),
    rev: state.rev,
    ...(state.lastPushAt ? { lastPushAt: state.lastPushAt } : {}),
    ...(state.lastPullAt ? { lastPullAt: state.lastPullAt } : {}),
    pending: pending.length,
    conflicts: report.conflicts.length,
    backup,
  }
}
