/**
 * 端到端：真实客户端服务 ↔ 真实 Worker 入口 ↔ 内存假 R2（D-207 / spec 08 §8）。
 *
 * 覆盖 AC-Y01（重复同步只处理一次）、AC-Y02（并集不丢）、AC-Y03（两设备收敛 + 412 重传）、
 * AC-Y05（绑定码一次性 / 撤销后停止同步 / 本地保留）、AC-Y06（自动备份与恢复）、
 * AC-Y07（删除云端数据二次确认）、AC-Y08（secrets 不出本机）。
 */
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { canonicalJson } from '@/core/sync-merge'
import { closeDatabase, deleteDatabase, get, getAll, openDatabase, put } from '@/platform/idb'
import { submitFirstAnswer } from '@/services/learning/answer'
import { completeSession } from '@/services/learning/session'
import { settleSession } from '@/services/pet/settle'
import { exportBackup, serializeBackup } from '@/services/backup'
import { fetchCloudBackupIndex, restoreCloudBackup } from '@/services/sync/cloud-backup'
import { getCloudStatus, syncWithCloud } from '@/services/sync/cloud'
import {
  bindFamily,
  clearSyncBinding,
  createFamily,
  deleteCloudData,
  fetchFamilyInfo,
  getSyncBinding,
  regenerateBindCode,
  revokeDevice,
  saveSyncBinding,
} from '@/services/sync/family'
import { createHttpTransport } from '@/services/sync/http-transport'
import { SyncRevisionConflictError } from '@/services/sync/transport'
import { FakeR2 } from './fake-r2'
import worker from './index'
import type { WorkerEnv } from './store'

type Rec = Record<string, unknown>

const PACK_ID = 'ket-core'
const EID = 'e_aaaaaaaa'
const CARD_KEY = `w:${PACK_ID}:${EID}`
const BASE = 'https://sync.test'

const opened: Array<{ db: IDBDatabase; name: string }> = []

async function openDevice(label: string): Promise<IDBDatabase> {
  const name = `ket2-cloud-${label}-${Date.now()}-${Math.random()}`
  const db = await openDatabase(name)
  opened.push({ db, name })
  return db
}

async function seedPack(db: IDBDatabase): Promise<void> {
  await put(db, 'packs', {
    packId: PACK_ID,
    version: '2026.12.7.1',
    status: 'installed',
    poolRef: { ver: '2026.12.7.1', sha256: 'a'.repeat(64) },
    parts: [{ partId: 'p1', name: 'Part 1', order: 1 }],
    words: [{ eid: EID, order: 1, partId: 'p1' }],
  })
  await put(db, 'entries', { eid: EID, w: 'apple', zh: '苹果', senses: [{ sid: 's1' }] })
}

async function learnOneWord(db: IDBDatabase, deviceId: string, opId: string, correct: boolean, now: number) {
  await submitFirstAnswer(db, { packId: PACK_ID, eid: EID, correct, opId, deviceId, now })
  await completeSession(db, {
    packId: PACK_ID,
    partId: 'p1',
    kind: 'new',
    summary: { completed: 1, correct: correct ? 1 : 0, accuracy: correct ? 1 : 0, skipped: 0, durationMs: 5000, weakWords: [] },
    opId: `${opId}-session`,
    deviceId,
    now: now + 100,
  })
  await settleSession(db, {
    kind: 'new',
    summary: { completed: 1, accuracy: correct ? 1 : 0 },
    opId: `${opId}-settle`,
    deviceId,
    now: now + 200,
  })
}

afterEach(async () => {
  for (const { db, name } of opened.splice(0)) {
    closeDatabase(db)
    await deleteDatabase(name)
  }
})

// Worker 每个请求都会打一行结构化日志（方法/路径/状态/耗时）；测试里静音。
beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

function makeCloud() {
  const bucket = new FakeR2()
  const env: WorkerEnv = { BACKUP_BUCKET: bucket, PACKS_BUCKET: bucket }
  const fetchShim: typeof globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    return worker.fetch(new Request(url, init), env)
  }
  const api = { baseUrl: BASE, fetch: fetchShim }
  return { bucket, api, fetchShim }
}

