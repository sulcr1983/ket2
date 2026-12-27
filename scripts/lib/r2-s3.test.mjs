import { describe, expect, it, vi } from 'vitest'
import {
  BUCKET_NAME,
  CATALOG_CACHE_CONTROL,
  CATALOG_KEYS,
  EMPTY_SHA256,
  IMMUTABLE_CACHE_CONTROL,
  buildHeadHeaders,
  buildPutHeaders,
  buildSignedHeaders,
  cacheControlFor,
  classifyKey,
  contentTypeFor,
  decideUploadAction,
  encodeR2Key,
  evaluateHeadMatch,
  getHeader,
  isAllowedKey,
  isRetryableStatus,
  isSafeKey,
  orderObjects,
  parseHeadResult,
  sha256Hex,
  shouldSkipCatalogPublish,
  withRetry,
} from './r2-s3.mjs'

const NOW = new Date('2026-01-01T00:00:00.000Z')
const CREDS = { accessKey: 'AKIDEXAMPLE', secretKey: 'secret-example-key' }
const HOST = 'account.r2.cloudflarestorage.com'
const KEY = 'packs/ket-core/2026.12.22.6/pack.json'

describe('sha256Hex', () => {
  it('matches known SHA-256 vectors', () => {
    expect(sha256Hex('')).toBe(EMPTY_SHA256)
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(sha256Hex(Buffer.from('abc'))).toBe(sha256Hex('abc'))
  })
})

describe('key 规则 / MIME / Cache-Control', () => {
  it('允许 5 个桶根 catalog、packs/、pool/、images/w/，其余拒绝', () => {
    for (const name of CATALOG_KEYS) {
      expect(isAllowedKey(name)).toBe(true)
      expect(classifyKey(name)).toEqual({ group: 'catalog', immutable: false, cacheControl: CATALOG_CACHE_CONTROL })
    }
    expect(classifyKey('packs/a/1/pack.json')).toEqual({
      group: 'packs',
      immutable: true,
      cacheControl: IMMUTABLE_CACHE_CONTROL,
    })
    expect(classifyKey('packs/a/1/media/img_1.png').group).toBe('packs')
    expect(classifyKey('pool/2026.12.22.6.json.gz').group).toBe('pool')
    expect(classifyKey('images/w/a.svg')).toEqual({
      group: 'images',
      immutable: true,
      cacheControl: IMMUTABLE_CACHE_CONTROL,
    })
    for (const bad of [
      '',
      '/packs/a/1/pack.json',
      'packs/../a',
      './pack.json',
      'packs/a//pack.json',
      'packs/a/1/',
      'audio/w/a.mp3',
      'quiz/a/1/pack.json',
      'changelog.json',
      'images/a.png',
      'w/a.mp3',
      'packs/a/1/pack.json?x=1',
      'packs\\a\\pack.json',
    ]) {
      expect(isAllowedKey(bad), bad).toBe(false)
      expect(classifyKey(bad), bad).toBeNull()
    }
    expect(isSafeKey('packs/a/1/pack.json')).toBe(true)
  })

  it('contentTypeFor 覆盖 json / json.gz / 图片 / 音频 / 缺省', () => {
    expect(contentTypeFor('pack-catalog.json')).toBe('application/json')
    expect(contentTypeFor('packs/a/1/pack.json')).toBe('application/json')
    expect(contentTypeFor('pool/2026.12.22.6.json.gz')).toBe('application/gzip')
    expect(contentTypeFor('pool/2026.12.22.6.manifest.json')).toBe('application/json')
    expect(contentTypeFor('images/w/a.svg')).toBe('image/svg+xml')
    expect(contentTypeFor('images/w/a.png')).toBe('image/png')
    expect(contentTypeFor('images/w/a.jpg')).toBe('image/jpeg')
    expect(contentTypeFor('images/w/a.webp')).toBe('image/webp')
    expect(contentTypeFor('packs/a/1/media/q.png').toLowerCase()).toBe('image/png')
    expect(contentTypeFor('audio/w/a.mp3')).toBe('audio/mpeg')
    expect(contentTypeFor('images/w/unknown.bin')).toBe('application/octet-stream')
  })

  it('cacheControlFor：catalog 短缓存、版本化资源长期缓存', () => {
    for (const name of CATALOG_KEYS) expect(cacheControlFor(name)).toBe(CATALOG_CACHE_CONTROL)
    expect(CATALOG_CACHE_CONTROL).toContain('must-revalidate')
    for (const key of ['packs/a/1/pack.json', 'pool/x.json.gz', 'images/w/a.svg']) {
      expect(cacheControlFor(key)).toBe(IMMUTABLE_CACHE_CONTROL)
      expect(IMMUTABLE_CACHE_CONTROL).toContain('immutable')
    }
    expect(cacheControlFor('audio/w/a.mp3')).toBeNull()
  })

  it('encodeR2Key 逐段编码且保留斜杠', () => {
    expect(encodeR2Key('packs/a b/1/pack.json')).toBe('packs/a%20b/1/pack.json')
    expect(encodeR2Key('images/w/a(1).svg')).toBe('images/w/a%281%29.svg')
    expect(encodeR2Key('pool/x.json.gz')).toBe('pool/x.json.gz')
  })
})

