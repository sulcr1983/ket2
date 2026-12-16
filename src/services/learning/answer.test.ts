import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { localDayKey } from '@/kernel/day'
import { closeDatabase, count, deleteDatabase, get, openDatabase } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { getInstalledPack } from '@/services/content/read'
import { getOrCreateDeviceId } from '@/services/system/db'
import { submitFirstAnswer } from '@/services/learning/answer'
import { setFavorite } from '@/services/learning/library'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const pack = JSON.parse(readFileSync(`${root}public/content/packs/ket-core/2026.12.6.1/pack.json`, 'utf8'))
const packManifest = JSON.parse(readFileSync(`${root}public/content/packs/ket-core/2026.12.6.1/manifest.json`, 'utf8'))
const pool = JSON.parse(readFileSync(`${root}content/pool/2026.12.5.1.json`, 'utf8'))
const poolManifest = JSON.parse(readFileSync(`${root}content/pool/2026.12.5.1.manifest.json`, 'utf8'))

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-answer-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, { pack, packManifest, pool, poolManifest })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

async function answer(opId = 'op_test_0001_abcde', correct = true) {
  const deviceId = await getOrCreateDeviceId(db)
  const installed = await getInstalledPack(db, 'ket-core')
  if (!installed) throw new Error('pack missing')
  const eid = installed.words[0].eid
  const result = await submitFirstAnswer(db, {
    packId: 'ket-core',
    eid,
    correct,
    opId,
    deviceId,
    now: Date.parse('2026-12-06T00:00:00.000Z'),
    wordDayKey: `wordDay:ket-core:${localDayKey(new Date('2026-12-06T00:00:00.000Z'))}`,
  })
  return { result, eid, cardKey: `w:ket-core:${eid}` }
}

describe('first-answer production path', () => {
  it('writes card + review and never writes an answer event', async () => {
    const { result, cardKey } = await answer()
    expect(result.duplicate).toBe(false)
    expect(await count(db, 'cards')).toBe(1)
    expect(await count(db, 'reviews')).toBe(1)
    expect(await count(db, 'events')).toBe(0)
    const card = await get<Record<string, unknown>>(db, 'cards', cardKey)
    const review = await get<Record<string, unknown>>(db, 'reviews', 'op_test_0001_abcde')
    expect(card?.due).toEqual(expect.any(String))
    expect(card?.seen).toBe(1)
    expect(review).toMatchObject({ cardKey, module: 'words', rating: 'good' })
    expect(review?.nextState).toBeDefined()
  })

  it('is idempotent for a duplicate opId', async () => {
    const first = await answer()
    const second = await answer()
    expect(first.result.duplicate).toBe(false)
    expect(second.result.duplicate).toBe(true)
    expect(await count(db, 'cards')).toBe(1)
    expect(await count(db, 'reviews')).toBe(1)
    expect(second.result.card).toEqual(first.result.card)
  })

  it('derives the daily quota key when the UI omits wordDayKey', async () => {
    const deviceId = await getOrCreateDeviceId(db)
    const installed = await getInstalledPack(db, 'ket-core')
    if (!installed) throw new Error('pack missing')
    const eid = installed.words[0].eid
    const now = Date.parse('2026-12-06T00:00:00.000Z')

    await submitFirstAnswer(db, {
      packId: 'ket-core',
      eid,
      correct: true,
      opId: 'op_test_quota_default',
      deviceId,
      now,
      mode: 'new',
      // 关键：不传 wordDayKey，模拟真实 UI 调用
    })

    const key = `wordDay:ket-core:${localDayKey(new Date(now))}`
    expect(await get(db, 'meta', key)).toMatchObject({ learned: 1 })
  })

  it('counts wordDay on first new answer even if favorite already created the card', async () => {
    const deviceId = await getOrCreateDeviceId(db)
    const installed = await getInstalledPack(db, 'ket-core')
    if (!installed) throw new Error('pack missing')
    const eid = installed.words[0].eid
    const now = Date.parse('2026-12-06T00:00:00.000Z')
    await setFavorite(db, { packId: 'ket-core', eid, fav: true, now })

    await submitFirstAnswer(db, {
      packId: 'ket-core',
      eid,
      correct: true,
      opId: 'op_test_quota_favorite',
      deviceId,
      now,
      mode: 'new',
    })

    const key = `wordDay:ket-core:${localDayKey(new Date(now))}`
    expect(await get(db, 'meta', key)).toMatchObject({ learned: 1 })
  })

  it('restores card state from IndexedDB after reopening the database', async () => {
    const { cardKey } = await answer()
    const before = await get<Record<string, unknown>>(db, 'cards', cardKey)
    closeDatabase(db)
    db = await openDatabase(name)
    const after = await get<Record<string, unknown>>(db, 'cards', cardKey)
    expect(after).toEqual(before)
    expect(after?.seen).toBe(1)
    expect(await count(db, 'reviews')).toBe(1)
  })
})
