import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase, put, txDone } from '@/platform/idb'
import {
  ackPushed,
  acquireSyncLock,
  appendSyncConflicts,
  backoffMs,
  buildPushBatch,
  clearSyncConflicts,
  collectDirty,
  dueQueueItems,
  getSyncReport,
  listQueue,
  markQueueFailed,
  releaseSyncLock,
} from './queue'

let name: string
let db: IDBDatabase

const NOW = 1_700_000_000_000

async function seed(): Promise<void> {
  await Promise.all([
    put(db, 'packs', { packId: 'ket-core', version: '2026.12.7.1', status: 'installed', words: [] }),
    put(db, 'packs', { packId: 'ket-old', version: '1', status: 'available' }),
    put(db, 'cards', { key: 'w:ket-core:e_aaaaaaaa', packId: 'ket-core', eid: 'e_aaaaaaaa', updatedAt: 100, seen: 1 }),
    put(db, 'reviews', {
      opId: 'op_review_1',
      cardKey: 'w:ket-core:e_aaaaaaaa',
      ts: 90,
      module: 'words',
      rating: 'good',
    }),
    put(db, 'events', { opId: 'op_event_1', ts: 95, module: 'words', type: 'skip' }),
    put(db, 'settings', { k: 'learning', wordPerDay: 15 }),
    put(db, 'pet', { k: 'state', energy: 12, dayStreak: 1, lastSettledAt: 95 }),
    put(db, 'meta', { k: 'wordDay:ket-core:2026-12-15', learned: 3, updatedAt: 90 }),
    put(db, 'meta', { k: 'partProgress:ket-core', packId: 'ket-core', parts: { p1: { lastAt: 90 } }, updatedAt: 90 }),
    put(db, 'meta', { k: 'device', deviceId: 'dev-secret' }),
    put(db, 'meta', { k: 'drillSession', words: ['e_aaaaaaaa'] }),
    put(db, 'secrets', { k: 'ise', apisecret: 'SECRET' }),
    put(db, 'backups', { k: 'preImport', createdAt: 1, document: {} }),
    put(db, 'readingProgress', {
      key: 'ket-passages-2026:p1',
      packId: 'ket-passages-2026',
      passageId: 'p1',
      sentenceIndex: 2,
      updatedAt: 80,
    }),
    put(db, 'quizSessions', { sessionId: 'qz_draft', packId: 'ket-quiz', status: 'draft', updatedAt: 70 }),
    put(db, 'quizSessions', { sessionId: 'qz_done', packId: 'ket-quiz', status: 'submitted', updatedAt: 75 }),
    put(db, 'quizResults', { sessionId: 'qz_done', score: 5, submittedAt: 75 }),
    put(db, 'speakingSessions', { sessionId: 'sp_active', packId: 'ket-speaking', status: 'active', updatedAt: 60 }),
    put(db, 'speakingSessions', { sessionId: 'sp_done', packId: 'ket-speaking', status: 'completed', updatedAt: 65 }),
    put(db, 'speakingResults', { sessionId: 'sp_done', score: 80, completedAt: 65 }),
  ])
}

async function queuedKeys(): Promise<string[]> {
  return (await listQueue(db)).map((item) => item.k).sort()
}

