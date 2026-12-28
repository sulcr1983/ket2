/**
 * 同步合并纯函数（D-201 / spec 08 §4.2、§4.4、§4.5）。
 *
 * 只依赖 `kernel` 与 `core`：不碰 DOM / IDB / 网络。所有规则都是**对称**的
 * （对「本地 / 远端」这一对记录做交换律成立的合并），保证两台设备以不同顺序
 * 合并同一批记录时收敛到同一结果。
 */
import { CARD_KEYS, FSRS_VERSION, grade, type StoredCard } from './fsrs'
import { replayPetSettlements, type SettlementEventRecord } from './pet-replay'
import { normalizeUnlocks } from './pet-unlocks'

export type SyncKind =
  | 'review'
  | 'event'
  | 'card'
  | 'pet'
  | 'setting'
  | 'wordDay'
  | 'partProgress'
  | 'readingProgress'
  | 'quizSession'
  | 'quizResult'
  | 'speakingSession'
  | 'speakingResult'
  | 'pack'

export interface SyncRecord {
  kind: SyncKind
  id: string
  data: Record<string, unknown>
}

export type SyncConflictReason =
  | 'opid-content'
  | 'fsrs-version-mismatch'
  | 'base-ref-mismatch'
  | 'legacy-base-mismatch'
  | 'archived-cancelled'
  | 'setting-diff'
  | 'result-diff'
  | 'part-progress'
  | 'pack-missing'

export interface SyncConflict {
  kind: SyncKind
  id: string
  reason: SyncConflictReason
  detail?: string
}

type Rec = Record<string, unknown>

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function num(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'string') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return fallback
}

function bool(value: unknown): boolean {
  return value === true
}

function isRec(value: unknown): value is Rec {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/** 稳定序列化：对象键按码点排序、丢弃 undefined、Date 转 ISO；用于比较与去重。 */
export function canonicalJson(value: unknown): string {
  if (value === undefined) return 'null'
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (value instanceof Date) return JSON.stringify(value.toISOString())
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(',')}]`
  const entries = Object.entries(value as Rec)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(',')}}`
}

/** 两边都存在且 `updatedAt` 相同时，按 canonical JSON 字典序取小者（确定性平局规则）。 */
function pickNewer(local: Rec | undefined, remote: Rec | undefined): Rec | undefined {
  if (!local) return remote
  if (!remote) return local
  const localAt = num(local.updatedAt)
  const remoteAt = num(remote.updatedAt)
  if (localAt !== remoteAt) return localAt > remoteAt ? local : remote
  return canonicalJson(local) <= canonicalJson(remote) ? local : remote
}

function pickNewerBy(
  local: Rec | undefined,
  remote: Rec | undefined,
  field: string,
): Rec | undefined {
  if (!local) return remote
  if (!remote) return local
  const localAt = num(local[field])
  const remoteAt = num(remote[field])
  if (localAt !== remoteAt) return localAt > remoteAt ? local : remote
  return canonicalJson(local) <= canonicalJson(remote) ? local : remote
}

export interface OpIdUnion {
  /** 本地没有、需要新增的记录。 */
  inserted: Rec[]
  /** 本地已有但按确定性规则应被替换的记录（同 opId 不同内容，取 canonical 小者）。 */
  replaced: Rec[]
  conflicts: SyncConflict[]
}

/**
 * reviews / events 按 opId 并集（append-only）。
 * 同 opId 同内容忽略；同 opId 不同内容不覆盖，按 canonical JSON 字典序保留一条并报告。
 */
export function unionByOpId(
  kind: 'review' | 'event',
  local: readonly Rec[],
  incoming: readonly Rec[],
): OpIdUnion {
  const byOpId = new Map<string, Rec>()
  for (const record of local) {
    const opId = str(record.opId)
    if (opId) byOpId.set(opId, record)
  }

  const inserted: Rec[] = []
  const replaced: Rec[] = []
  const conflicts: SyncConflict[] = []
  const reported = new Set<string>()

  for (const record of incoming) {
    const opId = str(record.opId)
    if (!opId) continue
    const current = byOpId.get(opId)
    if (!current) {
      byOpId.set(opId, record)
      inserted.push(record)
      continue
    }
    const currentJson = canonicalJson(current)
    const nextJson = canonicalJson(record)
    if (currentJson === nextJson) continue
    if (!reported.has(opId)) {
      reported.add(opId)
      conflicts.push({
        kind,
        id: opId,
        reason: 'opid-content',
        detail: '同 opId 不同内容：保留 canonical JSON 字典序较小的一条，另一条不参与重放/结算',
      })
    }
    if (nextJson < currentJson) {
      byOpId.set(opId, record)
      const index = inserted.findIndex((item) => str(item.opId) === opId)
      if (index >= 0) inserted[index] = record
      else replaced.push(record)
    }
  }

  return { inserted, replaced, conflicts }
}

