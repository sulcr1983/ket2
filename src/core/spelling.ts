import type { PoolEntry } from './pack'

export interface SpellingEntry {
  w: string
  forms?: unknown
  aliases?: unknown
}

export function normalizeSpelling(value: string): string {
  return value
    .replace(/[\uFF01-\uFF5E]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : []
}

export function acceptedSpellings(entry: SpellingEntry): string[] {
  return [
    ...new Set(
      [entry.w, ...stringList(entry.forms), ...stringList(entry.aliases)]
        .map(normalizeSpelling)
        .filter(Boolean),
    ),
  ]
}

export function isSpellingAccepted(value: string, entry: SpellingEntry | PoolEntry): boolean {
  const normalized = normalizeSpelling(value)
  return Boolean(normalized) && acceptedSpellings(entry).includes(normalized)
}
