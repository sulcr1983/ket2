import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, count, deleteDatabase, get, openDatabase } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { submitFirstAnswer } from '@/services/learning/answer'
import { listWrongBook } from '@/services/learning/library'
import { submitSpelling } from '@/services/learning/spelling'

const poolRef = { ver: '2026.12.5.1', sha256: 'b'.repeat(64) }
const pool = {
  ver: '2026.12.5.1',
  count: 2,
  entries: [
    { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
    {
      eid: 'e_aaaaaaab',
      slug: 'ice_cream',
      w: 'ice cream',
      forms: ['ice-cream'],
      senses: [{ sid: 's_aaab', zh: '冰淇淋' }],
    },
  ],
}
const pack = {
  packId: 'spelling-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Spelling Test',
  modules: ['words'],
  poolRef,
  words: [
    { eid: 'e_aaaaaaaa', order: 1 },
    { eid: 'e_aaaaaaab', order: 2 },
  ],
}
const packManifest = {
  packId: 'spelling-test',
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

beforeEach(async () => {
  name = `ket2-spelling-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, { pack, packManifest, pool, poolManifest })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

function input(overrides: Partial<Parameters<typeof submitSpelling>[1]> = {}) {
  return {
    packId: 'spelling-test',
    eid: 'e_aaaaaaaa',
    answer: 'apple',
    spellMode: 'tiles' as const,
    opId: 'op_dev_0100_aaaaaa',
    deviceId: 'dev-test',
    sessionErrors: 0,
    now: 1000,
    ...overrides,
  }
}

describe('spelling service', () => {
  it('accepts normalized full-width/case input and writes only a spelling event', async () => {
    const result = await submitSpelling(db, input({ answer: '  ＡＰＰＬＥ ' }))
    expect(result).toMatchObject({ duplicate: false, correct: true, revealAnswer: false, sessionErrors: 0 })
    expect(await count(db, 'cards')).toBe(1)
    expect(await count(db, 'reviews')).toBe(0)
    expect(await count(db, 'events')).toBe(1)
    const card = await get<Record<string, unknown>>(db, 'cards', 'w:spelling-test:e_aaaaaaaa')
    expect(card).toMatchObject({ wrong: false, wrongCount: 0, wrongStreak: 0, seen: 0 })
    expect(card?.due).toBeUndefined()
    const event = await get<Record<string, unknown>>(db, 'events', 'op_dev_0100_aaaaaa')
    expect(event).toMatchObject({ type: 'spelling', stage: 'spelling', spellMode: 'tiles', correct: true })
  })

  it('accepts an alias form and rejects an unknown spelling', async () => {
    const accepted = await submitSpelling(
      db,
      input({ eid: 'e_aaaaaaab', answer: 'ICE-CREAM', opId: 'op_dev_0101_bbbbbb' }),
    )
    expect(accepted.correct).toBe(true)
    const rejected = await submitSpelling(
      db,
      input({ eid: 'e_aaaaaaab', answer: 'icecreamx', opId: 'op_dev_0102_cccccc' }),
    )
    expect(rejected.correct).toBe(false)
    expect(rejected.card).toMatchObject({ wrong: false, wrongCount: 1 })
  })

  it('enters the wrong book at 3 errors, reveals on the 4th, and exits after 2 correct', async () => {
    let last
    for (let index = 0; index < 5; index += 1) {
      last = await submitSpelling(
        db,
        input({ answer: 'wrong', opId: `op_dev_011${index}_dddddd`, sessionErrors: index }),
      )
      expect(last.revealAnswer).toBe(index >= 3)
      // D-170：第 3 次拼错时入本（只在跨入的那一次标记 changed）
      expect(last.wrongBookChanged).toBe(index === 2)
    }
    expect(last?.card).toMatchObject({ wrong: true, wrongCount: 5, wrongStreak: 0 })
    expect(last?.wrongBookChanged).toBe(false)

    const first = await submitSpelling(
      db,
      input({ answer: 'apple', opId: 'op_dev_0120_eeeeee', sessionErrors: 0 }),
    )
    expect(first.card).toMatchObject({ wrong: true, wrongStreak: 1, wrongCount: 5 })
    const second = await submitSpelling(
      db,
      input({ answer: 'apple', opId: 'op_dev_0121_ffffff', sessionErrors: 0 }),
    )
    expect(second.card).toMatchObject({ wrong: false, wrongStreak: 0, wrongCount: 5 })
    expect(second.wrongBookChanged).toBe(true)
  })

  it('exposes the full answer on the 4th consecutive error so the UI can show it and move on', async () => {
    const results = []
    for (let index = 0; index < 4; index += 1) {
      results.push(
        await submitSpelling(
          db,
          input({ answer: 'wrong', opId: `op_dev_014${index}_iiiiii`, sessionErrors: index }),
        ),
      )
    }
    // 前 3 次不揭晓答案：既不给 flag 也不给文本
    for (const early of results.slice(0, 3)) {
      expect(early.revealAnswer).toBe(false)
      expect(early.answerText).toBeUndefined()
    }
    // 第 4 次揭晓：前端拿到可直接展示的答案原文
    const fourth = results[3]
    expect(fourth.revealAnswer).toBe(true)
    expect(fourth.answerText).toBe('apple')
    expect(fourth.sessionErrors).toBe(4)
    expect(fourth.correct).toBe(false)
    // 该词算错（已计入 wrongCount）；D-170 后第 3 次已入本，第 4 次不再标记 changed
    expect(fourth.card).toMatchObject({ wrong: true, wrongCount: 4 })
    expect(fourth.wrongBookChanged).toBe(false)
    expect(await count(db, 'reviews')).toBe(0)

    // 用户在揭晓后点「继续」不算新提交；重复提交同一个 opId 仍返回答案、不重复计数
    const replay = await submitSpelling(
      db,
      input({ answer: 'wrong', opId: 'op_dev_0143_iiiiii', now: 9000, sessionErrors: 0 }),
    )
    expect(replay.duplicate).toBe(true)
    expect(replay.revealAnswer).toBe(true)
    expect(replay.answerText).toBe('apple')
    const card = await get<Record<string, unknown>>(db, 'cards', 'w:spelling-test:e_aaaaaaaa')
    expect(card).toMatchObject({ wrongCount: 4 })
    expect(await count(db, 'events')).toBe(4)
  })

  it('does not leak the answer when the 4th attempt is correct', async () => {
    for (let index = 0; index < 3; index += 1) {
      await submitSpelling(
        db,
        input({ answer: 'wrong', opId: `op_dev_015${index}_jjjjjj`, sessionErrors: index }),
      )
    }
    const fixed = await submitSpelling(
      db,
      input({ answer: 'apple', opId: 'op_dev_0153_jjjjjj', sessionErrors: 3 }),
    )
    expect(fixed.correct).toBe(true)
    expect(fixed.revealAnswer).toBe(false)
    expect(fixed.answerText).toBeUndefined()
    expect(fixed.sessionErrors).toBe(0)
  })

  it('enters the wrong book at the third error, independent of the reveal threshold', async () => {
    // D-170：入本阈值 3 低于揭晓阈值 4；第 3 次入本，第 4 次揭晓不再重复标记 changed。
    let card: Record<string, unknown> | undefined
    for (let index = 0; index < 4; index += 1) {
      const result = await submitSpelling(
        db,
        input({ answer: 'wrong', opId: `op_dev_016${index}_kkkkkk`, sessionErrors: index }),
      )
      card = result.card
      expect(result.revealAnswer).toBe(index === 3)
      expect(result.wrongBookChanged).toBe(index === 2)
      expect(card.wrong).toBe(index >= 2)
    }
    expect(card).toMatchObject({ wrong: true, wrongCount: 4, wrongStreak: 0 })
    // 错题本视图包含该词
    const wrongBook = await listWrongBook(db, { packId: 'spelling-test' })
    expect(wrongBook).toHaveLength(1)
    // 拼写仍不产生 review
    expect(await count(db, 'reviews')).toBe(0)
  })

  it('is idempotent and never changes FSRS fields', async () => {
    await submitFirstAnswer(db, {
      packId: 'spelling-test',
      eid: 'e_aaaaaaaa',
      correct: true,
      opId: 'op_dev_0130_gggggg',
      deviceId: 'dev-test',
      now: 2000,
    })
    const before = await get<Record<string, unknown>>(db, 'cards', 'w:spelling-test:e_aaaaaaaa')
    const first = await submitSpelling(
      db,
      input({ answer: 'wrong', opId: 'op_dev_0131_hhhhhh', now: 3000, sessionErrors: 0 }),
    )
    expect(first.correct).toBe(false)
    const after = await get<Record<string, unknown>>(db, 'cards', 'w:spelling-test:e_aaaaaaaa')
    expect(after?.due).toBe(before?.due)
    expect(after?.state).toBe(before?.state)
    expect(after?.reps).toBe(before?.reps)
    expect(after).toMatchObject({ seen: 1, wrongCount: 1 })

    const duplicate = await submitSpelling(
      db,
      input({ answer: 'wrong', opId: 'op_dev_0131_hhhhhh', now: 4000, sessionErrors: 0 }),
    )
    expect(duplicate.duplicate).toBe(true)
    expect(await count(db, 'events')).toBe(1)
    expect(await count(db, 'reviews')).toBe(1)
  })
})
