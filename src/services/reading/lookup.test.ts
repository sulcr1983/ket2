import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, count, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { getWordEntries, lookupWord } from './lookup'

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-reading-lookup-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await put(db, 'entries', { eid: 'e_aaaaaaaa', slug: 'book', w: 'book', ph: 'bʊk', zh: '书', aliases: [] })
  await put(db, 'entries', { eid: 'e_aaaaaaab', slug: 'story', w: 'story', ph: 'ˈstɔːri', zh: '故事', aliases: [] })
  await put(db, 'entries', { eid: 'e_aaaaaaac', slug: 'use', w: 'use', zh: '使用', aliases: [] })
  await put(db, 'entries', { eid: 'e_aaaaaaad', slug: 'us', w: 'us', zh: '我们', aliases: [] })
  await put(db, 'entries', { eid: 'e_aaaaaaae', slug: 'colour', w: 'colour', zh: '颜色', aliases: ['color'] })
  await put(db, 'entries', { eid: 'e_aaaaaaaf', slug: 'monday', w: 'Monday', zh: '星期一', aliases: [] })
  await put(db, 'entries', { eid: 'e_aaaaaaag', slug: 'ice_cream', w: 'ice cream', zh: '冰淇淋', aliases: ['ice_cream'] })
  await put(db, 'entries', { eid: 'e_aaaaaaah', slug: 'reilly', w: 'Reilly', zh: '赖利', aliases: [] })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('reading word lookup (AC-R03)', () => {
  it('finds a tapped word by headword, alias and case variant', async () => {
    const exact = await lookupWord(db, 'Book')
    expect(exact).toMatchObject({ status: 'found', word: 'Book', matched: { w: 'book', via: 'exact' } })
    expect(exact.entry).toMatchObject({ eid: 'e_aaaaaaaa', ph: 'bʊk', zh: '书' })

    expect(await lookupWord(db, 'color')).toMatchObject({
      status: 'found',
      matched: { w: 'colour', via: 'alias' },
    })
    expect(await lookupWord(db, 'monday')).toMatchObject({
      status: 'found',
      matched: { w: 'Monday', via: 'exact' },
    })
  })

  it('resolves an inflected form only when exactly one candidate is in the pool', async () => {
    expect(await lookupWord(db, 'books')).toMatchObject({
      status: 'found',
      matched: { w: 'book', via: 'lemma' },
    })
    expect(await lookupWord(db, 'stories')).toMatchObject({
      status: 'found',
      matched: { w: 'story', via: 'lemma' },
    })
    expect(await lookupWord(db, "Reilly's")).toMatchObject({ status: 'found', matched: { w: 'Reilly', via: 'lemma' } })
  })

  it('does not guess when a form maps to several headwords', async () => {
    // using → use / us 都是词池里的词：歧义不猜，按查不到处理
    const ambiguous = await lookupWord(db, 'using')
    expect(ambiguous).toEqual({ status: 'missing', word: 'using' })
    expect(ambiguous.entry).toBeUndefined()
  })

  it('returns missing instead of throwing for unknown or punctuation-only input', async () => {
    expect(await lookupWord(db, 'geese')).toEqual({ status: 'missing', word: 'geese' })
    expect(await lookupWord(db, 'zzzz')).toEqual({ status: 'missing', word: 'zzzz' })
    expect(await lookupWord(db, '...')).toEqual({ status: 'missing', word: '...' })
    expect(await lookupWord(db, '')).toEqual({ status: 'missing', word: '' })
  })

  it('never writes learning data', async () => {
    await lookupWord(db, 'books')
    await lookupWord(db, 'using')
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)
    expect(await count(db, 'events')).toBe(0)
  })

  it('reads entries by eid for the key-word list', async () => {
    const entries = await getWordEntries(db, ['e_aaaaaaaa', 'e_missing', 'e_aaaaaaab'])
    expect(entries.map((entry) => entry?.w)).toEqual(['book', undefined, 'story'])
    expect(await getWordEntries(db, [])).toEqual([])
  })
})
