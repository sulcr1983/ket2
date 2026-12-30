import {
  overallProgress,
  partProgress,
  partReviewSummary,
  partRoundState,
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
  now: number = Date.now(),
): Promise<PackDetailView | undefined> {
  const pack = await getPack(db, packId)
  if (!pack) return undefined
  const progressMeta = await getPartProgressMeta(db, packId)
  const keyToEid = new Map(pack.words.map((word) => [cardKeyFor(pack.packId, word), word.eid]))
  const cards = await getAll<SessionCard>(
    db,
    'cards',
    IDBKeyRange.bound(`w:${pack.packId}:`, `w:${pack.packId}:\uffff`),
  )
  const seen = new Set<string>()
  const cardByEid = new Map<string, SessionCard>()
  for (const card of cards) {
    const eid = keyToEid.get(card.key)
    if (!eid) continue
    cardByEid.set(eid, card)
    if (card.seen) seen.add(eid)
  }
  // D-333（T-234）：按 Part 聚合待复习 / 已掌握 / 本轮状态（只读，不改任何卡片）。
  const review = partReviewSummary(pack, cardByEid, now)
  const parts = partProgress(pack, seen).map((part) => ({
    ...part,
    due: review[part.partId]?.due ?? 0,
    mastered: review[part.partId]?.mastered ?? 0,
    round: partRoundState(progressMeta?.parts[part.partId]?.lastReviewedAt, progressMeta?.roundStartedAt),
  }))
  return {
    pack,
    overall: overallProgress(pack, seen),
    parts,
    ...(progressMeta ? { progressMeta } : {}),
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

/**
 * D-337 / Phase 3A（D-348）：游戏中心当前词库包（独立指针）。
 * 纯读：只认有效的 currentGamePackId；未初始化或指向已卸载词库时返回 undefined，
 * 由 ensureGamePackId 负责初始化 / 修复并写回。
 * `setGamePackId` 只写游戏指针，**不调用 `setCurrentPack`**，不影响背词进度与关卡配置。
 */
export async function getGamePackId(db: IDBDatabase): Promise<string | undefined> {
  const settings = await getLearningSettings(db)
  const game = settings.currentGamePackId
  if (game && (await getPackMeta(db, game))) return game
  return undefined
}

export async function setGamePackId(db: IDBDatabase, packId: string): Promise<void> {
  if (!packId) throw new Error('packId is required')
  if (!(await getPackMeta(db, packId))) throw new Error(`pack not installed: ${packId}`)
  await updateLearningSettings(db, { currentGamePackId: packId })
}

/**
 * Phase 3A（D-348）：确保游戏词库指针有效（幂等）。
 * - 指针有效 → 直接返回；
 * - 指针缺失（旧用户 / 新装）或指向已卸载词库 → 选一个可用词库（优先当前学习包，其次最早安装包）
 *   写回 currentGamePackId 并返回；只写游戏指针，不碰 currentPackId / 背词进度。
 */
export async function ensureGamePackId(db: IDBDatabase): Promise<string | undefined> {
  const settings = await getLearningSettings(db)
  const game = settings.currentGamePackId
  if (game && (await getPackMeta(db, game))) return game
  const seedFromLearning = settings.currentPackId
    ? (await getPackMeta(db, settings.currentPackId))?.packId
    : undefined
  const candidate =
    seedFromLearning ?? (await listPacks(db)).find((pack) => pack.status === 'installed')?.packId
  if (!candidate) return undefined
  await updateLearningSettings(db, { currentGamePackId: candidate })
  return candidate
}

/**
 * Phase 3A（D-348）：游戏路由参数与游戏词库指针的同步规则。
 * - 路由参数指向已安装词库 → 以路由参数为准，并写回 currentGamePackId；
 * - 路由参数缺失或指向已卸载词库 → 用 ensureGamePackId 修复后的有效词库（不无限跟随学习包）。
 */
export async function resolveGamePackForRoute(
  db: IDBDatabase,
  routePackId?: string,
): Promise<string | undefined> {
  if (routePackId && (await getPackMeta(db, routePackId))) {
    const settings = await getLearningSettings(db)
    if (settings.currentGamePackId !== routePackId) await setGamePackId(db, routePackId)
    return routePackId
  }
  return ensureGamePackId(db)
}
