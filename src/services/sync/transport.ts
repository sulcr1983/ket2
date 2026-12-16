/**
 * 同步传输契约（D-201 / spec 08 §6）。
 *
 * T-104a 不依赖云端：引擎只认这个接口，真实 Worker/R2 传输在 T-104b 接入。
 * 服务端只存/转发：按 `(kind, id, canonical(data))` 去重追加并分配 `seq`，
 * 不合并、不算 FSRS、不判分。
 */
import type { SyncRecord } from '@/core/sync-merge'

export interface SyncPullInput {
  /** 客户端已拉取到的 revision；服务端返回 `seq > since` 的记录。 */
  since: number
  limit?: number
}

export interface SyncPullResult {
  rev: number
  records: SyncRecord[]
  /** 服务端还有分片没返回（D-207：单次 pull 最多 40 个 revision 分片），引擎继续拉。 */
  hasMore?: boolean
}

export interface SyncPushInput {
  /** 推送方已知的 revision；服务端据此做条件写（过期即冲突）。 */
  baseRev: number
  records: SyncRecord[]
}

export interface SyncPushResult {
  rev: number
  accepted: number
}

export interface SyncTransport {
  pull(input: SyncPullInput): Promise<SyncPullResult>
  push(input: SyncPushInput): Promise<SyncPushResult>
}

/** 服务端 revision 已前进（对应 R2 条件写 412）：先拉取合并再重传。 */
export class SyncRevisionConflictError extends Error {
  readonly code = 'conflict'

  constructor(message = 'sync revision conflict') {
    super(message)
    this.name = 'SyncRevisionConflictError'
  }
}

/** 令牌失效或设备被撤销（HTTP 401）：停止同步并提示重新绑定；本地数据保留（spec 08 §7）。 */
export class SyncAuthError extends Error {
  readonly code = 'unauthorized'

  constructor(message = 'sync unauthorized') {
    super(message)
    this.name = 'SyncAuthError'
  }
}
