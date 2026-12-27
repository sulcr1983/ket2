/**
 * 听音连单词纯规则（D-314 / D-318 顺序出题）
 *
 * 玩法：每轮 4 个词，左侧 4 个音频按钮（可重复播放、可试听任意一个），右侧 4 个打乱英文单词；
 * 顺序出题——维护 `activeEid`（当前待答词），进入时自动播它的发音，用户直接点右侧对应单词。
 *
 * 规则：
 * - 点右侧单词命中 `activeEid` → 正确：`matched` 追加、推进到下一个未配对词；全部配对 = 本轮完成；
 * - 未命中 → 错误：进入 `resolving` 锁定态（页面 450ms 后调用 `clearMatchWrong`），**不推进**，可重试；
 * - 已配对词不可再点；`resolving` 期间忽略点击；
 * - 同轮同词最多计 1 次对、1 次错（`roundCorrects` / `roundErrors`），供错题本 3 入 2 出使用；
 * - 不碰 DOM / IDB / 音频，便于单测。
 */

export interface MatchWord {
  eid: string
  w: string
  /** 中文释义（连对后隐现提示用，D-323） */
  zh?: string
  /** 大概内容：儿童化解释 / 例句（连对后隐现提示用，D-323） */
  note?: string
}

export const MATCH_ROUND_SIZE = 4

export interface MatchRoundState {
  /** 左侧出题顺序（固定） */
  left: MatchWord[]
  /** 右侧英文单词顺序（打乱） */
  right: MatchWord[]
  /** 当前待答词的 eid；null 表示本轮已完成 */
  activeEid: string | null
  /** 已配对的 eid（按配对顺序） */
  matched: string[]
  /** 错误反馈期间锁定右侧点击 */
  resolving: boolean
  /** 本轮已计错的 eid（同轮每词最多 1 次） */
  roundErrors: string[]
  /** 本轮已计对的 eid（同轮每词最多 1 次） */
  roundCorrects: string[]
  /** 轮次序号（从 0 开始） */
  round: number
}

export type MatchAnswerOutcome =
  | { kind: 'correct'; eid: string; firstCorrect: boolean; nextActiveEid: string | null; complete: boolean }
  | { kind: 'wrong'; errorEid: string; firstError: boolean }
  | { kind: 'ignored' }

export interface MatchAnswerStep {
  state: MatchRoundState
  outcome: MatchAnswerOutcome
}

/** Fisher-Yates 洗牌（不修改入参）。 */
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = out[i] as T
    out[i] = out[j] as T
    out[j] = tmp
  }
  return out
}

/** 从候选池随机抽一轮词（按 eid 去重）；候选不足 size 返回空数组。 */
export function pickRoundWords(
  pool: readonly MatchWord[],
  size: number = MATCH_ROUND_SIZE,
  rng: () => number = Math.random,
): MatchWord[] {
  const target = Math.max(1, Math.floor(size))
  const seenEid = new Set<string>()
  const seenText = new Set<string>()
  const unique: MatchWord[] = []
  for (const word of pool) {
    if (!word.eid || seenEid.has(word.eid)) continue
    const key = (word.w ?? '').trim().toLowerCase()
    if (key && seenText.has(key)) continue
    seenEid.add(word.eid)
    if (key) seenText.add(key)
    unique.push(word)
  }
  if (unique.length < target) return []
  return shuffle(unique, rng).slice(0, target)
}

/** 打乱右侧顺序；长度大于 1 时保证与左侧顺序不同（避免逐行 1:1 直接对应）。 */
export function shuffleRight(
  words: readonly MatchWord[],
  rng: () => number = Math.random,
): MatchWord[] {
  if (words.length < 2) return [...words]
  const identity = words.map((word) => word.eid).join('\u0000')
  let out = shuffle(words, rng)
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (out.map((word) => word.eid).join('\u0000') !== identity) return out
    out = shuffle(words, rng)
  }
  if (out.map((word) => word.eid).join('\u0000') === identity) {
    const first = out[0] as MatchWord
    out[0] = out[1] as MatchWord
    out[1] = first
  }
  return out
}

/** 左侧下一个未配对词的 eid；全部配对返回 null。 */
export function nextActiveEid(
  left: readonly MatchWord[],
  matched: readonly string[],
): string | null {
  const done = new Set(matched)
  for (const word of left) {
    if (!done.has(word.eid)) return word.eid
  }
  return null
}

