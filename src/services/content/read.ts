import { hasWordModule, type PackPart, type PoolEntry, type WordPack } from '@/core/pack'
import { get } from '@/platform/idb'

export interface PackRecord extends WordPack {
  status: 'installed' | 'needsUpdate'
  installedAt: number
}

export interface PartMeta {
  partId: string
  name: string
  theme?: string
  order: number
  wordCount: number
}

export interface PackMeta {
  packId: string
  version: string
  name: string
  status: PackRecord['status']
  wordCount: number
  partCount: number
  parts: PartMeta[]
  /** 未归属任何 Part 的词数（pack 没有 parts 或词缺 partId 时用于整除校验） */
  unassignedWordCount: number
}

/** 已安装的词包。真题包与词包共用 `packs` 店（D-175），这里只认词包。 */
export async function getInstalledPack(
  db: IDBDatabase,
  packId: string,
): Promise<PackRecord | undefined> {
  const pack = await get<PackRecord>(db, 'packs', packId)
  return pack?.status === 'installed' && hasWordModule(pack) ? pack : undefined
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

export function packMetaOf(pack: PackRecord): PackMeta {
  const parts: PackPart[] = pack.parts ?? []
  const counts = new Map<string, number>()
  const byEid = new Map(pack.words.map((word) => [word.eid, word]))
  const covered = new Set<string>()

  // D-095：Part 自带 eids 时按 eids 计数；旧包继续按 word.partId 计数。
  for (const part of parts) {
    if (!part.eids) continue
    const valid = part.eids.filter((eid) => byEid.has(eid))
    counts.set(part.partId, valid.length)
    for (const eid of valid) covered.add(eid)
  }
  for (const word of pack.words) {
    if (!word.partId) continue
    const part = parts.find((item) => item.partId === word.partId)
    if (!part || part.eids) continue
    counts.set(part.partId, (counts.get(part.partId) ?? 0) + 1)
    covered.add(word.eid)
  }
  const unassigned = pack.words.filter((word) => !covered.has(word.eid)).length
  return {
    packId: pack.packId,
    version: pack.version,
    name: pack.name,
    status: pack.status,
    wordCount: pack.words.length,
    partCount: parts.length,
    parts: parts.map((part) => ({
      partId: part.partId,
      name: part.name,
      ...(part.theme ? { theme: part.theme } : {}),
      order: part.order,
      wordCount: counts.get(part.partId) ?? 0,
    })),
    unassignedWordCount: unassigned,
  }
}

/**
 * 内容元数据：词数 / Part 数 / 各 Part 词数。
 * 前端标题、进度分母、"共 N 词" 一律取这里，不得写死数字。
 * 包未安装返回 undefined（与 getInstalledPack 一致），调用方走空/错误态。
 */
export async function getPackMeta(
  db: IDBDatabase,
  packId: string,
): Promise<PackMeta | undefined> {
  const pack = await getInstalledPack(db, packId)
  return pack ? packMetaOf(pack) : undefined
}

/** 基础词池状态（D-094：首启只装池，页面据此判断「池是否已就绪」） */
export interface PoolMeta {
  ver: string
  count: number
  sha256: string
  importedAt: number
  deprecatedCount: number
}

export async function getPoolMeta(db: IDBDatabase): Promise<PoolMeta | undefined> {
  const raw = await get<Record<string, unknown>>(db, 'meta', 'pool')
  if (!raw || typeof raw.ver !== 'string') return undefined
  return {
    ver: raw.ver,
    count: Number(raw.count ?? 0),
    sha256: String(raw.sha256 ?? ''),
    importedAt: Number(raw.importedAt ?? 0),
    deprecatedCount: Number(raw.deprecatedCount ?? 0),
  }
}
