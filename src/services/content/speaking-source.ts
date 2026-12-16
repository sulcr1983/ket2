import { compareVersions, hasSpeakingModule } from '@/core/pack'
import { getAll } from '@/platform/idb'
import { speakingPackMetaOf, type SpeakingPackMeta, type SpeakingPackRecord } from './speaking'

/**
 * 可安装口语包来源（T-159）。
 *
 * `pack-catalog.json` 只收词包，所以口语包与真题 / 课文包一样用常量登记：包一旦发布就是不可变版本，
 * 新版本只需追加一行。安装仍走 `installSpeakingPackFromUrl`（manifest → sha256 → 契约 → 入库）。
 */
export interface SpeakingPackSource {
  packId: string
  version: string
  name: string
  level?: string
  /** 下载基址，如 /content/packs/ket-speaking-2026/2026.12.15.1 */
  baseUrl: string
}

export const SPEAKING_PACK_SOURCES: readonly SpeakingPackSource[] = [
  {
    packId: 'ket-speaking-2026',
    version: '2026.12.15.1',
    name: 'KET 口语场景',
    level: 'A2',
    baseUrl: '/content/packs/ket-speaking-2026/2026.12.15.1',
  },
]

export type AvailableSpeakingPackState = 'available' | 'installed' | 'needsUpdate'

export interface AvailableSpeakingPack extends SpeakingPackSource {
  state: AvailableSpeakingPackState
  /** 仅已安装时存在：本地口语包的场景数 / 轮次数 / 有音频轮次数。 */
  installed?: SpeakingPackMeta
}

/**
 * 模块首页的口语包列表：常量来源 + 本地安装状态。
 * 本地装了但常量里没有的包（离线安装）也列出来，否则用户看不到它也练不了。
 */
export async function listAvailableSpeakingPacks(db: IDBDatabase): Promise<AvailableSpeakingPack[]> {
  const local = await getAll<SpeakingPackRecord>(db, 'packs')
  const localById = new Map(
    local.filter((pack) => pack.status === 'installed').map((pack) => [pack.packId, pack]),
  )
  const result: AvailableSpeakingPack[] = []
  const seen = new Set<string>()

  for (const source of SPEAKING_PACK_SOURCES) {
    if (seen.has(source.packId)) continue
    seen.add(source.packId)
    const installed = localById.get(source.packId)
    const state: AvailableSpeakingPackState = !installed
      ? 'available'
      : compareVersions(source.version, installed.version) > 0
        ? 'needsUpdate'
        : 'installed'
    result.push({
      ...source,
      state,
      ...(installed ? { installed: speakingPackMetaOf(installed) } : {}),
    })
  }

  for (const pack of localById.values()) {
    if (seen.has(pack.packId) || !hasSpeakingModule(pack)) continue
    seen.add(pack.packId)
    result.push({
      packId: pack.packId,
      version: pack.version,
      name: pack.name,
      ...(pack.level ? { level: pack.level } : {}),
      baseUrl: pack.baseUrl ?? `/content/packs/${pack.packId}/${pack.version}`,
      state: 'installed',
      installed: speakingPackMetaOf(pack),
    })
  }

  return result
}
