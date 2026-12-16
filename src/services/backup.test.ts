import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { localDayKey } from '@/kernel/day'
import { closeDatabase, deleteDatabase, getAll, get, openDatabase, put } from '@/platform/idb'
import {
  BackupVersionError,
  assertBackupDocument,
  backupFileName,
  exportBackup,
  getLastBackupAt,
  importBackup,
  markBackupExported,
  parseBackupJson,
  serializeBackup,
  type BackupDocument,
} from './backup'

let name: string
let db: IDBDatabase

const settleTs = 1000

function seedLocal(db: IDBDatabase): Promise<unknown> {
  return Promise.all([
    put(db, 'cards', { key: 'w:ket-core:e_aaaaaaaa', updatedAt: 200, seen: 1 }),
    put(db, 'reviews', { opId: 'op_review_1', cardKey: 'w:ket-core:e_aaaaaaaa', ts: 900 }),
    put(db, 'events', {
      opId: 'op_settle_1',
      ts: settleTs,
      module: 'pet',
      type: 'settlement',
      deviceId: 'dev-test',
      payload: { stars: 3, energyDelta: 12, dayStreak: 1 },
    }),
    put(db, 'pet', {
      k: 'state',
      energy: 12,
      dayStreak: 1,
      lastPlayDay: localDayKey(new Date(settleTs)),
      lastSettledAt: settleTs,
      lastSettlementOpId: 'op_settle_1',
      totalStars: 3,
      totalSettlements: 1,
    }),
    put(db, 'settings', { k: 'learning', wordPerDay: 15, stepOrder: ['recognition'] }),
    put(db, 'settings', { k: 'pet', petEnabled: true }),
    put(db, 'meta', { k: `wordDay:ket-core:${localDayKey(new Date(settleTs))}`, learned: 3 }),
    put(db, 'meta', { k: 'partProgress:ket-core', packId: 'ket-core', parts: { p1: { lastAt: 900 } } }),
    put(db, 'meta', { k: 'device', deviceId: 'device-secret' }),
    put(db, 'meta', { k: 'pool', ver: '2026.12.5.1', sha256: 'a'.repeat(64) }),
    put(db, 'secrets', { k: 'xunfei', apisecret: 'SECRET' }),
    put(db, 'packs', { packId: 'ket-core', status: 'installed', words: [] }),
    put(db, 'backups', { k: 'old', createdAt: 1 }),
    put(db, 'readingProgress', {
      key: 'ket-passages-2026:p1',
      packId: 'ket-passages-2026',
      passageId: 'p1',
      sentenceIndex: 2,
      completedAt: 900,
      updatedAt: 900,
    }),
    put(db, 'quizSessions', { sessionId: 'qz_draft', packId: 'ket-quiz', status: 'draft', updatedAt: 800 }),
    put(db, 'quizSessions', { sessionId: 'qz_done', packId: 'ket-quiz', status: 'submitted', updatedAt: 850 }),
    put(db, 'quizResults', { sessionId: 'qz_done', score: 5, submittedAt: 850 }),
    put(db, 'speakingSessions', { sessionId: 'sp_active', packId: 'ket-speaking', status: 'active', updatedAt: 700 }),
    put(db, 'speakingSessions', { sessionId: 'sp_done', packId: 'ket-speaking', status: 'completed', updatedAt: 750 }),
    put(db, 'speakingResults', { sessionId: 'sp_done', score: 80, completedAt: 750 }),
  ])
}

