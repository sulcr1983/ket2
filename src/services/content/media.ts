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

export function createWordMediaResolver(loadIndex: MediaIndexLoader = loadMediaIndexFromPublic) {
  return async function getWordMedia(
    db: IDBDatabase,
    eid: string,
  ): Promise<WordMedia | null> {
    const entry = await get<{ slug?: string }>(db, 'entries', eid)
    if (!entry?.slug) return null
    const index = await loadIndex().catch(() => undefined)
    const media = index?.entries?.[entry.slug]
    return {
      slug: entry.slug,
      image: media?.image === undefined ? undefined : contentUrl(media.image),
      wordAudio:
        media?.wordAudio === undefined
          ? index
            ? undefined
            : `${AUDIO_BASE}/w/${entry.slug}.mp3`
          : contentUrl(media.wordAudio),
      exampleAudio: media?.exampleAudio === undefined ? undefined : contentUrl(media.exampleAudio),
    }
  }
}

export const getWordMedia = createWordMediaResolver()