describe('SigV4 签名头', () => {
  const body = Buffer.from('hello-r2')
  const payloadHash = sha256Hex(body)

  it('PUT：x-amz-meta-sha256 / x-amz-meta-size / content-type / cache-control 全部进入 SignedHeaders 与 CanonicalHeaders', () => {
    const signed = buildPutHeaders({
      bucket: BUCKET_NAME,
      key: KEY,
      host: HOST,
      payloadHash,
      size: 2864,
      contentType: 'application/json',
      cacheControl: IMMUTABLE_CACHE_CONTROL,
      now: NOW,
      ...CREDS,
    })
    expect(signed.payloadHash).toBe(payloadHash)
    expect(signed.amzDate).toBe('20260101T000000Z')
    expect(signed.dateStamp).toBe('20260101')
    expect(signed.scope).toBe('20260101/auto/s3/aws4_request')
    expect(signed.signedHeaders.split(';')).toEqual([
      'cache-control',
      'content-type',
      'host',
      'x-amz-content-sha256',
      'x-amz-date',
      'x-amz-meta-sha256',
      'x-amz-meta-size',
    ])
    expect(signed.headers['x-amz-meta-sha256']).toBe(payloadHash)
    expect(signed.headers['x-amz-meta-size']).toBe('2864')
    expect(signed.headers['x-amz-content-sha256']).toBe(payloadHash)
    expect(signed.headers['x-amz-date']).toBe('20260101T000000Z')
    expect(signed.headers['content-type']).toBe('application/json')
    expect(signed.headers['cache-control']).toBe(IMMUTABLE_CACHE_CONTROL)
    expect(signed.headers.host).toBeUndefined()
    expect(signed.headers.authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/20260101\/auto\/s3\/aws4_request, SignedHeaders=cache-control;content-type;host;x-amz-content-sha256;x-amz-date;x-amz-meta-sha256;x-amz-meta-size, Signature=[0-9a-f]{64}$/,
    )
    expect(signed.signature).toMatch(/^[0-9a-f]{64}$/)
    expect(signed.canonicalUri).toBe(`/${BUCKET_NAME}/packs/ket-core/2026.12.22.6/pack.json`)
  })

  it('PUT：相同输入签名确定；内容或元数据变化 → 签名变化', () => {
    const base = {
      bucket: BUCKET_NAME,
      key: KEY,
      host: HOST,
      size: 2864,
      contentType: 'application/json',
      cacheControl: IMMUTABLE_CACHE_CONTROL,
      now: NOW,
      ...CREDS,
    }
    const a = buildPutHeaders({ ...base, payloadHash })
    const b = buildPutHeaders({ ...base, payloadHash })
    expect(a.signature).toBe(b.signature)
    const c = buildPutHeaders({ ...base, payloadHash: sha256Hex('other-body') })
    expect(c.signature).not.toBe(a.signature)
    expect(c.headers['x-amz-meta-sha256']).toBe(sha256Hex('other-body'))
    const d = buildPutHeaders({ ...base, payloadHash, cacheControl: CATALOG_CACHE_CONTROL })
    expect(d.signature).not.toBe(a.signature)
    const e = buildPutHeaders({ ...base, payloadHash, size: 2865 })
    expect(e.signature).not.toBe(a.signature)
    expect(e.headers['x-amz-meta-size']).toBe('2865')
  })

  it('HEAD：空体 payload hash，仅签 host / x-amz-content-sha256 / x-amz-date，且与 PUT 签名不同', () => {
    const head = buildHeadHeaders({ bucket: BUCKET_NAME, key: KEY, host: HOST, now: NOW, ...CREDS })
    expect(head.payloadHash).toBe(EMPTY_SHA256)
    expect(head.signedHeaders).toBe('host;x-amz-content-sha256;x-amz-date')
    expect(head.headers['x-amz-content-sha256']).toBe(EMPTY_SHA256)
    expect(head.headers['x-amz-date']).toBe('20260101T000000Z')
    expect(head.headers['content-type']).toBeUndefined()
    expect(head.headers['cache-control']).toBeUndefined()
    expect(head.headers['x-amz-meta-sha256']).toBeUndefined()
    expect(head.headers.authorization).toContain('SignedHeaders=host;x-amz-content-sha256;x-amz-date')
    expect(head.signature).toMatch(/^[0-9a-f]{64}$/)
    const head2 = buildHeadHeaders({ bucket: BUCKET_NAME, key: KEY, host: HOST, now: NOW, ...CREDS })
    expect(head2.signature).toBe(head.signature)
    const put = buildPutHeaders({
      bucket: BUCKET_NAME,
      key: KEY,
      host: HOST,
      payloadHash,
      size: 2864,
      contentType: 'application/json',
      cacheControl: IMMUTABLE_CACHE_CONTROL,
      now: NOW,
      ...CREDS,
    })
    expect(head.signature).not.toBe(put.signature)
  })

  it('参数校验：非法 key / 非 sha256 payloadHash / 缺凭据 / 非法 size 直接抛错', () => {
    expect(() =>
      buildSignedHeaders({ method: 'HEAD', bucket: BUCKET_NAME, key: '../x', host: HOST, payloadHash: EMPTY_SHA256, ...CREDS }),
    ).toThrow(/invalid key/)
    expect(() =>
      buildSignedHeaders({ method: 'HEAD', bucket: BUCKET_NAME, key: KEY, host: HOST, payloadHash: 'abc', ...CREDS }),
    ).toThrow(/payloadHash/)
    expect(() =>
      buildSignedHeaders({ method: 'HEAD', bucket: BUCKET_NAME, key: KEY, host: HOST, payloadHash: EMPTY_SHA256, accessKey: '', secretKey: '' }),
    ).toThrow(/credentials/)
    expect(() =>
      buildPutHeaders({
        bucket: BUCKET_NAME,
        key: KEY,
        host: HOST,
        payloadHash,
        size: -1,
        contentType: 'application/json',
        cacheControl: IMMUTABLE_CACHE_CONTROL,
        now: NOW,
        ...CREDS,
      }),
    ).toThrow(/size/)
  })
})