export interface ReviewLike {
  opId: string
  cardKey: string
  ts: number
  rating: string
  fsrsVersion?: string
  baseRef?: string
  [key: string]: unknown
}

/** 全序 `(ts, opId)` 升序；ts 相同按 opId 码点序。 */
export function sortReviews<T extends ReviewLike>(reviews: readonly T[]): T[] {
  return [...reviews].sort(
    (a, b) => a.ts - b.ts || (a.opId < b.opId ? -1 : a.opId > b.opId ? 1 : 0),
  )
}

export type ReplayResult =
  | { ok: true; card: StoredCard }
  | { ok: false; reason: 'fsrs-version-mismatch' | 'base-ref-mismatch' | 'legacy-base-mismatch' }

/**
 * D-009 确定性重放：从空基线按 `(ts, opId)` 折叠评分序列。
 * 只依赖评分序列、ts、FSRS 版本与基线，不依赖哪台设备先合并。
 */
export function replayCard(
  reviews: readonly ReviewLike[],
  localFsrsVersion: string = FSRS_VERSION,
): ReplayResult {
  const sorted = sortReviews(reviews)
  // 空序列没有可重放的事实；调用方（mergeCard）只在有 reviews 时才重放。
  if (!sorted.length) return { ok: true, card: {} }
  const versions = new Set(sorted.map((review) => str(review.fsrsVersion)))
  if (versions.size !== 1 || !versions.has(localFsrsVersion)) {
    return { ok: false, reason: 'fsrs-version-mismatch' }
  }
  const baseRefs = new Set(sorted.map((review) => str(review.baseRef)))
  if (baseRefs.size !== 1) return { ok: false, reason: 'base-ref-mismatch' }
  const [baseRef] = [...baseRefs]
  // legacy 基线（`sha256:...`）需要本地保存的 legacyBase 才能重放；本项目当前只产 `empty`。
  if (baseRef !== 'empty') return { ok: false, reason: 'legacy-base-mismatch' }

  let card: StoredCard | undefined
  for (const review of sorted) {
    card = grade(card, review.rating === 'good', review.ts)
  }
  return { ok: true, card: card ?? {} }
}

function fsrsFieldsOf(card: Rec | undefined): Rec {
  if (!card) return {}
  const out: Rec = {}
  for (const key of CARD_KEYS) {
    if (card[key] !== undefined) out[key] = card[key]
  }
  return out
}

function srcId(entry: unknown): string {
  if (typeof entry === 'string') return entry
  if (isRec(entry)) return str(entry.id) || canonicalJson(entry)
  return canonicalJson(entry)
}

function mergeSrcs(local: unknown, remote: unknown): unknown[] | undefined {
  const a = Array.isArray(local) ? local : []
  const b = Array.isArray(remote) ? remote : []
  if (!a.length && !b.length) return undefined
  const seen = new Set<string>()
  const out: unknown[] = []
  for (const entry of [...a, ...b]) {
    const id = srcId(entry)
    if (seen.has(id)) continue
    seen.add(id)
    out.push(entry)
    if (out.length >= 5) break
  }
  return out
}

export interface CardMergeInput {
  key: string
  local?: Rec
  remote?: Rec
  /** 该卡全部 reviews（本地 + 远端并集；冲突被丢弃的一方不在其中）。 */
  reviews: readonly ReviewLike[]
}

export interface CardMergeResult {
  card: Rec
  conflicts: SyncConflict[]
  replayed: boolean
}

/** 卡键 `w:<packId>:<eid>[:task]` → 身份字段（只有 reviews、两边都没有卡记录时用）。 */
function identityFromKey(key: string): Rec {
  const parts = key.split(':')
  if (parts.length < 3 || parts[0] !== 'w') return {}
  return {
    packId: parts[1],
    eid: parts[2],
    task: parts.length > 3 ? parts.slice(3).join(':') : null,
  }
}