/** 开一轮：左侧按传入顺序出题，`activeEid` = 第一个词。 */
export function createMatchRound(
  words: readonly MatchWord[],
  rng: () => number = Math.random,
  round = 0,
): MatchRoundState {
  const left = [...words]
  return {
    left,
    right: shuffleRight(words, rng),
    activeEid: left[0]?.eid ?? null,
    matched: [],
    resolving: false,
    roundErrors: [],
    roundCorrects: [],
    round,
  }
}

/**
 * 顺序出题：用户点击右侧单词 `rightEid`。
 *
 * - 命中当前 `activeEid` → 正确，推进到下一个未配对词；
 * - 未命中 → 错误，`resolving` 锁定，不推进；
 * - 已配对 / 锁定 / 无当前词 → ignored。
 */
export function answerMatch(state: MatchRoundState, rightEid: string): MatchAnswerStep {
  const activeEid = state.activeEid
  if (!activeEid || state.resolving || !rightEid) {
    return { state, outcome: { kind: 'ignored' } }
  }
  if (state.matched.includes(rightEid)) {
    return { state, outcome: { kind: 'ignored' } }
  }

  if (rightEid === activeEid) {
    const firstCorrect = !state.roundCorrects.includes(activeEid)
    const matched = [...state.matched, activeEid]
    const next = nextActiveEid(state.left, matched)
    const complete = matched.length >= state.left.length
    return {
      state: {
        ...state,
        matched,
        roundCorrects: firstCorrect ? [...state.roundCorrects, activeEid] : state.roundCorrects,
        resolving: false,
        activeEid: complete ? null : next,
      },
      outcome: {
        kind: 'correct',
        eid: activeEid,
        firstCorrect,
        nextActiveEid: complete ? null : next,
        complete,
      },
    }
  }

  const firstError = !state.roundErrors.includes(activeEid)
  return {
    state: {
      ...state,
      resolving: true,
      roundErrors: firstError ? [...state.roundErrors, activeEid] : state.roundErrors,
    },
    outcome: { kind: 'wrong', errorEid: activeEid, firstError },
  }
}

/** 错误反馈结束后解除锁定。 */
export function clearMatchWrong(state: MatchRoundState): MatchRoundState {
  if (!state.resolving) return state
  return { ...state, resolving: false }
}

export function isMatchRoundComplete(state: MatchRoundState): boolean {
  return state.left.length > 0 && state.left.every((word) => state.matched.includes(word.eid))
}

/**
 * 归一化中文释义，用于判断「儿童化解释」是否只是中文释义的重复（D-325）。
 *
 * 基础词池里约 83% 的 `kidZh` 与 `zh` 完全相同（仅少词性前缀），
 * 例如 `zh="adj. 无穷的，无限的"` 与 `kidZh="无穷的，无限的"`。
 */
export function normalizeZhText(text: string): string {
  return String(text ?? '')
    .replace(/^\s*(?:n|v|vt|vi|adj|adv|prep|conj|pron|art|num|int|abbr|aux|modal)\.?\s*/i, '')
    .replace(/[\s，。、；;：:,.!?！？()（）"'“”‘’…·\-—_/]/g, '')
}

/** 连对提示的中文释义：优先 zh，回退 kidZh（D-323）。 */
export function hintZhOf(entry: Record<string, unknown>): string {
  const zh = typeof entry.zh === 'string' ? entry.zh.trim() : ''
  if (zh) return zh
  return typeof entry.kidZh === 'string' ? entry.kidZh.trim() : ''
}

/**
 * 连对提示的「大概内容」（D-323 / D-325）：
 * - 儿童化解释 `kidZh` 若不是中文释义的重复，就用它；
 * - 重复时改用第一条例句（英文 + 中文）——不然提示条会出现两行一样的中文；
 * - 都没有就返回空，只显示「单词 + 中文释义」。
 */
export function hintNoteOf(entry: Record<string, unknown>): string {
  const primary = hintZhOf(entry)
  const kid = typeof entry.kidZh === 'string' ? entry.kidZh.trim() : ''
  if (kid && normalizeZhText(kid) !== normalizeZhText(primary)) return kid
  const list = Array.isArray(entry.examples) ? entry.examples : []
  const ex = list.find((x) => Boolean(x) && typeof (x as Record<string, unknown>).en === 'string')
  if (!ex) return ''
  const rec = ex as Record<string, unknown>
  const en = String(rec.en).trim()
  const zh = typeof rec.zh === 'string' ? rec.zh.trim() : ''
  return zh ? `${en} ${zh}` : en
}