describe('client ↔ ket2-cloud Worker (D-207)', () => {
  it('syncs two devices through the real Worker and converges on the same card (AC-Y01/02/03/08)', async () => {
    const { bucket, api } = makeCloud()

    // 设备 A：建家庭空间并学习一个词
    const a = await openDevice('a')
    await seedPack(a)
    await put(a, 'secrets', { k: 'ise', apisecret: 'SECRET' })
    await put(a, 'meta', { k: 'device', deviceId: 'dev-a' })
    await learnOneWord(a, 'dev-a', 'op_a1', true, 1000)

    const family = await createFamily('平板', api)
    await saveSyncBinding(a, {
      familyId: family.familyId,
      deviceId: family.deviceId,
      deviceToken: family.deviceToken,
      deviceName: '平板',
      boundAt: 2000,
    })

    const first = await syncWithCloud(a, { ...api, now: 3000 })
    expect(first).toMatchObject({ bound: true, ok: true, authFailed: false })
    expect(first.pushed).toBeGreaterThan(0)
    expect(first.backup?.uploaded).toBe(true)

    // secrets / deviceId 从不出本机
    const stored = [...bucket.objects.values()].map((item) => item.body).join('\n')
    expect(stored).not.toContain('SECRET')
    expect(stored).not.toContain('"k":"device"')
    expect(stored).not.toContain(family.deviceToken.split('.')[1])

    // 重复同步：不产生新分片
    const revisionObjects = [...bucket.objects.keys()].filter((key) => key.includes('/rev/')).length
    const again = await syncWithCloud(a, { ...api, now: 4000 })
    expect(again).toMatchObject({ ok: true, pushed: 0 })
    expect(again.backup?.skipped).toBe(true)
    expect([...bucket.objects.keys()].filter((key) => key.includes('/rev/'))).toHaveLength(revisionObjects)

    // 设备 B：绑定码一次性，绑定后拉取到 A 的记录
    const b = await openDevice('b')
    await seedPack(b)
    const joined = await bindFamily(family.bindCode, '手机', api)
    await saveSyncBinding(b, {
      familyId: joined.familyId,
      deviceId: joined.deviceId,
      deviceToken: joined.deviceToken,
      deviceName: '手机',
      boundAt: 4100,
    })
    await expect(bindFamily(family.bindCode, '第三台', api)).rejects.toThrow(/410/)

    const pulled = await syncWithCloud(b, { ...api, now: 5000 })
    expect(pulled).toMatchObject({ ok: true })
    expect(pulled.pulled).toBeGreaterThan(0)
    expect(await getAll(b, 'reviews')).toHaveLength(1)
    expect((await get<Rec>(b, 'cards', CARD_KEY))?.reps).toBe(1)
    expect(await get<Rec>(b, 'pet', 'state')).toMatchObject({ energy: 12, totalStars: 3 })
    // 设置不自动合并；已装包只报告不安装
    expect(await getAll(b, 'settings')).toEqual([])

    // B 复习同一个词（不同 opId）：两台设备按 (ts, opId) 重放后收敛
    await learnOneWord(b, 'dev-b', 'op_b1', false, 6000)
    expect((await syncWithCloud(b, { ...api, now: 7000 })).ok).toBe(true)
    expect((await syncWithCloud(a, { ...api, now: 8000 })).ok).toBe(true)

    const cardA = (await get<Rec>(a, 'cards', CARD_KEY))!
    const cardB = (await get<Rec>(b, 'cards', CARD_KEY))!
    expect(cardA.reps).toBe(2)
    expect(canonicalJson(cardA)).toBe(canonicalJson(cardB))
    expect((await getAll<Rec>(a, 'reviews')).map((row) => row.opId).sort()).toEqual(['op_a1', 'op_b1'])
    expect((await getAll<Rec>(b, 'reviews')).map((row) => row.opId).sort()).toEqual(['op_a1', 'op_b1'])

    const info = await fetchFamilyInfo(family.deviceToken, api)
    expect(info.devices.map((device) => device.name).sort()).toEqual(['平板', '手机'])
    expect(info.devices.filter((device) => device.current)).toHaveLength(1)
  })

  it('answers 412 for a stale baseRev so the engine can pull and re-push', async () => {
    const { api } = makeCloud()
    const a = await openDevice('a')
    await seedPack(a)
    await learnOneWord(a, 'dev-a', 'op_a1', true, 1000)
    const family = await createFamily('平板', api)
    const transport = createHttpTransport({ ...api, token: family.deviceToken })
    await transport.push({ baseRev: 0, records: [{ kind: 'event', id: 'op-1', data: { module: 'words', ts: 1 } }] })
    await expect(
      transport.push({ baseRev: 0, records: [{ kind: 'event', id: 'op-2', data: { module: 'words', ts: 2 } }] }),
    ).rejects.toBeInstanceOf(SyncRevisionConflictError)
    // 拉取游标推进后再推就成功
    const pulled = await transport.pull({ since: 0 })
    expect(pulled.rev).toBe(1)
    await expect(
      transport.push({ baseRev: pulled.rev, records: [{ kind: 'event', id: 'op-2', data: { module: 'words', ts: 2 } }] }),
    ).resolves.toEqual({ rev: 2, accepted: 1 })
  })

  it('stops syncing after revoke, keeps local data, and deletes cloud data only with confirmation (AC-Y05/07)', async () => {
    const { bucket, api } = makeCloud()
    const a = await openDevice('a')
    await seedPack(a)
    await learnOneWord(a, 'dev-a', 'op_a1', true, 1000)
    const family = await createFamily('平板', api)
    await saveSyncBinding(a, {
      familyId: family.familyId,
      deviceId: family.deviceId,
      deviceToken: family.deviceToken,
      deviceName: '平板',
      boundAt: 2000,
    })
    await syncWithCloud(a, { ...api, now: 3000 })

    const b = await openDevice('b')
    await seedPack(b)
    const joined = await bindFamily(family.bindCode, '手机', api)
    await saveSyncBinding(b, {
      familyId: joined.familyId,
      deviceId: joined.deviceId,
      deviceToken: joined.deviceToken,
      deviceName: '手机',
      boundAt: 3100,
    })
    expect((await syncWithCloud(b, { ...api, now: 4000 })).ok).toBe(true)

    await revokeDevice(family.deviceToken, joined.deviceId, api)
    const revoked = await syncWithCloud(b, { ...api, now: 5000 })
    expect(revoked).toMatchObject({ ok: false, authFailed: true })
    // 本地数据保留
    expect(await getAll(b, 'reviews')).toHaveLength(1)
    // 另一台设备不受影响
    expect((await syncWithCloud(a, { ...api, now: 5100 })).ok).toBe(true)

    await expect(deleteCloudData(family.deviceToken, 'wrong', api)).rejects.toThrow(/400/)
    expect([...bucket.objects.keys()].some((key) => key.startsWith(`fam/${family.familyId}/`))).toBe(true)

    const removed = await deleteCloudData(family.deviceToken, family.familyId, api)
    expect(removed).toMatchObject({ remaining: false })
    expect([...bucket.objects.keys()].some((key) => key.startsWith(`fam/${family.familyId}/`))).toBe(false)
    expect((await syncWithCloud(a, { ...api, now: 6000 })).authFailed).toBe(true)
    // 本机数据仍在；用户自行退出绑定
    expect(await getAll(a, 'reviews')).toHaveLength(1)
    await clearSyncBinding(a)
    expect(await getSyncBinding(a)).toBeNull()
    expect(await getCloudStatus(a)).toMatchObject({ bound: false })
  })

  it('keeps the latest two cloud backups and restores one onto a fresh device (AC-Y06)', async () => {
    const { api } = makeCloud()
    const a = await openDevice('a')
    await seedPack(a)
    await learnOneWord(a, 'dev-a', 'op_a1', true, 1000)
    const family = await createFamily('平板', api)
    await saveSyncBinding(a, {
      familyId: family.familyId,
      deviceId: family.deviceId,
      deviceToken: family.deviceToken,
      deviceName: '平板',
      boundAt: 2000,
    })
    await syncWithCloud(a, { ...api, now: 3000 })
    const first = await fetchCloudBackupIndex(family.deviceToken, api)
    expect(first?.prev).toBeNull()

    await learnOneWord(a, 'dev-a', 'op_a2', false, 4000)
    await syncWithCloud(a, { ...api, now: 5000 })
    const second = await fetchCloudBackupIndex(family.deviceToken, api)
    expect(second?.prev?.id).toBe(first?.latest.id)

    // 云端备份与本地导出同源：不含 secrets
    const exported = serializeBackup(await exportBackup(a, 5000))
    expect(exported).not.toContain(family.deviceToken)

    const c = await openDevice('c')
    const code = await regenerateBindCode(family.deviceToken, api)
    const joined = await bindFamily(code.bindCode ?? '', '新平板', api)
    await saveSyncBinding(c, {
      familyId: joined.familyId,
      deviceId: joined.deviceId,
      deviceToken: joined.deviceToken,
      deviceName: '新平板',
      boundAt: 5100,
    })
    const restored = await restoreCloudBackup(c, joined.deviceToken, 'latest', { ...api, now: 6000 })
    expect(restored.result.reviews).toBeGreaterThan(0)
    expect(await getAll(c, 'reviews')).toHaveLength(2)
    const previous = await restoreCloudBackup(c, joined.deviceToken, 'prev', { ...api, now: 6100, mode: 'replace' })
    expect(previous.result.reviews).toBeGreaterThan(0)
    expect(await getAll(c, 'reviews')).toHaveLength(1)
  })
})
