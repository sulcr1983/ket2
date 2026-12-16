/**
 * ket2-cloud Worker（D-207 / spec 08 §3.2、§4.8、§5、§6）。
 *
 * 职责边界：**只存/转发**——不计算 FSRS、不判分、不合并。
 * 存储全部在 R2 `ket2-cloud-backup`：
 * - `fam/<familyId>/head.json`      唯一可变状态；所有变更「读 → 改 → 条件写」
 * - `fam/<familyId>/rev/<seq>.json` 一次推送的记录分片（不可变，seq 连续）
 * - `fam/<familyId>/backup/…`       内容寻址备份 + `{ latest, prev }` 索引（只留两份）
 * - `bind/<codeHash>.json`           绑定码 → familyId 的一次性索引
 *
 * 日志只记方法 / 路径 / 状态 / 耗时，不记明文学习内容、令牌与绑定码。
 */
import {
  canonicalJson,
  formatBindCode,
  generateBindCode,
  normalizeBindCode,
  randomId,
  safeEqual,
  sha256Hex,
} from './canonical'
import {
  DEDUP_WINDOW,
  FAMILY_ID_PATTERN,
  HttpError,
  backupIndexKey,
  backupKey,
  backupPrefix,
  bindIndexKey,
  createHead,
  familyPrefix,
  isPreconditionFailed,
  isRateLimited,
  readHead,
  revisionKey,
  updateHead,
  writeHeadIfMatch,
  type DeviceRecord,
  type Head,
  type HeadSnapshot,
  type R2BucketLike,
  type WorkerEnv,
} from './store'

/** 与客户端 `SYNC_KINDS` 一致；不在表内的 kind 一律拒绝。 */
const SYNC_KINDS = new Set([
  'review',
  'event',
  'card',
  'pet',
  'setting',
  'wordDay',
  'partProgress',
  'readingProgress',
  'quizSession',
  'quizResult',
  'speakingSession',
  'speakingResult',
  'pack',
])

const MAX_PUSH_RECORDS = 200
const MAX_PUSH_BYTES = 2 * 1024 * 1024
const MAX_PULL_REVISIONS = 40
const MAX_BACKUP_BYTES = 50 * 1024 * 1024
const MAX_SMALL_BODY_BYTES = 8 * 1024
const BIND_TTL_MS = 24 * 60 * 60 * 1000
const DELETE_PAGE = 1000
const DELETE_MAX_PAGES = 20

/** CORS 只放行本应用 Pages（含预览子域）与本机开发地址；鉴权靠令牌，CORS 不是安全边界。 */
const ALLOWED_ORIGINS = [
  /^https:\/\/([a-z0-9-]+\.)?ket2\.pages\.dev$/,
  /^http:\/\/(localhost|127\.0\.0\.1):5173$/,
]

interface IncomingRecord {
  kind: string
  id: string
  data: Record<string, unknown>
}

interface AuthContext {
  familyId: string
  device: DeviceRecord
  snapshot: HeadSnapshot
}

interface BackupMeta {
  id: string
  bytes: number
  at: number
}

interface BackupIndex {
  latest: BackupMeta
  prev: BackupMeta | null
}

/* ---------- 响应与解析 ---------- */

function corsHeaders(request: Request): Headers {
  const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin' })
  const origin = request.headers.get('Origin') ?? ''
  if (origin && ALLOWED_ORIGINS.some((pattern) => pattern.test(origin))) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    headers.set('Access-Control-Max-Age', '600')
  }
  return headers
}

function json(request: Request, status: number, body: unknown, extra?: HeadersInit): Response {
  const headers = corsHeaders(request)
  headers.set('Content-Type', 'application/json; charset=utf-8')
  if (extra) for (const [key, value] of new Headers(extra)) headers.set(key, value)
  return new Response(JSON.stringify(body), { status, headers })
}

