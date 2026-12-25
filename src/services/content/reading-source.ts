import { compareVersions, hasReadingModule } from '@/core/pack'
import { getAll } from '@/platform/idb'
import { readingPackMetaOf, type ReadingPackMeta, type ReadingPackRecord } from './reading'

/**
 * 可安装课文包来源（T-156；D-268 升级为目录驱动）。
 *
 * 来源优先级：`/content/reading-catalog.json`（构建生成，可列多个包）→ 常量 `READING_PACK_SOURCES`（离线/旧部署回退）。
 * 包一旦发布就是不可变版本；安装仍走 `installReadingPackFromUrl`（manifest → sha256 → 契约 → 入库）。
 */
export interface ReadingPackSource {
  packId: string
  version: string
  name: string
  level?: string
  /** 下载基址，如 /content/packs/ket-passages-2026/2026.12.15.2 */
  baseUrl: string
  /** 商店简介（可选，来自目录） */
  intro?: string
}

/** 离线/旧部署回退用的常量来源（保持与改造前等价）。 */
export const READING_PACK_SOURCES: readonly ReadingPackSource[] = [
  {
    packId: 'ket-passages-2026',
    version: '2026.12.15.2',
    name: 'A2–B1 阅读课文',
    level: 'A2',
    intro: 'A2–B1 双语分级课文，逐句音频 + 点词查义，适合睡前与通勤读',
    baseUrl: '/content/packs/ket-passages-2026/2026.12.15.2',
  },
]

export interface ReadingPackCatalog {
  schemaVersion?: number
  generatedAt?: string
  packs?: ReadingPackSource[]
}

export type ReadingSourcesLoader = () => Promise<readonly ReadingPackSource[]>

function isValidSource(value: unknown): value is ReadingPackSource {
  if (!value || typeof value !== 'object') return false
  const item = value as Record<string, unknown>
  return (
    typeof item.packId === 'string' &&
    item.packId.length > 0 &&
    typeof item.version === 'string' &&
    item.version.length > 0 &&
    typeof item.name === 'string' &&
    typeof item.baseUrl === 'string' &&
    item.baseUrl.length > 0
  )
}

let cachedSources: Promise<readonly ReadingPackSource[]> | null = null

/** 拉取课文包目录；失败或为空时回退常量（保证模块首页/商店不至于空白）。 */
export function loadReadingPackSourcesFromPublic(): Promise<readonly ReadingPackSource[]> {
  cachedSources ??= fetch('/content/reading-catalog.json')
    .then((response) => (response.ok ? (response.json() as Promise<ReadingPackCatalog>) : undefined))
    .then((catalog) => {
      const packs = (catalog?.packs ?? []).filter(isValidSource)
      return packs.length ? packs : READING_PACK_SOURCES
    })
    .catch(() => READING_PACK_SOURCES)
  return cachedSources
}

/** 测试用：清掉目录缓存，避免用例之间互相污染。 */
export function resetReadingCatalogCache(): void {
  cachedSources = null
}

export type AvailableReadingPackState = 'available' | 'installed' | 'needsUpdate'

export interface AvailableReadingPack extends ReadingPackSource {
  state: AvailableReadingPackState
  /** 仅已安装时存在：本地课文包的篇数 / 句数 / 有音频篇数。 */
  installed?: ReadingPackMeta
}

/**
 * 模块首页的课文包列表：目录来源 + 本地安装状态。
 * 本地装了但目录里没有的包（离线安装）也列出来，否则用户看不到它也读不了。
 */
export async function listAvailableReadingPacks(
  db: IDBDatabase,
  options: { loadSources?: ReadingSourcesLoader } = {},
): Promise<AvailableReadingPack[]> {
  const load = options.loadSources ?? loadReadingPackSourcesFromPublic
  const sources = await load().catch(() => READING_PACK_SOURCES)
  const local = await getAll<ReadingPackRecord>(db, 'packs')
  const localById = new Map(
    local.filter((pack) => pack.status === 'installed').map((pack) => [pack.packId, pack]),
  )
  const result: AvailableReadingPack[] = []
  const seen = new Set<string>()

  for (const source of sources) {
    if (seen.has(source.packId)) continue
    seen.add(source.packId)
    const installed = localById.get(source.packId)
    const state: AvailableReadingPackState = !installed
      ? 'available'
      : compareVersions(source.version, installed.version) > 0
        ? 'needsUpdate'
        : 'installed'
    result.push({
      ...source,
      state,
      ...(installed ? { installed: readingPackMetaOf(installed) } : {}),
    })
  }

  for (const pack of localById.values()) {
    if (seen.has(pack.packId) || !hasReadingModule(pack)) continue
    seen.add(pack.packId)
    result.push({
      packId: pack.packId,
      version: pack.version,
      name: pack.name,
      baseUrl: pack.baseUrl ?? `/content/packs/${pack.packId}/${pack.version}`,
      state: 'installed',
      installed: readingPackMetaOf(pack),
    })
  }

  return result
}
