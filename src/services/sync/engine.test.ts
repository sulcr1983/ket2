import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { canonicalJson, type SyncRecord } from '@/core/sync-merge'
import { submitFirstAnswer } from '@/services/learning/answer'
import { completeSession } from '@/services/learning/session'
import { settleSession } from '@/services/pet/settle'
import { closeDatabase, deleteDatabase, get, getAll, openDatabase, put } from '@/platform/idb'
import { syncOnce } from './engine'
import { acquireSyncLock, getSyncReport, listQueue } from './queue'
import { SyncRevisionConflictError, type SyncTransport } from './transport'

type Rec = Record<string, unknown>

const PACK_ID = 'ket-core'
const EID = 'e_aaaaaaaa'
const CARD_KEY = `w:${PACK_ID}:${EID}`

/** 内存「云端」：只按 `(kind, id, canonical(data))` 去重追加并分配 seq，不合并、不算 FSRS。 */
class MemoryCloud {
  entries: Array<{ seq: number; record: SyncRecord }> = []
  rev = 0
  private seen = new Set<string>()

  push(records: readonly SyncRecord[]): number {
    for (const record of records) {
      const key = `${record.kind}:${record.id}:${canonicalJson(record.data)}`
      if (this.seen.has(key)) continue
      this.seen.add(key)
      this.rev += 1
      this.entries.push({ seq: this.rev, record })
    }
    return this.rev
  }

  pull(since: number): SyncRecord[] {
    return this.entries.filter((entry) => entry.seq > since).map((entry) => entry.record)
  }
}

interface TransportOptions {
  /** 剩余要失败的推送次数（模拟断网）。 */
  failPush?: number
  reversePull?: boolean
  /** 记录每次推送携带的 baseRev（断言用）。 */
  baseRevs?: number[]
}

function createTransport(cloud: MemoryCloud, options: TransportOptions = {}): SyncTransport {
  return {
    async pull({ since }) {
      const records = cloud.pull(since)
      return { rev: cloud.rev, records: options.reversePull ? [...records].reverse() : records }
    },
    async push({ baseRev, records }) {
      options.baseRevs?.push(baseRev)
      if (options.failPush && options.failPush > 0) {
        options.failPush -= 1
        throw new Error('network down')
      }
      // 条件写语义：baseRev 落后于当前 revision 即冲突（对应 R2 412）。
      if (baseRev < cloud.rev) throw new SyncRevisionConflictError()
      return { rev: cloud.push(records), accepted: records.length }
    },
  }
}

const opened: Array<{ db: IDBDatabase; name: string }> = []

