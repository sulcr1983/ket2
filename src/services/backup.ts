import { replayPetSettlements, type SettlementEventRecord } from '@/core/pet-replay'
import {
  isTerminalSession,
  mergeImmutable,
  mergeReadingProgress,
  type SyncKind,
} from '@/core/sync-merge'
import { localDayKey } from '@/kernel/day'
import { getAll, get, idbRequest, put, txDone } from '@/platform/idb'

export const BACKUP_FORMAT = 'xiaos3-backup'
/** version 2（D-201）：新增三模块结果 / 进度分区；version 1 仍可导入。 */
export const BACKUP_VERSION = 2

type RecordValue = Record<string, unknown>

export interface BackupDocument {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: number
  meta: {
    schema?: unknown
    poolVer?: string
  }
  cards: RecordValue[]
  reviews: RecordValue[]
  events: RecordValue[]
  pet: RecordValue | null
  settings: RecordValue[]
  wordDay: RecordValue[]
  partProgress: RecordValue[]
  /** version 2 起（D-201）：阅读进度；version 1 备份没有该分区。 */
  readingProgress?: RecordValue[]
  /** 只含已提交会话（草稿是本机状态）。 */
  quizSessions?: RecordValue[]
  quizResults?: RecordValue[]
  /** 只含已完成会话。 */
  speakingSessions?: RecordValue[]
  speakingResults?: RecordValue[]
}

export interface ImportOptions {
  mode?: 'merge' | 'replace'
  now?: number
}

export interface ImportResult {
  mode: 'merge' | 'replace'
  snapshotKey: string
  cards: number
  reviews: number
  events: number
  settings: number
  wordDay: number
  partProgress: number
  readingProgress: number
  quizSessions: number
  quizResults: number
  speakingSessions: number
  speakingResults: number
}

export class BackupVersionError extends Error {}

