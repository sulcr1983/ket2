/**
 * ket2-cloud 鲁棒性测试：数据持久性与保存路径（2026-12-17）。
 *
 * 与 worker.test.ts（协议/鉴权正常路径）、integration.test.ts（客户端 ↔ Worker）互补：
 * 本文件只关心「写下去的数据能否读回来、异常写入会不会损坏已有状态」。
 * 手段：内存假 R2 + 故障注入（坏 head / 缺分片 / 限速 / 并发写 / 重启 / 分页删除）。
 * 不访问生产 Worker，不写 R2 真桶。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeR2 } from './fake-r2'
import worker from './index'
import type { WorkerEnv } from './store'

interface CallOptions {
  token?: string
  body?: unknown
  raw?: string
}

function makeEnv(bucket = new FakeR2()): { bucket: FakeR2; env: WorkerEnv } {
  return { bucket, env: { BACKUP_BUCKET: bucket, PACKS_BUCKET: bucket } }
}

function call(env: WorkerEnv, method: string, path: string, options: CallOptions = {}): Promise<Response> {
  const headers = new Headers()
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`)
  let body: string | undefined
  if (options.raw !== undefined) {
    body = options.raw
  } else if (options.body !== undefined) {
    body = JSON.stringify(options.body)
  }
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  return worker.fetch(new Request(`https://ket2-cloud.test${path}`, { method, headers, body }), env)
}

interface Family {
  familyId: string
  deviceId: string
  deviceToken: string
  bindCode: string
}

async function createFamily(env: WorkerEnv, deviceName = '平板'): Promise<Family> {
  const response = await call(env, 'POST', '/v1/family/create', { body: { deviceName } })
  expect(response.status).toBe(201)
  return (await response.json()) as Family
}

const record = (kind: string, id: string, data: Record<string, unknown> = {}) => ({ kind, id, data })
const backupText = (n: number) => JSON.stringify({ version: 2, n, payload: 'x'.repeat(4096) })

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

describe('ket2-cloud 数据持久性 / 保存鲁棒性', () => {
  it('无状态 Worker：换一组 env（模拟重启）后令牌、同步记录与备份都仍可读', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    const batch = [record('review', 'op-1', { cardKey: 'w:ket:a', ts: 1, rating: 3 })]
    expect(
      (await call(env, 'POST', '/v1/sync/push', {
        token: family.deviceToken,
        body: { baseRev: 0, records: batch },
      })).status,
    ).toBe(200)
    expect(
      (await call(env, 'PUT', '/v1/backup', { token: family.deviceToken, raw: backupText(1) })).status,
    ).toBe(200)

    // Worker 自身无内存状态：同一 R2 桶配一组全新 env 即等价于进程重启。
    const restarted = makeEnv(bucket).env
    const info = await call(restarted, 'GET', '/v1/family', { token: family.deviceToken })
    expect(info.status).toBe(200)
    expect((await info.json() as { familyId: string }).familyId).toBe(family.familyId)

    const pulled = await call(restarted, 'GET', '/v1/sync/pull?since=0', { token: family.deviceToken })
    expect(await pulled.json()).toEqual({ rev: 1, records: batch, hasMore: false })

    const restored = await call(restarted, 'POST', '/v1/backup/restore', { token: family.deviceToken })
    expect(restored.status).toBe(200)
    expect(await restored.text()).toBe(backupText(1))
  })

  it('head 损坏时返回受控错误，其他家庭不受影响', async () => {
    const { bucket, env } = makeEnv()
    const broken = await createFamily(env, '损坏')
    const healthy = await createFamily(env, '正常')
    bucket.objects.set(`fam/${broken.familyId}/head.json`, {
      body: '{not json',
      etag: 'corrupt-etag',
    })

    const bad = await call(env, 'GET', '/v1/family', { token: broken.deviceToken })
    expect(bad.status).toBe(500)
    expect(await bad.json()).toEqual({ error: 'corrupt-head' })

    // 损坏的 head 不会被静默覆盖，另一个家庭照常读写。
    expect(bucket.objects.get(`fam/${broken.familyId}/head.json`)!.body).toBe('{not json')
    const ok = await call(env, 'GET', '/v1/family', { token: healthy.deviceToken })
    expect(ok.status).toBe(200)
    expect(
      (await call(env, 'POST', '/v1/sync/push', {
        token: healthy.deviceToken,
        body: { baseRev: 0, records: [record('event', 'op-1', { ts: 1 })] },
      })).status,
    ).toBe(200)
  })

  it('分片缺口：游标停在缺口前，不跳读后续记录', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    for (let i = 0; i < 3; i += 1) {
      await call(env, 'POST', '/v1/sync/push', {
        token: family.deviceToken,
        body: { baseRev: i, records: [record('event', `op-${i}`, { ts: i })] },
      })
    }
    bucket.objects.delete(`fam/${family.familyId}/rev/${String(2).padStart(12, '0')}.json`)

    const first = (await (
      await call(env, 'GET', '/v1/sync/pull?since=0', { token: family.deviceToken })
    ).json()) as { rev: number; records: unknown[]; hasMore: boolean }
    expect(first).toEqual({ rev: 1, records: [record('event', 'op-0', { ts: 0 })], hasMore: true })

    // 缺口未修好前，任何游标都读不到缺口之后的 op-2。
    const second = (await (
      await call(env, 'GET', '/v1/sync/pull?since=1', { token: family.deviceToken })
    ).json()) as { rev: number; records: unknown[]; hasMore: boolean }
    expect(second).toEqual({ rev: 1, records: [], hasMore: true })
  })

  it('并发提交失败后：孤儿分片不可见，重传覆盖同一 seq，不产生重复记录', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    const headKey = `fam/${family.familyId}/head.json`
    let raced = false
    bucket.onBeforePut = (key) => {
      if (key !== headKey || raced) return
      raced = true
      const current = bucket.objects.get(headKey)!
      bucket.objects.set(headKey, { ...current, etag: 'other-writer' })
    }
    const conflict = await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 0, records: [record('event', 'orphan', { ts: 99 })] },
    })
    bucket.onBeforePut = null
    expect(conflict.status).toBe(412)

    // 失败路径已经写了 seq=1 分片，但 head 仍为 0 ⇒ pull 看不到它。
    expect(bucket.objects.has(`fam/${family.familyId}/rev/000000000001.json`)).toBe(true)
    const afterRace = (await (
      await call(env, 'GET', '/v1/sync/pull?since=0', { token: family.deviceToken })
    ).json()) as { rev: number }
    expect(afterRace.rev).toBe(0)

    const retry = await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 0, records: [record('event', 'committed', { ts: 100 })] },
    })
    expect(await retry.json()).toEqual({ rev: 1, accepted: 1 })
    const pulled = (await (
      await call(env, 'GET', '/v1/sync/pull?since=0', { token: family.deviceToken })
    ).json()) as { records: Array<{ id: string }> }
    expect(pulled.records.map((row) => row.id)).toEqual(['committed'])
  })

  it('重启后重传同一批记录仍被去重，不会追加新分片', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    const batch = [record('card', 'w:ket:a', { updatedAt: 1 }), record('review', 'op-1', { ts: 2 })]
    await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 0, records: batch },
    })
    const countBefore = [...bucket.objects.keys()].filter((key) => key.includes('/rev/')).length

    const restarted = makeEnv(bucket).env
    const again = await call(restarted, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 1, records: batch },
    })
    expect(await again.json()).toEqual({ rev: 1, accepted: 0 })
    expect([...bucket.objects.keys()].filter((key) => key.includes('/rev/'))).toHaveLength(countBefore)
  })

  it('较大备份按字节原样保存与恢复；只保留最新两份快照', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    const texts = [backupText(1), backupText(2), backupText(3), backupText(4)]
    for (const text of texts) {
      expect((await call(env, 'PUT', '/v1/backup', { token: family.deviceToken, raw: text })).status).toBe(200)
    }
    const snapshots = [...bucket.objects.keys()].filter(
      (key) => key.startsWith(`fam/${family.familyId}/backup/`) && !key.endsWith('index.json'),
    )
    expect(snapshots).toHaveLength(2)

    const latest = await call(env, 'POST', '/v1/backup/restore', { token: family.deviceToken })
    expect(await latest.text()).toBe(texts[3])
    const prev = await call(env, 'POST', '/v1/backup/restore', {
      token: family.deviceToken,
      body: { which: 'prev' },
    })
    expect(await prev.text()).toBe(texts[2])

    // 快照以内容摘要命名：重复上传同一内容不增加对象数。
    await call(env, 'PUT', '/v1/backup', { token: family.deviceToken, raw: texts[3] })
    expect(
      [...bucket.objects.keys()].filter(
        (key) => key.startsWith(`fam/${family.familyId}/backup/`) && !key.endsWith('index.json'),
      ),
    ).toHaveLength(2)
  })

  it('备份索引损坏后下一次上传可恢复，不会持续 500', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    await call(env, 'PUT', '/v1/backup', { token: family.deviceToken, raw: backupText(1) })
    bucket.objects.set(`fam/${family.familyId}/backup/index.json`, { body: 'garbage', etag: 'bad' })

    const uploaded = await call(env, 'PUT', '/v1/backup', { token: family.deviceToken, raw: backupText(2) })
    expect(uploaded.status).toBe(200)
    const restored = await call(env, 'POST', '/v1/backup/restore', { token: family.deviceToken })
    expect(restored.status).toBe(200)
    expect(await restored.text()).toBe(backupText(2))
  })

  it('索引指向的快照丢失时返回明确错误，而不是崩溃或空数据', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    await call(env, 'PUT', '/v1/backup', { token: family.deviceToken, raw: backupText(1) })
    const index = JSON.parse(bucket.objects.get(`fam/${family.familyId}/backup/index.json`)!.body) as {
      latest: { id: string }
    }
    bucket.objects.delete(`fam/${family.familyId}/backup/${index.latest.id}.json`)

    const restored = await call(env, 'POST', '/v1/backup/restore', { token: family.deviceToken })
    expect(restored.status).toBe(404)
    expect(await restored.json()).toEqual({ error: 'backup-missing' })
    const overview = await call(env, 'GET', '/v1/backup/latest', { token: family.deviceToken })
    expect(overview.status).toBe(200) // 概况仍可读，不制造控制台噪声
  })

  it('家庭隔离：A 的令牌改不了 familyId，B 读不到 A 的备份', async () => {
    const { env } = makeEnv()
    const a = await createFamily(env, 'A')
    const b = await createFamily(env, 'B')
    await call(env, 'PUT', '/v1/backup', { token: a.deviceToken, raw: backupText(1) })

    const forged = `${b.familyId}.${a.deviceToken.split('.')[1]}`
    expect((await call(env, 'GET', '/v1/family', { token: forged })).status).toBe(401)
    const restored = await call(env, 'POST', '/v1/backup/restore', { token: b.deviceToken })
    expect(restored.status).toBe(404)
    expect(await restored.json()).toEqual({ error: 'no-backup' })
  })

  it('畸形与超限请求不写入任何状态', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    const before = new Map([...bucket.objects].map(([key, item]) => [key, item.body]))

    const cases: Array<[string, string, CallOptions, number]> = [
      ['POST', '/v1/sync/push', { token: family.deviceToken, raw: 'not json' }, 400],
      ['POST', '/v1/sync/push', { token: family.deviceToken, body: { baseRev: 0, records: 'nope' } }, 400],
      ['POST', '/v1/sync/push', { token: family.deviceToken, body: { baseRev: 0, records: [record('secret', 'x')] } }, 400],
      ['PUT', '/v1/backup', { token: family.deviceToken, raw: 'not json' }, 400],
      ['PUT', '/v1/backup', { token: family.deviceToken, body: { version: '2' } }, 400],
      ['POST', '/v1/family/revoke', { token: family.deviceToken, raw: 'x'.repeat(9 * 1024) }, 413],
    ]
    for (const [method, path, options, status] of cases) {
      const response = await call(env, method, path, options)
      expect(response.status, `${method} ${path}`).toBe(status)
    }
    expect([...bucket.objects].map(([key, item]) => [key, item.body])).toEqual([...before])
  })

  it('R2 限速返回 503 + Retry-After；head 不被破坏，退避后可重试', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    const headKey = `fam/${family.familyId}/head.json`
    const originalHead = bucket.objects.get(headKey)!.body
    bucket.onBeforePut = (key) => {
      if (key === headKey) throw new Error('put: rate limited (10058)')
    }
    const limited = await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 0, records: [record('event', 'op-1', { ts: 1 })] },
    })
    bucket.onBeforePut = null
    expect(limited.status).toBe(503)
    expect(limited.headers.get('Retry-After')).toBe('2')
    expect(bucket.objects.get(headKey)!.body).toBe(originalHead)

    const retry = await call(env, 'POST', '/v1/sync/push', {
      token: family.deviceToken,
      body: { baseRev: 0, records: [record('event', 'op-1', { ts: 1 })] },
    })
    expect(await retry.json()).toEqual({ rev: 1, accepted: 1 })
  })

  it('跨分页边界删除：1200 个对象一次清干净，不残留', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    for (let i = 0; i < 1200; i += 1) {
      bucket.objects.set(`fam/${family.familyId}/rev/${String(i).padStart(12, '0')}.json`, {
        body: '{}',
        etag: `seed-${i}`,
      })
    }
    const response = await call(env, 'DELETE', '/v1/family/data', {
      token: family.deviceToken,
      body: { confirm: family.familyId },
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ remaining: false })
    expect([...bucket.objects.keys()].filter((key) => key.startsWith(`fam/${family.familyId}/`))).toHaveLength(0)
  })

  it('重启后一次性绑定码与已撤销令牌仍然生效', async () => {
    const { bucket, env } = makeEnv()
    const family = await createFamily(env)
    const bound = await call(env, 'POST', '/v1/family/bind', {
      body: { bindCode: family.bindCode, deviceName: '手机' },
    })
    const second = (await bound.json()) as { deviceId: string; deviceToken: string }
    expect(
      (await call(env, 'POST', '/v1/family/revoke', {
        token: family.deviceToken,
        body: { deviceId: second.deviceId },
      })).status,
    ).toBe(200)

    const restarted = makeEnv(bucket).env
    expect((await call(restarted, 'GET', '/v1/family', { token: second.deviceToken })).status).toBe(401)
    expect(
      (await call(restarted, 'POST', '/v1/family/bind', { body: { bindCode: family.bindCode } })).status,
    ).toBe(410)
    expect((await call(restarted, 'GET', '/v1/family', { token: family.deviceToken })).status).toBe(200)
  })
})
