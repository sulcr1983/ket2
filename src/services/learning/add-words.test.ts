import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, count, deleteDatabase, get, getAll, openDatabase, put } from '@/platform/idb'
import { addWordsToPack } from './add-words'

const DEVICE = 'dev-test'

let name: string
let db: IDBDatabase

async function seed(): Promise<void> {
  await put(db, 'packs', {
    packId: 'ket-core',
    name: 'KET 核心',
    modules: ['words'],
    status: 'installed',
    words: [
      { eid: 'e_aaaaaaaa', order: 1 },
      { eid: 'e_aaaaaaab', order: 2, task: 'listening' },
    ],
  })
  await put(db, 'packs', {
    packId: 'ket-reading-2026',
    name: 'KET 阅读',
    modules: ['quiz'],
    status: 'installed',
    parts: [],
  })
  await put(db, 'entries', { eid: 'e_aaaaaaaa', slug: 'club', w: 'club', zh: '俱乐部' })
  await put(db, 'entries', { eid: 'e_aaaaaaab', slug: 'chess', w: 'chess', zh: '国际象棋' })
  await put(db, 'entries', { eid: 'e_aaaaaaac', slug: 'office', w: 'office', zh: '办公室' })
}

beforeEach(async () => {
  name = `ket2-add-words-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await seed()
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('add words to pack (AC-Q06)', () => {
  it('creates empty cards for covered words and reports the rest', async () => {
    const result = await addWordsToPack(db, {
      packId: 'ket-core',
      words: ['club', 'Chess', 'office', 'dinosaur', ' club '],
      opId: 'op_dev_0001_aaaaaa',
      deviceId: DEVICE,
      source: { module: 'quiz', itemId: 'q001' },
      now: 1_000,
    })
    expect(result).toEqual({
      duplicate: false,
      created: ['e_aaaaaaaa', 'e_aaaaaaab'],
      existing: [],
      notInPack: ['office'],
      notFound: ['dinosaur'],
    })

    const card = await get<Record<string, unknown>>(db, 'cards', 'w:ket-core:e_aaaaaaaa')
    expect(card).toMatchObject({
      packId: 'ket-core',
      eid: 'e_aaaaaaaa',
      task: null,
      seen: 0,
      wrong: false,
      createdAt: 1_000,
    })
    expect(card).not.toHaveProperty('state')
    expect(card).not.toHaveProperty('due')
    expect(await get(db, 'cards', 'w:ket-core:e_aaaaaaab:listening')).toMatchObject({ task: 'listening' })
    expect(await count(db, 'reviews')).toBe(0)

    const [event] = await getAll<Record<string, unknown>>(db, 'events')
    expect(event).toMatchObject({ module: 'quiz', type: 'addToWords', itemId: 'q001' })
  })

  it('reuses an existing card without touching its FSRS state', async () => {
    await put(db, 'cards', {
      key: 'w:ket-core:e_aaaaaaaa',
      packId: 'ket-core',
      eid: 'e_aaaaaaaa',
      seen: 5,
      state: 2,
      reps: 3,
      stability: 12,
      due: '2026-12-20T00:00:00.000Z',
      wrong: true,
      wrongCount: 2,
    })
    const result = await addWordsToPack(db, {
      packId: 'ket-core',
      words: ['club', 'chess'],
      opId: 'op_dev_0002_bbbbbb',
      deviceId: DEVICE,
    })
    expect(result).toMatchObject({ created: ['e_aaaaaaab'], existing: ['e_aaaaaaaa'] })
    expect(await get(db, 'cards', 'w:ket-core:e_aaaaaaaa')).toMatchObject({
      seen: 5,
      state: 2,
      reps: 3,
      stability: 12,
      wrong: true,
      wrongCount: 2,
    })
    expect(await count(db, 'cards')).toBe(2)
  })

  it('is idempotent per opId', async () => {
    const input = {
      packId: 'ket-core',
      words: ['club'],
      opId: 'op_dev_0003_cccccc',
      deviceId: DEVICE,
    }
    const first = await addWordsToPack(db, input)
    const second = await addWordsToPack(db, input)
    expect(second).toEqual({ ...first, duplicate: true })
    expect(await count(db, 'cards')).toBe(1)
    expect(await count(db, 'events')).toBe(1)
  })

  it('refuses a missing pack, a quiz pack and an empty packId', async () => {
    const base = { words: ['club'], deviceId: DEVICE }
    await expect(addWordsToPack(db, { ...base, packId: 'nope', opId: 'op_dev_0004_dddddd' })).rejects.toThrow(
      'pack not installed: nope',
    )
    await expect(
      addWordsToPack(db, { ...base, packId: 'ket-reading-2026', opId: 'op_dev_0005_eeeeee' }),
    ).rejects.toThrow('pack is not a word pack: ket-reading-2026')
    await expect(addWordsToPack(db, { ...base, packId: '', opId: 'op_dev_0006_ffffff' })).rejects.toThrow(
      'packId is required',
    )
    expect(await count(db, 'cards')).toBe(0)
  })
})