async function readJson(request: Request, maxBytes: number): Promise<Record<string, unknown>> {
  const declared = Number(request.headers.get('Content-Length') ?? 0)
  if (declared > maxBytes) throw new HttpError(413, 'payload-too-large')
  const text = await request.text()
  if (text.length > maxBytes) throw new HttpError(413, 'payload-too-large')
  if (!text) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new HttpError(400, 'invalid-json')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new HttpError(400, 'invalid-json')
  }
  return parsed as Record<string, unknown>
}

function parseRecords(value: unknown): IncomingRecord[] {
  if (!Array.isArray(value)) throw new HttpError(400, 'records-must-be-array')
  if (value.length > MAX_PUSH_RECORDS) throw new HttpError(413, 'too-many-records')
  return value.map((raw) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new HttpError(400, 'invalid-record')
    const record = raw as Record<string, unknown>
    const kind = typeof record.kind === 'string' ? record.kind : ''
    const id = typeof record.id === 'string' ? record.id : ''
    const data = record.data
    if (!SYNC_KINDS.has(kind)) throw new HttpError(400, 'unknown-kind')
    if (!id || id.length > 256) throw new HttpError(400, 'invalid-record-id')
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new HttpError(400, 'invalid-record-data')
    }
    return { kind, id, data: data as Record<string, unknown> }
  })
}

function deviceName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : ''
  return (name || '未命名设备').slice(0, 40)
}

/* ---------- 鉴权 ---------- */

async function authenticate(request: Request, env: WorkerEnv): Promise<AuthContext> {
  const header = request.headers.get('Authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  const dot = token.indexOf('.')
  const familyId = dot > 0 ? token.slice(0, dot) : ''
  const secret = dot > 0 ? token.slice(dot + 1) : ''
  if (!FAMILY_ID_PATTERN.test(familyId) || !secret) throw new HttpError(401, 'unauthorized')
  const snapshot = await readHead(env.BACKUP_BUCKET, familyId)
  if (!snapshot) throw new HttpError(401, 'unauthorized')
  const hash = await sha256Hex(secret)
  const device = snapshot.head.devices.find(
    (item) => !item.revokedAt && item.tokenHash && safeEqual(item.tokenHash, hash),
  )
  if (!device) throw new HttpError(401, 'unauthorized')
  return { familyId, device, snapshot }
}

/* ---------- 家庭空间与设备绑定（spec 08 §3.2） ---------- */

async function createFamily(request: Request, env: WorkerEnv): Promise<Response> {
  const body = await readJson(request, MAX_SMALL_BODY_BYTES)
  const now = Date.now()
  const name = deviceName(body.deviceName)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const familyId = randomId(16)
    const code = generateBindCode()
    const codeHash = await sha256Hex(`bind:${code}`)
    const secret = randomId(32)
    const device: DeviceRecord = {
      id: randomId(8),
      name,
      tokenHash: await sha256Hex(secret),
      createdAt: now,
      lastSeenAt: now,
    }
    const head: Head = {
      v: 1,
      familyId,
      seq: 0,
      createdAt: now,
      updatedAt: now,
      devices: [device],
      bind: { codeHash, expiresAt: now + BIND_TTL_MS },
      recent: [],
    }
    try {
      await createHead(env.BACKUP_BUCKET, head)
    } catch (error) {
      if (isPreconditionFailed(error)) continue
      throw error
    }
    await env.BACKUP_BUCKET.put(
      bindIndexKey(codeHash),
      JSON.stringify({ familyId, expiresAt: head.bind?.expiresAt ?? now + BIND_TTL_MS }),
    )
    return json(request, 201, {
      familyId,
      deviceId: device.id,
      deviceToken: `${familyId}.${secret}`,
      bindCode: formatBindCode(code),
      bindCodeExpiresAt: head.bind?.expiresAt ?? now + BIND_TTL_MS,
      rev: 0,
    })
  }
  throw new HttpError(503, 'busy')
}

