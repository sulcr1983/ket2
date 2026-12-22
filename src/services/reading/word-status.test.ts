import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readingWordKey, readingWordStateOf } from '@/core/reading-word-status'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import {
  getReadingWordStatuses,
  READING_WORD_STATUS_META_KEY,
  setReadingWordStatus,
} from './word-status'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-reading-word-status-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('reading word status (D-248)', () => {
  it('starts empty and persists learning/known/ignored by normalized word', async () => {
    expect(await getReadingWordStatuses(db)).toEqual({})
    await setReadingWordStatus(db, { word: '  Beach ', state: 'learning', now: 1000 })
    await setReadingWordStatus(db, { word: 'beach', state: 'known', now: 2000 })
    const map = await getReadingWordStatuses(db)
    expect(map).toEqual({ beach: { state: 'known', at: 2000 } })
    expect(readingWordStateOf(map, 'BEACH')).toBe('known')
    expect(readingWordStateOf(map, 'museum')).toBeUndefined()
  })

  it('clears one word with null and keeps the rest', async () => {
    await setReadingWordStatus(db, { word: 'museum', state: 'learning', now: 1 })
    await setReadingWordStatus(db, { word: 'river', state: 'ignored', now: 2 })
    const map = await setReadingWordStatus(db, { word: 'museum', state: null })
    expect(map).toEqual({ river: { state: 'ignored', at: 2 } })
    expect(await getReadingWordStatuses(db)).toEqual({ river: { state: 'ignored', at: 2 } })
  })

  it('normalizes curly apostrophes and rejects an empty word', async () => {
    expect(readingWordKey('It\u2019s')).toBe("it's")
    await expect(setReadingWordStatus(db, { word: '   ', state: 'learning' })).rejects.toThrow(
      'word is required',
    )
  })

  it('drops malformed records on read', async () => {
    await put(db, 'meta', {
      k: READING_WORD_STATUS_META_KEY,
      items: {
        good: { state: 'learning', at: 5 },
        bad: { state: 'nope', at: 6 },
        junk: 7,
      },
    })
    expect(await getReadingWordStatuses(db)).toEqual({ good: { state: 'learning', at: 5 } })
  })
})