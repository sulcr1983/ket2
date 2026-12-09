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

/**
 * 拼写目标：只保留字母与 `'`/`-`（与 V1 `spellTarget` 一致）。
 *
 * 词组里的空格不能变成不可见的字母块，否则槽位永远填不满；
 * 中文标点、斜杠、句点等同样不参与拼写。
 *
 * D-114：先把重音字母归一化为基本字母（café → cafe，naïve → naive），
 * 否则 `[^a-z'-]` 会把 é/ï 直接删掉，字母块缺少目标字母，孩子永远拼不出。
 */
export function spellTarget(value: string): string {
  return normalizeSpelling(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z'-]/g, '')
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
        .map(spellTarget)
        .filter(Boolean),
    ),
  ]
}

export function isSpellingAccepted(value: string, entry: SpellingEntry | PoolEntry): boolean {
  const normalized = spellTarget(value)
  return Boolean(normalized) && acceptedSpellings(entry).includes(normalized)
}
