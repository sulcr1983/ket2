/**
 * R2 最小结构化接口 + 家庭空间存储工具（D-207 / spec 08 §6）。
 *
 * 不依赖 `@cloudflare/workers-types`：真实 R2 绑定结构上满足这些方法，
 * 单测用内存假桶（`worker.test.ts`）。服务端只存/转发，不算 FSRS、不判分。
 */

export interface R2ObjectLike {
  key: string
  etag: string
  size: number
  uploaded: Date
  text(): Promise<string>
}

export interface R2BucketLike {
  get(key: string): Promise<R2ObjectLike | null>
  head(key: string): Promise<{ etag: string; size: number } | null>
  put(key: string, value: string, options?: { onlyIf?: Headers }): Promise<{ etag: string }>
  delete(keys: string | string[]): Promise<void>
  list(options?: { prefix?: string; cursor?: string; limit?: number }): Promise<{
    objects: Array<{ key: string }>
    truncated: boolean
    cursor?: string
  }>
}

export interface WorkerEnv {
  BACKUP_BUCKET: R2BucketLike
  PACKS_BUCKET: R2BucketLike
}

/** 带 HTTP 状态的服务端错误；`code` 是稳定的机器可读短句，不含用户数据。 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code)
    this.name = 'HttpError'
  }
}

/** R2 条件写失败（HTTP 412）：错误信息以 `(10031)` 结尾。 */
export function isPreconditionFailed(error: unknown): boolean {
  return error instanceof Error && /\(10031\)/.test(error.message)
}

/** R2 单键写入限速（1 次/秒）：错误信息以 `(10058)` 结尾。 */
export function isRateLimited(error: unknown): boolean {
  return error instanceof Error && /\(10058\)/.test(error.message)
}

export interface DeviceRecord {
  id: string
  name: string
  /** `sha256(secret)`；撤销后清空。 */
  tokenHash: string
  createdAt: number
  lastSeenAt: number
  revokedAt?: number
}

export interface BindState {
  /** `sha256('bind:' + 规范化绑定码)`。 */
  codeHash: string
  expiresAt: number
}

export interface Head {
  v: 1
  familyId: string
  /** 已提交的最大 revision；`rev/<seq>.json` 从 1 连续到 `seq`。 */
  seq: number
  createdAt: number
  updatedAt: number
  devices: DeviceRecord[]
  bind: BindState | null
  /** 最近 `DEDUP_WINDOW` 条记录的 `(kind,id,canonical(data))` SHA-256，最新在末尾。 */
  recent: string[]
}

export interface HeadSnapshot {
  head: Head
  etag: string
}

export const DEDUP_WINDOW = 2000

/** familyId 必须是 16 字节 base64url（22 字符）：防止把任意字符串拼进对象键。 */
export const FAMILY_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/

export const headKey = (familyId: string): string => `fam/${familyId}/head.json`
export const familyPrefix = (familyId: string): string => `fam/${familyId}/`
export const revisionKey = (familyId: string, seq: number): string =>
  `fam/${familyId}/rev/${String(seq).padStart(12, '0')}.json`
export const bindIndexKey = (codeHash: string): string => `bind/${codeHash}.json`
export const backupIndexKey = (familyId: string): string => `fam/${familyId}/backup/index.json`
export const backupKey = (familyId: string, id: string): string => `fam/${familyId}/backup/${id}.json`
export const backupPrefix = (familyId: string): string => `fam/${familyId}/backup/`

export async function readHead(bucket: R2BucketLike, familyId: string): Promise<HeadSnapshot | null> {
  const object = await bucket.get(headKey(familyId))
  if (!object) return null
  let head: Head
  try {
    head = JSON.parse(await object.text()) as Head
  } catch {
    throw new HttpError(500, 'corrupt-head')
  }
  if (!head || head.v !== 1 || head.familyId !== familyId || !Array.isArray(head.devices)) {
    throw new HttpError(500, 'corrupt-head')
  }
  return { head, etag: object.etag }
}

const ifMatch = (etag: string): Headers => new Headers({ 'If-Match': `"${etag}"` })
const ifAbsent = (): Headers => new Headers({ 'If-None-Match': '*' })

/** 条件写 head；条件不满足时抛出 R2 的 `(10031)` 错误（调用方按需转 412 或重试）。 */
export async function writeHeadIfMatch(bucket: R2BucketLike, head: Head, etag: string): Promise<void> {
  await bucket.put(headKey(head.familyId), JSON.stringify(head), { onlyIf: ifMatch(etag) })
}

/** 首次创建 head：键已存在则条件失败。 */
export async function createHead(bucket: R2BucketLike, head: Head): Promise<void> {
  await bucket.put(headKey(head.familyId), JSON.stringify(head), { onlyIf: ifAbsent() })
}

/** 读 → 改 → 条件写；条件失败时重读重试（设备表/绑定码这类低频变更用）。 */
export async function updateHead(
  bucket: R2BucketLike,
  familyId: string,
  mutate: (head: Head) => Head,
  attempts = 4,
): Promise<Head> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const snapshot = await readHead(bucket, familyId)
    if (!snapshot) throw new HttpError(404, 'family-not-found')
    const next = mutate(structuredClone(snapshot.head))
    next.updatedAt = Date.now()
    try {
      await writeHeadIfMatch(bucket, next, snapshot.etag)
      return next
    } catch (error) {
      if (!isPreconditionFailed(error)) throw error
    }
  }
  throw new HttpError(503, 'busy')
}
