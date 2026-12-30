import { compareVersions, hasQuizModule } from '@/core/pack'
import { contentUrl } from '@/platform/content-base'
import { getAll } from '@/platform/idb'
import { quizPackMetaOf, type QuizPackMeta, type QuizPackRecord } from './quiz'

/**
 * 可用题库来源（T-152）。
 *
 * `pack-catalog.json` 只收词包（`build-pack-catalog.mjs` 会把真题包记为 skipped），
 * 所以真题的「可安装题库」用这里的常量登记：包一旦发布就是不可变版本，
 * 新版本只需追加一行。安装仍走 `installQuizPackFromUrl`（manifest → sha256 → 契约 → 入库）。
 */
export interface QuizPackSource {
  packId: string
  version: string
  name: string
  level?: string
  /** 一句话简介（商店 / 首页展示，避免只看名字不知内容） */
  intro?: string
  /** 下载基址，如 /content/packs/ket-reading-2026/2026.12.14.1 */
  baseUrl: string
}

export const QUIZ_PACK_SOURCES: readonly QuizPackSource[] = [
  {
    packId: 'ket-reading-2026',
    version: '2026.12.24.1',
    name: 'KET 阅读 Part 1–5',
    level: 'A2',
    intro: 'KET 阅读 Part 1–5 真题，一题一页带中文解析，可整卷模拟考',
    baseUrl: '/content/packs/ket-reading-2026/2026.12.24.1',
  },
  {
    packId: 'a2key-2022-sample',
    version: '2026.12.24.1',
    name: 'A2 Key 2022 样卷 · 阅读 Part 2–5',
    level: 'A2',
    intro: 'A2 Key 2022 官方样卷阅读 Part 2–5，用真实题型预热',
    baseUrl: '/content/packs/a2key-2022-sample/2026.12.24.1',
  },
  {
    packId: 'cloze-passages-a2',
    version: '2026.12.24.1',
    name: '课文自动完形 · KET 阅读 Part 4–5',
    level: 'A2',
    intro: '用课文自动生成的完形填空，专练 KET 阅读 Part 4–5',
    baseUrl: '/content/packs/cloze-passages-a2/2026.12.24.1',
  },
  {
    packId: 'a2-mocktest',
    version: '2026.12.24.1',
    name: 'A2 Key 阅读题库 · a2-mocktest（Part 1–5）',
    level: 'A2',
    intro: 'A2 Key 阅读全真题库 Part 1–5，适合整卷限时模拟',
    baseUrl: '/content/packs/a2-mocktest/2026.12.24.1',
  },
]

export interface QuizPackCatalog {
  schemaVersion?: number
  generatedAt?: string
  packs?: QuizPackSource[]
}

function isValidQuizSource(value: unknown): value is QuizPackSource {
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

let cachedQuizSources: Promise<readonly QuizPackSource[]> | null = null

/**
 * 拉取真题包目录（D-268 同模式）：`/content/quiz-catalog.json`（构建生成，可列多个包，走 R2）→
 * 失败/为空回退常量 `QUIZ_PACK_SOURCES`（离线健身的旧部署兜底）。命中时目录即真源，新增真题免改前端。
 */
export function loadQuizPackSourcesFromPublic(): Promise<readonly QuizPackSource[]> {
  cachedQuizSources ??= fetch(contentUrl('/content/quiz-catalog.json'))
    .then((response) => (response.ok ? (response.json() as Promise<QuizPackCatalog>) : undefined))
    .then((catalog) => {
      const packs = (catalog?.packs ?? []).filter(isValidQuizSource)
      return packs.length ? packs : QUIZ_PACK_SOURCES
    })
    .catch(() => QUIZ_PACK_SOURCES)
  return cachedQuizSources
}

export type AvailableQuizPackState = 'available' | 'installed' | 'needsUpdate'

export interface AvailableQuizPack extends QuizPackSource {
  state: AvailableQuizPackState
  /** 仅已安装时存在：本地题库的题量与 Part。 */
  installed?: QuizPackMeta
}

/**
 * 模块首页的题库列表：常量来源 + 本地安装状态。
 * 本地装了但常量里没有的题库（离线安装）也列出来，否则用户看不到它也练不了。
 */
export async function listAvailableQuizPacks(db: IDBDatabase): Promise<AvailableQuizPack[]> {
  const local = await getAll<QuizPackRecord>(db, 'packs')
  const localById = new Map(
    local.filter((pack) => pack.status === 'installed').map((pack) => [pack.packId, pack]),
  )
  const result: AvailableQuizPack[] = []
  const seen = new Set<string>()

  const sources = await loadQuizPackSourcesFromPublic()
  for (const source of sources) {
    if (seen.has(source.packId)) continue
    seen.add(source.packId)
    const installed = localById.get(source.packId)
    const state: AvailableQuizPackState = !installed
      ? 'available'
      : compareVersions(source.version, installed.version) > 0
        ? 'needsUpdate'
        : 'installed'
    result.push({
      ...source,
      state,
      ...(installed ? { installed: quizPackMetaOf(installed) } : {}),
    })
  }

  for (const pack of localById.values()) {
    if (seen.has(pack.packId) || !hasQuizModule(pack)) continue
    seen.add(pack.packId)
    result.push({
      packId: pack.packId,
      version: pack.version,
      name: pack.name,
      ...(pack.level ? { level: pack.level } : {}),
      baseUrl: pack.baseUrl ?? `/content/packs/${pack.packId}/${pack.version}`,
      state: 'installed',
      installed: quizPackMetaOf(pack),
    })
  }

  return result
}
