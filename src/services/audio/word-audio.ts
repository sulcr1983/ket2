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
    if (hit) return { eid, status: 'cached', url, blob: await hit.blob() }
  } catch {
    // Cache Storage unavailable: fall through to network.
  }

  if (isOffline()) return { eid, status: 'offline', url }

  try {
    const response = await (options.fetchImpl ?? fetch)(url)
    if (!response.ok) return { eid, status: 'failed', url }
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
