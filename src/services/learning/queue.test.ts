import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { localDayKey } from '@/kernel/day'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { submitFirstAnswer } from '@/services/learning/answer'
import {
  buildBrowseSessionPlan,
  buildDrillSessionPlan,
  buildNewSessionPlan,
  buildReviewSessionPlan,
} from '@/services/learning/queue'
import { updateLearningSettings } from '@/services/settings'

const poolRef = { ver: '2026.12.5.1', sha256: 'b'.repeat(64) }
const pool = {
  ver: '2026.12.5.1',
  count: 4,
  entries: [
    { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
    { eid: 'e_aaaaaaab', slug: 'book', w: 'book', senses: [{ sid: 's_aaab', zh: '书' }] },
    { eid: 'e_aaaaaaac', slug: 'cat', w: 'cat', senses: [{ sid: 's_aaac', zh: '猫' }] },
    { eid: 'e_aaaaaaad', slug: 'dog', w: 'dog', senses: [{ sid: 's_aaad', zh: '狗' }] },
  ],
}
const pack = {
  packId: 'queue-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Queue Test',
  modules: ['words'],
  poolRef,
  parts: [
    { partId: 'p1', name: 'Part 1', order: 1 },
    { partId: 'p2', name: 'Part 2', order: 2 },
  ],
  words: [
    { eid: 'e_aaaaaaaa', order: 1, partId: 'p1' },
    { eid: 'e_aaaaaaab', order: 2, partId: 'p1' },
    { eid: 'e_aaaaaaac', order: 3, partId: 'p2' },
    { eid: 'e_aaaaaaad', order: 4, partId: 'p2' },
  ],
}
const packManifest = {
  packId: 'queue-test',
  version: '1.0.0',
  schemaVersion: 1,
  count: 4,
  sha256: 'a'.repeat(64),
  rawBytes: 1,
  path: 'pack.json',
  poolRef,
  pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
}
const poolManifest = { ver: '2026.12.5.1', count: 4, sha256: 'b'.repeat(64), rawBytes: 1 }
const now = Date.parse('2026-12-07T08:00:00.000Z')

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-queue-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, { pack, packManifest, pool, poolManifest })
  await updateLearningSettings(db, { wordPerDay: 2 })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('learning queue service', () => {
  it('builds a part-scoped new queue with entries and remaining quota', async () => {
    const plan = await buildNewSessionPlan(db, 'queue-test', { partId: 'p1', now })
    expect(plan.kind).toBe('new')
    expect(plan.remainingQuota).toBe(2)
    // D-242：新词队列确定性乱序，服务层只断言集合与 entry 映射（乱序算法由 session.test 覆盖）
    expect([...plan.items.map((item) => item.word.eid)].sort()).toEqual(['e_aaaaaaaa', 'e_aaaaaaab'])
    expect(plan.items.find((item) => item.word.eid === 'e_aaaaaaaa')?.entry?.w).toBe('apple')
  })

  it('respects the daily quota after an answer', async () => {
    await submitFirstAnswer(db, {
      packId: 'queue-test',
      eid: 'e_aaaaaaaa',
      correct: true,
      opId: 'op_dev_0020_aaaaaa',
      deviceId: 'dev-test',
      now,
      wordDayKey: `wordDay:queue-test:${localDayKey(new Date(now))}`,
    })
    const plan = await buildNewSessionPlan(db, 'queue-test', { partId: 'p1', now })
    expect(plan.remainingQuota).toBe(1)
    expect(plan.items.map((item) => item.word.eid)).toEqual(['e_aaaaaaab'])
  })

  it('excludes deprecated entries from new-word queue', async () => {
    await put(db, 'entries', { ...pool.entries[0], deprecated: true })
    const plan = await buildNewSessionPlan(db, 'queue-test', { partId: 'p1', now })
    expect(plan.items.map((item) => item.word.eid)).toEqual(['e_aaaaaaab'])
  })

  it('builds due review, drill and browse plans', async () => {
    await put(db, 'cards', {
      key: 'w:queue-test:e_aaaaaaac',
      packId: 'queue-test',
      eid: 'e_aaaaaaac',
      state: 2,
      due: new Date(0).toISOString(),
      seen: 1,
      reps: 1,
    })
    const review = await buildReviewSessionPlan(db, 'queue-test', { now })
    expect(review.items.map((item) => item.card?.key)).toEqual(['w:queue-test:e_aaaaaaac'])
    expect(review.more).toBe(0)

    const scoped = await buildReviewSessionPlan(db, 'queue-test', { now, partId: 'p2' })
    expect(scoped.partId).toBe('p2')
    expect(scoped.items.map((item) => item.card?.key)).toEqual(['w:queue-test:e_aaaaaaac'])
    const otherPart = await buildReviewSessionPlan(db, 'queue-test', { now, partId: 'p1' })
    expect(otherPart.items).toEqual([])
    expect(otherPart.partId).toBe('p1')
    const noDue = await buildReviewSessionPlan(db, 'queue-test', { now: Date.parse('1969-01-01T00:00:00.000Z'), partId: 'p2' })
    expect(noDue.items).toEqual([])
    const whole = await buildReviewSessionPlan(db, 'queue-test', { now })
    expect(whole.items.map((item) => item.card?.key)).toEqual(['w:queue-test:e_aaaaaaac'])

    const drill = await buildDrillSessionPlan(db, 'queue-test', ['e_aaaaaaac'])
    expect(drill.items.map((item) => item.word.eid)).toEqual(['e_aaaaaaac'])
    const browse = await buildBrowseSessionPlan(db, 'queue-test')
    expect(browse.items).toHaveLength(4)
  })
})
