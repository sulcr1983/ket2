import type { PackWord, WordPack } from './pack'
import { partWords } from './part'

export type SessionKind = 'new' | 'review' | 'drill' | 'browse'

export interface SessionCard {
  key: string
  packId?: string
  eid?: string
  task?: string | null
  due?: string | number
  state?: number
  seen?: number | boolean
  /** FSRS 复习次数；识别变体按奇偶在 en2zh/zh2en 间切换（D-170） */
  reps?: number
}

export interface NewQueueOptions {
  partId?: string
  quota: number
  exclude?: Iterable<string>
}

export interface ReviewQueueOptions {
  now: number
  limit: number
}

export interface ReviewQueueResult {
  queue: SessionCard[]
  more: number
}

export function cardKeyFor(packId: string, word: Pick<PackWord, 'eid' | 'task'>): string {
  return `w:${packId}:${word.eid}${word.task ? `:${word.task}` : ''}`
}

export function isScoringKind(kind: SessionKind): boolean {
  return kind === 'new' || kind === 'review'
}

export function isSettlingKind(kind: SessionKind): boolean {
  return kind === 'new' || kind === 'review'
}

export function isNewWord(card?: SessionCard): boolean {
  if (!card) return true
  return (card.state == null || card.state === 0) && Number(card.seen ?? 0) === 0
}

function wordsForPart(pack: WordPack, partId: string): PackWord[] {
  if (!pack.parts?.some((part) => part.partId === partId)) throw new Error(`unknown partId: ${partId}`)
  return partWords(pack, partId)
}

/**
 * D-242：首次背新词按 eid 的 FNV-1a 哈希做**确定性乱序**（tie-break 用 eid 字典序），
 * 不再按 pack.words 的 a→z 顺序。同一词库每次顺序一致，可中断续学；只是打散学习起点。
 * 仅用于新词队列；复习（按 due）与 drill（用户指定 eids）不受影响。
 */
function hashEid(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

export function orderForLearning<T extends { eid: string }>(words: readonly T[]): T[] {
  return [...words].sort((a, b) => hashEid(a.eid) - hashEid(b.eid) || (a.eid < b.eid ? -1 : a.eid > b.eid ? 1 : 0))
}

export function buildNewQueue(
  pack: WordPack,
  cards: Iterable<SessionCard>,
  options: NewQueueOptions,
): PackWord[] {
  const words = options.partId ? wordsForPart(pack, options.partId) : pack.words
  const byKey = new Map([...cards].map((card) => [card.key, card]))
  const excluded = new Set(options.exclude ?? [])
  const fresh = orderForLearning(
    words.filter(
      (word) =>
        !excluded.has(word.eid) && isNewWord(byKey.get(cardKeyFor(pack.packId, word))),
    ),
  )
  if (!Number.isFinite(options.quota)) return fresh
  return fresh.slice(0, Math.max(0, Math.floor(options.quota)))
}

function belongsToPack(card: SessionCard, packId: string): boolean {
  return card.packId === packId || card.key.startsWith(`w:${packId}:`)
}

function dueTime(card: SessionCard): number {
  if (typeof card.due === 'number') return Number.isFinite(card.due) ? card.due : Number.NaN
  if (typeof card.due === 'string') {
    const value = Date.parse(card.due)
    return Number.isFinite(value) ? value : Number.NaN
  }
  return Number.NaN
}

export function buildReviewQueue(
  pack: WordPack,
  cards: Iterable<SessionCard>,
  options: ReviewQueueOptions,
): ReviewQueueResult {
  const due = [...cards]
    .filter((card) => belongsToPack(card, pack.packId))
    .filter((card) => card.state != null && card.state !== 0)
    .map((card) => ({ card, due: dueTime(card) }))
    .filter((item) => Number.isFinite(item.due) && item.due <= options.now)
    .sort((a, b) => a.due - b.due || a.card.key.localeCompare(b.card.key))
    .map((item) => item.card)

  if (!Number.isFinite(options.limit)) return { queue: due, more: 0 }

  const limit = Math.max(0, Math.floor(options.limit))
  return {
    queue: due.slice(0, limit),
    more: Math.max(0, due.length - limit),
  }
}

export function buildDrillQueue(pack: WordPack, eids?: Iterable<string>): PackWord[] {
  if (!eids) return [...pack.words]
  const selected = new Set(eids)
  return pack.words.filter((word) => selected.has(word.eid))
}

export function buildBrowseQueue(pack: WordPack): PackWord[] {
  return [...pack.words]
}
