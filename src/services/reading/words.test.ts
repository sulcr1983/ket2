import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, count, deleteDatabase, get, getAll, openDatabase, put } from '@/platform/idb'
import { addPassageWordsToPack, setPassageWordFavorite } from './words'

const DEVICE = 'dev-test'
const PASSAGE_ID = 'cefr-a2-1-s1'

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
    packId: 'pet-b1',
    name: 'PET 核心',
    modules: ['words'],
    status: 'installed',
    words: [{ eid: 'e_aaaaaaaa', order: 1 }],
  })
  await put(db, 'packs', {
    packId: 'ket-passages-2026',
    name: 'A2–B1 阅读课文',
    modules: ['reading'],
    status: 'installed',
  })
  await put(db, 'entries', { eid: 'e_aaaaaaaa', slug: 'club', w: 'club', zh: '俱乐部' })
  await put(db, 'entries', { eid: 'e_aaaaaaab', slug: 'chess', w: 'chess', zh: '国际象棋' })
  await put(db, 'entries', { eid: 'e_aaaaaaac', slug: 'office', w: 'office', zh: '办公室' })
  await put(db, 'settings', { k: 'learning', currentPackId: 'ket-core' })
}

beforeEach(async () => {
  name = `ket2-reading-words-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await seed()
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('reading favourites and add-to-words (AC-R04 / AC-R07)', () => {
  it('favourites a word in the target pack without creating FSRS state', async () => {
    const card = await setPassageWordFavorite(db, { eid: 'e_aaaaaaaa', fav: true, now: 1_000 })
    expect(card).toMatchObject({ key: 'w:ket-core:e_aaaaaaaa', fav: true, favUpdatedAt: 1_000 })
    expect(card).not.toHaveProperty('state')
    expect(card).not.toHaveProperty('due')
    expect(await count(db, 'reviews')).toBe(0)

    const off = await setPassageWordFavorite(db, { eid: 'e_aaaaaaaa', fav: false, now: 2_000 })
    expect(off).toMatchObject({ key: 'w:ket-core:e_aaaaaaaa', fav: false, favUpdatedAt: 2_000 })
    expect(await count(db, 'cards')).toBe(1)
  })

  it('refuses a word the target pack does not cover', async () => {
    await expect(setPassageWordFavorite(db, { eid: 'e_aaaaaaac', fav: true })).rejects.toThrow(
      'eid not covered by pack: e_aaaaaaac',
    )
    expect(await count(db, 'cards')).toBe(0)
  })

  it('adds key words to the target pack and never duplicates a card', async () => {
    const first = await addPassageWordsToPack(db, {
      passageId: PASSAGE_ID,
      words: ['club', 'chess', 'office', 'dinosaur'],
      opId: 'op_dev_1001_aaaaaa',
      deviceId: DEVICE,
      now: 1_000,
    })
    expect(first).toEqual({
      duplicate: false,
      created: ['e_aaaaaaaa', 'e_aaaaaaab'],
      existing: [],
      notInPack: ['office'],
      notFound: ['dinosaur'],
    })
    expect(await count(db, 'cards')).toBe(2)
    expect(await count(db, 'reviews')).toBe(0)
    expect(await get(db, 'cards', 'w:ket-core:e_aaaaaaab:listening')).toMatchObject({ task: 'listening' })
    expect(await get(db, 'cards', 'w:ket-core:e_aaaaaaaa')).not.toHaveProperty('state')

    // 换一个 opId 再加一次：同 eid 复用已有卡，不重复建卡
    const second = await addPassageWordsToPack(db, {
      passageId: PASSAGE_ID,
      words: ['club', 'chess'],
      opId: 'op_dev_1002_bbbbbb',
      deviceId: DEVICE,
      now: 2_000,
    })
    expect(second).toMatchObject({ created: [], existing: ['e_aaaaaaaa', 'e_aaaaaaab'] })
    expect(await count(db, 'cards')).toBe(2)

    const [event] = await getAll<Record<string, unknown>>(db, 'events')
    expect(event).toMatchObject({ module: 'passage', type: 'addToWords', itemId: PASSAGE_ID })
  })

  it('keeps the same word independent across packs', async () => {
    await addPassageWordsToPack(db, {
      passageId: PASSAGE_ID,
      words: ['club'],
      opId: 'op_dev_1003_cccccc',
      deviceId: DEVICE,
    })
    const other = await addPassageWordsToPack(db, {
      packId: 'pet-b1',
      passageId: PASSAGE_ID,
      words: ['club'],
      opId: 'op_dev_1004_dddddd',
      deviceId: DEVICE,
    })
    expect(other).toMatchObject({ created: ['e_aaaaaaaa'] })
    expect(await get(db, 'cards', 'w:pet-b1:e_aaaaaaaa')).toMatchObject({ packId: 'pet-b1' })
    expect(await get(db, 'cards', 'w:ket-core:e_aaaaaaaa')).toMatchObject({ packId: 'ket-core' })
    expect(await count(db, 'cards')).toBe(2)
  })

  it('is idempotent per opId', async () => {
    const input = {
      passageId: PASSAGE_ID,
      words: ['club'],
      opId: 'op_dev_1005_eeeeee',
      deviceId: DEVICE,
    }
    const first = await addPassageWordsToPack(db, input)
    const second = await addPassageWordsToPack(db, input)
    expect(second).toEqual({ ...first, duplicate: true })
    expect(await count(db, 'cards')).toBe(1)
    expect(await count(db, 'events')).toBe(1)
  })

  it('needs a target word pack and refuses a reading pack as target', async () => {
    await put(db, 'settings', { k: 'learning' })
    await expect(
      addPassageWordsToPack(db, {
        passageId: PASSAGE_ID,
        words: ['club'],
        opId: 'op_dev_1006_ffffff',
        deviceId: DEVICE,
      }),
    ).rejects.toThrow('no target word pack')
    await expect(
      setPassageWordFavorite(db, { eid: 'e_aaaaaaaa', fav: true }),
    ).rejects.toThrow('no target word pack')
    await expect(
      addPassageWordsToPack(db, {
        packId: 'ket-passages-2026',
        passageId: PASSAGE_ID,
        words: ['club'],
        opId: 'op_dev_1007_gggggg',
        deviceId: DEVICE,
      }),
    ).rejects.toThrow('pack is not a word pack: ket-passages-2026')
    expect(await count(db, 'cards')).toBe(0)
  })
})
