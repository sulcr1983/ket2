import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { PackManifest, PoolData, PoolManifest, WordPack } from '@/core/pack'
import { localDayKey } from '@/kernel/day'
import { closeDatabase, count, deleteDatabase, get, openDatabase } from '@/platform/idb'
import { exportBackup } from '@/services/backup'
import { installPackData } from '@/services/content/install'
import { getMinimalStats } from '@/services/stats'
import { submitFirstAnswer } from './answer'
import { completeSession } from './session'
import { skipWord } from './skip'
import { buildNewSessionPlan } from './queue'
import { settleSession } from '@/services/pet/settle'

const poolRef = { ver: '2026.12.5.1', sha256: 'b'.repeat(64) }
const pool = {
  ver: '2026.12.5.1',
  count: 2,
  entries: [
    { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
    { eid: 'e_aaaaaaab', slug: 'pear', w: 'pear', senses: [{ sid: 's_aaab', zh: '梨' }] },
  ],
}
const pack = {
  packId: 'loop-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Loop Test',
  modules: ['words'],
  poolRef,
  parts: [{ partId: 'p1', name: 'Part 1', order: 1 }],
  words: [
    { eid: 'e_aaaaaaaa', order: 1, partId: 'p1' },
    { eid: 'e_aaaaaaab', order: 2, partId: 'p1' },
  ],
}
const packManifest = {
  packId: 'loop-test',
  version: '1.0.0',
  schemaVersion: 1,
  count: 2,
  sha256: 'a'.repeat(64),
  rawBytes: 1,
  path: 'pack.json',
  poolRef,
  pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
}
const poolManifest = { ver: '2026.12.5.1', count: 2, sha256: 'b'.repeat(64), rawBytes: 1 }

let name: string
let db: IDBDatabase
const now = new Date(2026, 11, 7, 12).getTime()
const dayKey = localDayKey(new Date(now))
const wordDayKey = `wordDay:loop-test:${dayKey}`

beforeEach(async () => {
  name = `ket2-loop-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, {
    pack: pack as WordPack,
    packManifest: packManifest as PackManifest,
    pool: pool as PoolData,
    poolManifest: poolManifest as PoolManifest,
  })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('service-level learning loop', () => {
  it('runs install -> new session -> settlement -> stats -> export coherently', async () => {
    const plan = await buildNewSessionPlan(db, 'loop-test', { partId: 'p1', now })
    // D-244：新词队列确定性乱序，断言集合与长度，不锁 a→z 顺序
    expect([...plan.items.map((item) => item.word.eid)].sort()).toEqual(['e_aaaaaaaa', 'e_aaaaaaab'])

    await submitFirstAnswer(db, {
      packId: 'loop-test',
      eid: 'e_aaaaaaaa',
      correct: true,
      opId: 'op_loop_answer_1',
      deviceId: 'dev-test',
      now,
      mode: 'new',
      wordDayKey,
    })
    await submitFirstAnswer(db, {
      packId: 'loop-test',
      eid: 'e_aaaaaaab',
      correct: true,
      opId: 'op_loop_answer_2',
      deviceId: 'dev-test',
      now,
      mode: 'new',
      wordDayKey,
    })

    const completed = await completeSession(db, {
      packId: 'loop-test',
      partId: 'p1',
      kind: 'new',
      summary: {
        completed: 2,
        correct: 2,
        accuracy: 1,
        skipped: 0,
        durationMs: 12_000,
        weakWords: [],
      },
      opId: 'op_loop_session',
      deviceId: 'dev-test',
      now,
    })
    expect(completed.partCompleted).toBe(true)

    const settled = await settleSession(db, {
      kind: 'new',
      summary: { completed: 2, accuracy: 1, durationMs: 12_000 },
      opId: 'op_loop_settle',
      deviceId: 'dev-test',
      now,
    })
    expect(settled).toMatchObject({ stars: 3, energyDelta: 12, dayStreak: 1 })

    const stats = await getMinimalStats(db, now)
    expect(stats.today).toMatchObject({ newLearned: 2, reviewed: 0, correct: 2, accuracy: 1 })
    expect(stats.dayStreak).toBe(1)

    const backup = await exportBackup(db, now)
    expect(backup.cards).toHaveLength(2)
    expect(backup.reviews).toHaveLength(2)
    expect(backup.events).toHaveLength(2)
    expect(backup.pet).toMatchObject({ energy: 12, dayStreak: 1 })
    expect(backup.wordDay).toEqual([{ k: wordDayKey, learned: 2, updatedAt: now }])
    expect(backup.partProgress).toHaveLength(1)
  })

  it('keeps skipped words out of quota and never writes reviews for them', async () => {
    await skipWord(db, {
      packId: 'loop-test',
      eid: 'e_aaaaaaaa',
      stage: 'recognition',
      opId: 'op_loop_skip',
      deviceId: 'dev-test',
      now,
    })

    expect(await count(db, 'reviews')).toBe(0)
    expect(await get<Record<string, unknown>>(db, 'cards', 'w:loop-test:e_aaaaaaaa')).toMatchObject({
      wrong: true,
      seen: 0,
    })
    expect(await get(db, 'meta', wordDayKey)).toBeUndefined()

    const plan = await buildNewSessionPlan(db, 'loop-test', { partId: 'p1', now })
    expect(plan.remainingQuota).toBe(15)
  })
})
