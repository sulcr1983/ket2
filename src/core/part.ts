import type { PackPart, PackWord, WordPack } from './pack'
import { masteryBucket } from './mastery'

export interface PartProgress {
  partId: string
  name: string
  theme?: string
  order: number
  total: number
  seen: number
  /** 还没首答过的词数（`total - seen`）。 */
  unseen: number
  ratio: number
  done: boolean
  /** 待复习词数（D-317，与 buildReviewQueue 同口径：state≠New && due≤now）。 */
  due?: number
  /** 已掌握词数（D-317，沿用 masteryBucket）。 */
  mastered?: number
  /** 本轮状态（D-317）：未开始轮次 idle / 本轮已复习 reviewed / 本轮未复习 pending。 */
  round?: PartRoundState
}

export interface PartProgressMeta {
  k: string
  packId: string
  /** 本轮复习起点（D-317）：用户显式「开始新一轮复习」时写入；未开始则无。 */
  roundStartedAt?: number
  parts: Record<
    string,
    { doneAt?: number; lastAt: number; lastReviewedAt?: number; reviewCount?: number }
  >
  updatedAt: number
}

export type PartRoundState = 'idle' | 'reviewed' | 'pending'

/** 卡片上参与 Part 复习统计的最小字段（避免 core/part 反向依赖 core/session）。 */
export interface CardReviewInput {
  state?: number | null
  due?: string | number | null
  stability?: number | null
  seen?: number | boolean
}

export interface PartReviewStat {
  due: number
  mastered: number
}

export interface PartReviewOptions {
  /** 达到「已掌握」所需的最小 stability（不传则 state=Review 即已掌握，与 masteryBucket 一致）。 */
  masteredMinStability?: number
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
      unseen: words.length - seenCount,
      ratio: words.length ? seenCount / words.length : 0,
      done: words.length > 0 && seenCount === words.length,
    }
  })
}

export type PartGapReason = 'done' | 'quota' | 'left'

/**
 * Part 没到 100% 的原因（D-202）。
 *
 * 进度口径：**已首答过的新词数 / Part 词数**，与「掌握 / 复习过」无关。
 * - `done`：这个 Part 的词全部首答过；
 * - `quota`：今日新词额度已用完，本 Part 还剩词（最常见的「为什么不是 100%」）；
 * - `left`：还有词没学到（中途退出、任务内把额度调小、跳过）。
 */
export function partGapReason(
  part: Pick<PartProgress, 'total' | 'seen'>,
  remainingQuota: number | null,
): PartGapReason {
  if (part.seen >= part.total) return 'done'
  if (remainingQuota !== null && remainingQuota <= 0) return 'quota'
  return 'left'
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

/** due 解析与 `core/session.ts` 的 `dueTime` 保持一致：数字直接用，字符串用 Date.parse，无效值 NaN。 */
function cardDueTime(due: string | number | null | undefined): number {
  if (typeof due === 'number') return Number.isFinite(due) ? due : Number.NaN
  if (typeof due === 'string') {
    const value = Date.parse(due)
    return Number.isNaN(value) ? Number.NaN : value
  }
  return Number.NaN
}

/**
 * 按 Part 聚合复习状态（D-317）。纯读：不改任何卡片。
 *
 * - `due`：与 `buildReviewQueue` 同口径——`state≠New(0)` 且 `due≤now`；
 * - `mastered`：沿用 `masteryBucket`（默认 state=Review(2) 即已掌握）。
 */
export function partReviewSummary(
  pack: WordPack,
  cardByEid: ReadonlyMap<string, CardReviewInput | undefined>,
  now: number,
  options: PartReviewOptions = {},
): Record<string, PartReviewStat> {
  const result: Record<string, PartReviewStat> = {}
  for (const part of packParts(pack)) {
    let due = 0
    let mastered = 0
    for (const word of partWords(pack, part.partId)) {
      const card = cardByEid.get(word.eid)
      if (!card) continue
      const dueAt = cardDueTime(card.due)
      if (card.state != null && card.state !== 0 && Number.isFinite(dueAt) && dueAt <= now) due += 1
      if (masteryBucket(card, options) === 'mastered') mastered += 1
    }
    result[part.partId] = { due, mastered }
  }
  return result
}

/** 本轮状态（D-317）：未开始轮次 → idle；本轮内复习过 → reviewed；否则 pending。 */
export function partRoundState(
  lastReviewedAt: number | null | undefined,
  roundStartedAt: number | null | undefined,
): PartRoundState {
  if (roundStartedAt == null) return 'idle'
  if (lastReviewedAt != null && lastReviewedAt >= roundStartedAt) return 'reviewed'
  return 'pending'
}

export interface PartFocusInput {
  partId: string
  done: boolean
  seen: number
  due?: number
}

/**
 * Part 列表默认高亮（D-317）：
 * 未完成且进行中 → 第一个未完成 → 有待复习词中到期最多 → 第一个 Part。
 * 全 100% 时不再回落 `parts[0]` 除非没有任何待复习词。
 */
export function pickFocusPartId(parts: readonly PartFocusInput[]): string | undefined {
  return (
    parts.find((part) => !part.done && part.seen > 0)?.partId ??
    parts.find((part) => !part.done)?.partId ??
    [...parts]
      .filter((part) => (part.due ?? 0) > 0)
      .sort((a, b) => (b.due ?? 0) - (a.due ?? 0))[0]?.partId ??
    parts[0]?.partId
  )
}
