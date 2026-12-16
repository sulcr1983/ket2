/**
 * ket2-cloud Worker 单测（D-207）：内存假 R2（含条件写语义），直接调 `fetch` 入口。
 * 覆盖 spec 08 §8 的 AC-Y01 / AC-Y05 / AC-Y06 / AC-Y07 服务端部分与 412 冲突路径。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeR2 } from './fake-r2'
import worker from './index'
import type { WorkerEnv } from './store'

interface CallOptions {
  token?: string
  body?: unknown
  raw?: string
  origin?: string
}

function makeEnv() {
  const bucket = new FakeR2()
  const env: WorkerEnv = { BACKUP_BUCKET: bucket, PACKS_BUCKET: bucket }
  return { bucket, env }
}

// Worker 每个请求都会打一行结构化日志（方法/路径/状态/耗时）；单测里静音。
beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

function call(env: WorkerEnv, method: string, path: string, options: CallOptions = {}): Promise<Response> {
  const headers = new Headers()
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`)
  if (options.origin) headers.set('Origin', options.origin)
  let body: string | undefined
  if (options.raw !== undefined) {
    body = options.raw
    headers.set('Content-Type', 'application/json')
  } else if (options.body !== undefined) {
    body = JSON.stringify(options.body)
    headers.set('Content-Type', 'application/json')
  }
  return worker.fetch(new Request(`https://ket2-cloud.test${path}`, { method, headers, body }), env)
}

async function createFamily(env: WorkerEnv, deviceName = '平板') {
  const response = await call(env, 'POST', '/v1/family/create', { body: { deviceName } })
  expect(response.status).toBe(201)
  return (await response.json()) as {
    familyId: string
    deviceId: string
    deviceToken: string
    bindCode: string
    bindCodeExpiresAt: number
    rev: number
  }
}

const record = (kind: string, id: string, data: Record<string, unknown> = {}) => ({ kind, id, data })

describe('ket2-cloud Worker', () => {
  it('creates a family with a device token and a 24h bind code', async () => {
    const { bucket, env } = makeEnv()
    const before = Date.now()
    const family = await createFamily(env)
    expect(family.familyId).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(family.deviceToken.startsWith(`${family.familyId}.`)).toBe(true)
    expect(family.bindCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/)
    expect(family.bindCodeExpiresAt - before).toBeGreaterThan(23 * 60 * 60 * 1000)
    expect(family.rev).toBe(0)

    const head = JSON.parse(bucket.objects.get(`fam/${family.familyId}/head.json`)!.body)
    expect(head.seq).toBe(0)
    expect(head.devices).toHaveLength(1)
    // 令牌明文与绑定码明文都不落存储
    const stored = [...bucket.objects.values()].map((item) => item.body).join('\n')
    expect(stored).not.toContain(family.deviceToken.split('.')[1])
    expect(stored).not.toContain(family.bindCode.replace('-', ''))
  })

  it('appends records, serves them by cursor, and dedups re-pushed batches (AC-Y01)', async () => {
    const { env } = makeEnv()
    const family = await createFamily(env)
    const batch = [
      record('review', 'op-1', { cardKey: 'pack:a', ts: 10, rating: 3 }),
      record('event', 'op-2', { module: 'words', type: 'session', ts: 11 }),
      record('card', 'pack:a', { key: 'pack:a', updatedAt: 12 }),
    ]

    const pushed = await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 0, records: batch },
    })
    expect(pushed.status).toBe(200)
    expect(await pushed.json()).toEqual({ rev: 1, accepted: 3 })

    const pulled = await call(env, 'GET', '/v1/sync/pull?since=0', { token: family.deviceToken })
    expect(pulled.status).toBe(200)
    expect(await pulled.json()).toEqual({ rev: 1, records: batch, hasMore: false })

    // 同一批重传（ack 丢失 / 冲突后重推）：服务端不产生新分片
    const again = await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 1, records: batch },
    })
    expect(await again.json()).toEqual({ rev: 1, accepted: 0 })

    const empty = await call(env, 'GET', '/v1/sync/pull?since=1', { token: family.deviceToken })
    expect(await empty.json()).toEqual({ rev: 1, records: [], hasMore: false })
  })

  it('keeps both versions of the same (kind, id) with different content', async () => {
    const { env } = makeEnv()
    const family = await createFamily(env)
    await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 0, records: [record('card', 'pack:a', { key: 'pack:a', updatedAt: 1 })] },
    })
    const second = await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 1, records: [record('card', 'pack:a', { key: 'pack:a', updatedAt: 2 })] },
    })
    expect(await second.json()).toEqual({ rev: 2, accepted: 1 })
    const pulled = (await (
      await call(env, 'GET', '/v1/sync/pull?since=0', { token: family.deviceToken })
    ).json()) as { records: unknown[] }
    expect(pulled.records).toHaveLength(2)
  })

  it('answers 412 when baseRev is stale or the head conditional write loses', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    const stale = await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 5, records: [record('event', 'op-x', { module: 'words', ts: 1 })] },
    })
    expect(stale.status).toBe(412)
    expect(await stale.json()).toEqual({ error: 'conflict', rev: 0 })

    // 并发：读 head 之后、提交之前，另一台设备先提交了 head
    const headKey = `fam/${family.familyId}/head.json`
    let bumped = false
    bucket.onBeforePut = (key) => {
      if (key !== headKey || bumped) return
      bumped = true
      const current = bucket.objects.get(headKey)!
      bucket.objects.set(headKey, { body: current.body, etag: 'other-writer' })
    }
    const raced = await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 0, records: [record('event', 'op-y', { module: 'words', ts: 2 })] },
    })
    bucket.onBeforePut = null
    expect(raced.status).toBe(412)
    expect(await raced.json()).toEqual({ error: 'conflict', rev: 0 })
    // 失败的分片没有被 head 引用
    expect(JSON.parse(bucket.objects.get(headKey)!.body).seq).toBe(0)
  })

  it('pages pulls by revision and reports hasMore', async () => {
    const { env } = makeEnv()
    const family = await createFamily(env)
    for (let i = 0; i < 5; i += 1) {
      const response = await call(env, 'POST', '/v1/sync/push', {
        token: family.deviceToken,
        body: { baseRev: i, records: [record('event', `op-${i}`, { module: 'words', ts: i })] },
      })
      expect(response.status).toBe(200)
    }
    const page1 = (await (
      await call(env, 'GET', '/v1/sync/pull?since=0&limit=2', { token: family.deviceToken })
    ).json()) as { rev: number; records: unknown[]; hasMore: boolean }
    expect(page1).toMatchObject({ rev: 2, hasMore: true })
    expect(page1.records).toHaveLength(2)
    const page2 = (await (
      await call(env, 'GET', '/v1/sync/pull?since=2&limit=2', { token: family.deviceToken })
    ).json()) as { rev: number; hasMore: boolean }
    expect(page2).toMatchObject({ rev: 4, hasMore: true })
    const page3 = (await (
      await call(env, 'GET', '/v1/sync/pull?since=4', { token: family.deviceToken })
    ).json()) as { rev: number; records: unknown[]; hasMore: boolean }
    expect(page3).toMatchObject({ rev: 5, hasMore: false })
    expect(page3.records).toHaveLength(1)
  })

  it('validates push input', async () => {
    const { env } = makeEnv()
    const family = await createFamily(env)
    const tooMany = Array.from({ length: 201 }, (_, i) => record('event', `op-${i}`, { module: 'words', ts: i }))
    expect(
      (
        await call(env, 'POST', '/v1/sync/push', {
          token: family.deviceToken,
          body: { baseRev: 0, records: tooMany },
        })
      ).status,
    ).toBe(413)
    expect(
      (
        await call(env, 'POST', '/v1/sync/push', {
          token: family.deviceToken,
          body: { baseRev: 0, records: [record('secret', 'ise', {})] },
        })
      ).status,
    ).toBe(400)
    expect(
      (
        await call(env, 'POST', '/v1/sync/push', {
          token: family.deviceToken,
          body: { baseRev: -1, records: [] },
        })
      ).status,
    ).toBe(400)
    expect((await call(env, 'POST', '/v1/sync/push', { body: { baseRev: 0, records: [] } })).status).toBe(401)
    expect(
      (await call(env, 'GET', '/v1/sync/pull?since=0', { token: `${family.familyId}.wrong-secret` })).status,
    ).toBe(401)
  })

  it('binds a second device with a one-time code that expires in 24h (AC-Y05)', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 0, records: [record('event', 'op-1', { module: 'words', ts: 1 })] },
    })

    const wrong = await call(env, 'POST', '/v1/family/bind', { body: { bindCode: 'AAAA-BBBB' } })
    expect(wrong.status).toBe(410)

    const bound = await call(env, 'POST', '/v1/family/bind', {
      body: { bindCode: family.bindCode.toLowerCase().replace('-', ' ') },
    })
    expect(bound.status).toBe(200)
    const second = (await bound.json()) as { familyId: string; deviceToken: string; rev: number }
    expect(second.familyId).toBe(family.familyId)
    expect(second.deviceToken).not.toBe(family.deviceToken)
    expect(second.rev).toBe(1)

    // 新设备拉到已有记录
    const pulled = (await (
      await call(env, 'GET', '/v1/sync/pull?since=0', { token: second.deviceToken })
    ).json()) as { records: unknown[] }
    expect(pulled.records).toHaveLength(1)

    // 一次性：同一码不能再用
    const reuse = await call(env, 'POST', '/v1/family/bind', { body: { bindCode: family.bindCode } })
    expect(reuse.status).toBe(410)

    // 过期：把 head 与索引里的过期时间改到过去
    const fresh = await createFamily(env, '过期测试')
    const headKey = `fam/${fresh.familyId}/head.json`
    const head = JSON.parse(bucket.objects.get(headKey)!.body)
    head.bind.expiresAt = Date.now() - 1
    bucket.objects.set(headKey, { body: JSON.stringify(head), etag: 'x' })
    const expired = await call(env, 'POST', '/v1/family/bind', { body: { bindCode: fresh.bindCode } })
    expect(expired.status).toBe(410)
  })

  it('regenerates and clears bind codes', async () => {
    const { env } = makeEnv()
    const family = await createFamily(env)
    const regenerated = await call(env, 'POST', '/v1/family/bindcode', { token: family.deviceToken })
    expect(regenerated.status).toBe(200)
    const next = (await regenerated.json()) as { bindCode: string }
    expect(next.bindCode).not.toBe(family.bindCode)
    expect((await call(env, 'POST', '/v1/family/bind', { body: { bindCode: family.bindCode } })).status).toBe(410)
    expect((await call(env, 'POST', '/v1/family/bind', { body: { bindCode: next.bindCode } })).status).toBe(200)

    const cleared = await call(env, 'POST', '/v1/family/bindcode', {
      token: family.deviceToken,
      body: { clear: true },
    })
    expect(await cleared.json()).toMatchObject({ bindCode: null })
    const info = (await (await call(env, 'GET', '/v1/family', { token: family.deviceToken })).json()) as {
      devices: unknown[]
      bind: unknown
    }
    expect(info.devices).toHaveLength(2)
    expect(info.bind).toBeNull()
  })

  it('revokes a device and stops its sync without touching the others (AC-Y05)', async () => {
    const { env } = makeEnv()
    const family = await createFamily(env)
    const bound = (await (
      await call(env, 'POST', '/v1/family/bind', { body: { bindCode: family.bindCode, deviceName: '手机' } })
    ).json()) as { deviceId: string; deviceToken: string }

    const revoked = await call(env, 'POST', '/v1/family/revoke', {
      token: family.deviceToken,
      body: { deviceId: bound.deviceId },
    })
    expect(revoked.status).toBe(200)
    expect((await call(env, 'GET', '/v1/sync/pull?since=0', { token: bound.deviceToken })).status).toBe(401)
    expect((await call(env, 'GET', '/v1/sync/pull?since=0', { token: family.deviceToken })).status).toBe(200)

    // 最后一个有效设备不能撤销（否则家庭空间无人可管）
    const last = await call(env, 'POST', '/v1/family/revoke', { token: family.deviceToken })
    expect(last.status).toBe(409)
    expect(await last.json()).toEqual({ error: 'last-device' })
  })

  it('rotates the current device token', async () => {
    const { env } = makeEnv()
    const family = await createFamily(env)
    const rotated = await call(env, 'POST', '/v1/family/rotate', { token: family.deviceToken })
    const next = (await rotated.json()) as { deviceToken: string }
    expect(next.deviceToken).not.toBe(family.deviceToken)
    expect((await call(env, 'GET', '/v1/family', { token: family.deviceToken })).status).toBe(401)
    expect((await call(env, 'GET', '/v1/family', { token: next.deviceToken })).status).toBe(200)
  })

  it('keeps the latest two backups and restores either (AC-Y06)', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    expect(await (await call(env, 'GET', '/v1/backup/latest', { token: family.deviceToken })).json()).toEqual({
      latest: null,
      prev: null,
    })
    expect((await call(env, 'POST', '/v1/backup/restore', { token: family.deviceToken })).status).toBe(404)

    const upload = async (text: string) =>
      (await (
        await call(env, 'PUT', '/v1/backup', { token: family.deviceToken, raw: text })
      ).json()) as { latest: { id: string }; prev: { id: string } | null }

    const first = await upload(JSON.stringify({ version: 2, n: 1 }))
    expect(first.prev).toBeNull()
    const second = await upload(JSON.stringify({ version: 2, n: 2 }))
    expect(second.prev?.id).toBe(first.latest.id)
    // 同一份内容重复上传：不产生新的 prev
    const same = await upload(JSON.stringify({ version: 2, n: 2 }))
    expect(same.latest.id).toBe(second.latest.id)
    expect(same.prev?.id).toBe(first.latest.id)
    const third = await upload(JSON.stringify({ version: 2, n: 3 }))
    expect(third.prev?.id).toBe(second.latest.id)

    const objects = [...bucket.objects.keys()].filter(
      (key) => key.startsWith(`fam/${family.familyId}/backup/`) && !key.endsWith('index.json'),
    )
    expect(objects).toHaveLength(2)

    const latest = await call(env, 'POST', '/v1/backup/restore', { token: family.deviceToken })
    expect(await latest.text()).toBe(JSON.stringify({ version: 2, n: 3 }))
    const previous = await call(env, 'POST', '/v1/backup/restore', {
      token: family.deviceToken,
      body: { which: 'prev' },
    })
    expect(await previous.text()).toBe(JSON.stringify({ version: 2, n: 2 }))

    expect(
      (await call(env, 'PUT', '/v1/backup', { token: family.deviceToken, raw: 'not json' })).status,
    ).toBe(400)
  })

  it('deletes all cloud data only after confirmation (AC-Y07)', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 0, records: [record('event', 'op-1', { module: 'words', ts: 1 })] },
    })
    await call(env, 'PUT', '/v1/backup', { token: family.deviceToken, raw: JSON.stringify({ version: 2 }) })

    const mismatch = await call(env, 'DELETE', '/v1/family/data', {
      token: family.deviceToken,
      body: { confirm: 'wrong' },
    })
    expect(mismatch.status).toBe(400)
    expect([...bucket.objects.keys()].some((key) => key.startsWith(`fam/${family.familyId}/`))).toBe(true)

    const deleted = await call(env, 'DELETE', '/v1/family/data', {
      token: family.deviceToken,
      body: { confirm: family.familyId },
    })
    expect(deleted.status).toBe(200)
    expect(await deleted.json()).toMatchObject({ remaining: false })
    expect([...bucket.objects.keys()].some((key) => key.startsWith(`fam/${family.familyId}/`))).toBe(false)
    expect([...bucket.objects.keys()].some((key) => key.startsWith('bind/'))).toBe(false)
    // 云端删除后令牌失效；本地数据由客户端保留
    expect((await call(env, 'GET', '/v1/family', { token: family.deviceToken })).status).toBe(401)
  })

  it('handles CORS, preflight, health and unknown routes', async () => {
    const { env } = makeEnv()
    const preflight = await call(env, 'OPTIONS', '/v1/sync/push', { origin: 'https://ket2.pages.dev' })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe('https://ket2.pages.dev')
    expect(preflight.headers.get('Access-Control-Allow-Headers')).toContain('Authorization')

    const blocked = await call(env, 'OPTIONS', '/v1/sync/push', { origin: 'https://evil.example' })
    expect(blocked.headers.get('Access-Control-Allow-Origin')).toBeNull()

    const preview = await call(env, 'GET', '/v1/health', { origin: 'https://abc123.ket2.pages.dev' })
    expect(preview.status).toBe(200)
    expect(preview.headers.get('Access-Control-Allow-Origin')).toBe('https://abc123.ket2.pages.dev')
    expect(preview.headers.get('Cache-Control')).toBe('no-store')

    expect((await call(env, 'GET', '/v1/nope')).status).toBe(404)
    expect((await call(env, 'GET', '/v1/family/create')).status).toBe(404)
    expect((await call(env, 'GET', '/v1/family')).status).toBe(401)
  })
})