async function openDevice(label: string): Promise<IDBDatabase> {
  const name = `ket2-sync-${label}-${Date.now()}-${Math.random()}`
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

async function learnOneWord(db: IDBDatabase, deviceId: string, opId: string, correct: boolean, now: number): Promise<void> {
  await submitFirstAnswer(db, { packId: PACK_ID, eid: EID, correct, opId, deviceId, now })
}

afterEach(async () => {
  for (const { db, name } of opened.splice(0)) {
    closeDatabase(db)
    await deleteDatabase(name)
  }
})

describe('sync engine', () => {
  it('pushes local records and applies them on a second device without secrets', async () => {
    const cloud = new MemoryCloud()
    const a = await openDevice('a')
    await seedPack(a)
    await put(a, 'settings', { k: 'learning', wordPerDay: 15 })
    await put(a, 'secrets', { k: 'ise', apisecret: 'SECRET' })
    await put(a, 'meta', { k: 'device', deviceId: 'dev-a' })
    await put(a, 'backups', { k: 'preImport', createdAt: 1, document: { cards: [] } })
    await learnOneWord(a, 'dev-a', 'op_a1', true, 1000)
    await completeSession(a, {
      packId: PACK_ID,
      partId: 'p1',
      kind: 'new',
      summary: { completed: 1, correct: 1, accuracy: 1, skipped: 0, durationMs: 5000, weakWords: [] },
      opId: 'op_a2',
      deviceId: 'dev-a',
      now: 1100,
    })
    await settleSession(a, {
      kind: 'new',
      summary: { completed: 1, accuracy: 1 },
      opId: 'op_a3',
      deviceId: 'dev-a',
      now: 1200,
    })
    await put(a, 'readingProgress', {
      key: 'ket-passages-2026:p1',
      packId: 'ket-passages-2026',
      passageId: 'p1',
      sentenceIndex: 3,
      updatedAt: 1300,
    })
    await put(a, 'quizSessions', { sessionId: 'qz_1', packId: 'ket-quiz', status: 'submitted', updatedAt: 1400 })
    await put(a, 'quizResults', { sessionId: 'qz_1', score: 5, submittedAt: 1400 })
    await put(a, 'speakingSessions', { sessionId: 'sp_1', packId: 'ket-speaking', status: 'completed', updatedAt: 1500 })
    await put(a, 'speakingResults', { sessionId: 'sp_1', score: 80, completedAt: 1500 })

    const first = await syncOnce(a, createTransport(cloud), { now: 2000 })
    expect(first.ok).toBe(true)
    expect(first.pushed).toBeGreaterThan(0)
    expect(first.pending).toBe(0)

    // 白名单外的东西从不进云端（reviews/events 自带 deviceId 属契约内字段）。
    const serialized = JSON.stringify(cloud.entries)
    expect(serialized).not.toContain('SECRET')
    expect(serialized).not.toContain('preImport')
    expect(cloud.entries.some((entry) => entry.record.id === 'device')).toBe(false)
    expect(cloud.entries.some((entry) => entry.record.kind === 'setting' && entry.record.id === 'ise')).toBe(false)

    const b = await openDevice('b')
    const second = await syncOnce(b, createTransport(cloud), { now: 2100 })
    expect(second.ok).toBe(true)
    expect(second.pulled).toBeGreaterThan(0)

    expect(await getAll(b, 'reviews')).toHaveLength(1)
    expect(await getAll(b, 'events')).toHaveLength(2)
    const card = (await get<Rec>(b, 'cards', CARD_KEY))!
    expect(card.reps).toBe(1)
    expect(await get<Rec>(b, 'pet', 'state')).toMatchObject({ energy: 12, totalStars: 3 })
    expect(await get<Rec>(b, 'meta', `partProgress:${PACK_ID}`)).toMatchObject({ packId: PACK_ID })
    expect(await getAll(b, 'meta')).toHaveLength(2) // wordDay + partProgress，不含 device
    expect(await get<Rec>(b, 'readingProgress', 'ket-passages-2026:p1')).toMatchObject({ sentenceIndex: 3 })
    expect(await get<Rec>(b, 'quizSessions', 'qz_1')).toMatchObject({ status: 'submitted' })
    expect(await get<Rec>(b, 'quizResults', 'qz_1')).toMatchObject({ score: 5 })
    expect(await get<Rec>(b, 'speakingSessions', 'sp_1')).toMatchObject({ status: 'completed' })
    expect(await get<Rec>(b, 'speakingResults', 'sp_1')).toMatchObject({ score: 80 })

    // 设置不自动合并；已装包只报告不自动安装。
    expect(await getAll(b, 'settings')).toEqual([])
    expect(await getAll(b, 'packs')).toEqual([])
    const report = await getSyncReport(b)
    expect(report.conflicts.map((item) => `${item.kind}:${item.reason}`).sort()).toEqual([
      'pack:pack-missing',
      'setting:setting-diff',
    ])
  })

  it('is idempotent when the same device syncs again', async () => {
    const cloud = new MemoryCloud()
    const a = await openDevice('a')
    await seedPack(a)
    await learnOneWord(a, 'dev-a', 'op_a1', true, 1000)

    await syncOnce(a, createTransport(cloud), { now: 2000 })
    const entriesAfterFirst = cloud.entries.length
    const cardAfterFirst = (await get<Rec>(a, 'cards', CARD_KEY))!

    const again = await syncOnce(a, createTransport(cloud), { now: 3000 })
    expect(again.ok).toBe(true)
    expect(again.pushed).toBe(0)
    expect(cloud.entries).toHaveLength(entriesAfterFirst)
    expect((await get<Rec>(a, 'cards', CARD_KEY))!).toEqual(cardAfterFirst)
  })

  it('converges when two devices review the same card (D-009)', async () => {
    const cloud = new MemoryCloud()
    const a = await openDevice('a')
    const b = await openDevice('b')
    await seedPack(a)
    await seedPack(b)

    await learnOneWord(a, 'dev-a', 'op_a1', true, 1000)
    await learnOneWord(b, 'dev-b', 'op_b1', false, 2000)

    expect((await syncOnce(a, createTransport(cloud), { now: 3000 })).ok).toBe(true)
    const conflicted = await syncOnce(b, createTransport(cloud), { now: 3100 })
    expect(conflicted.ok).toBe(true)
    expect((await syncOnce(a, createTransport(cloud), { now: 3200 })).ok).toBe(true)

    const reviewsA = await getAll<Rec>(a, 'reviews')
    const reviewsB = await getAll<Rec>(b, 'reviews')
    expect(reviewsA.map((review) => review.opId).sort()).toEqual(['op_a1', 'op_b1'])
    expect(reviewsB.map((review) => review.opId).sort()).toEqual(['op_a1', 'op_b1'])

    const cardA = (await get<Rec>(a, 'cards', CARD_KEY))!
    const cardB = (await get<Rec>(b, 'cards', CARD_KEY))!
    expect(cardA.reps).toBe(2)
    expect(canonicalJson(cardA)).toBe(canonicalJson(cardB))
    expect((await getSyncReport(a)).conflicts).toEqual([])
    expect((await getSyncReport(b)).conflicts).toEqual([])
  })

  it('converges when records arrive out of order', async () => {
    const cloud = new MemoryCloud()
    const a = await openDevice('a')
    await seedPack(a)
    await learnOneWord(a, 'dev-a', 'op_a1', true, 1000)
    await learnOneWord(a, 'dev-a', 'op_a2', false, 2000)
    await syncOnce(a, createTransport(cloud), { now: 3000 })

    const b = await openDevice('b')
    const result = await syncOnce(b, createTransport(cloud, { reversePull: true }), { now: 3100 })
    expect(result.ok).toBe(true)

    const cardB = (await get<Rec>(b, 'cards', CARD_KEY))!
    const cardA = (await get<Rec>(a, 'cards', CARD_KEY))!
    expect(cardB.reps).toBe(2)
    expect(canonicalJson(cardB)).toBe(canonicalJson(cardA))
  })

  it('keeps failed pushes queued and retries after backoff without blocking', async () => {
    const cloud = new MemoryCloud()
    const a = await openDevice('a')
    await seedPack(a)
    await learnOneWord(a, 'dev-a', 'op_a1', true, 1000)

    const transport = createTransport(cloud, { failPush: 1 })
    const failed = await syncOnce(a, transport, { now: 2000 })
    expect(failed.ok).toBe(false)
    expect(failed.error).toBe('network down')
    expect(failed.pending).toBeGreaterThan(0)
    expect(cloud.entries).toHaveLength(0)
    expect((await listQueue(a)).every((item) => item.attempts === 1)).toBe(true)

    // 退避窗口内不再尝试；学习数据原样保留。
    expect((await syncOnce(a, transport, { now: 2000 + 30_000 })).pending).toBeGreaterThan(0)
    expect(await getAll(a, 'reviews')).toHaveLength(1)

    const retried = await syncOnce(a, createTransport(cloud), { now: 2000 + 120_000 })
    expect(retried.ok).toBe(true)
    expect(retried.pushed).toBeGreaterThan(0)
    expect(retried.pending).toBe(0)
    expect(cloud.entries.length).toBeGreaterThan(0)
  })

  it('does nothing while another tab holds the lease', async () => {
    const cloud = new MemoryCloud()
    const a = await openDevice('a')
    await seedPack(a)
    await learnOneWord(a, 'dev-a', 'op_a1', true, 1000)
    expect(await acquireSyncLock(a, 'other-tab', 2000)).toBe(true)

    const result = await syncOnce(a, createTransport(cloud), { now: 2000 })
    expect(result.ok).toBe(false)
    expect(result.skipped).toBe('locked')
    expect(cloud.entries).toHaveLength(0)
  })

  it('never syncs draft or in-progress sessions', async () => {    const cloud = new MemoryCloud()
    const a = await openDevice('a')
    await put(a, 'quizSessions', { sessionId: 'qz_draft', packId: 'ket-quiz', status: 'draft', updatedAt: 10 })
    await put(a, 'speakingSessions', { sessionId: 'sp_active', packId: 'ket-speaking', status: 'active', updatedAt: 20 })

    expect((await syncOnce(a, createTransport(cloud), { now: 100 })).ok).toBe(true)
    expect(cloud.entries).toHaveLength(0)

    const b = await openDevice('b')
    await syncOnce(b, createTransport(cloud), { now: 110 })
    expect(await getAll(b, 'quizSessions')).toEqual([])
    expect(await getAll(b, 'speakingSessions')).toEqual([])
  })

  it('pulls before pushing when asked, so a fresh device does not hit a revision conflict', async () => {
    const cloud = new MemoryCloud()
    const a = await openDevice('a')
    await seedPack(a)
    await learnOneWord(a, 'dev-a', 'op_a1', true, 1000)
    expect((await syncOnce(a, createTransport(cloud), { now: 2000 })).ok).toBe(true)
    const revBefore = cloud.rev

    const b = await openDevice('b')
    await seedPack(b)
    const baseRevs: number[] = []
    const result = await syncOnce(b, createTransport(cloud, { baseRevs }), { now: 2100, pullFirst: true })
    expect(result.ok).toBe(true)
    // 第一次推送就已经带着服务端最新 revision（先拉后推），不会先撞 412 再重试
    expect(baseRevs[0]).toBe(revBefore)
    expect(await getAll(b, 'reviews')).toHaveLength(1)
  })
})
