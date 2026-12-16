import { createCacheStorageAudioCache, type AudioCache } from '@/platform/cache'
import { isAudioLike } from '@/services/audio/word-audio'
import { readingAudioUrl } from '@/services/content/reading'

export type PassageAudioStatus = 'cached' | 'fetched' | 'missing' | 'failed' | 'offline'

export interface PassageAudioResult {
  /** 句子上的 `audio` 字段（音频根下的相对路径）。 */
  path: string
  status: PassageAudioStatus
  url?: string
  blob?: Blob
}

export interface PassageAudioOptions {
  baseUrl?: string
  cache?: AudioCache
  fetchImpl?: typeof fetch
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

/**
 * 取一句的音频（docs/spec/04 §3.2 / §7）：命中缓存直接用；离线且未缓存返回 `offline`；
 * 404 或拿到 HTML 兜底页按 `missing` 处理。音频只进 Cache Storage（可重建资源），不进 IDB。
 * 整篇无音频时句子上的 `audio` 为空串，直接返回 `missing`。
 */
export async function getPassageSentenceAudio(
  path: string,
  options: PassageAudioOptions = {},
): Promise<PassageAudioResult> {
  if (!path) return { path, status: 'missing' }
  const url = readingAudioUrl(path, options.baseUrl)
  const cache = options.cache ?? createCacheStorageAudioCache()

  try {
    const hit = await cache.match(url)
    if (hit) {
      if (isAudioLike(hit)) return { path, status: 'cached', url, blob: await hit.blob() }
      await cache.delete(url).catch(() => false)
    }
  } catch {
    // Cache Storage unavailable: fall through to network.
  }

  if (isOffline()) return { path, status: 'offline', url }

  try {
    const response = await (options.fetchImpl ?? fetch)(url)
    if (response.status === 404) return { path, status: 'missing', url }
    if (!response.ok) return { path, status: 'failed', url }
    if (!isAudioLike(response)) return { path, status: 'missing', url }
    const cacheable = response.clone()
    const blob = await response.blob()
    try {
      await cache.put(url, cacheable)
    } catch {
      // Cache is rebuildable; playback can proceed without it.
    }
    return { path, status: 'fetched', url, blob }
  } catch {
    return { path, status: 'failed', url }
  }
}
