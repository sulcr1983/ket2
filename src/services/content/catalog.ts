import {
  overallProgress,
  partProgress,
  type PartProgress,
  type PartProgressMeta,
} from '@/core/part'
import { cardKeyFor, type SessionCard } from '@/core/session'
import { hasWordModule } from '@/core/pack'
import { getAll, get } from '@/platform/idb'
import { getLearningSettings, updateLearningSettings } from '@/services/settings'
import { getPackMeta, packMetaOf, type PackMeta, type PackRecord, type PartMeta } from './read'

/**
 * 词库列表项。词数/Part 数/各 Part 词数一律来自 packMetaOf（与 getPackMeta 单一真源），
 * 页面不得自己从 pack.words 推算。
 */
export interface PackSummary {
  packId: string
  version: string
  name: string
  status: PackRecord['status']
  installedAt: number
  wordCount: number
  partCount: number
  parts: PartMeta[]
}

export interface PackDetailView {
  pack: PackRecord
  overall: { total: number; seen: number; ratio: number }
  parts: PartProgress[]
  progressMeta?: PartProgressMeta
}

export function summarizePack(pack: PackRecord): PackSummary {
  const meta = packMetaOf(pack)
  return {
    packId: meta.packId,
    version: meta.version,
    name: meta.name,
    status: meta.status,
    installedAt: pack.installedAt,
    wordCount: meta.wordCount,
    partCount: meta.partCount,
    parts: meta.parts,
  }
}

export async function listPacks(db: IDBDatabase): Promise<PackSummary[]> {
  const packs = await getAll<PackRecord>(db, 'packs')
  return packs
    .filter(hasWordModule)
    .map(summarizePack)
    .sort((a, b) => a.installedAt - b.installedAt || a.name.localeCompare(b.name))
}

/** 词包原始记录（含 needsUpdate）。真题包走 `services/content/quiz.ts`，不在这里返回。 */
export async function getPack(db: IDBDatabase, packId: string): Promise<PackRecord | undefined> {
  const pack = await get<PackRecord>(db, 'packs', packId)
  return pack && hasWordModule(pack) ? pack : undefined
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

export interface CurrentPackView {
  packId: string
  meta: PackMeta
  detail: PackDetailView
}

/**
 * 当前学习内容包（词库列表进入某个包、首页/背单词首页取默认包都走这里）。
 * 未设置过时返回已安装包中最早安装的一个，保证首启可用。
 * 没有任何已安装包时返回 undefined。
 */
export async function getCurrentPack(db: IDBDatabase): Promise<CurrentPackView | undefined> {
  const settings = await getLearningSettings(db)
  const packId =
    (settings.currentPackId ? (await getPackMeta(db, settings.currentPackId))?.packId : undefined) ??
    (await listPacks(db)).find((pack) => pack.status === 'installed')?.packId
  return packId ? viewOf(db, packId) : undefined
}

async function viewOf(db: IDBDatabase, packId: string): Promise<CurrentPackView | undefined> {
  const meta = await getPackMeta(db, packId)
  if (!meta) return undefined
  const detail = await getPackDetail(db, packId)
  if (!detail) return undefined
  return { packId, meta, detail }
}

/**
 * 切换当前学习内容包。只允许切到已安装的包，避免学到一半指向不存在的包。
 * 返回切换后的当前包视图，前端可直接刷新页面数据，不必再读一次。
 */
export async function setCurrentPack(
  db: IDBDatabase,
  packId: string,
): Promise<CurrentPackView> {
  if (!packId) throw new Error('packId is required')
  if (!(await getPackMeta(db, packId))) throw new Error(`pack not installed: ${packId}`)
  await updateLearningSettings(db, { currentPackId: packId })
  const view = await viewOf(db, packId)
  if (!view) throw new Error(`pack not installed: ${packId}`)
  return view
}
