/**
 * 学习会话状态（四关共用）
 *
 * 职责：装配队列、推进索引、记录作答事实、提交首答、跳过、退出保存、收尾。
 * 四关（识别/词卡/朗读/拼写）只负责自己的交互 UI，不重复这些逻辑。
 *
 * 依据：docs/spec/15-服务层UI契约.md §1（队列）/ §2（首答）/ §3（跳过）/ §5（收尾）
 */
import { computed, readonly, ref, shallowRef } from 'vue'
import type { LearningGate, ResolvedGateConfig } from '@/core/gates'
import { buildNewSessionPlan, buildReviewSessionPlan, buildDrillSessionPlan } from '@/services/learning/queue'
import type { SessionPlan, SessionQueueItem } from '@/services/learning/queue'
import { submitFirstAnswer } from '@/services/learning/answer'
import { skipWord } from '@/services/learning/skip'
import { completeSession } from '@/services/learning/session'
import { saveDrillSession, clearDrillSession } from '@/services/learning/resume'
import { summarizeSession, type AttemptFact, type SessionSummary } from '@/core/result'

export type SessionKind = 'new' | 'review' | 'drill' | 'browse'

/** 契约 §0：opId 全局唯一，建议 op_<deviceId>_<毫秒>_<随机> */
function newOpId(deviceId: string): string {
  return `op_${deviceId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export interface OpenSessionOptions {
  packId: string
  kind: SessionKind
  partId?: string
  /** drill 专用：指定词 */
  eids?: string[]
}

/**
 * 会话收尾结果（结果页入参）
 *
 * 依据：docs/spec/15 §5.1（completeSession 返回 partCompleted）、§5.3（SessionSummary）、§11.3（结果页）。
 * 通过路由 `state` 传给结果页，避免把大对象塞进 hash query。
 */
export interface SessionOutcome {
  kind: SessionKind
  packId: string
  partId?: string
  summary: SessionSummary
  /** Part 内全部词都 seen 才为 true（不是"这次学完了"） */
  partCompleted?: boolean
  /** 本次会话的词表（结果页「重新练习本次全部单词」必须只练这些） */
  eids: string[]
}

/**
 * 跨页会话结果持有者（四关 → 结果页 → 奖励页）
 *
 * 为什么不用路由 state / query：
 * - vue-router 的 `HistoryState` 只允许原始值与嵌套纯对象，`route.state` 不在类型面上；
 * - 把 summary 塞进 hash query 会产生长 URL，且刷新语义混乱。
 *
 * 因此放在 UI 层的内存单例：页面仍不直写 IDB（D-012），学习事实已经在服务层逐词落库。
 * 刷新丢失时结果页显示空态，而不是假装有数据（spec 14 §4.2「状态稿」）。
 */
const lastOutcome = shallowRef<SessionOutcome>()

export function setLastOutcome(outcome: SessionOutcome | undefined): void {
  lastOutcome.value = outcome
}

export function useLastOutcome() {
  return {
    /** 只读视图；消费方需要可变结构时自行浅拷贝 */
    outcome: lastOutcome,
    set: setLastOutcome,
  }
}

/** 奖励页入参：结果页结算后的展示数据（契约 §9.2 / spec 14 §4.2「奖励页」） */
export interface RewardPayload {
  kind: SessionKind
  stars: number
  energyDelta: number
  dayStreak: number
  accuracy: number
  completed: number
  /** 原型奖励页显示「用时 X，跳过 N 个」 */
  skipped?: number
  durationMs?: number
  partCompleted: boolean
  packId: string
  partId?: string
}

const lastReward = shallowRef<RewardPayload>()

export function setLastReward(payload: RewardPayload | undefined): void {
  lastReward.value = payload
}

export function useLastReward() {
  return {
    reward: readonly(lastReward),
    set: setLastReward,
  }
}

/**
 * 关卡串联（spec 01 §3.1：stepOrder 默认 识别 → 词卡 → 朗读 → 拼写）
 *
 * 为什么放在 composable 而不是各页面自己算：
 * - 四个页面各写一遍「下一关是谁」，一旦 stepOrder 或开关变更必然漂移；
 * - 单测可以只测这一个纯函数式入口（`nextGateRoute`）。
 */
export interface GateStep {
  gate: LearningGate
  route: 'quiz' | 'card' | 'read' | 'spell'
}

export const GATE_ROUTES: Record<LearningGate, 'quiz' | 'card' | 'read' | 'spell'> = {
  recognition: 'quiz',
  card: 'card',
  reading: 'read',
  spelling: 'spell',
}

/**
 * 计算当前关之后应当进入的下一关。
 * @returns 下一关；若已是最后一关返回 `null`（调用方据此进入结果页）
 */
export function nextGateRoute(
  config: ResolvedGateConfig,
  current: LearningGate,
): GateStep | null {
  const order = config.stepOrder.filter((gate) => config.modules[gate] === 'on')
  const at = order.indexOf(current)
  if (at < 0) return null
  const next = order[at + 1]
  return next ? { gate: next, route: GATE_ROUTES[next] } : null
}

/** 进入会话的第一关（识别关恒定开启，见 D-071 / gates 契约） */
export function firstGateRoute(config: ResolvedGateConfig): GateStep {
  const order = config.stepOrder.filter((gate) => config.modules[gate] === 'on')
  const first = order[0] ?? 'recognition'
  return { gate: first, route: GATE_ROUTES[first] }
}

/**
 * 模块级单例：一次学习（一次 open → 四关 → 结果）共享同一队列与已答记录。
 *
 * 为什么必须单例：四关是四个路由页面，若每页各建一份状态，
 * 每次跳关都会重建队列、丢失「已作答」集合，导致同一词被重复计入首答。
 * 依据：spec 01 §3.1（stepOrder 串联）、契约 §2（每词每局只提交一次首答）。
 */
let activeSession: LearningSession | undefined

export type LearningSession = ReturnType<typeof createLearningSession>

export function useLearningSession(): LearningSession {
  activeSession ??= createLearningSession()
  return activeSession
}

/** 丢弃当前会话（结果页领奖后、或明确重新开始时） */
export function resetLearningSession(): void {
  activeSession = undefined
}

function createLearningSession() {
  const plan = shallowRef<SessionPlan>()
  const items = ref<SessionQueueItem[]>([])
  const index = ref(0)
  const attempts = ref<AttemptFact[]>([])
  /** 已提交过首答的词（同一轮只提交一次，契约 §2） */
  const answered = new Set<string>()
  const loading = ref(true)
  const error = ref('')
  const startedAt = ref(0)
  const finished = ref(false)
  const summary = ref<SessionSummary>()

  const total = computed(() => items.value.length)
  /** 已完成（已作答、未跳过）：横屏 learn-rail 的「已完成」 */
  const completedCount = computed(
    () => attempts.value.filter((a) => !a.skipped && a.correct !== undefined).length,
  )
  /** 已跳过：横屏 learn-rail 的「已跳过」 */
  const skippedCount = computed(() => attempts.value.filter((a) => a.skipped === true).length)
  const current = computed<SessionQueueItem | undefined>(() => items.value[index.value])
  const isLast = computed(() => index.value >= total.value - 1)
  const stageLabel = computed(() => {
    if (!plan.value) return ''
    return plan.value.kind === 'review' ? '复习' : plan.value.kind === 'drill' ? '专项' : '新词'
  })

  async function open(db: IDBDatabase, opts: OpenSessionOptions): Promise<void> {
    // 跨页复用：四关共用同一会话；若是同一会话且尚未结束，直接沿用队列与已答记录
    const current = plan.value
    const sameDrillEids =
      opts.kind !== 'drill' ||
      (opts.eids ?? []).join(',') === current?.items.map((item) => item.word.eid).join(',')
    if (
      current &&
      !finished.value &&
      current.pack.packId === opts.packId &&
      current.kind === opts.kind &&
      current.partId === opts.partId &&
      sameDrillEids
    ) {
      loading.value = false
      return
    }

    loading.value = true
    error.value = ''
    finished.value = false
    attempts.value = []
    answered.clear()
    index.value = 0
    try {
      const built =
        opts.kind === 'review'
          ? await buildReviewSessionPlan(db, opts.packId)
          : opts.kind === 'drill'
            ? await buildDrillSessionPlan(db, opts.packId, opts.eids)
            : await buildNewSessionPlan(db, opts.packId, { partId: opts.partId })
      plan.value = built
      items.value = built.items
      startedAt.value = Date.now()

      // 保存续练点（退出后能恢复）；契约 §4
      // browse 不产生写入，也不该有续练点（ResumeKind 不含 browse）
      if (built.items.length > 0 && built.kind !== 'browse') {
        await saveDrillSession(db, {
          packId: opts.packId,
          ...(opts.partId ? { partId: opts.partId } : {}),
          kind: built.kind,
          items: built.items.map((i) => ({ eid: i.word.eid })),
        }).catch(() => {
          // 续练点保存失败不阻断学习
        })
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
    } finally {
      loading.value = false
    }
  }

  /** 记录一次作答；同词只提交一次首答（契约 §2） */
  async function answer(
    db: IDBDatabase,
    deviceId: string,
    correct: boolean,
    extra?: { wordDayKey?: string },
  ): Promise<void> {
    const item = current.value
    if (!item || !plan.value) return

    const first = !answered.has(item.key)
    if (first) {
      // D-072 / PRODUCT §4.1：只有 new/review 的首答写 card+review；
      // drill/browse 零 review、不改 FSRS，也不能借用 'new' 模式绕过。
      if (plan.value.kind === 'new' || plan.value.kind === 'review') {
        await submitFirstAnswer(db, {
          packId: plan.value.pack.packId,
          eid: item.word.eid,
          correct,
          opId: newOpId(deviceId),
          deviceId,
          mode: plan.value.kind === 'review' ? 'review' : 'new',
          ...(extra?.wordDayKey ? { wordDayKey: extra.wordDayKey } : {}),
        })
      }
      // 写入成功后才标记“已提交首答”：失败时允许用户重试，不会被误判为重复提交。
      answered.add(item.key)
    }
    // 重试时只更新“最后答案”，首答 firstCorrect 永远不变；结果页/薄弱词按首答算。
    const existing = attempts.value.find((a) => a.eid === item.word.eid)
    if (existing) existing.correct = correct
    else attempts.value = [...attempts.value, { eid: item.word.eid, correct, firstCorrect: correct }]
  }

  async function skip(db: IDBDatabase, deviceId: string, stage: 'recognition' | 'spelling' = 'recognition'): Promise<void> {
    const item = current.value
    if (!item || !plan.value) return
    await skipWord(db, {
      packId: plan.value.pack.packId,
      eid: item.word.eid,
      stage,
      opId: newOpId(deviceId),
      deviceId,
    })
    attempts.value = [...attempts.value, { eid: item.word.eid, skipped: true }]
    // D-140：不再 next()；页面调用 advanceGate 统一推进，避免多跳一个词
  }

  function next(): boolean {
    if (index.value < total.value - 1) {
      index.value += 1
      return true
    }
    return false
  }

  /**
   * 关卡推进：有下一关则留在本词进入下一关；是本词最后一关则换下一个词（或收尾）。
   *
   * @param config 已解析的关卡配置（getGateConfig 的返回）
   * @param currentGate 当前关
   * @returns `'gate'` 进入下一关；`'next-word'` 换词并回到第一关；`'done'` 本会话已结束
   */
  async function advance(
    db: IDBDatabase,
    deviceId: string,
    config: ResolvedGateConfig,
    currentGate: LearningGate,
  ): Promise<{ action: 'gate'; step: GateStep } | { action: 'next-word'; step: GateStep } | { action: 'done'; outcome?: SessionOutcome }> {
    const step = nextGateRoute(config, currentGate)
    if (step) return { action: 'gate', step }

    // 本词四关都走完 → 下一个词，回到第一关
    if (next()) return { action: 'next-word', step: firstGateRoute(config) }

    const outcome = await finish(db, deviceId)
    return { action: 'done', outcome }
  }

  /** 收尾：写会话事件、清续练点，返回结果页所需的完整数据（契约 §5.1 / §11.3） */
  async function finish(db: IDBDatabase, deviceId: string): Promise<SessionOutcome | undefined> {
    if (!plan.value) return undefined
    const durationMs = Date.now() - startedAt.value
    const s = summarizeSession(attempts.value, durationMs)
    const outcome: SessionOutcome = {
      kind: plan.value.kind,
      packId: plan.value.pack.packId,
      ...(plan.value.partId ? { partId: plan.value.partId } : {}),
      summary: s,
      eids: items.value.map((i) => i.word.eid),
    }
    try {
      const done = await completeSession(db, {
        packId: plan.value.pack.packId,
        ...(plan.value.partId ? { partId: plan.value.partId } : {}),
        kind: plan.value.kind,
        summary: s,
        opId: newOpId(deviceId),
        deviceId,
      })
      if (done.partCompleted) outcome.partCompleted = true
      await clearDrillSession(db).catch(() => {})
      summary.value = s
      finished.value = true
      return outcome
    } catch (e) {
      // 收尾失败不阻断：学习事实已逐词落库，结果页仍可展示（契约 §5.1 幂等）
      error.value = e instanceof Error ? e.message : String(e)
      return outcome
    }
  }

  return {
    plan,
    items,
    index,
    total,
    completedCount,
    skippedCount,
    current,
    isLast,
    stageLabel,
    loading,
    error,
    finished,
    summary,
    open,
    answer,
    skip,
    next,
    finish,
    advance,
  }
}
