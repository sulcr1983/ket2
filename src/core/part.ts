import type { PackPart, PackWord, WordPack } from './pack'

export interface PartProgress {
  partId: string
  name: string
  theme?: string
  order: number
  total: number
  seen: number
  ratio: number
  done: boolean
}

export interface PartProgressMeta {
  k: string
  packId: string
  parts: Record<string, { doneAt?: number; lastAt: number }>
  updatedAt: number
}

export function packParts(pack: WordPack): PackPart[] {
  return pack.parts ?? []
}

export function partWords(pack: WordPack, partId: string): PackWord[] {
  const part = pack.parts?.find((item) => item.partId === partId)
  // D-095：Part 自带 eids 时以它为准，允许同一个词出现在多个 Part。
  if (part?.eids) {
    const byEid = new Map(pack.words.map((word) => [word.eid, word]))
    return part.eids
      .map((eid) => byEid.get(eid))
      .filter((word): word is PackWord => Boolean(word))
  }
  return pack.words.filter((word) => word.partId === partId)
}

export function partProgress(pack: WordPack, seenEids: Iterable<string>): PartProgress[] {
  const seen = new Set(seenEids)
  return packParts(pack).map((part) => {
    const words = partWords(pack, part.partId)
    const seenCount = words.filter((word) => seen.has(word.eid)).length
    return {
      partId: part.partId,
      name: part.name,
      theme: part.theme,
      order: part.order,
      total: words.length,
      seen: seenCount,
      ratio: words.length ? seenCount / words.length : 0,
      done: words.length > 0 && seenCount === words.length,
    }
  })
}

export function overallProgress(
  pack: WordPack,
  seenEids: Iterable<string>,
): { total: number; seen: number; ratio: number } {
  const seen = new Set(seenEids)
  const seenCount = pack.words.filter((word) => seen.has(word.eid)).length
  return {
    total: pack.words.length,
    seen: seenCount,
    ratio: pack.words.length ? seenCount / pack.words.length : 0,
  }
}