describe('增量判断（decideUploadAction / parseHeadResult / getHeader）', () => {
  const sha = sha256Hex('content')
  const size = 7
  const matchHeaders = { 'x-amz-meta-sha256': sha, 'content-length': String(size) }

  it('仅 404 视为不存在 → upload；其它非 200 一律 blocked（403/429/5xx/网络错误）', () => {
    expect(decideUploadAction({ headStatus: 404, localSha256: sha, localSize: size, immutable: true }).action).toBe('upload')
    for (const status of [0, 400, 401, 403, 409, 429, 500, 502, 503, 504, undefined, null]) {
      expect(
        decideUploadAction({ headStatus: status, headHeaders: matchHeaders, localSha256: sha, localSize: size, immutable: false }).action,
        `status=${status}`,
      ).toBe('blocked')
    }
  })

  it('200 且 sha256 + content-length 一致 → skip；--force → upload', () => {
    expect(
      decideUploadAction({ headStatus: 200, headHeaders: matchHeaders, localSha256: sha, localSize: size, immutable: true }),
    ).toEqual({ action: 'skip', reason: 'up-to-date' })
    expect(
      decideUploadAction({ headStatus: 200, headHeaders: matchHeaders, localSha256: sha, localSize: size, immutable: true, force: true }),
    ).toEqual({ action: 'upload', reason: 'force' })
  })

  it('200 但不匹配：不可变对象默认 conflict（拒绝覆盖，--force 才上传）；可变 catalog 允许覆盖上传', () => {
    const stale = { 'x-amz-meta-sha256': sha256Hex('old'), 'content-length': String(size) }
    expect(
      decideUploadAction({ headStatus: 200, headHeaders: stale, localSha256: sha, localSize: size, immutable: true }),
    ).toEqual({ action: 'conflict', reason: 'immutable-content-mismatch' })
    expect(
      decideUploadAction({ headStatus: 200, headHeaders: stale, localSha256: sha, localSize: size, immutable: false }),
    ).toEqual({ action: 'upload', reason: 'changed' })
    expect(
      decideUploadAction({ headStatus: 200, headHeaders: stale, localSha256: sha, localSize: size, immutable: true, force: true }),
    ).toEqual({ action: 'upload', reason: 'force' })
    // R2 的 S3 HEAD 对 JSON 对象不返回 content-length：SHA256 元数据一致即可判定内容一致（长度由同内容隐含）
    expect(
      decideUploadAction({ headStatus: 200, headHeaders: { 'x-amz-meta-sha256': sha }, localSha256: sha, localSize: size, immutable: true }).action,
    ).toBe('skip')
    // 显式长度头（content-length 或 x-amz-meta-size）与本地不一致 → 仍判不匹配
    expect(
      decideUploadAction({
        headStatus: 200,
        headHeaders: { 'x-amz-meta-sha256': sha, 'x-amz-meta-size': String(size + 1) },
        localSha256: sha,
        localSize: size,
        immutable: true,
      }).action,
    ).toBe('conflict')
    expect(
      decideUploadAction({ headStatus: 200, headHeaders: { 'content-length': String(size + 1) }, localSha256: sha, localSize: size, immutable: true }).action,
    ).toBe('conflict')
    // 缺 sha256 元数据 → 不算匹配
    expect(
      decideUploadAction({ headStatus: 200, headHeaders: { 'content-length': String(size) }, localSha256: sha, localSize: size, immutable: true }).action,
    ).toBe('conflict')
  })

  it('evaluateHeadMatch：逐项给出不匹配原因，sha 一致且无长度头判 match', () => {
    expect(evaluateHeadMatch({ headHeaders: {}, localSha256: sha, localSize: size })).toEqual({
      match: false,
      reason: 'sha256-missing',
    })
    expect(evaluateHeadMatch({ headHeaders: { 'x-amz-meta-sha256': 'x' }, localSha256: sha, localSize: size })).toEqual({
      match: false,
      reason: 'sha256-mismatch',
    })
    expect(
      evaluateHeadMatch({ headHeaders: { 'x-amz-meta-sha256': sha, 'content-length': String(size + 1) }, localSha256: sha, localSize: size }),
    ).toEqual({ match: false, reason: 'size-mismatch' })
    expect(evaluateHeadMatch({ headHeaders: { 'x-amz-meta-sha256': sha }, localSha256: sha, localSize: size })).toEqual({
      match: true,
      reason: 'match',
    })
    expect(
      evaluateHeadMatch({ headHeaders: { 'x-amz-meta-sha256': sha, 'x-amz-meta-size': String(size) }, localSha256: sha, localSize: size }),
    ).toEqual({ match: true, reason: 'match' })
  })

  it('parseHeadResult / getHeader 支持 Headers 与普通对象（大小写不敏感）', () => {
    const headers = new Headers({ 'X-Amz-Meta-Sha256': sha, 'Content-Length': String(size) })
    expect(parseHeadResult(200, headers)).toEqual({ status: 200, sha256: sha, size })
    expect(parseHeadResult(200, { 'X-AMZ-META-SHA256': 'x' })).toEqual({ status: 200, sha256: 'x', size: null })
    // content-length 缺失时回退 x-amz-meta-size（R2 S3 HEAD 实测对 JSON 对象不返回 content-length）
    expect(parseHeadResult(200, { 'X-AMZ-META-SHA256': sha, 'X-AMZ-META-SIZE': String(size) })).toEqual({
      status: 200,
      sha256: sha,
      size,
    })
    expect(getHeader({ 'X-Thing': '1' }, 'x-thing')).toBe('1')
    expect(getHeader(null, 'x')).toBeNull()
  })

  it('isRetryableStatus：仅 408 / 429 / 5xx 可重试', () => {
    for (const s of [408, 429, 500, 502, 503, 504, 599]) expect(isRetryableStatus(s), `s=${s}`).toBe(true)
    for (const s of [200, 302, 400, 401, 403, 404, 409, 422]) expect(isRetryableStatus(s), `s=${s}`).toBe(false)
  })
})

