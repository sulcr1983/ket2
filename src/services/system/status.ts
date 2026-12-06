import { closeDatabase, count, openDatabase } from '@/platform/idb'

export interface StorageStatus {
  ok: boolean
  cards: number
  error?: string
}

export async function readStorageStatus(): Promise<StorageStatus> {
  let db: IDBDatabase | undefined
  try {
    db = await openDatabase()
    return { ok: true, cards: await count(db, 'cards') }
  } catch (error) {
    return {
      ok: false,
      cards: 0,
      error: error instanceof Error ? error.message : 'IndexedDB unavailable',
    }
  } finally {
    if (db) closeDatabase(db)
  }
}