function isObject(value: unknown): value is RecordValue {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isStringArray(value: unknown): value is RecordValue[] {
  return Array.isArray(value) && value.every(isObject)
}

type BackupSection = 'cards' | 'reviews' | 'events' | 'settings' | 'wordDay' | 'partProgress'

const BACKUP_SECTIONS: readonly BackupSection[] = [
  'cards',
  'reviews',
  'events',
  'settings',
  'wordDay',
  'partProgress',
]

type OptionalSection = 'readingProgress' | 'quizSessions' | 'quizResults' | 'speakingSessions' | 'speakingResults'

const OPTIONAL_SECTIONS: readonly OptionalSection[] = [
  'readingProgress',
  'quizSessions',
  'quizResults',
  'speakingSessions',
  'speakingResults',
]

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isDateLike(value: unknown): boolean {
  if (value instanceof Date) return !Number.isNaN(value.getTime())
  return isNonEmptyString(value) || isFiniteNumber(value)
}

function assertRecordField(
  section: BackupSection | OptionalSection,
  index: number,
  record: RecordValue,
  field: string,
  check: (value: unknown) => boolean,
  expected: string,
  required = false,
): void {
  const value = record[field]
  if (value === undefined || value === null) {
    if (required) {
      throw new Error(`invalid backup record: ${section}[${index}].${field} (${expected})`)
    }
    return
  }
  if (!check(value)) {
    throw new Error(`invalid backup record: ${section}[${index}].${field} (${expected})`)
  }
}

const SECTION_VALIDATORS: Record<
  BackupSection,
  (record: RecordValue, index: number) => void
> = {
  cards: (record, index) => {
    assertRecordField('cards', index, record, 'key', isNonEmptyString, 'non-empty string', true)
    for (const field of ['packId', 'eid']) {
      assertRecordField('cards', index, record, field, isNonEmptyString, 'non-empty string')
    }
    for (const field of [
      'updatedAt',
      'createdAt',
      'seen',
      'state',
      'stability',
      'difficulty',
      'elapsed_days',
      'scheduled_days',
      'reps',
      'lapses',
      'learning_steps',
      'wrongCount',
      'wrongUpdatedAt',
      'favUpdatedAt',
    ]) {
      assertRecordField('cards', index, record, field, isFiniteNumber, 'finite number')
    }
    for (const field of ['due', 'last_review']) {
      assertRecordField('cards', index, record, field, isDateLike, 'date string or timestamp')
    }
    for (const field of ['wrong', 'fav', 'archived', 'legacy']) {
      assertRecordField('cards', index, record, field, (value) => typeof value === 'boolean', 'boolean')
    }
    assertRecordField(
      'cards',
      index,
      record,
      'task',
      (value) => value === null || isNonEmptyString(value),
      'non-empty string or null',
    )
  },
  reviews: (record, index) => {
    assertRecordField('reviews', index, record, 'opId', isNonEmptyString, 'non-empty string', true)
    assertRecordField('reviews', index, record, 'cardKey', isNonEmptyString, 'non-empty string', true)
    assertRecordField('reviews', index, record, 'ts', isFiniteNumber, 'finite number', true)
    for (const field of [
      'module',
      'rating',
      'deviceId',
      'poolVer',
      'fsrsVersion',
      'baseRef',
      'mode',
    ]) {
      assertRecordField('reviews', index, record, field, isNonEmptyString, 'non-empty string')
    }
    for (const field of ['nextState', 'snapshot']) {
      assertRecordField('reviews', index, record, field, isObject, 'object')
    }
  },
  events: (record, index) => {
    assertRecordField('events', index, record, 'opId', isNonEmptyString, 'non-empty string', true)
    assertRecordField('events', index, record, 'ts', isFiniteNumber, 'finite number', true)
    assertRecordField('events', index, record, 'module', isNonEmptyString, 'non-empty string', true)
    for (const field of ['type', 'deviceId']) {
      assertRecordField('events', index, record, field, isNonEmptyString, 'non-empty string')
    }
    assertRecordField('events', index, record, 'payload', isObject, 'object')
  },
  settings: (record, index) => {
    assertRecordField('settings', index, record, 'k', isNonEmptyString, 'non-empty string', true)
  },
  wordDay: (record, index) => {
    assertRecordField('wordDay', index, record, 'k', isNonEmptyString, 'non-empty string', true)
    assertRecordField(
      'wordDay',
      index,
      record,
      'learned',
      (value) => isFiniteNumber(value) && value >= 0,
      'non-negative finite number',
    )
    assertRecordField('wordDay', index, record, 'updatedAt', isFiniteNumber, 'finite number')
  },
  partProgress: (record, index) => {
    assertRecordField(
      'partProgress',
      index,
      record,
      'k',
      isNonEmptyString,
      'non-empty string',
      true,
    )
    assertRecordField('partProgress', index, record, 'packId', isNonEmptyString, 'non-empty string')
    assertRecordField('partProgress', index, record, 'parts', isObject, 'object')
  },
}

const OPTIONAL_VALIDATORS: Record<OptionalSection, (record: RecordValue, index: number) => void> = {
  readingProgress: (record, index) => {
    assertRecordField('readingProgress', index, record, 'key', isNonEmptyString, 'non-empty string', true)
    assertRecordField('readingProgress', index, record, 'passageId', isNonEmptyString, 'non-empty string')
    assertRecordField('readingProgress', index, record, 'sentenceIndex', isFiniteNumber, 'finite number')
  },
  quizSessions: (record, index) => {
    assertRecordField('quizSessions', index, record, 'sessionId', isNonEmptyString, 'non-empty string', true)
    assertRecordField('quizSessions', index, record, 'status', isNonEmptyString, 'non-empty string')
  },
  quizResults: (record, index) => {
    assertRecordField('quizResults', index, record, 'sessionId', isNonEmptyString, 'non-empty string', true)
  },
  speakingSessions: (record, index) => {
    assertRecordField('speakingSessions', index, record, 'sessionId', isNonEmptyString, 'non-empty string', true)
    assertRecordField('speakingSessions', index, record, 'status', isNonEmptyString, 'non-empty string')
  },
  speakingResults: (record, index) => {
    assertRecordField('speakingResults', index, record, 'sessionId', isNonEmptyString, 'non-empty string', true)
  },
}

export function assertBackupDocument(value: unknown): asserts value is BackupDocument {
  if (!isObject(value) || value.format !== BACKUP_FORMAT) {
    throw new Error('unsupported backup format')
  }
  const version = Number(value.version)
  if (!Number.isInteger(version) || version < 1) throw new Error('invalid backup version')
  if (version > BACKUP_VERSION) throw new BackupVersionError('backup schema is newer than app')
  for (const section of BACKUP_SECTIONS) {
    const records = value[section]
    if (!isStringArray(records)) throw new Error(`invalid backup section: ${section}`)
    records.forEach((record, index) => SECTION_VALIDATORS[section](record, index))
  }
  for (const section of OPTIONAL_SECTIONS) {
    const records = value[section]
    if (records === undefined || records === null) continue
    if (!isStringArray(records)) throw new Error(`invalid backup section: ${section}`)
    records.forEach((record, index) => OPTIONAL_VALIDATORS[section](record, index))
  }
  if (value.pet !== null && !isObject(value.pet)) throw new Error('invalid backup section: pet')
}

export function serializeBackup(document: BackupDocument): string {
  assertBackupDocument(document)
  return JSON.stringify(document)
}

export function parseBackupJson(text: string): BackupDocument {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('invalid backup json')
  }
  assertBackupDocument(value)
  return value
}

