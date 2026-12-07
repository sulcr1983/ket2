import type { PackPart } from '@/core/pack'
import {
  overallProgress,
  partProgress,
  type PartProgress,
  type PartProgressMeta,
} from '@/core/part'
import { cardKeyFor, type SessionCard } from '@/core/session'
import { getAll, get } from '@/platform/idb'
import type { PackRecord } from './read'

export interface PackSummary {
  packId: string
  version: string
  name: string
  status: PackRecord['status']
  installedAt: number
  wordCount: number
  partCount: number
  parts: PackPart[]
}

export interface PackDetailView {
  pack: PackRecord
  overall: { total: number; seen: number; ratio: number }
  parts: PartProgress[]
  progressMeta?: PartProgressMeta
}

export function summarizePack(pack: PackRecord): PackSummary {
  return {
    packId: pack.packId,
    version: pack.version,
    name: pack.name,
    status: pack.status,
    installedAt: pack.installedAt,
    wordCount: pack.words.length,
    partCount: pack.parts?.length ?? 0,
    parts: pack.parts ?? [],
  }
}

export async function listPacks(db: IDBDatabase): Promise<PackSummary[]> {
  const packs = await getAll<PackRecord>(db, 'packs')
  return packs
    .map(summarizePack)
    .sort((a, b) => a.installedAt - b.installedAt || a.name.localeCompare(b.name))
}

export async function getPack(db: IDBDatabase, packId: string): Promise<PackRecord | undefined> {
  return get<PackRecord>(db, 'packs', packId)
}

export async function getPartProgressMeta(
  db: IDBDatabase,
  packId: string,
): Promise<PartProgressMeta | undefined> {
  return get<PartProgressMeta>(db, 'meta', `partProgress:${packId}`)
}

export async function getSeenEids(db: IDBDatabase, pack: PackRecord): Promise<Set<string>> {
  const keyToEid = new Map(pack.words.map((word) => [cardKeyFor(pack.packId, word), word.eid]))
  const cards = await getAll<SessionCard>(
    db,
    'cards',
    IDBKeyRange.bound(`w:${pack.packId}:`, `w:${pack.packId}:\uffff`),
  )
  const seen = new Set<string>()
  for (const card of cards) {
    const eid = keyToEid.get(card.key)
    if (eid && card.seen) seen.add(eid)
  }
  return seen
}

export async function getPackDetail(
  db: IDBDatabase,
  packId: string,
): Promise<PackDetailView | undefined> {
  const pack = await getPack(db, packId)
  if (!pack) return undefined
  const seen = await getSeenEids(db, pack)
  return {
    pack,
    overall: overallProgress(pack, seen),
    parts: partProgress(pack, seen),
    progressMeta: await getPartProgressMeta(db, packId),
  }
}
