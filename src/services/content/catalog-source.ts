import { getAll } from '@/platform/idb'
import { contentUrl } from '@/platform/content-base'
import { compareVersions, hasWordModule } from '@/core/pack'
import type { PackRecord } from './read'

/**
 * 在线词库目录（由 content/scripts/build-pack-catalog.mjs 生成）。
 * 静态 JSON，部署在 /content/pack-catalog.json；不含词条内容，只有包的元信息。
 */
export interface CatalogPack {
  packId: string
  version: string
  name: string
  /** 包内词数，来自 manifest.count */
  count: number
  /** Part 数；旧包无 parts 时为 undefined（页面按"无 Part"处理） */
  partCount?: number
  /** 商店阶段/分类/简介（D-100，来自 pack-taxonomy；旧目录可能没有） */
  stage?: string
  category?: string
  intro?: string
  /** V2 商店五大类 / 小类（D-101）；旧目录可能没有 */
  group?: string
  sub?: string
  /** 下载基址，如 /content/packs/ket-core-parts/2026.12.7.1 */
  baseUrl: string
  rawBytes: number
  poolVer: string
  schemaVersion?: number
  generatedAt?: string
  source?: string
}

export interface PackCatalog {
  schemaVersion?: number
  generatedAt?: string
  packs?: CatalogPack[]
}

/**
 * 词库商店列表项：在线目录 + 本地安装状态的合并视图。
 * state 是页面唯一需要的判定依据，不要自己拿 version 去比字符串。
 */
export type AvailablePackState = 'available' | 'installed' | 'needsUpdate'

export interface AvailablePack {
  packId: string
  name: string
  /** 可下载/已安装的版本（在线目录版本） */
  version: string
  count: number
  partCount?: number
  /** 商店阶段/分类/简介（D-100）；本地独有包可能没有 */
  stage?: string
  category?: string
  intro?: string
  group?: string
  sub?: string
  baseUrl: string
  rawBytes: number
  state: AvailablePackState
  /** 目录里的作者预设顺序（0 起，默认排序使用） */
  order?: number
  /** 最近更新时间（目录 generatedAt，毫秒；缺省回退 installedAt） */
  updatedAt?: number
  /** 仅 state === 'installed' | 'needsUpdate' 时存在 */
  installedVersion?: string
  installedAt?: number
}

export type CatalogLoader = () => Promise<PackCatalog | undefined>

let cachedCatalog: Promise<PackCatalog | undefined> | null = null

/** 拉取在线目录；失败返回 undefined（页面走"目录不可用"空态，不报错）。 */
export function loadPackCatalogFromPublic(): Promise<PackCatalog | undefined> {
  cachedCatalog ??= fetch(contentUrl('/content/pack-catalog.json'))
    .then((response) => (response.ok ? (response.json() as Promise<PackCatalog>) : undefined))
    .catch(() => undefined)
  return cachedCatalog
}

/** 测试用：清掉目录缓存，避免用例之间互相污染。 */
export function resetPackCatalogCache(): void {
  cachedCatalog = null
}

function isValidPack(pack: unknown): pack is CatalogPack {
  if (!pack || typeof pack !== 'object') return false
  const item = pack as Record<string, unknown>
  return (
    typeof item.packId === 'string' &&
    item.packId.length > 0 &&
    typeof item.version === 'string' &&
    typeof item.name === 'string' &&
    typeof item.count === 'number' &&
    typeof item.baseUrl === 'string' &&
    item.baseUrl.length > 0
  )
}

/**
 * 词库商店数据：把在线目录与本地已安装包合并。
 *
 * - 目录里有、本地没装 → 'available'
 * - 目录版本 == 本地版本 → 'installed'
 * - 目录版本 >  本地版本 → 'needsUpdate'
 * - 本地已装但目录里没有（离线包/自建包）→ 仍然列出，state='installed'，version 用本地版本
 *
 * 目录拉取失败时**降级为只返回本地已安装包**，保证商店页不至于空白。
 */
export async function listAvailablePacks(
  db: IDBDatabase,
  options: { loadCatalog?: CatalogLoader } = {},
): Promise<AvailablePack[]> {
  const load = options.loadCatalog ?? loadPackCatalogFromPublic
  const catalog = await load().catch(() => undefined)
  const local = await getAll<PackRecord>(db, 'packs')
  const localById = new Map(local.map((pack) => [pack.packId, pack]))

  const result: AvailablePack[] = []
  const seen = new Set<string>()
  let order = 0

  for (const pack of catalog?.packs ?? []) {
    if (!isValidPack(pack)) continue
    if (seen.has(pack.packId)) continue
    seen.add(pack.packId)
    const installed = localById.get(pack.packId)
    const installedVersion = installed?.version
    const state: AvailablePackState = !installed
      ? 'available'
      : installedVersion && compareVersions(pack.version, installedVersion) > 0
        ? 'needsUpdate'
        : 'installed'
    const generatedAt =
      typeof pack.generatedAt === 'string' ? Date.parse(pack.generatedAt) : Number.NaN
    result.push({
      packId: pack.packId,
      name: pack.name,
      version: pack.version,
      count: pack.count,
      order: order++,
      ...(Number.isFinite(generatedAt) ? { updatedAt: generatedAt } : {}),
      ...(pack.partCount === undefined ? {} : { partCount: pack.partCount }),
      ...(typeof pack.stage === 'string' && pack.stage ? { stage: pack.stage } : {}),
      ...(typeof pack.category === 'string' && pack.category ? { category: pack.category } : {}),
      ...(typeof pack.intro === 'string' && pack.intro ? { intro: pack.intro } : {}),
      ...(typeof pack.group === 'string' && pack.group ? { group: pack.group } : {}),
      ...(typeof pack.sub === 'string' && pack.sub ? { sub: pack.sub } : {}),
      baseUrl: pack.baseUrl,
      rawBytes: pack.rawBytes,
      state,
      ...(installedVersion ? { installedVersion } : {}),
      ...(installed?.installedAt ? { installedAt: installed.installedAt } : {}),
    })
  }

  // 目录里没有、但本地已装的包（离线安装/自建）也要出现在商店里，否则用户无法卸载
  for (const pack of local) {
    if (seen.has(pack.packId)) continue
    // 真题包共用 packs 店（D-175），不进词库商店
    if (!hasWordModule(pack)) continue
    seen.add(pack.packId)
    result.push({
      packId: pack.packId,
      name: pack.name,
      version: pack.version,
      count: pack.words?.length ?? 0,
      order: order++,
      ...(pack.parts?.length ? { partCount: pack.parts.length } : {}),
      baseUrl: `/content/packs/${pack.packId}/${pack.version}`,
      rawBytes: 0,
      state: 'installed',
      installedVersion: pack.version,
      ...(pack.installedAt ? { installedAt: pack.installedAt, updatedAt: pack.installedAt } : {}),
    })
  }

  return result
}
