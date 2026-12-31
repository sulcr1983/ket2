/**
 * 游戏词库覆盖进度（localStorage，A 方案）。
 *
 * 记录「这个词库在这个游戏里已经练过哪些词（eid）」：
 * - 每局抽词时优先未练过的词（见 `pickByCoverage`），避免总是抽到同样几个词；
 * - 覆盖满一轮（covered >= 可用词数）时给「词库通关」，随后重置，开始新的一轮。
 *
 * 只读写 localStorage，不碰 IDB / FSRS / 备份；不可用时静默降级（视为未练过）。
 */

export const GAME_COVERAGE_PREFIX = 'ket2:game:coverage:'

/** 单个词库单个游戏最多记录多少个 eid（防御异常大词库把 localStorage 撑爆）。 */
export const GAME_COVERAGE_MAX_EIDS = 3000

/** 游戏取词池上限：各页最多收集这么多可用词做池，每局再从池里抽本局量（D-361）。 */
export const GAME_POOL_CAP = 400

export interface GameCoverage {
  eids: Set<string>
  covered: number
}

function storageKey(gameId: string, packId: string): string {
  return `${GAME_COVERAGE_PREFIX}${gameId}:${packId}`
}

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

function normalizeEids(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of input) {
    const eid = typeof raw === 'string' ? raw.trim() : ''
    if (!eid || seen.has(eid)) continue
    seen.add(eid)
    out.push(eid)
    if (out.length >= GAME_COVERAGE_MAX_EIDS) break
  }
  return out
}

export function loadGameCoverage(gameId: string, packId: string): GameCoverage {
  const gid = String(gameId ?? '').trim()
  const pid = String(packId ?? '').trim()
  if (!gid || !pid) return { eids: new Set(), covered: 0 }
  const storage = getStorage()
  if (!storage) return { eids: new Set(), covered: 0 }
  try {
    const raw = storage.getItem(storageKey(gid, pid))
    if (!raw) return { eids: new Set(), covered: 0 }
    const parsed = JSON.parse(raw) as { eids?: unknown } | null
    const eids = normalizeEids(parsed?.eids)
    return { eids: new Set(eids), covered: eids.length }
  } catch {
    return { eids: new Set(), covered: 0 }
  }
}

/** 把本局练到的 eid 并入覆盖集，返回合并后的已练数量。 */
export function addGameCoverage(gameId: string, packId: string, eids: Iterable<string>): number {
  const gid = String(gameId ?? '').trim()
  const pid = String(packId ?? '').trim()
  if (!gid || !pid) return 0
  const current = loadGameCoverage(gid, pid)
  const merged = [...current.eids]
  const seen = current.eids
  for (const raw of eids) {
    const eid = typeof raw === 'string' ? raw.trim() : ''
    if (!eid || seen.has(eid)) continue
    seen.add(eid)
    merged.push(eid)
    if (merged.length >= GAME_COVERAGE_MAX_EIDS) break
  }
  const storage = getStorage()
  if (storage) {
    try {
      storage.setItem(storageKey(gid, pid), JSON.stringify({ eids: merged }))
    } catch {
      /* 配额不足等：不影响游戏 */
    }
  }
  return merged.length
}

export function resetGameCoverage(gameId: string, packId: string): void {
  const gid = String(gameId ?? '').trim()
  const pid = String(packId ?? '').trim()
  if (!gid || !pid) return
  const storage = getStorage()
  if (!storage) return
  try {
    storage.removeItem(storageKey(gid, pid))
  } catch {
    /* 忽略 */
  }
}

/** 按「已练 / 未练」把词分成两组，保持各自原顺序。 */
function splitByCoverage<T extends { eid: string }>(
  words: readonly T[],
  covered: ReadonlySet<string>,
): { fresh: T[]; done: T[] } {
  const fresh: T[] = []
  const done: T[] = []
  for (const word of words) {
    if (covered.has(word.eid)) done.push(word)
    else fresh.push(word)
  }
  return { fresh, done }
}

/**
 * 未练过的词排前面，其余保持原顺序。
 * 返回新数组，不修改入参；`eid` 已练过的排列在后面，保证每局优先补新词。
 */
export function orderByCoverage<T extends { eid: string }>(words: T[], covered: Set<string>): T[] {
  const { fresh, done } = splitByCoverage(words, covered)
  return [...fresh, ...done]
}

function shuffleCopy<T>(list: readonly T[], rng: () => number): T[] {
  const copy = list.slice()
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy
}

/**
 * 每局抽词：优先未练过（随机顺序），不够再用练过的补（同样随机）。
 *
 * 这是「下一关换词」的关键——调用方必须保留整个词库作为池，
 * 每局用本函数抽本局需要的那一批，而不是把池本身截成单局上限。
 */
export function pickByCoverage<T extends { eid: string }>(
  words: readonly T[],
  covered: ReadonlySet<string>,
  count: number,
  rng: () => number = Math.random,
): T[] {
  const target = Math.max(0, Math.floor(count))
  if (!target || !words.length) return []
  const { fresh, done } = splitByCoverage(words, covered)
  const out = shuffleCopy(fresh, rng).slice(0, target)
  if (out.length < target) out.push(...shuffleCopy(done, rng).slice(0, target - out.length))
  return out
}