describe('withRetry', () => {
  it('瞬时失败重试到上限，sleep 使用提供的 delays，不抛异常', async () => {
    const sleeps = []
    const operation = vi.fn(async (attempt) => (attempt < 3 ? { ok: false, status: 503 } : { ok: true, status: 200 }))
    const result = await withRetry(operation, {
      attempts: 3,
      delays: [10, 20],
      sleep: async (ms) => sleeps.push(ms),
      shouldRetry: (r) => !r.ok,
    })
    expect(result).toEqual({ ok: true, status: 200 })
    expect(operation).toHaveBeenCalledTimes(3)
    expect(sleeps).toEqual([10, 20])
  })

  it('不可重试的结果不再重试；耗尽次数的失败原样返回', async () => {
    const sleeps = []
    const op = vi.fn(async () => ({ ok: true, status: 403 }))
    const r1 = await withRetry(op, { attempts: 3, delays: [10], sleep: async (ms) => sleeps.push(ms), shouldRetry: (r) => !r.ok })
    expect(r1.status).toBe(403)
    expect(op).toHaveBeenCalledTimes(1)
    expect(sleeps).toEqual([])

    const op2 = vi.fn(async () => ({ ok: false, status: 503 }))
    const r2 = await withRetry(op2, { attempts: 3, delays: [1], sleep: async (ms) => sleeps.push(ms), shouldRetry: (r) => !r.ok })
    expect(r2.status).toBe(503)
    expect(op2).toHaveBeenCalledTimes(3)
    expect(sleeps).toEqual([1, 1])
  })
})

