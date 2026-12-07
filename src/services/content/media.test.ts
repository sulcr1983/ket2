import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { createWordMediaResolver } from './media'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-media-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await put(db, 'entries', { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple' })
  await put(db, 'entries', { eid: 'e_aaaaaaab', slug: 'mystery', w: 'mystery' })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('word media resolver', () => {
  it('returns indexed image/audio/example paths by eid', async () => {
    const resolve = createWordMediaResolver(async () => ({
      schemaVersion: 1,
      poolVer: '2026.12.5.1',
      entries: {
        apple: {
          image: '/content/images/w/apple.png',
          wordAudio: '/content/audio/w/apple.mp3',
          exampleAudio: '/content/audio/w/apple_0.mp3',
        },
      },
    }))
    await expect(resolve(db, 'e_aaaaaaaa')).resolves.toEqual({
      slug: 'apple',
      image: '/content/images/w/apple.png',
      wordAudio: '/content/audio/w/apple.mp3',
      exampleAudio: '/content/audio/w/apple_0.mp3',
    })
  })

  it('keeps audio-only and image-only entries honest', async () => {
    const resolve = createWordMediaResolver(async () => ({
      entries: {
        apple: { image: '/content/images/w/apple.png' },
        mystery: { wordAudio: '/content/audio/w/mystery.mp3' },
      },
    }))
    await expect(resolve(db, 'e_aaaaaaaa')).resolves.toMatchObject({
      image: '/content/images/w/apple.png',
      wordAudio: undefined,
    })
    await expect(resolve(db, 'e_aaaaaaab')).resolves.toMatchObject({
      wordAudio: '/content/audio/w/mystery.mp3',
      image: undefined,
    })
  })

  it('falls back to the audio convention when the index is unavailable', async () => {
    const resolve = createWordMediaResolver(async () => undefined)
    await expect(resolve(db, 'e_aaaaaaaa')).resolves.toEqual({
      slug: 'apple',
      image: undefined,
      wordAudio: '/content/audio/w/apple.mp3',
      exampleAudio: undefined,
    })
  })

  it('returns null for an unknown eid', async () => {
    const resolve = createWordMediaResolver(async () => ({ entries: {} }))
    await expect(resolve(db, 'e_zzzzzzzz')).resolves.toBeNull()
  })
})