async function bindFamily(request: Request, env: WorkerEnv): Promise<Response> {
  const body = await readJson(request, MAX_SMALL_BODY_BYTES)
  const code = normalizeBindCode(body.bindCode)
  if (code.length !== 8) throw new HttpError(400, 'invalid-bind-code')
  const codeHash = await sha256Hex(`bind:${code}`)
  const pointerObject = await env.BACKUP_BUCKET.get(bindIndexKey(codeHash))
  if (!pointerObject) throw new HttpError(410, 'bind-code-invalid')
  let pointer: { familyId?: unknown; expiresAt?: unknown }
  try {
    pointer = JSON.parse(await pointerObject.text()) as { familyId?: unknown; expiresAt?: unknown }
  } catch {
    throw new HttpError(410, 'bind-code-invalid')
  }
  const now = Date.now()
  const familyId = typeof pointer.familyId === 'string' ? pointer.familyId : ''
  if (!FAMILY_ID_PATTERN.test(familyId) || Number(pointer.expiresAt) < now) {
    throw new HttpError(410, 'bind-code-expired')
  }
  const secret = randomId(32)
  const tokenHash = await sha256Hex(secret)
  const device: DeviceRecord = {
    id: randomId(8),
    name: deviceName(body.deviceName),
    tokenHash,
    createdAt: now,
    lastSeenAt: now,
  }
  const head = await updateHead(env.BACKUP_BUCKET, familyId, (current) => {
    if (!current.bind || !safeEqual(current.bind.codeHash, codeHash) || current.bind.expiresAt < now) {
      throw new HttpError(410, 'bind-code-invalid')
    }
    return { ...current, bind: null, devices: [...current.devices, device] }
  })
  await env.BACKUP_BUCKET.delete(bindIndexKey(codeHash)).catch(() => {})
  return json(request, 200, {
    familyId,
    deviceId: device.id,
    deviceToken: `${familyId}.${secret}`,
    rev: head.seq,
  })
}

async function regenerateBindCode(
  request: Request,
  env: WorkerEnv,
  auth: AuthContext,
): Promise<Response> {
  const body = await readJson(request, MAX_SMALL_BODY_BYTES)
  const now = Date.now()
  const clear = body.clear === true
  const code = generateBindCode()
  const codeHash = await sha256Hex(`bind:${code}`)
  const previousHash = auth.snapshot.head.bind?.codeHash ?? null
  const head = await updateHead(env.BACKUP_BUCKET, auth.familyId, (current) => ({
    ...current,
    bind: clear ? null : { codeHash, expiresAt: now + BIND_TTL_MS },
  }))
  if (!clear) {
    await env.BACKUP_BUCKET.put(
      bindIndexKey(codeHash),
      JSON.stringify({ familyId: auth.familyId, expiresAt: now + BIND_TTL_MS }),
    )
  }
  if (previousHash && previousHash !== codeHash) {
    await env.BACKUP_BUCKET.delete(bindIndexKey(previousHash)).catch(() => {})
  }
  return json(
    request,
    200,
    clear
      ? { bindCode: null, bindCodeExpiresAt: null, rev: head.seq }
      : { bindCode: formatBindCode(code), bindCodeExpiresAt: now + BIND_TTL_MS, rev: head.seq },
  )
}

async function revokeDevice(request: Request, env: WorkerEnv, auth: AuthContext): Promise<Response> {
  const body = await readJson(request, MAX_SMALL_BODY_BYTES)
  const targetId = typeof body.deviceId === 'string' && body.deviceId ? body.deviceId : auth.device.id
  const now = Date.now()
  const head = await updateHead(env.BACKUP_BUCKET, auth.familyId, (current) => {
    const target = current.devices.find((item) => item.id === targetId)
    if (!target) throw new HttpError(404, 'device-not-found')
    if (target.revokedAt) throw new HttpError(409, 'already-revoked')
    if (current.devices.filter((item) => !item.revokedAt).length <= 1) {
      throw new HttpError(409, 'last-device')
    }
    return {
      ...current,
      devices: current.devices.map((item) =>
        item.id === targetId ? { ...item, tokenHash: '', revokedAt: now } : item,
      ),
    }
  })
  return json(request, 200, { revoked: targetId, rev: head.seq })
}