describe('orderObjects：catalog 永远最后', () => {
  it('packs → pool → images → catalog；catalog 内部按固定顺序；同组保持原顺序', () => {
    const objs = [
      { key: 'image-choice-words.json' },
      { key: 'images/w/b.svg' },
      { key: 'packs/p/2/pack.json' },
      { key: 'media-index.json' },
      { key: 'pool/2026.1.1.manifest.json' },
      { key: 'packs/p/1/pack.json' },
      { key: 'pack-catalog.json' },
      { key: 'speaking-catalog.json' },
      { key: 'reading-catalog.json' },
      { key: 'images/w/a.svg' },
      { key: 'pool/2026.1.1.json' },
    ]
    const ordered = orderObjects(objs).map((o) => o.key)
    expect(ordered.slice(0, 6)).toEqual([
      'packs/p/2/pack.json',
      'packs/p/1/pack.json',
      'pool/2026.1.1.manifest.json',
      'pool/2026.1.1.json',
      'images/w/b.svg',
      'images/w/a.svg',
    ])
    expect(ordered.slice(6)).toEqual([
      'pack-catalog.json',
      'reading-catalog.json',
      'speaking-catalog.json',
      'media-index.json',
      'image-choice-words.json',
    ])
  })
})

describe('shouldSkipCatalogPublish', () => {
  it('远端门禁失败或本次不可变上传失败都跳过 catalog', () => {
    expect(shouldSkipCatalogPublish({ remoteGateFailures: 0, immutableUploadFailures: 0 })).toBe(false)
    expect(shouldSkipCatalogPublish({ remoteGateFailures: 1, immutableUploadFailures: 0 })).toBe(true)
    expect(shouldSkipCatalogPublish({ remoteGateFailures: 0, immutableUploadFailures: 2 })).toBe(true)
    expect(shouldSkipCatalogPublish()).toBe(false)
  })
})
