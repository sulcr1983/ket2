import { compareVersions, hasReadingModule } from '@/core/pack'
import { getAll } from '@/platform/idb'
import { readingPackMetaOf, type ReadingPackMeta, type ReadingPackRecord } from './reading'

/**
 * 可安装课文包来源（T-156）。
 *
 * `pack-catalog.json` 只收词包，所以课文包与真题包一样用常量登记：包一旦发布就是不可变版本，
 * 新版本只需追加一行。安装仍走 `installReadingPackFromUrl`（manifest → sha256 → 契约 → 入库）。
 */
export interface ReadingPackSource {
  packId: string
  version: string
  name: string
  level?: string
  /** 下载基址，如 /content/packs/ket-passages-2026/2026.12.15.2 */
  baseUrl: string
}

export const READING_PACK_SOURCES: readonly ReadingPackSource[] = [
  {
    packId: 'ket-passages-2026',
    version: '2026.12.15.2',
    name: 'A2–B1 阅读课文',
    level: 'A2',
    baseUrl: '/content/packs/ket-passages-2026/2026.12.15.2',
  },
]

export type AvailableReadingPackState = 'available' | 'installed' | 'needsUpdate'

export interface AvailableReadingPack extends ReadingPackSource {
  state: AvailableReadingPackState
  /** 仅已安装时存在：本地课文包的篇数 / 句数 / 有音频篇数。 */
  installed?: ReadingPackMeta
}

/**
 * 模块首页的课文包列表：常量来源 + 本地安装状态。
 * 本地装了但常量里没有的包（离线安装）也列出来，否则用户看不到它也读不了。
 */
export async function listAvailableReadingPacks(db: IDBDatabase): Promise<AvailableReadingPack[]> {
  const local = await getAll<ReadingPackRecord>(db, 'packs')
  const localById = new Map(
    local.filter((pack) => pack.status === 'installed').map((pack) => [pack.packId, pack]),
  )
  const result: AvailableReadingPack[] = []
  const seen = new Set<string>()

  for (const source of READING_PACK_SOURCES) {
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
