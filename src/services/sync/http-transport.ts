/**
 * HTTP 传输层（T-104b / D-207 / spec 08 §4.8、§6）。
 *
 * 引擎只认 `SyncTransport`；这里用 `fetch` 接到 Worker `ket2-cloud`：
 * - `412`（R2 条件写失败 / baseRev 落后）→ `SyncRevisionConflictError`，引擎先拉取合并再重传；
 * - `401`（令牌失效 / 设备被撤销）→ `SyncAuthError`，调用方停止同步并提示重新绑定；
 * - 其余非 2xx → `SyncHttpError`（同步失败不阻断学习，按退避重试）。
 *
 * 服务端地址是部署常量（D-207）；测试与本地 `wrangler dev` 通过 `baseUrl` 覆盖。
 */
import type { SyncRecord } from '@/core/sync-merge'
import {
  SyncAuthError,
  SyncRevisionConflictError,
  type SyncPullInput,
  type SyncPullResult,
  type SyncPushInput,
  type SyncPushResult,
  type SyncTransport,
} from './transport'

/** D-208：自定义域；`workers.dev` 地址在本机网络不可达，只作为备用。 */
export const SYNC_API_BASE = 'https://ket2-cloud.tizifree.ccwu.cc'

export interface ApiOptions {
  baseUrl?: string
  fetch?: typeof globalThis.fetch
}

/** 非 2xx 且不是 401/412 的响应；`code` 取服务端 JSON 的 `error` 字段。 */
export class SyncHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`sync http ${status}: ${code}`)
    this.name = 'SyncHttpError'
  }
}

export function apiBase(options: ApiOptions = {}): string {
  return (options.baseUrl ?? SYNC_API_BASE).replace(/\/+$/, '')
}

export function apiFetch(options: ApiOptions = {}): typeof globalThis.fetch {
  return options.fetch ?? globalThis.fetch.bind(globalThis)
}

/** 读 `error` 字段；读不到就退回状态文本。 */
export async function errorCode(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body.error === 'string' && body.error) return body.error
  } catch {
    // 非 JSON 响应
  }
  return response.statusText || `http-${response.status}`
}

/** 带令牌的 JSON 请求；401 统一转 `SyncAuthError`。 */
export async function requestJson(
  path: string,
  init: { method: string; token?: string; body?: unknown },
  options: ApiOptions = {},
): Promise<unknown> {
  const headers: Record<string, string> = {}
  if (init.token) headers.Authorization = `Bearer ${init.token}`
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await apiFetch(options)(`${apiBase(options)}${path}`, {
    method: init.method,
    headers,
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  })
  if (response.status === 401) throw new SyncAuthError()
  if (!response.ok) throw new SyncHttpError(response.status, await errorCode(response))
  return response.json()
}

export interface HttpTransportOptions extends ApiOptions {
  token: string
  /** 单次 pull 的分片上限；服务端封顶 40（D-207）。 */
  pullLimit?: number
}

export function createHttpTransport(options: HttpTransportOptions): SyncTransport {
  const limit = Math.max(1, Math.min(40, options.pullLimit ?? 40))
  return {
    async pull(input: SyncPullInput): Promise<SyncPullResult> {
      const params = new URLSearchParams({
        since: String(Math.max(0, Math.floor(Number(input.since) || 0))),
        limit: String(Math.min(limit, Math.max(1, Math.floor(Number(input.limit) || limit)))),
      })
      const body = (await requestJson(`/v1/sync/pull?${params.toString()}`, {
        method: 'GET',
        token: options.token,
      }, options)) as { rev?: unknown; records?: unknown; hasMore?: unknown }
      return {
        rev: Math.max(0, Math.floor(Number(body.rev) || 0)),
        records: Array.isArray(body.records) ? (body.records as SyncRecord[]) : [],
        hasMore: body.hasMore === true,
      }
    },

    async push(input: SyncPushInput): Promise<SyncPushResult> {
      const response = await apiFetch(options)(`${apiBase(options)}/v1/sync/push`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${options.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseRev: input.baseRev, records: input.records }),
      })
      if (response.status === 412) throw new SyncRevisionConflictError()
      if (response.status === 401) throw new SyncAuthError()
      if (!response.ok) throw new SyncHttpError(response.status, await errorCode(response))
      const body = (await response.json()) as { rev?: unknown; accepted?: unknown }
      return { rev: Math.floor(Number(body.rev) || 0), accepted: Math.floor(Number(body.accepted) || 0) }
    },
  }
}