async function rotateToken(request: Request, env: WorkerEnv, auth: AuthContext): Promise<Response> {
  const secret = randomId(32)
  const tokenHash = await sha256Hex(secret)
  const now = Date.now()
  await updateHead(env.BACKUP_BUCKET, auth.familyId, (current) => ({
    ...current,
    devices: current.devices.map((item) =>
      item.id === auth.device.id ? { ...item, tokenHash, lastSeenAt: now } : item,
    ),
  }))
  return json(request, 200, { deviceToken: `${auth.familyId}.${secret}` })
}

function familyInfo(request: Request, auth: AuthContext): Response {
  const head = auth.snapshot.head
  return json(request, 200, {
    familyId: head.familyId,
    rev: head.seq,
    devices: head.devices.map((item) => ({
      id: item.id,
      name: item.name,
      createdAt: item.createdAt,
      lastSeenAt: item.lastSeenAt,
      revokedAt: item.revokedAt ?? null,
      current: item.id === auth.device.id,
    })),
    bind: head.bind ? { expiresAt: head.bind.expiresAt } : null,
  })
}

/* ---------- 同步（spec 08 §4.8） ---------- */

async function pull(request: Request, env: WorkerEnv, auth: AuthContext): Promise<Response> {
  const url = new URL(request.url)
  const since = Number(url.searchParams.get('since') ?? '0')
  if (!Number.isInteger(since) || since < 0) throw new HttpError(400, 'invalid-since')
  let maxRevisions = MAX_PULL_REVISIONS
  const limitRaw = url.searchParams.get('limit')
  if (limitRaw !== null) {
    const limit = Number(limitRaw)
    if (!Number.isInteger(limit) || limit < 1) throw new HttpError(400, 'invalid-limit')
    maxRevisions = Math.min(limit, MAX_PULL_REVISIONS)
  }

  const total = auth.snapshot.head.seq
  const records: unknown[] = []
  let seq = since
  for (let next = since + 1; next <= total; next += 1) {
    if (next - since > maxRevisions) break
    const object = await env.BACKUP_BUCKET.get(revisionKey(auth.familyId, next))
    if (!object) break // 分片缺口：游标停在最后读到的分片，客户端下次重试，不跳过记录
    const revision = JSON.parse(await object.text()) as { records?: unknown }
    if (Array.isArray(revision.records)) for (const record of revision.records) records.push(record)
    seq = next
  }
  return json(request, 200, { rev: seq, records, hasMore: seq < total })
}

async function push(request: Request, env: WorkerEnv, auth: AuthContext): Promise<Response> {
  const body = await readJson(request, MAX_PUSH_BYTES)
  const baseRev = Number(body.baseRev)
  if (!Number.isInteger(baseRev) || baseRev < 0) throw new HttpError(400, 'invalid-base-rev')
  const incoming = parseRecords(body.records)
  const { head, etag } = auth.snapshot
  if (baseRev !== head.seq) return json(request, 412, { error: 'conflict', rev: head.seq })
  if (!incoming.length) return json(request, 200, { rev: head.seq, accepted: 0 })

  // 去重键 = (kind, id, canonical(data))；head.recent 是最近 DEDUP_WINDOW 条的窗口。
  const seen = new Set(head.recent)
  const hashes: string[] = []
  const fresh: IncomingRecord[] = []
  for (const record of incoming) {
    const hash = await sha256Hex(`${record.kind}\n${record.id}\n${canonicalJson(record.data)}`)
    if (seen.has(hash)) continue
    seen.add(hash)
    hashes.push(hash)
    fresh.push(record)
  }
  if (!fresh.length) return json(request, 200, { rev: head.seq, accepted: 0 })

  const now = Date.now()
  const seq = head.seq + 1
  await env.BACKUP_BUCKET.put(
    revisionKey(auth.familyId, seq),
    JSON.stringify({ seq, at: now, deviceId: auth.device.id, records: fresh }),
  )
  const next: Head = {
    ...head,
    seq,
    updatedAt: now,
    devices: head.devices.map((item) =>
      item.id === auth.device.id ? { ...item, lastSeenAt: now } : item,
    ),
    recent: [...head.recent, ...hashes].slice(-DEDUP_WINDOW),
  }
  try {
    await writeHeadIfMatch(env.BACKUP_BUCKET, next, etag)
  } catch (error) {
    if (!isPreconditionFailed(error)) throw error
    // 条件写失败 = 另一台设备先提交了 revision：让客户端先拉取合并再重传。
    const latest = await readHead(env.BACKUP_BUCKET, auth.familyId)
    return json(request, 412, { error: 'conflict', rev: latest?.head.seq ?? head.seq })
  }
  return json(request, 200, { rev: seq, accepted: fresh.length })
}

