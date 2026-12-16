import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import {
  STORES,
  closeDatabase,
  count,
  deleteDatabase,
  get,
  getAll,
  openDatabase,
  put,
  txDone,
} from '@/platform/idb'

const opened: Array<{ db: IDBDatabase; name: string }> = []

afterEach(async () => {
  for (const { db, name } of opened.splice(0)) {
    closeDatabase(db)
    await deleteDatabase(name)
  }
})

describe('production IndexedDB entry', () => {
  it('creates all phase1 stores and card indexes', async () => {
    const name = `ket2-test-${Date.now()}`
    const db = await openDatabase(name)
    opened.push({ db, name })

    expect([...db.objectStoreNames]).toEqual(expect.arrayContaining(Object.keys(STORES)))
    const cardStore = db.transaction('cards', 'readonly').objectStore('cards')
    expect([...cardStore.indexNames]).toEqual(expect.arrayContaining(['due', 'state', 'archived']))
  })

  it('performs a production put/get/count round-trip', async () => {
    const name = `ket2-test-${Date.now()}-crud`
    const db = await openDatabase(name)
    opened.push({ db, name })

    await put(db, 'meta', { k: 'schema', dataSchemaVersion: 1 })
    expect(await get(db, 'meta', 'schema')).toEqual({ k: 'schema', dataSchemaVersion: 1 })
    expect(await count(db, 'meta')).toBe(1)
  })

  it('upgrades a version 1 database without touching existing records', async () => {
    const name = `ket2-test-${Date.now()}-upgrade`
    const legacy = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(name, 1)
      open.onupgradeneeded = () => {
        open.result.createObjectStore('meta', { keyPath: 'k' })
        const events = open.result.createObjectStore('events', { keyPath: 'opId' })
        events.createIndex('ts', 'ts')
        events.createIndex('module', 'module')
      }
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error ?? new Error('legacy open failed'))
    })
    const seed = legacy.transaction('events', 'readwrite')
    const seeded = txDone(seed)
    seed.objectStore('events').put({ opId: 'e1', ts: 1, module: 'words', type: 'spelling' })
    await seeded
    legacy.close()

    const db = await openDatabase(name)
    opened.push({ db, name })

    expect([...db.objectStoreNames]).toEqual(expect.arrayContaining(Object.keys(STORES)))
    const events = db.transaction('events', 'readonly').objectStore('events')
    expect([...events.indexNames]).toEqual(expect.arrayContaining(['ts', 'module', 'type']))
    expect(await get(db, 'events', 'e1')).toMatchObject({ module: 'words', type: 'spelling' })
    expect(await getAll(db, 'events', 'spelling', 'type')).toHaveLength(1)
    expect(await count(db, 'quizQuestions')).toBe(0)
  })

  it('upgrades a version 2 database by adding the reading stores without touching existing records', async () => {
    const name = `ket2-test-${Date.now()}-upgrade-v2`
    const legacy = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(name, 2)
      open.onupgradeneeded = () => {
        open.result.createObjectStore('packs', { keyPath: 'packId' })
        open.result.createObjectStore('quizQuestions', { keyPath: 'key' })
      }
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error ?? new Error('legacy open failed'))
    })
    const seed = legacy.transaction(['packs', 'quizQuestions'], 'readwrite')
    const seeded = txDone(seed)
    seed.objectStore('packs').put({ packId: 'ket-core', status: 'installed' })
    seed.objectStore('quizQuestions').put({ key: 'ket-reading-2026@1:q001', qid: 'q001' })
    await seeded
    legacy.close()

    const db = await openDatabase(name)
    opened.push({ db, name })

    expect([...db.objectStoreNames]).toEqual(expect.arrayContaining(Object.keys(STORES)))
    expect(await get(db, 'packs', 'ket-core')).toMatchObject({ status: 'installed' })
    expect(await get(db, 'quizQuestions', 'ket-reading-2026@1:q001')).toMatchObject({ qid: 'q001' })
    expect(await count(db, 'readingPassages')).toBe(0)
    const progress = db.transaction('readingProgress', 'readonly').objectStore('readingProgress')
    expect([...progress.indexNames]).toEqual(expect.arrayContaining(['packId']))
  })

  it('upgrades a version 3 database by adding the speaking stores without touching existing records', async () => {
    const name = `ket2-test-${Date.now()}-upgrade-v3`
    const legacy = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(name, 3)
      open.onupgradeneeded = () => {
        open.result.createObjectStore('packs', { keyPath: 'packId' })
        open.result.createObjectStore('readingProgress', { keyPath: 'key' })
      }
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error ?? new Error('legacy open failed'))
    })
    const seed = legacy.transaction(['packs', 'readingProgress'], 'readwrite')
    const seeded = txDone(seed)
    seed.objectStore('packs').put({ packId: 'ket-core', status: 'installed' })
    seed.objectStore('readingProgress').put({ key: 'ket-passages-2026:cefr-a2-1-s1', sentenceIndex: 2 })
    await seeded
    legacy.close()

    const db = await openDatabase(name)
    opened.push({ db, name })

    expect([...db.objectStoreNames]).toEqual(expect.arrayContaining(Object.keys(STORES)))
    expect(await get(db, 'packs', 'ket-core')).toMatchObject({ status: 'installed' })
    expect(await get(db, 'readingProgress', 'ket-passages-2026:cefr-a2-1-s1')).toMatchObject({
      sentenceIndex: 2,
    })
    expect(await count(db, 'speakingScenes')).toBe(0)
    expect(await count(db, 'speakingSessions')).toBe(0)
    expect(await count(db, 'speakingResults')).toBe(0)
    const sessions = db.transaction('speakingSessions', 'readonly').objectStore('speakingSessions')
    expect([...sessions.indexNames]).toEqual(expect.arrayContaining(['sceneId', 'packId', 'status']))
    const scenes = db.transaction('speakingScenes', 'readonly').objectStore('speakingScenes')
    expect([...scenes.indexNames]).toEqual(expect.arrayContaining(['packId']))
  })

  it('upgrades a version 4 database by adding the sync store and the card updatedAt index (D-201)', async () => {
    const name = `ket2-test-${Date.now()}-upgrade-v4`
    const legacy = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(name, 4)
      open.onupgradeneeded = () => {
        const cards = open.result.createObjectStore('cards', { keyPath: 'key' })
        cards.createIndex('due', 'due')
        cards.createIndex('state', 'state')
        cards.createIndex('archived', 'archived')
        open.result.createObjectStore('reviews', { keyPath: 'opId' })
      }
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error ?? new Error('legacy open failed'))
    })
    const seed = legacy.transaction('cards', 'readwrite')
    const seeded = txDone(seed)
    seed.objectStore('cards').put({ key: 'w:ket-core:e_aaaaaaaa', updatedAt: 42, seen: 1 })
    await seeded
    legacy.close()

    const db = await openDatabase(name)
    opened.push({ db, name })

    expect([...db.objectStoreNames]).toEqual(expect.arrayContaining(Object.keys(STORES)))
    const cardStore = db.transaction('cards', 'readonly').objectStore('cards')
    expect([...cardStore.indexNames]).toEqual(expect.arrayContaining(['updatedAt']))
    expect(await get(db, 'cards', 'w:ket-core:e_aaaaaaaa')).toMatchObject({ updatedAt: 42, seen: 1 })
    expect(await count(db, 'sync')).toBe(0)
  })
})
