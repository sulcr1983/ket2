import { get } from '@/platform/idb'
import { AUDIO_BASE } from '@/platform/audio-base'
import { contentUrl } from '@/platform/content-base'

export interface MediaEntry {
  image?: string
  wordAudio?: string
  exampleAudio?: string
}

export interface MediaIndex {
  schemaVersion?: number
  poolVer?: string
  entries?: Record<string, MediaEntry>
}

export interface WordMedia {
  slug: string
  image?: string
  wordAudio?: string
  exampleAudio?: string
}

export type MediaIndexLoader = () => Promise<MediaIndex | undefined>

let cached: Promise<MediaIndex | undefined> | null = null

export function loadMediaIndexFromPublic(): Promise<MediaIndex | undefined> {
  cached ??= fetch(contentUrl('/content/media-index.json'))
    .then((response) => (response.ok ? (response.json() as Promise<MediaIndex>) : undefined))
    .catch(() => undefined)
  return cached
}

/**
 * 用「已读到的 entry」解析媒体：不再重复读 IDB。
 * 需先 `await loadMediaIndexFromPublic()` 拿到 index（模块级缓存，只拉一次）。
 */
export function mediaOfEntry(
  index: MediaIndex | undefined,
  entry: { slug?: string } | undefined,
): WordMedia | null {
  const slug = entry?.slug
  if (!slug) return null
  const media = index?.entries?.[slug]
  return {
    slug,
    image: media?.image === undefined ? undefined : contentUrl(media.image),
    wordAudio:
      media?.wordAudio === undefined
        ? index
          ? undefined
          : `${AUDIO_BASE}/w/${slug}.mp3`
        : contentUrl(media.wordAudio),
    exampleAudio: media?.exampleAudio === undefined ? undefined : contentUrl(media.exampleAudio),
  }
}

export function createWordMediaResolver(loadIndex: MediaIndexLoader = loadMediaIndexFromPublic) {
  return async function getWordMedia(
    db: IDBDatabase,
    eid: string,
  ): Promise<WordMedia | null> {
    const entry = await get<{ slug?: string }>(db, 'entries', eid)
    if (!entry?.slug) return null
    const index = await loadIndex().catch(() => undefined)
    return mediaOfEntry(index, entry)
  }
}

export const getWordMedia = createWordMediaResolver()
