import type { ImageChoiceWord } from '@/core/image-choice-words'
import { contentUrl } from '@/platform/content-base'

export interface ImageChoiceWordIndex {
  schemaVersion?: number
  updatedAt?: string
  source?: string
  license?: string
  minConcreteness?: number
  entries?: ImageChoiceWord[]
}

let cached: Promise<ImageChoiceWord[]> | null = null

/** 加载听音辨图可用词清单（public/content/image-choice-words.json），失败返回空。 */
export function loadImageChoiceWords(): Promise<ImageChoiceWord[]> {
  cached ??= fetch(contentUrl('/content/image-choice-words.json'))
    .then((r) => (r.ok ? (r.json() as Promise<ImageChoiceWordIndex>) : undefined))
    .then((idx) =>
      (idx?.entries ?? []).map((entry) => ({
        ...entry,
        image: contentUrl(entry.image ?? ''),
        wordAudio: contentUrl(entry.wordAudio ?? ''),
      })),
    )
    .catch(() => [])
  return cached
}
