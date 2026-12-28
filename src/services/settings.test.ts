import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase } from '@/platform/idb'
import {
  DEFAULT_LEARNING_SETTINGS,
  applyGatePreset,
  applyPackGatePreset,
  getGateConfig,
  getLearningSettings,
  updateLearningSettings,
  updatePackGateModules,
} from '@/services/settings'
import type { GatePreset, LearningGate } from '@/core/gates'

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

  it('keeps currentGamePackId when another setting changes (D-337)', async () => {
    await updateLearningSettings(db, { currentGamePackId: 'game-pack' })
    const next = await updateLearningSettings(db, { wordPerDay: 12 })
    expect(next.currentGamePackId).toBe('game-pack')
    expect(next.wordPerDay).toBe(12)
  })

  it('accepts manual quota values beyond the presets with no upper bound (D-206)', async () => {
    const next = await updateLearningSettings(db, { wordPerDay: 137, revLimit: 5000 })
    expect(next.wordPerDay).toBe(137)
    expect(next.revLimit).toBe(5000)
    await expect(getLearningSettings(db)).resolves.toMatchObject({ wordPerDay: 137, revLimit: 5000 })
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

  it('resolves gate layers L3 > L2 > L1 > factory and applies presets', async () => {
    await updateLearningSettings(db, { modulesL1: { card: 'off', reading: 'off' } })
    await updatePackGateModules(db, 'pack-a', { card: 'on', reading: 'off' })

    const packA = await getGateConfig(db, 'pack-a', { reading: 'on' })
    expect(packA.modules).toEqual({ recognition: 'on', card: 'on', reading: 'on', spelling: 'on' })
    expect(packA.stepOrder).toEqual(['recognition', 'card', 'reading', 'spelling'])

    const packB = await getGateConfig(db, 'pack-b')
    expect(packB.modules).toEqual({ recognition: 'on', card: 'off', reading: 'off', spelling: 'on' })
    expect(packB.stepOrder).toEqual(['recognition', 'spelling'])

    const preset = await applyGatePreset(db, 'recognition-spelling')
    expect(preset.modulesL1).toEqual({
      recognition: 'on',
      card: 'off',
      reading: 'off',
      spelling: 'on',
    })
    expect((await getGateConfig(db, 'pack-b')).stepOrder).toEqual(['recognition', 'spelling'])

    await updatePackGateModules(db, 'pack-a', null)
    expect((await getLearningSettings(db)).byPack['pack-a']).toBeUndefined()
  })

  it('applies a preset to the current pack layer only', async () => {
    const result = await applyPackGatePreset(db, 'pack-x', 'recognition-only')
    expect(result.byPack['pack-x']).toEqual({
      recognition: 'on',
      card: 'off',
      reading: 'off',
      spelling: 'off',
    })
    expect(result.modulesL1).toEqual({})

    await expect(
      applyPackGatePreset(db, 'pack-x', 'bogus' as GatePreset),
    ).rejects.toThrow(/preset/)
  })

  it('rejects invalid gate layers and orders', async () => {
    await expect(
      updateLearningSettings(db, { modulesL1: { recognition: 'off' } }),
    ).rejects.toThrow(/recognition/)
    await expect(
      updateLearningSettings(db, { byPack: { p: { card: 'maybe' as unknown as 'on' } } }),
    ).rejects.toThrow(/gate state/)
    await expect(
      updateLearningSettings(db, { stepOrder: ['card', 'reading'] }),
    ).rejects.toThrow(/recognition/)
    await expect(updatePackGateModules(db, 'p', { recognition: 'off' })).rejects.toThrow(/recognition/)
  })
})
