import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, get, openDatabase, put } from '@/platform/idb'
import { applyPetUnlocks, equipPetItem, getPetShop } from './unlocks'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-pet-unlocks-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

const pet = async () => (await get<Record<string, unknown>>(db, 'pet', 'state')) ?? {}

describe('pet unlocks service (D-209)', () => {
  it('records newly reached thresholds and is idempotent', async () => {
    await put(db, 'pet', { k: 'state', totalStars: 25, energy: 50, dayStreak: 2 })
    expect(await applyPetUnlocks(db)).toEqual({
      deco: ['deco-star', 'deco-crown'],
      acts: ['act-wave', 'act-cheer'],
    })
    expect((await pet()).unlocked).toEqual({
      deco: ['deco-star', 'deco-crown'],
      acts: ['act-wave', 'act-cheer'],
    })

    // 能量回落到 0：动作解锁保留（只增不减），星级与连签等字段不动
    await put(db, 'pet', { k: 'state', totalStars: 25, energy: 0, dayStreak: 2, unlocked: (await pet()).unlocked })
    expect((await applyPetUnlocks(db)).acts).toEqual(['act-wave', 'act-cheer'])
    expect((await pet()).energy).toBe(0)
    expect((await pet()).dayStreak).toBe(2)

    const before = JSON.stringify(await pet())
    await applyPetUnlocks(db)
    expect(JSON.stringify(await pet())).toBe(before)
  })

  it('unlocks nothing for a fresh pet', async () => {
    expect(await applyPetUnlocks(db)).toEqual({ deco: [], acts: [] })
    expect((await pet()).unlocked).toBeUndefined()
  })

  it('equips only unlocked decorations and can clear the equipped one', async () => {
    await put(db, 'pet', { k: 'state', totalStars: 10, energy: 0 })
    await expect(equipPetItem(db, 'deco-crown')).rejects.toThrow(/not unlocked/)
    await expect(equipPetItem(db, 'act-wave')).rejects.toThrow(/not a decoration/)
    await expect(equipPetItem(db, 'nope')).rejects.toThrow(/unknown pet item/)

    await equipPetItem(db, 'deco-star', 5000)
    expect(await pet()).toMatchObject({ equipped: 'deco-star', equippedAt: 5000 })
    expect((await getPetShop(db)).items.find((item) => item.id === 'deco-star')?.equipped).toBe(true)

    await equipPetItem(db, null, 6000)
    expect(await pet()).toMatchObject({ equipped: null, equippedAt: 6000 })
  })

  it('exposes the shop with remaining distance per item', async () => {
    await put(db, 'pet', { k: 'state', totalStars: 4, energy: 12, equipped: 'deco-crown' })
    const shop = await getPetShop(db)
    expect(shop.items).toHaveLength(8)
    expect(shop.totalStars).toBe(4)
    expect(shop.energy).toBe(12)
    const star = shop.items.find((item) => item.id === 'deco-star')!
    expect(star).toMatchObject({ unlocked: false, equipped: false, missing: 6 })
    const wave = shop.items.find((item) => item.id === 'act-wave')!
    expect(wave).toMatchObject({ unlocked: false, missing: 18 })
    // 未解锁的装扮不生效
    expect(shop.equipped).toBeNull()
  })
})
