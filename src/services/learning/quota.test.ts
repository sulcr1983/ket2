import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { PackManifest, PoolData, PoolManifest, WordPack } from '@/core/pack'
import { localDayKey } from '@/kernel/day'
import { closeDatabase, deleteDatabase, get, openDatabase } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { submitFirstAnswer } from './answer'
import { skipWord } from './skip'
import { adjustNewSessionQuota } from './quota'

const poolRef = { ver: '2026.12.5.1', sha256: 'b'.repeat(64) }
const eids = [
  'e_aaaaaaaa',
  'e_aaaaaaab',
  'e_aaaaaaac',
  'e_aaaaaaad',
  'e_aaaaaaae',
  'e_aaaaaaaf',
]
const pool = {
  ver: '2026.12.5.1',
  count: eids.length,
  entries: eids.map((eid, index) => ({
    eid,
    slug: `word${index + 1}`,
    w: `word${index + 1}`,
    senses: [{ sid: `s_aaa${'abcdef'[index]}`, zh: `词${index + 1}` }],
  })),
}
const pack = {
  packId: 'quota-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Quota Test',
  modules: ['words'],
  poolRef,
  words: eids.map((eid, index) => ({ eid, order: index + 1 })),
}
const packManifest = {
  packId: 'quota-test',
  version: '1.0.0',
  schemaVersion: 1,
  count: eids.length,
  sha256: 'a'.repeat(64),
  rawBytes: 1,
  path: 'pack.json',
  poolRef,
  pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
}
const poolManifest = { ver: '2026.12.5.1', count: eids.length, sha256: 'b'.repeat(64), rawBytes: 1 }

let name: string
let db: IDBDatabase
const now = new Date(2026, 11, 7, 12).getTime()
const wordDayKey = `wordDay:quota-test:${localDayKey(new Date(now))}`

beforeEach(async () => {
  name = `ket2-quota-${Date.now()}-${Math.random()}`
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

async function answer(eid: string, index: number): Promise<void> {
  await submitFirstAnswer(db, {
    packId: 'quota-test',
    eid,
    correct: true,
    opId: `op_quota_${index}`,
    deviceId: 'dev-test',
    now,
    mode: 'new',
    wordDayKey,
  })
}

describe('mid-task new quota adjustment', () => {
  it('adds unseen words in order and removes unlearned words without reclaiming learned ones', async () => {
    await answer(eids[0], 0)
    await answer(eids[1], 1)
    await skipWord(db, {
      packId: 'quota-test',
      eid: eids[2],
      stage: 'recognition',
      opId: 'op_quota_skip',
      deviceId: 'dev-test',
      now,
    })

    const up = await adjustNewSessionQuota(db, {
      packId: 'quota-test',
      wordPerDay: 8,
      handledEids: [eids[2]],
      now,
    })
    expect(up.settings.wordPerDay).toBe(8)
    expect(up.plan.remainingQuota).toBe(6)
    // D-244：新词队列确定性乱序，断言补充了这三个未学词（集合），不锁具体顺序
    expect([...up.plan.items.map((item) => item.word.eid)].sort()).toEqual([
      'e_aaaaaaad',
      'e_aaaaaaae',
      'e_aaaaaaaf',
    ])

    const down = await adjustNewSessionQuota(db, {
      packId: 'quota-test',
      wordPerDay: 3,
      handledEids: [eids[2]],
      now,
    })
    expect(down.settings.wordPerDay).toBe(3)
    expect(down.plan.remainingQuota).toBe(1)
    const downEids = down.plan.items.map((item) => item.word.eid)
    expect(downEids).toHaveLength(1)
    expect(['e_aaaaaaad', 'e_aaaaaaae', 'e_aaaaaaaf']).toContain(downEids[0])

    const exhausted = await adjustNewSessionQuota(db, {
      packId: 'quota-test',
      wordPerDay: 2,
      handledEids: [eids[2]],
      now,
    })
    expect(exhausted.plan.remainingQuota).toBe(0)
    expect(exhausted.plan.items).toHaveLength(0)

    expect(await get<Record<string, unknown>>(db, 'cards', 'w:quota-test:e_aaaaaaaa')).toMatchObject({
      seen: 1,
    })
    expect(await get<Record<string, unknown>>(db, 'cards', 'w:quota-test:e_aaaaaaab')).toMatchObject({
      seen: 1,
    })
    expect(await get<Record<string, unknown>>(db, 'settings', 'learning')).toMatchObject({
      wordPerDay: 2,
    })
  })

  it('rejects an invalid quota without changing settings', async () => {
    await expect(
      adjustNewSessionQuota(db, { packId: 'quota-test', wordPerDay: 0, now }),
    ).rejects.toThrow(/wordPerDay/)
    const settings = await get<Record<string, unknown>>(db, 'settings', 'learning')
    expect(settings).toMatchObject({ currentPackId: 'quota-test' })
    expect(settings).not.toHaveProperty('wordPerDay')
  })
})
