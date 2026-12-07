import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase } from '@/platform/idb'
import {
  DEFAULT_LEARNING_SETTINGS,
  getLearningSettings,
  updateLearningSettings,
  type LearningGate,
} from '@/services/settings'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-settings-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('learning settings service', () => {
  it('returns defaults when no settings are stored', async () => {
    await expect(getLearningSettings(db)).resolves.toEqual(DEFAULT_LEARNING_SETTINGS)
  })

  it('updates and persists only the learning partition', async () => {
    const updated = await updateLearningSettings(db, {
      wordPerDay: 20,
      revLimit: null,
      stepOrder: ['recognition', 'spelling'],
      spellMode: 'keyboard',
      autoSpeak: false,
      fontSize: 'large',
      currentPackId: 'demo-pack',
    })
    expect(updated).toMatchObject({
      wordPerDay: 20,
      revLimit: null,
      stepOrder: ['recognition', 'spelling'],
      spellMode: 'keyboard',
      autoSpeak: false,
      fontSize: 'large',
      currentPackId: 'demo-pack',
    })
    await expect(getLearningSettings(db)).resolves.toEqual(updated)
  })

  it('keeps currentPackId when another setting changes', async () => {
    await updateLearningSettings(db, { currentPackId: 'demo-pack' })
    const next = await updateLearningSettings(db, { wordPerDay: 10 })
    expect(next.currentPackId).toBe('demo-pack')
    expect(next.wordPerDay).toBe(10)
  })

  it('rejects invalid values', async () => {
    await expect(updateLearningSettings(db, { wordPerDay: 0 })).rejects.toThrow(/wordPerDay/)
    await expect(updateLearningSettings(db, { revLimit: -1 })).rejects.toThrow(/revLimit/)
    await expect(updateLearningSettings(db, { stepOrder: [] })).rejects.toThrow(/stepOrder/)
    await expect(
      updateLearningSettings(db, { stepOrder: ['bogus' as LearningGate] }),
    ).rejects.toThrow(/stepOrder/)
    await expect(updateLearningSettings(db, { spellMode: 'bad' as 'tiles' })).rejects.toThrow(/spellMode/)
  })
})