beforeEach(async () => {
  name = `ket2-backup-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await seedLocal(db)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('backup export/import', () => {
  it('tracks the last successful export without putting it in the document (D-170)', async () => {
    expect(await getLastBackupAt(db)).toBeNull()

    await markBackupExported(db, 12_345)

    expect(await getLastBackupAt(db)).toBe(12_345)
    const document = await exportBackup(db, 5000)
    expect(JSON.stringify(document)).not.toContain('lastExportAt')
  })

  it('exports only the whitelist and excludes secrets/device/pool bodies', async () => {
    const document = await exportBackup(db, 5000)

    expect(document).toMatchObject({
      format: 'xiaos3-backup',
      version: 2,
      exportedAt: 5000,
      meta: { poolVer: '2026.12.5.1' },
    })
    expect(document.cards).toHaveLength(1)
    expect(document.reviews).toHaveLength(1)
    expect(document.events).toHaveLength(1)
    expect(document.settings).toHaveLength(2)
    expect(document.wordDay).toHaveLength(1)
    expect(document.partProgress).toHaveLength(1)
    expect(document.pet).toMatchObject({ energy: 12 })

    const json = JSON.stringify(document)
    expect(json).not.toContain('SECRET')
    expect(json).not.toContain('device-secret')
    expect(json).not.toContain('"secrets"')
    expect(json).not.toContain('"backups"')
    expect(json).not.toContain('"entries"')
    expect(json).not.toContain('"packs"')
    expect(backupFileName(5000)).toMatch(/^xiaos3-backup-\d{4}-\d{2}-\d{2}-\d{6}\.json$/)
  })

  it('restores a full replace into an empty database field by field', async () => {
    const document = await exportBackup(db, 5000)

    closeDatabase(db)
    await deleteDatabase(name)
    db = await openDatabase(name)

    const result = await importBackup(db, document, { mode: 'replace', now: 6000 })
    expect(result).toMatchObject({ mode: 'replace', snapshotKey: 'preImport' })

    expect(await getAll(db, 'cards')).toEqual(document.cards)
    expect(await getAll(db, 'reviews')).toEqual(document.reviews)
    expect(await getAll(db, 'events')).toEqual(document.events)
    expect(await getAll(db, 'settings')).toEqual(document.settings)
    expect(await getAll(db, 'meta', IDBKeyRange.bound('partProgress:', 'partProgress;'))).toEqual(
      document.partProgress,
    )
    expect(await getAll(db, 'meta', IDBKeyRange.bound('wordDay:', 'wordDay;'))).toEqual(
      document.wordDay,
    )
    expect(await get<Record<string, unknown>>(db, 'pet', 'state')).toEqual(document.pet)
    expect(await get(db, 'backups', 'preImport')).toBeTruthy()
  })

  it('replaces pet exactly on full replace, including clearing when imported pet is null', async () => {
    const document = await exportBackup(db, 5000)

    await importBackup(db, { ...document, pet: null }, { mode: 'replace', now: 6000 })
    expect(await get(db, 'pet', 'state')).toBeUndefined()

    await importBackup(db, document, { mode: 'replace', now: 7000 })
    expect(await get(db, 'pet', 'state')).toEqual(document.pet)
  })

  it('merges newer cards, unions reviews/events and replays pet events', async () => {
    const document: BackupDocument = {
      format: 'xiaos3-backup',
      version: 1,
      exportedAt: 7000,
      meta: {},
      cards: [
        { key: 'w:ket-core:e_aaaaaaaa', updatedAt: 100, seen: 1 },
        { key: 'w:ket-core:e_aaaaaaab', updatedAt: 300, seen: 1 },
      ],
      reviews: [
        { opId: 'op_review_1', cardKey: 'w:ket-core:e_aaaaaaaa', ts: 900 },
        { opId: 'op_review_2', cardKey: 'w:ket-core:e_aaaaaaab', ts: 1100 },
      ],
      events: [
        {
          opId: 'op_settle_2',
          ts: 2000,
          module: 'pet',
          type: 'settlement',
          payload: { stars: 2, energyDelta: 6, dayStreak: 2 },
        },
        { opId: 'op_session_1', ts: 2100, module: 'words', type: 'session' },
      ],
      pet: { k: 'state', energy: 6, dayStreak: 2, lastSettledAt: 2000 },
      settings: [{ k: 'learning', wordPerDay: 20 }],
      wordDay: [{ k: `wordDay:ket-core:${localDayKey(new Date(settleTs))}`, learned: 5 }],
      partProgress: [{ k: 'partProgress:ket-core', packId: 'ket-core', parts: { p1: { lastAt: 2000 } } }],
    }

    const result = await importBackup(db, document, { mode: 'merge', now: 8000 })
    expect(result).toMatchObject({ cards: 1, reviews: 1, events: 2, settings: 1 })

    const cards = await getAll<Record<string, unknown>>(db, 'cards')
    expect(cards.find((card) => card.key === 'w:ket-core:e_aaaaaaaa')).toMatchObject({
      updatedAt: 200,
    })
    expect(cards.find((card) => card.key === 'w:ket-core:e_aaaaaaab')).toMatchObject({
      updatedAt: 300,
    })
    expect(await getAll(db, 'reviews')).toHaveLength(2)
    expect(await getAll(db, 'events')).toHaveLength(3)
    expect(await get<Record<string, unknown>>(db, 'settings', 'learning')).toMatchObject({
      wordPerDay: 20,
    })
    expect(await get<Record<string, unknown>>(db, 'pet', 'state')).toMatchObject({
      energy: 18,
      dayStreak: 2,
      totalStars: 5,
      totalSettlements: 2,
      lastSettlementOpId: 'op_settle_2',
      lastSettledAt: 2000,
    })
    expect(await get<Record<string, unknown>>(db, 'meta', 'wordDay:ket-core:' + localDayKey(new Date(settleTs)))).toMatchObject({
      learned: 5,
    })
  })

  it('rejects a backup from a newer schema before writing', async () => {
    const document = await exportBackup(db, 5000)

    await expect(
      importBackup(db, { ...document, version: 3 }, { now: 6000 }),
    ).rejects.toBeInstanceOf(BackupVersionError)
    expect(await get(db, 'backups', 'preImport')).toBeUndefined()
  })

  it('round-trips serialized backups and rejects invalid json', async () => {
    const document = await exportBackup(db, 5000)
    expect(parseBackupJson(serializeBackup(document))).toEqual(document)
    expect(() => parseBackupJson('not json')).toThrow(/invalid backup json/)
    expect(() => parseBackupJson(JSON.stringify({ ...document, version: 3 }))).toThrow(
      BackupVersionError,
    )
  })

  it('rejects malformed records before writing a snapshot', async () => {
    const document = await exportBackup(db, 5000)
    const cases: Array<[string, BackupDocument]> = [
      ['cards key', { ...structuredClone(document), cards: [{ ...document.cards[0], key: '' }] }],
      [
        'reviews opId',
        { ...structuredClone(document), reviews: [{ ...document.reviews[0], opId: '' }] },
      ],
      [
        'events ts',
        { ...structuredClone(document), events: [{ ...document.events[0], ts: 'bad' }] },
      ],
      ['settings k', { ...structuredClone(document), settings: [{ wordPerDay: 1 }] }],
      [
        'wordDay learned',
        { ...structuredClone(document), wordDay: [{ k: 'wordDay:x', learned: -1 }] },
      ],
      [
        'partProgress k',
        { ...structuredClone(document), partProgress: [{ packId: 'x', parts: {} }] },
      ],
    ]

    for (const [label, bad] of cases) {
      await expect(importBackup(db, bad, { now: 6000 }), label).rejects.toThrow(
        /invalid backup record/,
      )
      expect(() => parseBackupJson(JSON.stringify(bad)), label).toThrow(/invalid backup record/)
    }
    expect(await get(db, 'backups', 'preImport')).toBeUndefined()
  })

  it('accepts minimal legacy records and extra fields', () => {
    const document: BackupDocument = {
      format: 'xiaos3-backup',
      version: 1,
      exportedAt: 1,
      meta: {},
      cards: [{ key: 'w:p:e_1', futureField: 1 }],
      reviews: [{ opId: 'op_1', cardKey: 'w:p:e_1', ts: 1 }],
      events: [{ opId: 'op_2', ts: 2, module: 'words' }],
      settings: [{ k: 'learning' }],
      wordDay: [{ k: 'wordDay:p:2026-12-09' }],
      partProgress: [{ k: 'partProgress:p' }],
      pet: null,
    }

    expect(() => assertBackupDocument(document)).not.toThrow()
    expect(parseBackupJson(JSON.stringify(document))).toEqual(document)
  })

  it('exports module progress and terminal sessions only (D-201)', async () => {
    const document = await exportBackup(db, 5000)

    expect(document.readingProgress).toHaveLength(1)
    expect(document.quizSessions?.map((session) => session.sessionId)).toEqual(['qz_done'])
    expect(document.quizResults?.map((result) => result.sessionId)).toEqual(['qz_done'])
    expect(document.speakingSessions?.map((session) => session.sessionId)).toEqual(['sp_done'])
    expect(document.speakingResults?.map((result) => result.sessionId)).toEqual(['sp_done'])
  })

  it('merges module records, keeps local results and skips in-progress sessions', async () => {
    const document: BackupDocument = {
      format: 'xiaos3-backup',
      version: 2,
      exportedAt: 1,
      meta: {},
      cards: [],
      reviews: [],
      events: [],
      pet: null,
      settings: [],
      wordDay: [],
      partProgress: [],
      readingProgress: [
        {
          key: 'ket-passages-2026:p1',
          packId: 'ket-passages-2026',
          passageId: 'p1',
          sentenceIndex: 9,
          completedAt: 500,
          updatedAt: 2000,
        },
      ],
      quizSessions: [{ sessionId: 'qz_done', packId: 'ket-quiz', status: 'submitted', updatedAt: 900 }],
      quizResults: [{ sessionId: 'qz_done', score: 9, submittedAt: 900 }],
      speakingSessions: [{ sessionId: 'sp_active', packId: 'ket-speaking', status: 'active', updatedAt: 900 }],
      speakingResults: [],
    }

    const result = await importBackup(db, document, { mode: 'merge', now: 6000 })
    expect(result).toMatchObject({
      readingProgress: 1,
      quizSessions: 0,
      quizResults: 0,
      speakingSessions: 0,
    })

    expect(await get(db, 'readingProgress', 'ket-passages-2026:p1')).toMatchObject({
      sentenceIndex: 9,
      completedAt: 500,
      updatedAt: 2000,
    })
    expect(await get(db, 'quizResults', 'qz_done')).toMatchObject({ score: 5 })
    expect(await get(db, 'speakingSessions', 'sp_active')).toMatchObject({ status: 'active' })
  })
})