/**
 * 卡合并（spec 08 §4.5）：
 * - FSRS 字段：有 reviews 一律重放；无 reviews 取较新整卡（legacy 唯一 LWW 例外）。
 * - 业务字段：seen 取大；wrongCount 取大；wrong / wrongStreak 按 wrongUpdatedAt 较新；
 *   fav 按 favUpdatedAt 较新；wrongSrcs 按 id 并集（≤5）；archived 见下。
 */
export function mergeCard(input: CardMergeInput): CardMergeResult {
  const { key, local, remote } = input
  const reviews = input.reviews
  const conflicts: SyncConflict[] = []
  const newer = pickNewer(local, remote)
  const other = newer === local ? remote : local

  let fsrs: Rec
  let replayed = false
  if (reviews.length) {
    const result = replayCard(reviews)
    if (result.ok) {
      fsrs = result.card as Rec
      replayed = true
    } else {
      conflicts.push({
        kind: 'card',
        id: key,
        reason: result.reason,
        detail: `reviews=${reviews.length}；拒绝自动重放，保留双方`,
      })
      fsrs = fsrsFieldsOf(newer)
    }
  } else {
    fsrs = fsrsFieldsOf(newer)
  }

  const wrongSide = pickNewerBy(local, remote, 'wrongUpdatedAt')
  const favSide = pickNewerBy(local, remote, 'favUpdatedAt')
  const latestReviewTs = reviews.reduce((max, review) => Math.max(max, review.ts), 0)
  const archivedSide = bool(local?.archived) ? local : bool(remote?.archived) ? remote : undefined
  let archived = false
  if (archivedSide) {
    // 任一方归档且没有更新的复习 → 归档；有更新复习 → 取消归档并报告。
    archived = !(latestReviewTs > num(archivedSide.updatedAt))
    if (!archived) {
      conflicts.push({
        kind: 'card',
        id: key,
        reason: 'archived-cancelled',
        detail: '归档后又有更新的复习，已取消归档',
      })
    }
  }

  const card: Rec = {
    ...(other ?? {}),
    ...(newer ?? {}),
    ...identityFromKey(key),
    key,
    ...(newer?.packId !== undefined ? { packId: newer.packId } : {}),
    ...(newer?.eid !== undefined ? { eid: newer.eid } : {}),
    ...(newer?.task !== undefined ? { task: newer.task } : {}),
    ...fsrs,
    seen: Math.max(num(local?.seen), num(remote?.seen)),
    wrong: bool(wrongSide?.wrong),
    wrongCount: Math.max(num(local?.wrongCount), num(remote?.wrongCount)),
    wrongStreak: num(wrongSide?.wrongStreak),
    wrongUpdatedAt: Math.max(num(local?.wrongUpdatedAt), num(remote?.wrongUpdatedAt)),
    fav: bool(favSide?.fav),
    favUpdatedAt: Math.max(num(local?.favUpdatedAt), num(remote?.favUpdatedAt)),
    archived,
    legacy: bool(local?.legacy) || bool(remote?.legacy),
    createdAt: Math.min(
      num(local?.createdAt, Number.MAX_SAFE_INTEGER),
      num(remote?.createdAt, Number.MAX_SAFE_INTEGER),
    ),
    updatedAt: Math.max(num(local?.updatedAt), num(remote?.updatedAt)),
  }

  const srcs = mergeSrcs(local?.wrongSrcs, remote?.wrongSrcs)
  if (srcs) card.wrongSrcs = srcs
  for (const field of ['legacyBase', 'legacySnapshot'] as const) {
    const value = newer?.[field] ?? other?.[field]
    if (value !== undefined) card[field] = value
  }
  if (!Number.isFinite(card.createdAt as number) || (card.createdAt as number) === Number.MAX_SAFE_INTEGER) {
    card.createdAt = num(newer?.createdAt) || num(newer?.updatedAt)
  }

  return { card, conflicts, replayed }
}

function petTimestamp(pet: Rec | null | undefined): number {
  return num(pet?.lastSettledAt)
}

/**
 * 宠物解锁与装扮（D-209）：解锁集合取并集（只增不减）；装扮取 `equippedAt` 较新的一方，
 * 平局按 canonical JSON 字典序取小者（对称）。两边都没有这两个字段时不新增字段。
 */