export async function exportBackup(db: IDBDatabase, now = Date.now()): Promise<BackupDocument> {
  const [
    cards,
    reviews,
    events,
    settings,
    metaRecords,
    pet,
    readingProgress,
    quizSessions,
    quizResults,
    speakingSessions,
    speakingResults,
  ] = await Promise.all([
    getAll<RecordValue>(db, 'cards'),
    getAll<RecordValue>(db, 'reviews'),
    getAll<RecordValue>(db, 'events'),
    getAll<RecordValue>(db, 'settings'),
    getAll<RecordValue>(db, 'meta'),
    get<RecordValue>(db, 'pet', 'state'),
    getAll<RecordValue>(db, 'readingProgress'),
    getAll<RecordValue>(db, 'quizSessions'),
    getAll<RecordValue>(db, 'quizResults'),
    getAll<RecordValue>(db, 'speakingSessions'),
    getAll<RecordValue>(db, 'speakingResults'),
  ])
  const meta = await get<RecordValue>(db, 'meta', 'pool')
  const metaByKey = new Map(metaRecords.map((record) => [String(record.k), record]))
  const wordDay = metaRecords.filter((record) => String(record.k ?? '').startsWith('wordDay:'))
  const partProgress = metaRecords.filter((record) =>
    String(record.k ?? '').startsWith('partProgress:'),
  )

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now,
    meta: {
      schema: metaByKey.get('schema'),
      poolVer: typeof meta?.ver === 'string' ? meta.ver : undefined,
    },
    cards,
    reviews,
    events,
    pet: pet ?? null,
    settings,
    wordDay,
    partProgress,
    readingProgress,
    // 草稿 / 进行中会话是本机状态，不进备份（D-201）。
    quizSessions: quizSessions.filter((record) => isTerminalSession('quizSession', record)),
    quizResults,
    speakingSessions: speakingSessions.filter((record) => isTerminalSession('speakingSession', record)),
    speakingResults,
  }
}

function cardTimestamp(card: RecordValue): number {
  const value = Number(card.updatedAt ?? card.createdAt ?? 0)
  return Number.isFinite(value) ? value : 0
}

function petTimestamp(pet: RecordValue | null): number {
  const value = Number(pet?.lastSettledAt ?? 0)
  return Number.isFinite(value) ? value : 0
}

async function snapshotBeforeImport(db: IDBDatabase, now: number): Promise<string> {
  const key = 'preImport'
  const document = await exportBackup(db, now)
  await put(db, 'backups', { k: key, createdAt: now, document })
  return key
}

function mergePet(
  localPet: RecordValue | null,
  importedPet: RecordValue | null,
  events: RecordValue[],
): RecordValue | null {
  const replayed = replayPetSettlements(events as unknown as SettlementEventRecord[])
  if (replayed) {
    return {
      ...(localPet ?? {}),
      ...(importedPet ?? {}),
      k: 'state',
      ...replayed,
      name:
        typeof importedPet?.name === 'string'
          ? importedPet.name
          : typeof localPet?.name === 'string'
            ? localPet.name
            : undefined,
    }
  }
  if (!localPet) return importedPet
  if (!importedPet) return localPet
  return petTimestamp(importedPet) > petTimestamp(localPet) ? importedPet : localPet
}