beforeEach(async () => {
  name = `ket2-sync-queue-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await seed()
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('sync queue', () => {
  it('collects every whitelisted kind and never secrets, device, backups or drafts', async () => {
    const result = await collectDirty(db, NOW)
    expect(result.queued).toBeGreaterThan(0)
    expect(result.fullScan).toEqual([])

    const keys = await queuedKeys()
    expect(keys).toEqual(
      [
        'q:card:w:ket-core:e_aaaaaaaa',
        'q:event:op_event_1',
        'q:pack:ket-core',
        'q:partProgress:partProgress:ket-core',
        'q:pet:state',
        'q:quizResult:qz_done',
        'q:quizSession:qz_done',
        'q:readingProgress:ket-passages-2026:p1',
        'q:review:op_review_1',
        'q:setting:learning',
        'q:speakingResult:sp_done',
        'q:speakingSession:sp_done',
        'q:wordDay:wordDay:ket-core:2026-12-15',
      ].sort(),
    )
    expect(keys.some((key) => key.includes('draft') || key.includes('active'))).toBe(false)
    expect(keys.some((key) => key.includes('ise') || key.includes('device') || key.includes('preImport'))).toBe(false)

    // 已入队的引用不重复写；无变化时不再入队。
    expect((await collectDirty(db, NOW + 1)).queued).toBe(0)
  })

  it('acks a pushed batch: queue empties, cursors and fingerprints advance', async () => {
    await collectDirty(db, NOW)
    const items = await dueQueueItems(db, NOW, 500)
    const batch = await buildPushBatch(db, items)
    expect(batch.records.map((record) => `${record.kind}:${record.id}`)).toContain('review:op_review_1')
    expect(batch.records.find((record) => record.kind === 'pack')?.data).toEqual({
      packId: 'ket-core',
      version: '2026.12.7.1',
      status: 'installed',
    })

    const state = await ackPushed(db, batch, NOW)
    expect(await listQueue(db)).toEqual([])
    expect(state.cursors).toEqual({
      reviews: { ts: 90, opId: 'op_review_1' },
      events: { ts: 95, opId: 'op_event_1' },
      cards: { updatedAt: 100, key: 'w:ket-core:e_aaaaaaaa' },
    })
    expect(state.ackedCounts).toEqual({ reviews: 1, events: 1, cards: 1 })
    expect(state.ackedFingerprints['setting:learning']).toMatch(/^[0-9a-f]{32}$/)

    // 推送后无变化：不再入队。
    expect((await collectDirty(db, NOW + 10)).queued).toBe(0)
  })

  it('re-enqueues only what changed after the checkpoint', async () => {
    await collectDirty(db, NOW)
    await ackPushed(db, await buildPushBatch(db, await dueQueueItems(db, NOW, 500)), NOW)

    await put(db, 'reviews', { opId: 'op_review_2', cardKey: 'w:ket-core:e_aaaaaaaa', ts: 200, module: 'words' })
    await put(db, 'cards', { key: 'w:ket-core:e_aaaaaaaa', packId: 'ket-core', updatedAt: 210, seen: 2 })
    await put(db, 'settings', { k: 'learning', wordPerDay: 30 })

    const result = await collectDirty(db, NOW + 20)
    expect(result.fullScan).toEqual([])
    expect(await queuedKeys()).toEqual([
      'q:card:w:ket-core:e_aaaaaaaa',
      'q:review:op_review_2',
      'q:setting:learning',
    ])
  })

  it('falls back to a full scan when a record lands behind the cursor (clock rollback)', async () => {
    await collectDirty(db, NOW)
    await ackPushed(db, await buildPushBatch(db, await dueQueueItems(db, NOW, 500)), NOW)

    await put(db, 'reviews', { opId: 'op_review_old', cardKey: 'w:ket-core:e_aaaaaaaa', ts: 10, module: 'words' })

    const result = await collectDirty(db, NOW + 30)
    expect(result.fullScan).toContain('reviews')
    // 整店回退会把已确认过的记录一并重新入队（服务端按 canonical 去重，不会重复写日志）。
    expect(await queuedKeys()).toEqual(['q:review:op_review_1', 'q:review:op_review_old'])
  })

  it('keeps failed items with exponential backoff', async () => {
    await collectDirty(db, NOW)
    const items = await dueQueueItems(db, NOW, 500)
    await markQueueFailed(db, items, NOW)

    const failed = await listQueue(db)
    expect(failed).toHaveLength(items.length)
    expect(failed.every((item) => item.attempts === 1)).toBe(true)
    expect(await dueQueueItems(db, NOW + 30_000, 500)).toEqual([])
    expect((await dueQueueItems(db, NOW + backoffMs(1), 500)).length).toBe(items.length)

    await markQueueFailed(db, failed, NOW)
    expect((await listQueue(db)).every((item) => item.attempts === 2)).toBe(true)
  })

  it('holds a single-writer lease until released or expired', async () => {
    expect(await acquireSyncLock(db, 'tab-a', NOW)).toBe(true)
    expect(await acquireSyncLock(db, 'tab-b', NOW)).toBe(false)
    expect(await acquireSyncLock(db, 'tab-a', NOW)).toBe(true)
    await releaseSyncLock(db, 'tab-a')
    expect(await acquireSyncLock(db, 'tab-b', NOW)).toBe(true)

    // 租约过期后可被别的标签页接手。
    expect(await acquireSyncLock(db, 'tab-c', NOW + 120_000)).toBe(true)
  })

  it('dedupes and caps the conflict report', async () => {
    await appendSyncConflicts(db, [{ kind: 'card', id: 'k1', reason: 'fsrs-version-mismatch' }], NOW)
    await appendSyncConflicts(db, [{ kind: 'card', id: 'k1', reason: 'fsrs-version-mismatch' }], NOW + 1)
    let report = await getSyncReport(db)
    expect(report.conflicts).toHaveLength(1)
    expect(report.conflicts[0]?.at).toBe(NOW + 1)

    const many = Array.from({ length: 260 }, (_, index) => ({
      kind: 'card' as const,
      id: `k${index}`,
      reason: 'fsrs-version-mismatch' as const,
    }))
    report = await appendSyncConflicts(db, many, NOW + 2)
    expect(report.conflicts).toHaveLength(200)

    await clearSyncConflicts(db, NOW + 3)
    expect((await getSyncReport(db)).conflicts).toEqual([])
  })

  it('drops queue references whose source record is gone', async () => {
    await collectDirty(db, NOW)
    const tx = db.transaction('packs', 'readwrite')
    const done = txDone(tx)
    tx.objectStore('packs').delete('ket-core')
    await done

    const batch = await buildPushBatch(db, await dueQueueItems(db, NOW, 500))
    expect(batch.dropped.map((item) => item.k)).toEqual(['q:pack:ket-core'])
    expect(batch.records.some((record) => record.kind === 'pack')).toBe(false)
  })
})
