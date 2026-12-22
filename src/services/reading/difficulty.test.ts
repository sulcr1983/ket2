import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { analyzePassageDifficulty } from './difficulty'
import { setReadingWordStatus } from './word-status'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-reading-difficulty-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

async function seedEntries(): Promise<void> {
  await put(db, 'entries', { eid: 'e_aaaaaaaa', slug: 'the', w: 'the', cefr: 'A1', frq: 1 })
  await put(db, 'entries', { eid: 'e_aaaaaaab', slug: 'beach', w: 'beach', cefr: 'A1', frq: 1937 })
  await put(db, 'entries', { eid: 'e_aaaaaaac', slug: 'cat', w: 'cat', cefr: 'A1', frq: 900 })
  await put(db, 'entries', { eid: 'e_aaaaaaad', slug: 'dinosaur', w: 'dinosaur', cefr: 'B1', frq: 5000 })
}

describe('passage difficulty service (D-249)', () => {
  it('looks up passage words in the pool and reports coverage/new-word ratio', async () => {
    await seedEntries()
    const passage = {
      level: 'A2',
      sentences: [
        { sid: 'p1-s1', i: 0, en: 'The dinosaur ate the beach cat.', zh: '', audio: '', keyWords: [] },
      ],
    }
    const report = await analyzePassageDifficulty(db, passage)
    expect(report.totalWords).toBe(6)
    expect(report.coverage).toBeCloseTo(5 / 6)
    expect(report.newWordRatio).toBeCloseTo(2 / 6)
    expect(report.topUnknown).toEqual(['the', 'cat', 'beach', 'dinosaur'])
  })

  it('excludes known words from the high-frequency unknown list', async () => {
    await seedEntries()
    await setReadingWordStatus(db, { word: 'dinosaur', state: 'known', now: 1 })
    const passage = {
      level: 'A2',
      sentences: [{ sid: 'p1-s1', i: 0, en: 'The dinosaur ate the beach cat.', zh: '', audio: '', keyWords: [] }],
    }
    const report = await analyzePassageDifficulty(db, passage)
    expect(report.topUnknown).toEqual(['the', 'cat', 'beach'])
  })
})