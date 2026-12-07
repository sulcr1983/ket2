import { describe, expect, it } from 'vitest'
import {
  getStorageInfo,
  hasSpaceFor,
  requestPersistentStorage,
  type StorageManagerLike,
} from './storage'

describe('storage persistence and quota', () => {
  it('reports unsupported managers honestly', async () => {
    expect(await getStorageInfo({})).toEqual({ supported: false, persisted: null })
    await expect(requestPersistentStorage({})).resolves.toBe(false)
    expect(hasSpaceFor({ supported: false, persisted: null }, 10_000)).toBe(true)
  })

  it('reads estimate and persisted state', async () => {
    const manager: StorageManagerLike = {
      estimate: async () => ({ quota: 1000, usage: 400 }),
      persisted: async () => true,
    }
    await expect(getStorageInfo(manager)).resolves.toEqual({
      supported: true,
      persisted: true,
      quota: 1000,
      usage: 400,
      free: 600,
    })
  })

  it('requests persistence and checks free space', async () => {
    await expect(requestPersistentStorage({ persist: async () => true })).resolves.toBe(true)
    await expect(requestPersistentStorage({ persist: async () => false })).resolves.toBe(false)
    await expect(
      requestPersistentStorage({
        persist: async () => {
          throw new Error('denied')
        },
      }),
    ).resolves.toBe(false)

    expect(hasSpaceFor({ supported: true, persisted: null, free: 100 }, 100)).toBe(true)
    expect(hasSpaceFor({ supported: true, persisted: null, free: 100 }, 101)).toBe(false)
    expect(hasSpaceFor({ supported: true, persisted: null }, 999_999)).toBe(true)
  })
})