function mergePetExtras(local: Rec | null | undefined, remote: Rec | null | undefined): Rec {
  const hasExtras = (pet: Rec | null | undefined): boolean =>
    Boolean(pet) && (pet?.unlocked !== undefined || pet?.equipped !== undefined)
  if (!hasExtras(local) && !hasExtras(remote)) return {}
  const unlocked = normalizeUnlocks({
    deco: [...normalizeUnlocks(local?.unlocked).deco, ...normalizeUnlocks(remote?.unlocked).deco],
    acts: [...normalizeUnlocks(local?.unlocked).acts, ...normalizeUnlocks(remote?.unlocked).acts],
  })
  const localAt = num(local?.equippedAt)
  const remoteAt = num(remote?.equippedAt)
  const newer =
    localAt === remoteAt
      ? canonicalJson(local ?? {}) <= canonicalJson(remote ?? {})
        ? local
        : remote
      : localAt > remoteAt
        ? local
        : remote
  const equipped =
    typeof newer?.equipped === 'string' && unlocked.deco.includes(newer.equipped)
      ? newer.equipped
      : null
  return { unlocked, equipped, equippedAt: Math.max(localAt, remoteAt) || undefined }
}

/** 宠物：有结算事件则并集重放；否则取 `lastSettledAt` 较新快照。解锁与装扮按 D-209 合并。 */
export function mergePet(
  local: Rec | null | undefined,
  remote: Rec | null | undefined,
  events: readonly SettlementEventRecord[],
): Rec | null {
  const extras = mergePetExtras(local, remote)
  const replayed = replayPetSettlements(events)
  if (replayed) {
    return {
      ...(local ?? {}),
      ...(remote ?? {}),
      k: 'state',
      ...replayed,
      name:
        typeof remote?.name === 'string'
          ? remote.name
          : typeof local?.name === 'string'
            ? local.name
            : undefined,
      ...extras,
    }
  }
  if (!local) return remote ? { ...remote, ...extras } : null
  if (!remote) return { ...local, ...extras }
  return { ...(petTimestamp(remote) > petTimestamp(local) ? remote : local), ...extras }
}

/** 每日新词额度：learned 取大。 */
export function mergeWordDay(local: Rec | undefined, remote: Rec | undefined): Rec | undefined {
  if (!local) return remote
  if (!remote) return local
  return {
    ...local,
    ...remote,
    k: str(local.k) || str(remote.k),
    learned: Math.max(num(local.learned), num(remote.learned)),
    updatedAt: Math.max(num(local.updatedAt), num(remote.updatedAt)),
  }
}

export interface PartProgressMerge {
  record: Rec
  conflicts: SyncConflict[]
}

/** Part 进度：按 partId 合并；`doneAt` 取较早、`lastAt` 取较新；完成时间不一致进冲突报告。 */
export function mergePartProgress(local: Rec | undefined, remote: Rec | undefined): PartProgressMerge {
  const key = str(local?.k) || str(remote?.k)
  if (!local) return { record: remote ?? { k: key }, conflicts: [] }
  if (!remote) return { record: local, conflicts: [] }

  const conflicts: SyncConflict[] = []
  const localParts = isRec(local.parts) ? local.parts : {}
  const remoteParts = isRec(remote.parts) ? remote.parts : {}
  const parts: Rec = {}
  for (const partId of new Set([...Object.keys(localParts), ...Object.keys(remoteParts)])) {
    const a = isRec(localParts[partId]) ? (localParts[partId] as Rec) : {}
    const b = isRec(remoteParts[partId]) ? (remoteParts[partId] as Rec) : {}
    const doneA = a.doneAt === undefined ? undefined : num(a.doneAt)
    const doneB = b.doneAt === undefined ? undefined : num(b.doneAt)
    if (doneA !== undefined && doneB !== undefined && doneA !== doneB) {
      conflicts.push({
        kind: 'partProgress',
        id: `${key}#${partId}`,
        reason: 'part-progress',
        detail: `doneAt 本地 ${doneA} / 远端 ${doneB}；取较早`,
      })
    }
    const part: Rec = { ...a, ...b }
    if (doneA !== undefined || doneB !== undefined) {
      part.doneAt = Math.min(doneA ?? Number.MAX_SAFE_INTEGER, doneB ?? Number.MAX_SAFE_INTEGER)
    }
    part.lastAt = Math.max(num(a.lastAt), num(b.lastAt))
    // D-333：复习轮次字段合并——取较新/较大值，不丢字段。
    const revA = a.lastReviewedAt === undefined ? undefined : num(a.lastReviewedAt)
    const revB = b.lastReviewedAt === undefined ? undefined : num(b.lastReviewedAt)
    if (revA !== undefined || revB !== undefined) {
      part.lastReviewedAt = Math.max(revA ?? 0, revB ?? 0)
    }
    const cntA = a.reviewCount === undefined ? undefined : num(a.reviewCount)
    const cntB = b.reviewCount === undefined ? undefined : num(b.reviewCount)
    if (cntA !== undefined || cntB !== undefined) {
      part.reviewCount = Math.max(cntA ?? 0, cntB ?? 0)
    }
    parts[partId] = part
  }

  const mergedRoundA = local.roundStartedAt === undefined ? undefined : num(local.roundStartedAt)
  const mergedRoundB = remote.roundStartedAt === undefined ? undefined : num(remote.roundStartedAt)
  const merged: Rec = {
    ...local,
    ...remote,
    k: key,
    packId: str(local.packId) || str(remote.packId),
    parts,
    updatedAt: Math.max(num(local.updatedAt), num(remote.updatedAt)),
  }
  if (mergedRoundA !== undefined || mergedRoundB !== undefined) {
    merged.roundStartedAt = Math.max(mergedRoundA ?? 0, mergedRoundB ?? 0)
  }

  return {
    record: merged,
    conflicts,
  }
}

