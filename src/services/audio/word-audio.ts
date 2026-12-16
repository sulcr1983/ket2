import { createCacheStorageAudioCache, type AudioCache } from '@/platform/cache'
import { get } from '@/platform/idb'

export type WordAudioStatus = 'cached' | 'fetched' | 'missing' | 'failed' | 'offline'

export interface WordAudioResult {
  eid: string
  status: WordAudioStatus
  url?: string
  blob?: Blob
}

export interface WordAudioOptions {
  baseUrl?: string
  cache?: AudioCache
  fetchImpl?: typeof fetch
}

export interface PrefetchSummary {
  cached: number
  fetched: number
  missing: number
  failed: number
  offline: number
  results: WordAudioResult[]
}

interface EntryRecord {
  slug?: string
}

const SLUG = /^[a-z0-9_-]+$/

export function wordAudioUrl(entry: EntryRecord, baseUrl = '/content/audio'): string | undefined {
  if (!entry.slug || !SLUG.test(entry.slug)) return undefined
  return `${baseUrl.replace(/\/$/, '')}/w/${entry.slug}.mp3`
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

/**
 * 判断响应是否可能是音频。
 *
 * 必须有这层校验：静态站（如 Cloudflare Pages 未配 404.html 时）会把未匹配的
 * 请求兜底成 index.html 并返回 200，若不检查就会把 HTML 当音频缓存、还报"成功"。
 * 缺省（无 content-type）按二进制接受，避免误伤省略响应头的静态服务器。
 */
export function isAudioLike(response: Response): boolean {
  const type = (response.headers.get('content-type') ?? '').trim().toLowerCase()
  if (!type) return true
  if (type.startsWith('audio/')) return true
  if (type.includes('octet-stream')) return true
  // 只拒绝明确的"不是音频"：HTML 兜底页、JSON/XML 错误体
  if (type.startsWith('text/html')) return false
  if (type.includes('json') || type.includes('xml')) return false
  return true
}

export async function getWordAudio(
  db: IDBDatabase,
  eid: string,
  options: WordAudioOptions = {},
): Promise<WordAudioResult> {
  const entry = await get<EntryRecord>(db, 'entries', eid)
  const url = entry ? wordAudioUrl(entry, options.baseUrl) : undefined
  if (!url) return { eid, status: 'missing' }

  const cache = options.cache ?? createCacheStorageAudioCache()
  try {
    const hit = await cache.match(url)
    if (hit) {
      if (isAudioLike(hit)) return { eid, status: 'cached', url, blob: await hit.blob() }
      // 缓存里是坏东西（旧版本可能把 HTML 兜底缓存成音频），清掉重取
      await cache.delete(url).catch(() => false)
    }
  } catch {
    // Cache Storage unavailable: fall through to network.
  }

  if (isOffline()) return { eid, status: 'offline', url }

  try {
    const response = await (options.fetchImpl ?? fetch)(url)
    // 404 = 资源确实不存在；5xx = 服务端问题，可重试
    if (response.status === 404) return { eid, status: 'missing', url }
    if (!response.ok) return { eid, status: 'failed', url }
    // 资源不存在时静态站可能返回 HTML + 200，不能当音频
    if (!isAudioLike(response)) return { eid, status: 'missing', url }
    const cacheable = response.clone()
    const blob = await response.blob()
    try {
      await cache.put(url, cacheable)
    } catch {
      // Cache is rebuildable; playback can proceed without it.
    }
    return { eid, status: 'fetched', url, blob }
  } catch {
    return { eid, status: 'failed', url }
  }
}

async function summarize(
  tasks: Array<Promise<WordAudioResult>>,
): Promise<PrefetchSummary> {
  const results = await Promise.all(tasks)
  const summary: PrefetchSummary = {
    cached: 0,
    fetched: 0,
    missing: 0,
    failed: 0,
    offline: 0,
    results,
  }
  for (const result of results) summary[result.status] += 1
  return summary
}

export async function prefetchWordAudio(
  db: IDBDatabase,
  eids: Iterable<string>,
  options: WordAudioOptions = {},
): Promise<PrefetchSummary> {
  return summarize([...eids].map((eid) => getWordAudio(db, eid, options)))
}

export async function prefetchPackWordAudio(
  db: IDBDatabase,
  packId: string,
  options: WordAudioOptions = {},
): Promise<PrefetchSummary> {
  const pack = await get<{ words?: Array<{ eid: string }> }>(db, 'packs', packId)
  return prefetchWordAudio(db, (pack?.words ?? []).map((word) => word.eid), options)
}
