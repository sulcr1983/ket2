/**
 * 学习会话状态（四关共用）
 *
 * 职责：装配队列、推进索引、记录作答事实、提交首答、跳过、退出保存、收尾。
 * 四关（识别/词卡/朗读/拼写）只负责自己的交互 UI，不重复这些逻辑。
 *
 * 依据：docs/spec/15-服务层UI契约.md §1（队列）/ §2（首答）/ §3（跳过）/ §5（收尾）
 */
import { computed, ref, shallowRef } from 'vue'
import { buildNewSessionPlan, buildReviewSessionPlan, buildDrillSessionPlan } from '@/services/learning/queue'
import type { SessionPlan, SessionQueueItem } from '@/services/learning/queue'
import { submitFirstAnswer } from '@/services/learning/answer'
import { skipWord } from '@/services/learning/skip'
import { completeSession } from '@/services/learning/session'
import { saveDrillSession, clearDrillSession } from '@/services/learning/resume'
import { summarizeSession, type AttemptFact, type SessionSummary } from '@/core/result'

export type SessionKind = 'new' | 'review' | 'drill'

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

export function useLearningSession() {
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
  const current = computed<SessionQueueItem | undefined>(() => items.value[index.value])
  const isLast = computed(() => index.value >= total.value - 1)
  const stageLabel = computed(() => {
    if (!plan.value) return ''
    return plan.value.kind === 'review' ? '复习' : plan.value.kind === 'drill' ? '专项' : '新词'
  })

  async function open(db: IDBDatabase, opts: OpenSessionOptions): Promise<void> {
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
      answered.add(item.key)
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
    // 重试时只更新事实，不再写库
    const existing = attempts.value.find((a) => a.eid === item.word.eid)
    if (existing) existing.correct = correct
    else attempts.value = [...attempts.value, { eid: item.word.eid, correct }]
  }

  async function skip(db: IDBDatabase, deviceId: string): Promise<void> {
    const item = current.value
    if (!item || !plan.value) return
    await skipWord(db, {
      packId: plan.value.pack.packId,
      eid: item.word.eid,
      stage: 'recognition',
      opId: newOpId(deviceId),
      deviceId,
    })
    attempts.value = [...attempts.value, { eid: item.word.eid, skipped: true }]
    next()
  }

  function next(): boolean {
    if (index.value < total.value - 1) {
      index.value += 1
      return true
    }
    return false
  }

  /** 收尾：写会话事件、清续练点、返回 summary */
  async function finish(db: IDBDatabase, deviceId: string): Promise<SessionSummary | undefined> {
    if (!plan.value) return undefined
    const durationMs = Date.now() - startedAt.value
    const s = summarizeSession(attempts.value, durationMs)
    try {
      await completeSession(db, {
        packId: plan.value.pack.packId,
        ...(plan.value.partId ? { partId: plan.value.partId } : {}),
        kind: plan.value.kind,
        summary: s,
        opId: newOpId(deviceId),
        deviceId,
      })
      await clearDrillSession(db).catch(() => {})
      summary.value = s
      finished.value = true
      return s
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
      return s
    }
  }

  return {
    plan,
    items,
    index,
    total,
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
  }
}