/* ---------- 备份（spec 08 §5） ---------- */

async function updateBackupIndex(
  bucket: R2BucketLike,
  familyId: string,
  mutate: (current: BackupIndex | null) => BackupIndex,
): Promise<BackupIndex> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const object = await bucket.get(backupIndexKey(familyId))
    let current: BackupIndex | null = null
    if (object) {
      try {
        current = JSON.parse(await object.text()) as BackupIndex
      } catch {
        current = null
      }
    }
    const next = mutate(current)
    const onlyIf = object
      ? new Headers({ 'If-Match': `"${object.etag}"` })
      : new Headers({ 'If-None-Match': '*' })
    try {
      await bucket.put(backupIndexKey(familyId), JSON.stringify(next), { onlyIf })
      return next
    } catch (error) {
      if (!isPreconditionFailed(error)) throw error
    }
  }
  throw new HttpError(503, 'busy')
}

async function uploadBackup(request: Request, env: WorkerEnv, auth: AuthContext): Promise<Response> {
  const declared = Number(request.headers.get('Content-Length') ?? 0)
  if (declared > MAX_BACKUP_BYTES) throw new HttpError(413, 'payload-too-large')
  const text = await request.text()
  if (!text || text.length > MAX_BACKUP_BYTES) throw new HttpError(400, 'invalid-backup')
  let version: unknown
  try {
    version = (JSON.parse(text) as { version?: unknown }).version
  } catch {
    throw new HttpError(400, 'invalid-backup')
  }
  if (typeof version !== 'number') throw new HttpError(400, 'invalid-backup')

  const id = await sha256Hex(text)
  const meta: BackupMeta = { id, bytes: text.length, at: Date.now() }
  await env.BACKUP_BUCKET.put(backupKey(auth.familyId, id), text)
  const index = await updateBackupIndex(env.BACKUP_BUCKET, auth.familyId, (current) =>
    current?.latest.id === id ? current : { latest: meta, prev: current?.latest ?? null },
  )

  // 只保留最新 + 上一份。
  const keep = new Set<string>([backupIndexKey(auth.familyId), backupKey(auth.familyId, index.latest.id)])
  if (index.prev) keep.add(backupKey(auth.familyId, index.prev.id))
  const listed = await env.BACKUP_BUCKET.list({ prefix: backupPrefix(auth.familyId), limit: 100 })
  const stale = listed.objects.map((item) => item.key).filter((key) => !keep.has(key))
  if (stale.length) await env.BACKUP_BUCKET.delete(stale).catch(() => {})
  return json(request, 200, index)
}

/** 备份概况；还没有备份时返回 `{ latest: null, prev: null }`（200，不制造 404 控制台噪声）。 */
async function latestBackup(request: Request, env: WorkerEnv, auth: AuthContext): Promise<Response> {
  const object = await env.BACKUP_BUCKET.get(backupIndexKey(auth.familyId))
  if (!object) return json(request, 200, { latest: null, prev: null })
  const headers = corsHeaders(request)
  headers.set('Content-Type', 'application/json; charset=utf-8')
  return new Response(await object.text(), { status: 200, headers })
}

