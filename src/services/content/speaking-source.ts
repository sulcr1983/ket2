import { compareVersions, hasSpeakingModule } from '@/core/pack'
import { getAll } from '@/platform/idb'
import { speakingPackMetaOf, type SpeakingPackMeta, type SpeakingPackRecord } from './speaking'

/**
 * 可安装口语包来源（T-159；D-268 升级为目录驱动）。
 *
 * 来源优先级：`/content/speaking-catalog.json`（构建生成，可列多个包）→ 常量 `SPEAKING_PACK_SOURCES`（离线/旧部署回退）。
 * 安装仍走 `installSpeakingPackFromUrl`（manifest → sha256 → 契约 → 入库）。
 */
export interface SpeakingPackSource {
  packId: string
  version: string
  name: string
  level?: string
  /** 下载基址，如 /content/packs/ket-speaking-2026/2026.12.15.1 */
  baseUrl: string
  /** 商店简介（可选，来自目录） */
  intro?: string
}

/** 离线/旧部署回退用的常量来源（保持与改造前等价）。 */
export const SPEAKING_PACK_SOURCES: readonly SpeakingPackSource[] = [
  {
    packId: 'ket-speaking-2026',
    version: '2026.12.24.2',
    name: 'KET 口语场景',
    level: 'A2',
    intro: 'KET Part 1 问答 + Part 2 看图说话，录音回答、逐轮反馈',
    baseUrl: '/content/packs/ket-speaking-2026/2026.12.24.2',
  },
]

export interface SpeakingPackCatalog {
  schemaVersion?: number
  generatedAt?: string
  packs?: SpeakingPackSource[]
}

export type SpeakingSourcesLoader = () => Promise<readonly SpeakingPackSource[]>

function isValidSource(value: unknown): value is SpeakingPackSource {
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

let cachedSources: Promise<readonly SpeakingPackSource[]> | null = null

/** 拉取口语包目录；失败或为空时回退常量（保证模块首页/商店不至于空白）。 */
export function loadSpeakingPackSourcesFromPublic(): Promise<readonly SpeakingPackSource[]> {
  cachedSources ??= fetch('/content/speaking-catalog.json')
    .then((response) => (response.ok ? (response.json() as Promise<SpeakingPackCatalog>) : undefined))
    .then((catalog) => {
      const packs = (catalog?.packs ?? []).filter(isValidSource)
      return packs.length ? packs : SPEAKING_PACK_SOURCES
    })
    .catch(() => SPEAKING_PACK_SOURCES)
  return cachedSources
}

/** 测试用：清掉目录缓存，避免用例之间互相污染。 */
export function resetSpeakingCatalogCache(): void {
  cachedSources = null
}

export type AvailableSpeakingPackState = 'available' | 'installed' | 'needsUpdate'

export interface AvailableSpeakingPack extends SpeakingPackSource {
  state: AvailableSpeakingPackState
  /** 仅已安装时存在：本地口语包的场景数 / 轮次数 / 有音频轮次数。 */
  installed?: SpeakingPackMeta
}

/**
 * 模块首页的口语包列表：目录来源 + 本地安装状态。
 * 本地装了但目录里没有的包（离线安装）也列出来，否则用户看不到它也练不了。
 */
export async function listAvailableSpeakingPacks(
  db: IDBDatabase,
  options: { loadSources?: SpeakingSourcesLoader } = {},
): Promise<AvailableSpeakingPack[]> {
  const load = options.loadSources ?? loadSpeakingPackSourcesFromPublic
  const sources = await load().catch(() => SPEAKING_PACK_SOURCES)
  const local = await getAll<SpeakingPackRecord>(db, 'packs')
  const localById = new Map(
    local.filter((pack) => pack.status === 'installed').map((pack) => [pack.packId, pack]),
  )
  const result: AvailableSpeakingPack[] = []
  const seen = new Set<string>()

  for (const source of sources) {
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
