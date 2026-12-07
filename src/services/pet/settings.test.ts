import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, get, openDatabase, put } from '@/platform/idb'
import { getPetSettings, updatePetSettings } from './settings'
import { getPetView } from './read'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-pet-settings-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('pet settings', () => {
  it('defaults to enabled without a name', async () => {
    await expect(getPetSettings(db)).resolves.toEqual({ petEnabled: true, petName: undefined })
  })

  it('updates, trims, clears and isolates the pet partition', async () => {
    await put(db, 'settings', { k: 'learning', wordPerDay: 15 })

    const updated = await updatePetSettings(db, { petEnabled: false, petName: '  小S  ' })
    expect(updated).toEqual({ petEnabled: false, petName: '小S' })
    expect(await get<Record<string, unknown>>(db, 'settings', 'learning')).toMatchObject({
      wordPerDay: 15,
    })

    const cleared = await updatePetSettings(db, { petName: null })
    expect(cleared).toEqual({ petEnabled: false, petName: undefined })

    await expect(
      updatePetSettings(db, { petEnabled: 'no' as unknown as boolean }),
    ).rejects.toThrow(/petEnabled/)
  })

  it('drives the pet view switch', async () => {
    await put(db, 'pet', { k: 'state', energy: 12, dayStreak: 1 })
    await updatePetSettings(db, { petEnabled: false })

    await expect(getPetView(db)).resolves.toMatchObject({
      enabled: false,
      state: { energy: 12, dayStreak: 1 },
    })
  })
})