async function restoreBackup(request: Request, env: WorkerEnv, auth: AuthContext): Promise<Response> {
  const body = await readJson(request, MAX_SMALL_BODY_BYTES)
  const which = body.which === 'prev' ? 'prev' : 'latest'
  const indexObject = await env.BACKUP_BUCKET.get(backupIndexKey(auth.familyId))
  if (!indexObject) throw new HttpError(404, 'no-backup')
  const index = JSON.parse(await indexObject.text()) as BackupIndex
  const meta = which === 'prev' ? index.prev : index.latest
  if (!meta) throw new HttpError(404, 'no-backup')
  const backup = await env.BACKUP_BUCKET.get(backupKey(auth.familyId, meta.id))
  if (!backup) throw new HttpError(404, 'backup-missing')
  const headers = corsHeaders(request)
  headers.set('Content-Type', 'application/json; charset=utf-8')
  headers.set('X-Backup-Id', meta.id)
  headers.set('X-Backup-At', String(meta.at))
  return new Response(await backup.text(), { status: 200, headers })
}

/* ---------- 删除云端数据（spec 08 §5.3，二次确认） ---------- */

async function deleteFamilyData(
  request: Request,
  env: WorkerEnv,
  auth: AuthContext,
): Promise<Response> {
  const body = await readJson(request, MAX_SMALL_BODY_BYTES)
  if (body.confirm !== auth.familyId) throw new HttpError(400, 'confirm-mismatch')

  let deleted = 0
  let remaining = false
  let cursor: string | undefined
  for (let page = 0; page < DELETE_MAX_PAGES; page += 1) {
    const listed = await env.BACKUP_BUCKET.list({
      prefix: familyPrefix(auth.familyId),
      cursor,
      limit: DELETE_PAGE,
    })
    const keys = listed.objects.map((item) => item.key)
    if (keys.length) {
      await env.BACKUP_BUCKET.delete(keys)
      deleted += keys.length
    }
    if (!listed.truncated) {
      remaining = false
      break
    }
    remaining = true
    cursor = listed.cursor
  }
  const bindHash = auth.snapshot.head.bind?.codeHash
  if (bindHash) await env.BACKUP_BUCKET.delete(bindIndexKey(bindHash)).catch(() => {})
  return json(request, remaining ? 207 : 200, { deleted, remaining })
}

/* ---------- 路由 ---------- */

type ProtectedHandler = (
  request: Request,
  env: WorkerEnv,
  auth: AuthContext,
) => Response | Promise<Response>

/** 需要设备令牌的接口；未登记的路径/方法直接 404（不触发鉴权）。 */
const PROTECTED: Record<string, Record<string, ProtectedHandler>> = {
  '/v1/family': { GET: (request, _env, auth) => familyInfo(request, auth) },
  '/v1/family/bindcode': { POST: regenerateBindCode },
  '/v1/family/revoke': { POST: revokeDevice },
  '/v1/family/rotate': { POST: rotateToken },
  '/v1/family/data': { DELETE: deleteFamilyData },
  '/v1/sync/pull': { GET: pull },
  '/v1/sync/push': { POST: push },
  '/v1/backup': { PUT: uploadBackup },
  '/v1/backup/latest': { GET: latestBackup },
  '/v1/backup/restore': { POST: restoreBackup },
}

async function route(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const method = request.method

  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request) })
  if (method === 'GET' && path === '/v1/health') return json(request, 200, { ok: true, service: 'ket2-cloud' })
  if (method === 'POST' && path === '/v1/family/create') return createFamily(request, env)
  if (method === 'POST' && path === '/v1/family/bind') return bindFamily(request, env)

  const handler = PROTECTED[path]?.[method]
  if (!handler) throw new HttpError(404, 'not-found')
  return handler(request, env, await authenticate(request, env))
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const started = Date.now()
    let status = 500
    try {
      const response = await route(request, env)
      status = response.status
      return response
    } catch (error) {
      if (error instanceof HttpError) {
        status = error.status
        return json(request, error.status, { error: error.code })
      }
      if (isRateLimited(error)) {
        status = 503
        return json(request, 503, { error: 'busy' }, { 'Retry-After': '2' })
      }
      console.error('ket2-cloud error:', error instanceof Error ? error.message : 'unknown')
      return json(request, 500, { error: 'internal' })
    } finally {
      const path = new URL(request.url).pathname
      console.log(JSON.stringify({ m: request.method, p: path, s: status, ms: Date.now() - started }))
    }
  },
}
