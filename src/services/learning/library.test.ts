import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { PackManifest, PoolData, PoolManifest, WordPack } from '@/core/pack'
import { closeDatabase, count, deleteDatabase, get, openDatabase, put, remove } from '@/platform/idb'
import { installPackData } from '@/services/content/install'
import { submitSpelling } from './spelling'
import { listFavorites, listVocabulary, listWrongBook, setFavorite } from './library'

const poolRef = { ver: '2026.12.5.1', sha256: 'b'.repeat(64) }
const pool = {
  ver: '2026.12.5.1',
  count: 3,
  entries: [
    {
      eid: 'e_aaaaaaaa',
      slug: 'apple',
      w: 'apple',
      kidZh: '圆圆的苹果',
      kidEx: { en: 'An apple a day.', zh: '一天一苹果。' },
      senses: [{ sid: 's_aaaa', zh: '苹果', ex: { en: 'I ate an apple.', zh: '我吃了一个苹果。' } }],
    },
    { eid: 'e_aaaaaaab', slug: 'banana', w: 'banana', senses: [{ sid: 's_aaab', zh: '香蕉' }] },
    { eid: 'e_aaaaaaac', slug: 'cherry', w: 'cherry', senses: [{ sid: 's_aaac', zh: '樱桃' }] },
  ],
}
const pack = {
  packId: 'library-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Library Test',
  modules: ['words'],
  poolRef,
  words: [
    { eid: 'e_aaaaaaaa', order: 1 },
    { eid: 'e_aaaaaaab', order: 2 },
    { eid: 'e_aaaaaaac', order: 3 },
  ],
}
const packManifest = {
  packId: 'library-test',
  version: '1.0.0',
  schemaVersion: 1,
  count: 3,
  sha256: 'a'.repeat(64),
  rawBytes: 1,
  path: 'pack.json',
  poolRef,
  pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
}
const poolManifest = { ver: '2026.12.5.1', count: 3, sha256: 'b'.repeat(64), rawBytes: 1 }

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-library-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, {
    pack: pack as WordPack,
    packManifest: packManifest as PackManifest,
    pool: pool as PoolData,
    poolManifest: poolManifest as PoolManifest,
  })
  await put(db, 'cards', {
    key: 'w:library-test:e_aaaaaaab',
    state: 1,
    seen: 1,
    wrong: true,
    wrongCount: 5,
    wrongStreak: 1,
    wrongUpdatedAt: 200,
  })
  await put(db, 'cards', {
    key: 'w:library-test:e_aaaaaaac',
    state: 2,
    stability: 30,
    seen: 3,
    due: 123,
    fav: true,
    favUpdatedAt: 300,
  })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('vocabulary and wrong-book views', () => {
  it('lists alphabetically with buckets and filters', async () => {
    const all = await listVocabulary(db, { packId: 'library-test' })
    expect(all.map((item) => item.w)).toEqual(['apple', 'banana', 'cherry'])
    expect(all.map((item) => item.bucket)).toEqual(['new', 'learning', 'mastered'])
    expect(all.map((item) => item.zh)).toEqual(['苹果', '香蕉', '樱桃'])
    // 详情教学字段随聚合返回，页面不再直接读 entries
    expect(all[0]?.kidZh).toBe('圆圆的苹果')
    expect(all[0]?.kidEx?.en).toBe('An apple a day.')
    expect(all[0]?.senses?.[0]?.ex?.zh).toBe('我吃了一个苹果。')

    expect((await listVocabulary(db, { packId: 'library-test', bucket: 'new' })).map((i) => i.w)).toEqual([
      'apple',
    ])
    expect(
      (await listVocabulary(db, { packId: 'library-test', bucket: 'learning' })).map((i) => i.w),
    ).toEqual(['banana'])
    expect(
      (await listVocabulary(db, { packId: 'library-test', bucket: 'mastered' })).map((i) => i.w),
    ).toEqual(['cherry'])
    expect(
      (await listVocabulary(db, { packId: 'library-test', masteredMinStability: 60 })).map(
        (i) => i.bucket,
      ),
    ).toEqual(['new', 'learning', 'learning'])
  })

  it('reads only cards belonging to the current pack (prefix range, D-211)', async () => {
    await put(db, 'cards', {
      key: 'w:other-pack:e_aaaaaaaa',
      packId: 'other-pack',
      eid: 'e_aaaaaaaa',
      wrong: true,
      wrongCount: 9,
      wrongUpdatedAt: 999,
      state: 2,
      stability: 30,
    })
    await put(db, 'cards', {
      key: 'w:library-test2:e_aaaaaaaa',
      packId: 'library-test2',
      eid: 'e_aaaaaaaa',
      wrong: true,
      wrongCount: 9,
      state: 2,
      stability: 30,
    })
    const all = await listVocabulary(db, { packId: 'library-test' })
    expect(all.find((item) => item.w === 'apple')?.bucket).toBe('new')
    expect(all.find((item) => item.w === 'apple')?.wrong).toBe(false)
    expect((await listWrongBook(db, { packId: 'library-test' })).map((item) => item.w)).toEqual([
      'banana',
    ])
  })

  it('caches entries per database while cards stay live and pool changes invalidate (D-212)', async () => {
    const first = await listVocabulary(db, { packId: 'library-test' })
    expect(first.map((item) => item.w)).toEqual(['apple', 'banana', 'cherry'])

    // cards 每次仍按当前包前缀读取：收藏后无需等 entries 缓存失效即可看到
    await setFavorite(db, { packId: 'library-test', eid: 'e_aaaaaaaa', fav: true, now: 1500 })
    const withFav = await listVocabulary(db, { packId: 'library-test' })
    expect(withFav.find((item) => item.w === 'apple')?.fav).toBe(true)

    // 池版本/SHA 不变时 entries 命中缓存：直接删 entries 不影响下次结果
    await remove(db, 'entries', 'e_aaaaaaaa')
    expect((await listVocabulary(db, { packId: 'library-test' })).map((item) => item.w)).toEqual([
      'apple',
      'banana',
      'cherry',
    ])

    // 池版本变化 → 缓存失效并重读 entries（已删的 apple 不再出现）
    await put(db, 'meta', { k: 'pool', ver: '2026.12.5.1', sha256: 'c'.repeat(64), count: 3 })
    expect((await listVocabulary(db, { packId: 'library-test' })).map((item) => item.w)).toEqual([
      'banana',
      'cherry',
    ])
  })

  it('keeps wrong history after the word leaves the wrong book', async () => {
    const spell = (answer: string, index: number, sessionErrors: number) =>
      submitSpelling(db, {
        packId: 'library-test',
        eid: 'e_aaaaaaaa',
        answer,
        spellMode: 'tiles',
        opId: `op_library_${index}`,
        deviceId: 'dev-test',
        sessionErrors,
        now: 1000 + index,
      })

    for (let index = 0; index < 5; index += 1) await spell('wrong', index, index)
    const inside = await listWrongBook(db, { packId: 'library-test' })
    expect(inside.map((item) => item.w)).toContain('apple')
    expect(inside.find((item) => item.w === 'apple')?.wrongCount).toBe(5)

    for (let index = 5; index < 7; index += 1) await spell('apple', index, 0)
    const outside = await listWrongBook(db, { packId: 'library-test' })
    expect(outside.map((item) => item.w)).not.toContain('apple')
    expect(await get<Record<string, unknown>>(db, 'cards', 'w:library-test:e_aaaaaaaa')).toMatchObject({
      wrong: false,
      wrongCount: 5,
    })
    expect(await count(db, 'events')).toBe(7)
  })

  it('creates and updates favorites without touching FSRS fields', async () => {
    const created = await setFavorite(db, {
      packId: 'library-test',
      eid: 'e_aaaaaaaa',
      fav: true,
      now: 1000,
    })
    expect(created).toMatchObject({ fav: true, favUpdatedAt: 1000, seen: 0 })
    expect(created.due).toBeUndefined()
    expect(created.state).toBeUndefined()

    const updated = await setFavorite(db, {
      packId: 'library-test',
      eid: 'e_aaaaaaac',
      fav: false,
      now: 2000,
    })
    expect(updated).toMatchObject({ fav: false, favUpdatedAt: 2000, due: 123, state: 2 })

    expect((await listFavorites(db, { packId: 'library-test' })).map((item) => item.w)).toEqual([
      'apple',
    ])
    expect(await count(db, 'reviews')).toBe(0)
  })
})
