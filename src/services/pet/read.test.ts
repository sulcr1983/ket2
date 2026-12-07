import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { getPetView } from '@/services/pet/read'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-pet-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('pet read service', () => {
  it('returns a safe default when no pet state exists', async () => {
    await expect(getPetView(db)).resolves.toEqual({
      enabled: true,
      state: { energy: 0, dayStreak: 0, totalStars: 0, totalSettlements: 0 },
    })
  })

  it('normalizes stored state and reads the pet switch', async () => {
    await put(db, 'pet', { k: 'state', energy: 150, dayStreak: -1, totalStars: 3, totalSettlements: 2 })
    await put(db, 'settings', { k: 'pet', petEnabled: false })
    const view = await getPetView(db)
    expect(view.enabled).toBe(false)
    expect(view.state).toMatchObject({ energy: 100, dayStreak: 0, totalStars: 3, totalSettlements: 2 })
  })
})
