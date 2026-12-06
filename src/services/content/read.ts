import type { PoolEntry, WordPack } from '@/core/pack'
import { get } from '@/platform/idb'

export interface PackRecord extends WordPack {
  status: 'installed' | 'needsUpdate'
  installedAt: number
}

export async function getInstalledPack(
  db: IDBDatabase,
  packId: string,
): Promise<PackRecord | undefined> {
  const pack = await get<PackRecord>(db, 'packs', packId)
  return pack?.status === 'installed' ? pack : undefined
}

export async function getEntry(db: IDBDatabase, eid: string): Promise<PoolEntry | undefined> {
  return get<PoolEntry>(db, 'entries', eid)
}

export async function getPackEntries(db: IDBDatabase, pack: PackRecord): Promise<PoolEntry[]> {
  const entries = await Promise.all(pack.words.map((word) => getEntry(db, word.eid)))
  return entries.filter((entry): entry is PoolEntry => Boolean(entry))
}

export async function getCard(db: IDBDatabase, cardKey: string) {
  return get<Record<string, unknown>>(db, 'cards', cardKey)
}