/** D-112：批量写入，避免逐条 await 的串行往返；每批 2000 控制内存峰值 */
async function putAll<T>(store: IDBObjectStore, items: T[], batchSize = 2000): Promise<void> {
  for (let i = 0; i < items.length; i += batchSize) {
    await Promise.all(items.slice(i, i + batchSize).map((item) => idbRequest(store.put(item))))
  }
}

export async function importBackup(
  db: IDBDatabase,
  document: BackupDocument,
  options: ImportOptions = {},
): Promise<ImportResult> {
  assertBackupDocument(document)
  const now = options.now ?? Date.now()
  const mode = options.mode ?? 'merge'
  const snapshotKey = await snapshotBeforeImport(db, now)

  const tx = db.transaction(
    [
      'cards',
      'reviews',
      'events',
      'pet',
      'settings',
      'meta',
      'readingProgress',
      'quizSessions',
      'quizResults',
      'speakingSessions',
      'speakingResults',
    ],
    'readwrite',
  )
  const done = txDone(tx)
  const cards = tx.objectStore('cards')
  const reviews = tx.objectStore('reviews')
  const events = tx.objectStore('events')
  const petStore = tx.objectStore('pet')
  const settings = tx.objectStore('settings')
  const meta = tx.objectStore('meta')
  const readingStore = tx.objectStore('readingProgress')
  const quizSessionsStore = tx.objectStore('quizSessions')
  const quizResultsStore = tx.objectStore('quizResults')
  const speakingSessionsStore = tx.objectStore('speakingSessions')
  const speakingResultsStore = tx.objectStore('speakingResults')

  try {
    const localCards = (await idbRequest(cards.getAll())) as RecordValue[]
    const localReviews = (await idbRequest(reviews.getAll())) as RecordValue[]
    const localEvents = (await idbRequest(events.getAll())) as RecordValue[]
    const localPet = (await idbRequest(petStore.get('state'))) as RecordValue | undefined
    const localMeta = (await idbRequest(meta.getAll())) as RecordValue[]

    const applyCards = async (): Promise<number> => {
      if (mode === 'replace') {
        await idbRequest(cards.clear())
        await putAll(cards, document.cards)
        return document.cards.length
      }
      const byKey = new Map(localCards.map((card) => [String(card.key), card]))
      const toWrite = document.cards.filter((incoming) => {
        const key = String(incoming.key ?? '')
        if (!key) return false
        const local = byKey.get(key)
        return !local || cardTimestamp(incoming) > cardTimestamp(local)
      })
      await putAll(cards, toWrite)
      return toWrite.length
    }

    const applyUnion = async (
      store: IDBObjectStore,
      incoming: RecordValue[],
      local: RecordValue[],
    ): Promise<number> => {
      if (mode === 'replace') {
        await idbRequest(store.clear())
        await putAll(store, incoming)
        return incoming.length
      }
      const existing = new Set(local.map((record) => String(record.opId)))
      const toWrite = incoming.filter((record) => !existing.has(String(record.opId)))
      await putAll(store, toWrite)
      return toWrite.length
    }

    const writtenCards = await applyCards()
    const writtenReviews = await applyUnion(reviews, document.reviews, localReviews)
    const writtenEvents = await applyUnion(events, document.events, localEvents)

    const unionEvents =
      mode === 'replace'
        ? document.events
        : [
            ...new Map(
              [...localEvents, ...document.events].map((record) => [String(record.opId), record]),
            ).values(),
          ]
    const pet =
      mode === 'replace'
        ? document.pet
          ? { ...document.pet, k: 'state' }
          : null
        : mergePet(localPet ?? null, document.pet, unionEvents)
    if (pet) await idbRequest(petStore.put(pet))
    else if (mode === 'replace') await idbRequest(petStore.clear())

    await idbRequest(settings.clear())
    for (const record of document.settings) await idbRequest(settings.put(record))

    const localDay = new Map(localMeta.map((record) => [String(record.k), record]))
    if (mode === 'replace') {
      for (const record of localMeta) {
        const key = String(record.k ?? '')
        if (key.startsWith('wordDay:') || key.startsWith('partProgress:')) {
          await idbRequest(meta.delete(key))
        }
      }
      for (const record of [...document.wordDay, ...document.partProgress]) {
        await idbRequest(meta.put(record))
      }
    } else {
      for (const record of document.wordDay) {
        const key = String(record.k ?? '')
        if (!key) continue
        const existing = localDay.get(key)
        const learned = Number(record.learned ?? 0)
        const current = Number(existing?.learned ?? 0)
        if (!existing || learned > current) await idbRequest(meta.put(record))
      }
      for (const record of document.partProgress) {
        await idbRequest(meta.put(record))
      }
    }

    // version 2 分区（D-201）：阅读进度取较新位置 + 较早完成时间；成绩与终态会话不可变。
    const incomingReading = document.readingProgress ?? []
    let writtenReading = 0
    if (mode === 'replace') {
      await idbRequest(readingStore.clear())
      await putAll(readingStore, incomingReading)
      writtenReading = incomingReading.length
    } else {
      for (const record of incomingReading) {
        const key = String(record.key ?? '')
        if (!key) continue
        const local = (await idbRequest(readingStore.get(key))) as RecordValue | undefined
        const merged = mergeReadingProgress(local, record)
        if (merged) {
          await idbRequest(readingStore.put(merged))
          writtenReading += 1
        }
      }
    }

    const applyImmutable = async (
      kind: SyncKind,
      store: IDBObjectStore,
      incoming: RecordValue[],
    ): Promise<number> => {
      const isSession = kind === 'quizSession' || kind === 'speakingSession'
      const rows = isSession ? incoming.filter((record) => isTerminalSession(kind, record)) : incoming
      if (mode === 'replace') {
        await idbRequest(store.clear())
        await putAll(store, rows)
        return rows.length
      }
      let written = 0
      for (const record of rows) {
        const id = String(record.sessionId ?? '')
        if (!id) continue
        const local = (await idbRequest(store.get(id))) as RecordValue | undefined
        const merged = mergeImmutable(kind, id, local, record)
        if (merged.record !== local) {
          await idbRequest(store.put(merged.record))
          written += 1
        }
      }
      return written
    }

    const writtenQuizSessions = await applyImmutable('quizSession', quizSessionsStore, document.quizSessions ?? [])
    const writtenQuizResults = await applyImmutable('quizResult', quizResultsStore, document.quizResults ?? [])
    const writtenSpeakingSessions = await applyImmutable(
      'speakingSession',
      speakingSessionsStore,
      document.speakingSessions ?? [],
    )
    const writtenSpeakingResults = await applyImmutable(
      'speakingResult',
      speakingResultsStore,
      document.speakingResults ?? [],
    )

    await done
    return {
      mode,
      snapshotKey,
      cards: writtenCards,
      reviews: writtenReviews,
      events: writtenEvents,
      settings: document.settings.length,
      wordDay: document.wordDay.length,
      partProgress: document.partProgress.length,
      readingProgress: writtenReading,
      quizSessions: writtenQuizSessions,
      quizResults: writtenQuizResults,
      speakingSessions: writtenSpeakingSessions,
      speakingResults: writtenSpeakingResults,
    }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already completed/aborted
    }
    await done.catch(() => {})
    throw error
  }
}

export function backupFileName(now = Date.now()): string {
  const day = localDayKey(new Date(now))
  const time = new Date(now).toTimeString().slice(0, 8).replace(/:/g, '')
  return `xiaos3-backup-${day}-${time}.json`
}

/** D-170：记录最近一次成功导出，用于「我的」备份卡提醒。 */
const LAST_EXPORT_META_KEY = 'backup:lastExportAt'

export async function markBackupExported(db: IDBDatabase, now = Date.now()): Promise<void> {
  await put(db, 'meta', { k: LAST_EXPORT_META_KEY, at: now })
}

export async function getLastBackupAt(db: IDBDatabase): Promise<number | null> {
  const record = await get<{ at?: number }>(db, 'meta', LAST_EXPORT_META_KEY)
  const at = Number(record?.at)
  return Number.isFinite(at) && at > 0 ? at : null
}
