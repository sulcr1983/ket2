// Phase 2：R2 内容发布工具的纯函数库（S3 兼容协议 + 清单规则）。
// 不读取环境变量、不发网络请求、不读写文件 —— 全部由调用者注入，便于单测。
import crypto from 'node:crypto'

export const BUCKET_NAME = 'ket2-cloud-packs'

/** 目录类（可更新、短缓存）对象：与 Phase 1 contentUrl 的桶根映射一一对应。 */
export const CATALOG_KEYS = [
  'pack-catalog.json',
  'reading-catalog.json',
  'speaking-catalog.json',
  'quiz-catalog.json',
  'media-index.json',
  'image-choice-words.json',
]

export const CATALOG_CACHE_CONTROL = 'public, max-age=0, must-revalidate'
export const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable'
export const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'

const HEX64 = /^[a-f0-9]{64}$/

export function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex')
}

export function isSha256Hex(value) {
  return typeof value === 'string' && HEX64.test(value)
}

/** S3 key 逐段 URI 编码（保留 `/`）。 */
export function encodeR2Key(key) {
  return String(key)
    .split('/')
    .map((segment) =>
      encodeURIComponent(segment).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`),
    )
    .join('/')
}

/** 允许上传的对象 key 形状：5 个桶根 catalog、packs/…、pool/…、images/w/…。 */
export function isSafeKey(key) {
  if (typeof key !== 'string' || !key) return false
  if (key.startsWith('/') || key.endsWith('/')) return false
  if (key.includes('\\')) return false
  if (/[?#\s]/.test(key)) return false
  const segments = key.split('/')
  return segments.every((segment) => segment !== '' && segment !== '.' && segment !== '..')
}

export function classifyKey(key) {
  if (!isSafeKey(key)) return null
  if (CATALOG_KEYS.includes(key)) {
    return { group: 'catalog', immutable: false, cacheControl: CATALOG_CACHE_CONTROL }
  }
  if (key.startsWith('packs/')) return { group: 'packs', immutable: true, cacheControl: IMMUTABLE_CACHE_CONTROL }
  if (key.startsWith('pool/')) return { group: 'pool', immutable: true, cacheControl: IMMUTABLE_CACHE_CONTROL }
  if (key.startsWith('images/w/')) return { group: 'images', immutable: true, cacheControl: IMMUTABLE_CACHE_CONTROL }
  return null
}

export function isAllowedKey(key) {
  return classifyKey(key) !== null
}

export function isCatalogKey(key) {
  const info = classifyKey(key)
  return Boolean(info && info.group === 'catalog')
}

export function contentTypeFor(key) {
  const lower = String(key).toLowerCase()
  if (lower.endsWith('.json.gz') || lower.endsWith('.gz')) return 'application/gzip'
  if (lower.endsWith('.json')) return 'application/json'
  if (lower.endsWith('.mp3')) return 'audio/mpeg'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.svg')) return 'image/svg+xml'
  return 'application/octet-stream'
}

export function cacheControlFor(key) {
  const info = classifyKey(key)
  return info ? info.cacheControl : null
}

function hmac(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest()
}

function amzDateOf(now) {
  return new Date(now).toISOString().replace(/[:-]|\.\d{3}/g, '')
}

/**
 * 构造 S3 SigV4 签名头（PUT / HEAD 共用）。
 * - `headers` 中给出的每一个头（如 content-type、cache-control、x-amz-meta-sha256）都会进入
 *   CanonicalHeaders 与 SignedHeaders（确保 x-amz-* 全部被签）；
 * - `host` 仅参与签名（由 fetch 自行发送 Host，不在返回 headers 中重复给出）；
 * - 返回的 headers 同时包含签名后的业务头与 authorization，可直接传给 fetch。
 */
export function buildSignedHeaders({
  method,
  bucket,
  key,
  host,
  headers = {},
  payloadHash,
  now = new Date(),
  accessKey,
  secretKey,
  region = 'auto',
  service = 's3',
}) {
  const verb = String(method || '').toUpperCase()
  if (!verb) throw new Error('buildSignedHeaders: method is required')
  if (!bucket) throw new Error('buildSignedHeaders: bucket is required')
  if (!isSafeKey(key)) throw new Error('buildSignedHeaders: invalid key')
  if (!host) throw new Error('buildSignedHeaders: host is required')
  if (!isSha256Hex(payloadHash)) throw new Error('buildSignedHeaders: payloadHash must be a sha256 hex')
  if (!accessKey || !secretKey) throw new Error('buildSignedHeaders: credentials are required')

  const amzDate = amzDateOf(now)
  const dateStamp = amzDate.slice(0, 8)

  // 业务头（小写 key）与必带 x-amz 头合并；x-amz-content-sha256 / x-amz-date 不可被覆盖
  const merged = {}
  for (const [name, value] of Object.entries(headers)) {
    if (value === undefined || value === null) continue
    const lower = String(name).toLowerCase()
    if (lower === 'host' || lower === 'authorization') continue
    merged[lower] = String(value).trim()
  }
  merged['x-amz-content-sha256'] = payloadHash
  merged['x-amz-date'] = amzDate
  merged.host = String(host)

  const names = Object.keys(merged).sort()
  const canonicalHeaders = names.map((name) => `${name}:${merged[name]}\n`).join('')
  const signedHeaders = names.join(';')

  const canonicalUri = `/${bucket}/${encodeR2Key(key)}`
  const canonicalRequest = [verb, canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n')
  const scope = `${dateStamp}/${region}/${service}/aws4_request`
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n')

  let signingKey = hmac(`AWS4${secretKey}`, dateStamp)
  signingKey = hmac(signingKey, region)
  signingKey = hmac(signingKey, service)
  signingKey = hmac(signingKey, 'aws4_request')
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex')

  const outHeaders = { ...merged }
  delete outHeaders.host
  outHeaders.authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`

  return { headers: outHeaders, signedHeaders, signature, amzDate, dateStamp, scope, payloadHash, canonicalUri }
}

/** HEAD 请求头：空体 payload hash，仅签 host / x-amz-content-sha256 / x-amz-date。 */
export function buildHeadHeaders({ bucket, key, host, now, accessKey, secretKey }) {
  return buildSignedHeaders({
    method: 'HEAD',
    bucket,
    key,
    host,
    headers: {},
    payloadHash: EMPTY_SHA256,
    now,
    accessKey,
    secretKey,
  })
}

/**
 * PUT 请求头：签 content-type / cache-control / x-amz-meta-sha256 / x-amz-meta-size /
 * x-amz-content-sha256 / x-amz-date / host。
 *
 * 注：实测 R2 的 S3 HEAD 对 JSON 对象可能不返回 `content-length`（返回 content-encoding: gzip 与弱 ETag），
 * 因此额外写入 `x-amz-meta-size` 作为权威长度，供 HEAD 增量判断与 catalog 门禁核对。
 */
export function buildPutHeaders({
  bucket,
  key,
  host,
  payloadHash,
  size,
  contentType,
  cacheControl,
  now,
  accessKey,
  secretKey,
}) {
  if (!Number.isInteger(size) || size < 0) throw new Error('buildPutHeaders: size must be a non-negative integer')
  return buildSignedHeaders({
    method: 'PUT',
    bucket,
    key,
    host,
    headers: {
      'content-type': contentType,
      'cache-control': cacheControl,
      'x-amz-meta-sha256': payloadHash,
      'x-amz-meta-size': String(size),
    },
    payloadHash,
    now,
    accessKey,
    secretKey,
  })
}

/** 从 Headers 实例或普通对象里大小写不敏感地取头值。 */
export function getHeader(headers, name) {
  if (!headers) return null
  const wanted = String(name).toLowerCase()
  if (typeof headers.get === 'function') {
    const value = headers.get(wanted)
    return value === undefined || value === null ? null : String(value)
  }
  for (const [key, value] of Object.entries(headers)) {
    if (String(key).toLowerCase() === wanted) {
      return value === undefined || value === null ? null : String(value)
    }
  }
  return null
}

/** 解析 HEAD 响应元数据。长度优先取 `content-length`；R2 对部分对象不返回它时回退 `x-amz-meta-size`。 */
export function parseHeadResult(status, headers) {
  const toNumber = (raw) => {
    if (raw === null || raw === '') return null
    const n = Number(raw)
    return Number.isFinite(n) ? n : null
  }
  let size = toNumber(getHeader(headers, 'content-length'))
  if (size === null) size = toNumber(getHeader(headers, 'x-amz-meta-size'))
  return {
    status,
    sha256: getHeader(headers, 'x-amz-meta-sha256'),
    size,
  }
}

/**
 * 判断 200 HEAD 元数据是否与本地内容一致：
 * - 必须有 `x-amz-meta-sha256` 且等于本地 SHA256（内容同一的充分指纹）；
 * - 长度：若 `content-length` 或 `x-amz-meta-size` 任一存在，必须等于本地 size；
 *   两者都缺失时（R2 对 JSON 的 S3 HEAD 实测行为）以 SHA256 一致为准（同内容必然同长度，不放宽内容判断）。
 */
export function evaluateHeadMatch({ headHeaders, localSha256, localSize }) {
  const meta = parseHeadResult(200, headHeaders)
  if (meta.sha256 !== localSha256) {
    return { match: false, reason: meta.sha256 ? 'sha256-mismatch' : 'sha256-missing' }
  }
  if (meta.size !== null && meta.size !== Number(localSize)) {
    return { match: false, reason: 'size-mismatch' }
  }
  return { match: true, reason: 'match' }
}

/**
 * 增量判定（纯函数）：
 * - HEAD 404（唯一“不存在”信号）→ upload；
 * - HEAD 200：`x-amz-meta-sha256` 与 `content-length` 同时匹配 → skip（--force 则 upload）；
 *   不匹配时：可变的 catalog 允许覆盖上传；不可变对象默认 `conflict`（拒绝覆盖，--force 才 upload）；
 * - 其他任何状态（403 / 429 / 5xx / 网络错误）→ `blocked`：**绝不进入 PUT**。
 */
export function decideUploadAction({
  headStatus,
  headHeaders,
  localSha256,
  localSize,
  immutable,
  force = false,
}) {
  if (headStatus === 404) return { action: 'upload', reason: 'missing' }
  if (headStatus !== 200) {
    return { action: 'blocked', reason: `head-status-${headStatus === undefined || headStatus === null ? 'error' : headStatus}` }
  }
  const match = evaluateHeadMatch({ headHeaders, localSha256, localSize }).match
  if (match) {
    return force ? { action: 'upload', reason: 'force' } : { action: 'skip', reason: 'up-to-date' }
  }
  if (immutable && !force) return { action: 'conflict', reason: 'immutable-content-mismatch' }
  return { action: 'upload', reason: force ? 'force' : 'changed' }
}

/** 可重试的瞬时状态：408 / 429 / 5xx；403 等 4xx 不重试。 */
export function isRetryableStatus(status) {
  return status === 408 || status === 429 || (Number.isInteger(status) && status >= 500 && status <= 599)
}

/**
 * 有限重试包装：operation 收到 attempt（从 1 开始）并返回结果对象；
 * `shouldRetry(result, attempt)` 为 true 且未到上限时，等待 `delays[min(attempt-1, …)]` 后重试；
 * 始终返回最后一次的结果（不抛出，由调用者检查）。
 */
export async function withRetry(operation, options = {}) {
  const attempts = Math.max(1, Number(options.attempts ?? 3))
  const delays = Array.isArray(options.delays) && options.delays.length ? options.delays : [0]
  const sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
  const shouldRetry = options.shouldRetry ?? (() => false)
  let last
  for (let i = 1; i <= attempts; i += 1) {
    last = await operation(i)
    if (i === attempts) break
    if (!shouldRetry(last, i)) break
    const delay = Number(delays[Math.min(i - 1, delays.length - 1)]) || 0
    if (delay > 0) await sleep(delay)
  }
  return last
}

const GROUP_ORDER = { packs: 0, pool: 1, images: 2, catalog: 3 }

/** catalog 发布门禁：远端不可变校验失败或本次不可变上传失败时，必须跳过 catalog。 */
export function shouldSkipCatalogPublish({ remoteGateFailures = 0, immutableUploadFailures = 0 } = {}) {
  return Number(remoteGateFailures) > 0 || Number(immutableUploadFailures) > 0
}

/**
 * 固定上传顺序：packs → pool → images → catalog（catalog 内部按 CATALOG_KEYS 固定顺序）。
 * 同组内保持输入顺序（稳定排序）。
 */
export function orderObjects(objects) {
  const indexed = Array.from(objects).map((object, index) => ({ object, index }))
  indexed.sort((a, b) => {
    const groupOf = (object) => {
      const info = classifyKey(object.key) || { group: object.group }
      return GROUP_ORDER[info.group] ?? 9
    }
    const ga = groupOf(a.object)
    const gb = groupOf(b.object)
    if (ga !== gb) return ga - gb
    if (ga === GROUP_ORDER.catalog) {
      const ia = CATALOG_KEYS.indexOf(a.object.key)
      const ib = CATALOG_KEYS.indexOf(b.object.key)
      if (ia !== ib) return ia - ib
    }
    return a.index - b.index
  })
  return indexed.map((entry) => entry.object)
}