/** 设置不自动合并：只报告差异，本机保留。 */
export function diffSettings(local: readonly Rec[], remote: readonly Rec[]): SyncConflict[] {
  const byKey = new Map(local.map((record) => [str(record.k), record]))
  const conflicts: SyncConflict[] = []
  for (const record of remote) {
    const key = str(record.k)
    if (!key) continue
    const current = byKey.get(key)
    if (!current) {
      conflicts.push({ kind: 'setting', id: key, reason: 'setting-diff', detail: '远端有、本机无；不自动应用' })
      continue
    }
    if (canonicalJson(current) !== canonicalJson(record)) {
      conflicts.push({ kind: 'setting', id: key, reason: 'setting-diff', detail: '两端设置不同；保留本机' })
    }
  }
  return conflicts
}

/** 阅读进度：按 `updatedAt` 取较新；`completedAt` 是事实，取较早。 */
export function mergeReadingProgress(local: Rec | undefined, remote: Rec | undefined): Rec | undefined {
  if (!local) return remote
  if (!remote) return local
  const newer = pickNewer(local, remote) ?? local
  const other = newer === local ? remote : local
  const merged: Rec = { ...other, ...newer }
  const doneA = local.completedAt === undefined ? undefined : num(local.completedAt)
  const doneB = remote.completedAt === undefined ? undefined : num(remote.completedAt)
  if (doneA !== undefined || doneB !== undefined) {
    merged.completedAt = Math.min(doneA ?? Number.MAX_SAFE_INTEGER, doneB ?? Number.MAX_SAFE_INTEGER)
  }
  merged.updatedAt = Math.max(num(local.updatedAt), num(remote.updatedAt))
  return merged
}

export interface ImmutableMerge {
  record: Rec
  conflict?: SyncConflict
}

/**
 * 不可变记录（成绩、终态会话）：本地没有则写入；本地已有且内容不同则保留本机并报告。
 * 本地是草稿 / 进行中会话而远端是终态时，以远端终态为准。
 */
export function mergeImmutable(
  kind: SyncKind,
  id: string,
  local: Rec | undefined,
  remote: Rec,
): ImmutableMerge {
  if (!local) return { record: remote }
  if (canonicalJson(local) === canonicalJson(remote)) return { record: local }
  if (!isTerminalSession(kind, local) && isTerminalSession(kind, remote)) return { record: remote }
  return {
    record: local,
    conflict: { kind, id, reason: 'result-diff', detail: '两端记录不同；保留本机' },
  }
}

/** 只有终态会话进同步 / 备份（草稿与进行中会话是本机状态）。 */
export function isTerminalSession(kind: SyncKind, data: Rec | undefined): boolean {
  if (kind === 'quizSession') return str(data?.status) === 'submitted'
  if (kind === 'speakingSession') return str(data?.status) === 'completed'
  return false
}

export interface PackRef {
  packId: string
  version?: string
}

/** 已装包只报告、不自动安装（spec 08 §4.2）。 */
export function packMissingConflicts(local: readonly PackRef[], remote: readonly PackRef[]): SyncConflict[] {
  const installed = new Set(local.map((pack) => pack.packId))
  return remote
    .filter((pack) => pack.packId && !installed.has(pack.packId))
    .map((pack) => ({
      kind: 'pack' as const,
      id: pack.packId,
      reason: 'pack-missing' as const,
      detail: `远端已装 ${pack.version ?? '未知版本'}；本机未装，不自动安装`,
    }))
}
