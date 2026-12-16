<script setup lang="ts">
/**
 * 真题练习 / 模拟考（原型 04–07 / spec 02 §3.2 §4 / spec 14 §4.2；T-152）
 *
 * 两种模式共用一个学习壳（learnbar / learn-main / learn-rail / learn-col / col-b--detail / learn-foot），
 * 差别只在：模拟考有倒计时按钮、提交前不出解析、提交前二次确认。
 *
 * 规则：
 * - 答案、标记、跳过、位置自动保存；退出 / 刷新后回到原位置（AC-Q01 / AC-Q03）。
 * - 练习：作答后看解析，可改答案；模拟考：提交前不看解析，提交后锁定（AC-Q02）。
 * - 计时只累计真实活跃时间：页面隐藏或离开时停表，回来时重新挂载（`resumeQuizSession`）。
 * - 判分与计时口径都在 `core/quiz.ts`，本页不自己算。
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SheetShell from '@/ui/components/SheetShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import { formatDuration } from '@/ui/composables/quizFormat'
import { createOpId } from '@/kernel/opid'
import {
  isAnswered,
  isTimeUp,
  quizProgress,
  remainingMs,
  type QuizAnswer,
  type QuizBlock,
  type QuizQuestion,
  type QuizSession,
} from '@/core/quiz'
import { getInstalledQuizPack, quizMediaUrl } from '@/services/content/quiz'
import {
  loadQuizSession,
  pauseQuizSession,
  resumeQuizSession,
  saveQuizAnswer,
  setQuizFlag,
  setQuizPosition,
  skipQuizQuestion,
  submitQuizSession,
} from '@/services/quiz/session'
import { userText } from '@/ui/composables/errorText'
import { settleSession } from '@/services/pet/settle'

const route = useRoute()
const router = useRouter()
const app = useApp()
const backNav = useBackNav()

const sessionId = computed(() => String(route.params.sessionId ?? ''))

const loading = ref(true)
const error = ref('')
const session = ref<QuizSession>()
/** 本轮可作答题，按会话题序。 */
const questions = ref<QuizQuestion[]>([])
const stems = ref<Map<string, QuizQuestion>>(new Map())
const mediaBase = ref('')
const mediaMap = ref<Record<string, string>>({})
const brokenImages = ref<Record<string, true>>({})
const now = ref(Date.now())
const submitting = ref(false)
const actionError = ref('')
const sheetOpen = ref(false)
const confirmOpen = ref(false)
/** 完形填空的本地草稿：空号 → 文本。 */
const gapValues = ref<Record<string, string>>({})
const gapIndex = ref(0)

const total = computed(() => questions.value.length)
const index = computed(() => {
  const position = session.value?.position ?? 0
  return Math.min(Math.max(0, position), Math.max(0, total.value - 1))
})
const current = computed<QuizQuestion | undefined>(() => questions.value[index.value])
const isMock = computed(() => session.value?.mode === 'mock')
const progress = computed(() =>
  session.value
    ? quizProgress(session.value)
    : { total: 0, answered: 0, flagged: 0, skipped: 0, unanswered: 0 },
)
const paused = computed(() => session.value?.runningSince === undefined)
const remaining = computed(() => {
  const s = session.value
  return s ? remainingMs(s, now.value) : undefined
})
const timeUp = computed(() => {
  const s = session.value
  return s ? isTimeUp(s, now.value) : false
})
const headerPct = computed(() =>
  progress.value.total > 0 ? Math.round((progress.value.answered / progress.value.total) * 100) : 0,
)

const currentAnswer = computed<QuizAnswer | undefined>(() => {
  const q = current.value
  return q ? session.value?.answers[q.id] : undefined
})
const isCurrentFlagged = computed(() => {
  const q = current.value
  return q ? session.value?.flags[q.id] === true : false
})

const stemPrompt = computed(() => {
  const q = current.value
  return q?.setId ? stems.value.get(q.setId)?.prompt : undefined
})
const stemBlocks = computed<QuizBlock[]>(() => {
  const q = current.value
  return q?.setId ? (stems.value.get(q.setId)?.blocks ?? []) : []
})

const gapNumbers = computed(() =>
  (current.value?.gaps ?? []).map((gap) => gap.n).sort((a, b) => a - b),
)

type ClozePart = { type: 'text'; value: string } | { type: 'gap'; n: number }

const clozeParts = computed<ClozePart[]>(() => {
  const text = current.value?.text
  if (current.value?.type !== 'cloze' || !text) return []
  const parts: ClozePart[] = []
  const pattern = /\[\[(\d+)\]\]/g
  let cursor = 0
  for (const match of text.matchAll(pattern)) {
    const at = match.index ?? 0
    parts.push({ type: 'text', value: text.slice(cursor, at) })
    parts.push({ type: 'gap', n: Number(match[1]) })
    cursor = at + match[0].length
  }
  parts.push({ type: 'text', value: text.slice(cursor) })
  return parts
})

/** 练习模式：作答后看解析（完形要全部填完）；模拟考提交前一律不看。 */
const showExplain = computed(() => {
  const q = current.value
  if (!q || isMock.value) return false
  if (q.type === 'cloze') {
    return gapNumbers.value.length > 0 && gapNumbers.value.every((n) => gapValue(n).trim().length > 0)
  }
  return isAnswered(currentAnswer.value)
})

const explainTitle = computed(() => {
  const q = current.value
  if (q?.type === 'mc3') return `正确答案 ${'ABC'[q.answer ?? 0] ?? ''}`
  return '参考解析'
})

const vocabLine = computed(() =>
  (current.value?.vocab ?? [])
    .map((item) => [item.w, item.ph ? `/${item.ph}/` : '', item.zh].filter(Boolean).join(' '))
    .join(' · '),
)

const headerCount = computed(() => {
  const q = current.value
  if (!q) return ''
  // 模拟考顶栏有倒计时，空间更紧：题号只留「第 n / t 题」，Part 在题目卡里
  return isMock.value
    ? `第 ${index.value + 1} / ${total.value} 题`
    : `Part ${q.part} · 第 ${index.value + 1} / ${total.value} 题`
})

const leadMeta = computed(() => {
  const q = current.value
  if (!q) return ''
  if (q.type === 'cloze') return `Part ${q.part} · ${gapNumbers.value.length} 空`
  return q.subLabel ? `第 ${q.subLabel} 题` : `Part ${q.part}`
})

const isLast = computed(() => total.value > 0 && index.value >= total.value - 1)
const isCloze = computed(() => current.value?.type === 'cloze')
const atLastGap = computed(
  () => isCloze.value && gapNumbers.value.length > 0 && gapIndex.value >= gapNumbers.value.length - 1,
)
const atFirstGap = computed(() => isCloze.value && gapIndex.value <= 0)
const primaryLabel = computed(() => {
  if (isCloze.value && !atLastGap.value) return '下一空'
  if (!isLast.value) return '下一题'
  return isMock.value ? '提交试卷' : '完成练习'
})
const prevLabel = computed(() => (isCloze.value && !atFirstGap.value ? '上一空' : '上一题'))

let ticker: number | undefined
let chain: Promise<void> = Promise.resolve()

/** 串行执行写库动作：作答、标记、位置按点击顺序落库，互不覆盖。 */
function enqueue(task: (db: IDBDatabase) => Promise<void>): Promise<void> {
  const next = chain.then(async () => {
    const db = app.db.value
    if (!db) return
    try {
      await task(db)
    } catch (e) {
      actionError.value = `保存失败：${userText(e)}`
    }
  })
  chain = next.catch(() => undefined)
  return next
}

function newOpId(): string {
  return createOpId(app.deviceId.value)
}

/** 只接受「当前这场会话」的写库结果：切到另一场后，排队的旧结果不能覆盖新会话。 */
function apply(next: QuizSession): void {
  if (session.value?.sessionId === next.sessionId) session.value = next
}

function syncGapDraft(): void {
  gapValues.value = {}
  gapIndex.value = 0
  const q = current.value
  if (q?.type !== 'cloze') return
  const saved = session.value?.answers[q.id]
  if (saved && typeof saved === 'object') gapValues.value = { ...(saved as Record<string, string>) }
}

function gapValue(n: number): string {
  return gapValues.value[String(n)] ?? ''
}

function imageUrl(q: QuizQuestion): string | undefined {
  if (!q.image) return undefined
  const path = mediaMap.value[`img_${q.image}`]
  return path ? quizMediaUrl(mediaBase.value, path) : undefined
}

function optionClass(q: QuizQuestion, optionIndex: number): Record<string, boolean> {
  const answer = currentAnswer.value
  if (isMock.value) return { 'is-picked': answer === optionIndex }
  if (!isAnswered(answer)) return {}
  if (optionIndex === q.answer) return { 'is-correct': true }
  return { 'is-wrong': answer === optionIndex }
}

function sheetClass(qid: string, position: number): Record<string, boolean> {
  return {
    'is-done': isAnswered(session.value?.answers[qid]),
    'is-flag': session.value?.flags[qid] === true,
    'is-current': position === index.value,
  }
}

function sheetLabel(qid: string, position: number): string {
  const state = isAnswered(session.value?.answers[qid])
    ? '，已答'
    : session.value?.skipped[qid]
      ? '，已跳过'
      : '，未答'
  const flag = session.value?.flags[qid] ? '，已标记' : ''
  return `第 ${position + 1} 题${state}${flag}`
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  sheetOpen.value = false
  confirmOpen.value = false
  actionError.value = ''
  brokenImages.value = {}
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    const loaded = await loadQuizSession(db, sessionId.value)
    if (!loaded) {
      error.value = '这份练习已经不在本机了。'
      return
    }
    if (loaded.session.status === 'submitted') {
      await router.replace({ name: 'examReport', params: { sessionId: sessionId.value } })
      return
    }
    const byId = new Map(loaded.questions.map((question) => [question.id, question]))
    questions.value = loaded.session.qids
      .map((qid) => byId.get(qid))
      .filter((question): question is QuizQuestion => Boolean(question))
    stems.value = new Map(
      loaded.questions.filter((question) => question.type === 'set-stem').map((question) => [question.id, question]),
    )
    const pack = await getInstalledQuizPack(db, loaded.session.packId)
    mediaMap.value = pack?.media ?? {}
    mediaBase.value =
      pack?.baseUrl ?? `/content/packs/${loaded.session.packId}/${loaded.session.packVersion}`

    // 刷新 / 重进：重新挂载时钟（暂停过的保留剩余时间，此前在跑的按绝对时间算）
    const resumed = await resumeQuizSession(db, {
      sessionId: sessionId.value,
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    session.value = resumed.session
    syncGapDraft()
    now.value = Date.now()
    window.clearInterval(ticker)
    ticker = window.setInterval(() => {
      now.value = Date.now()
    }, 1000)
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

async function pause(): Promise<void> {
  const s = session.value
  const db = app.db.value
  if (!db || !s || s.status !== 'draft' || s.runningSince === undefined) return
  await enqueue(async (database) => {
    apply(await pauseQuizSession(database, { sessionId: s.sessionId }))
  })
}

async function resume(): Promise<void> {
  const s = session.value
  if (!s || s.status !== 'draft' || s.runningSince !== undefined) return
  await enqueue(async (database) => {
    const result = await resumeQuizSession(database, {
      sessionId: s.sessionId,
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    apply(result.session)
  })
}

function onVisibility(): void {
  if (document.visibilityState === 'hidden') void pause()
  else void resume()
}

function pick(optionIndex: number): void {
  const q = current.value
  const s = session.value
  if (!q || q.type !== 'mc3' || !s || s.status !== 'draft') return
  void enqueue(async (db) => {
    const result = await saveQuizAnswer(db, {
      sessionId: s.sessionId,
      qid: q.id,
      answer: optionIndex,
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    apply(result.session)
  })
}

function onGapInput(n: number, event: Event): void {
  const target = event.target as HTMLInputElement
  gapValues.value = { ...gapValues.value, [String(n)]: target.value }
}

function saveCloze(): void {
  const q = current.value
  const s = session.value
  if (!q || q.type !== 'cloze' || !s || s.status !== 'draft') return
  const answer: Record<string, string> = {}
  for (const n of gapNumbers.value) answer[String(n)] = gapValue(n)
  void enqueue(async (db) => {
    const result = await saveQuizAnswer(db, {
      sessionId: s.sessionId,
      qid: q.id,
      answer,
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    apply(result.session)
  })
}

function moveGap(delta: number): void {
  const next = Math.min(Math.max(0, gapIndex.value + delta), gapNumbers.value.length - 1)
  if (next === gapIndex.value) return
  gapIndex.value = next
  void nextTick(() => document.getElementById(`gap-${gapNumbers.value[next]}`)?.focus())
}

function goTo(position: number): void {
  const s = session.value
  if (!s || s.status !== 'draft') return
  const next = Math.min(Math.max(0, position), Math.max(0, total.value - 1))
  sheetOpen.value = false
  if (next === index.value) return
  void enqueue(async (db) => {
    apply(await setQuizPosition(db, { sessionId: s.sessionId, position: next }))
  })
}

function toggleFlag(): void {
  const q = current.value
  const s = session.value
  if (!q || !s || s.status !== 'draft') return
  const flagged = !s.flags[q.id]
  void enqueue(async (db) => {
    const result = await setQuizFlag(db, {
      sessionId: s.sessionId,
      qid: q.id,
      flagged,
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    apply(result.session)
  })
}

function skip(): void {
  const q = current.value
  const s = session.value
  if (!q || !s || s.status !== 'draft') return
  const next = Math.min(index.value + 1, Math.max(0, total.value - 1))
  void enqueue(async (db) => {
    const result = await skipQuizQuestion(db, {
      sessionId: s.sessionId,
      qid: q.id,
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    apply(result.session)
    if (next !== index.value) {
      apply(await setQuizPosition(db, { sessionId: s.sessionId, position: next }))
    }
  })
}

function requestSubmit(): void {
  sheetOpen.value = false
  if (isMock.value) confirmOpen.value = true
  else void submit()
}

async function submit(): Promise<void> {
  const s = session.value
  const db = app.db.value
  if (!db || !s || submitting.value || s.status !== 'draft') return
  submitting.value = true
  actionError.value = ''
  try {
    // 等前面排队的保存落库，再提交
    await chain
    const result = await submitQuizSession(db, {
      sessionId: s.sessionId,
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    session.value = result.session
    // D-209：完成一套真题即结算（opId 幂等；报告页会再读一次用于展示）。结算失败不挡提交。
    const graded = result.result
    await settleSession(db, {
      kind: 'quiz',
      summary: {
        completed: graded.answered,
        accuracy: graded.answered > 0 ? graded.score / graded.answered : 0,
        durationMs: graded.durationMs,
      },
      opId: `${s.sessionId}_settle`,
      deviceId: app.deviceId.value,
    }).catch(() => undefined)
    confirmOpen.value = false
    sheetOpen.value = false
    await router.replace({ name: 'examReport', params: { sessionId: s.sessionId } })
  } catch (e) {
    actionError.value = `提交失败，答案还在，可以再试一次：${userText(e)}`
  } finally {
    submitting.value = false
  }
}

function primaryAction(): void {
  // 完形填空：先在空位间移动；到最后一空后与其它题型一样「下一题 / 提交」
  if (isCloze.value && !atLastGap.value) {
    moveGap(1)
    return
  }
  if (!isLast.value) {
    goTo(index.value + 1)
    return
  }
  if (isMock.value) confirmOpen.value = true
  else sheetOpen.value = true
}

function prevAction(): void {
  if (isCloze.value && !atFirstGap.value) {
    moveGap(-1)
    return
  }
  goTo(index.value - 1)
}

function exit(): void {
  backNav.back({ name: 'exam' })
}

watch(current, syncGapDraft)

// 时间到自动提交（spec 02 §4.1）
watch(timeUp, (up) => {
  if (up && isMock.value && !submitting.value) void submit()
})

// 练习与模拟考共用同一个组件：换 sessionId 时 vue-router 会复用实例，
// 必须按 sessionId 重新加载（D-119 同类问题），并先把上一场停表。
watch(
  sessionId,
  () => {
    void pause()
    void load()
  },
  { immediate: true },
)

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibility)
})

onUnmounted(() => {
  window.clearInterval(ticker)
  document.removeEventListener('visibilitychange', onVisibility)
  const s = session.value
  const db = app.db.value
  // 离开页面即停表：离开期间不计入活跃时间，回来时按剩余时间继续
  if (db && s && s.status === 'draft' && s.runningSince !== undefined) {
    void pauseQuizSession(db, { sessionId: s.sessionId }).catch(() => undefined)
  }
})
</script>

<template>
  <section class="screen">
    <header class="learnbar">
      <button class="iconbtn iconbtn--plain" type="button" aria-label="退出" @click="exit">
        <UIcon name="i-ph-x" />
      </button>

      <div class="learnbar__mid">
        <span class="learnbar__count">{{ headerCount || '准备中' }}</span>
        <div class="progress">
          <span class="progress__fill" :style="{ '--p': headerPct + '%' }" />
        </div>
      </div>

      <button
        v-if="isMock"
        class="timer"
        :class="{ 'is-warn': remaining !== undefined && remaining <= 60_000, 'is-paused': paused }"
        type="button"
        :aria-label="paused ? '继续计时' : '暂停计时'"
        @click="paused ? resume() : pause()"
      >
        <UIcon :name="paused ? 'i-ph-play' : 'i-ph-pause'" />
        <span>{{ formatDuration(remaining ?? 0) }}</span>
      </button>
      <span v-else class="chip chip--mint">练习</span>

      <button
        class="iconbtn iconbtn--plain"
        type="button"
        aria-label="答题卡"
        :disabled="!total"
        @click="sheetOpen = true"
      >
        <UIcon name="i-ph-grid-nine" />
      </button>
    </header>

    <div class="learn-main">
      <div class="learn-wrap">
        <aside class="learn-rail card">
          <span class="card__title">本轮</span>
          <div class="stat stat--mint">
            <div class="stat__value">{{ progress.total }}</div>
            <div class="stat__label">题</div>
          </div>
          <div class="stat stat--sky">
            <div class="stat__value">{{ progress.answered }}</div>
            <div class="stat__label">已答</div>
          </div>
          <div v-if="isMock" class="stat stat--amber">
            <div class="stat__value">{{ progress.unanswered }}</div>
            <div class="stat__label">未答</div>
          </div>
          <div v-else class="stat stat--amber">
            <div class="stat__value">{{ progress.skipped }}</div>
            <div class="stat__label">跳过</div>
          </div>
          <div class="stat">
            <div class="stat__value">{{ progress.flagged }}</div>
            <div class="stat__label">标记</div>
          </div>
        </aside>

        <div class="learn-col">
          <div v-if="loading" class="stack" role="status" aria-live="polite" aria-busy="true">
            <div v-for="i in 3" :key="i" class="skeleton" />
            <p class="meta">正在准备题目…</p>
          </div>

          <div v-else-if="error" class="empty" role="alert">
            <p class="empty__title">这一轮没能加载</p>
            <p class="meta">{{ error }}</p>
            <button class="btn btn--primary" type="button" @click="exit">回真题首页</button>
          </div>

          <template v-else-if="current">
            <div v-if="actionError" class="banner banner--error" role="alert">
              <UIcon name="i-ph-warning-circle-fill" />
              <span>{{ actionError }}</span>
            </div>

            <section class="card qcard">
              <div class="qcard__lead">
                <span class="chip">{{ current.kindZh || '真题' }}</span>
                <span class="meta">{{ leadMeta }}</span>
                <span class="grow" />
                <button class="link" type="button" @click="skip">跳过这题</button>
              </div>

              <p v-if="stemPrompt" class="qcard__text">{{ stemPrompt }}</p>

              <div v-if="stemBlocks.length" class="qcard__blocks">
                <div v-for="(block, i) in stemBlocks" :key="i" class="qcard__block">
                  <b v-if="block.label || block.title">
                    <template v-if="block.label">Text {{ block.label }}</template>
                    <template v-if="block.title"> · {{ block.title }}</template>
                  </b>
                  <p>{{ block.text }}</p>
                </div>
              </div>

              <p v-if="current.setId" class="qcard__text">
                <b>{{ current.subLabel }}.</b> {{ current.prompt }}
              </p>
              <template v-else>
                <p v-if="current.prompt" class="qcard__text"><b>{{ current.prompt }}</b></p>
                <p v-if="current.type === 'cloze'" class="qcard__text">
                  <template v-for="(part, i) in clozeParts" :key="i">
                    <input
                      v-if="part.type === 'gap'"
                      :id="`gap-${part.n}`"
                      class="qcard__gap"
                      :class="{
                        'is-filled': gapValue(part.n).trim().length > 0,
                        'is-current': gapNumbers[gapIndex] === part.n,
                      }"
                      type="text"
                      size="8"
                      autocomplete="off"
                      autocapitalize="off"
                      spellcheck="false"
                      :value="gapValue(part.n)"
                      :aria-label="`第 ${part.n} 空`"
                      @input="onGapInput(part.n, $event)"
                      @change="saveCloze"
                      @focus="gapIndex = gapNumbers.indexOf(part.n)"
                    />
                    <template v-else>{{ part.value }}</template>
                  </template>
                </p>
                <p v-else-if="current.text" class="qcard__text">{{ current.text }}</p>
              </template>

              <template v-if="imageUrl(current) && !brokenImages[current.id]">
                <img
                  class="qcard__img"
                  :src="imageUrl(current)"
                  alt="题目配图"
                  loading="lazy"
                  decoding="async"
                  @error="brokenImages = { ...brokenImages, [current.id]: true }"
                />
              </template>
              <div
                v-else-if="current.image"
                class="banner banner--warn"
                role="status"
              >
                <UIcon name="i-ph-info" />
                <span>配图暂时加载不出来，先读题干作答。</span>
              </div>

              <p v-if="current.type === 'cloze'" class="meta">
                点空位直接输入；底部「上一空 / 下一空」切换当前空。
              </p>
            </section>

            <div v-if="current.type === 'mc3'" class="opts opts--single">
              <button
                v-for="(option, i) in current.options"
                :key="i"
                type="button"
                class="opt"
                :class="optionClass(current, i)"
                @click="pick(i)"
              >
                <span class="opt__key">{{ 'ABC'[i] }}</span>
                <span class="grow">{{ option }}</span>
              </button>
            </div>

            <div v-if="showExplain" class="explain">
              <b>{{ explainTitle }}</b>
              <p v-if="current.explain">{{ current.explain }}</p>
              <p v-if="vocabLine">词汇：{{ vocabLine }}</p>
            </div>
          </template>
        </div>

        <aside class="col-b--detail" aria-label="答题卡">
          <section class="card">
            <span class="card__title">答题卡</span>
            <div class="asheet">
              <button
                v-for="(question, i) in questions"
                :key="question.id"
                class="asheet__no"
                :class="sheetClass(question.id, i)"
                type="button"
                :aria-label="sheetLabel(question.id, i)"
                @click="goTo(i)"
              >
                {{ i + 1 }}
              </button>
            </div>
            <div class="asheet__legend">
              <span><i class="is-done" />已答 {{ progress.answered }}</span>
              <span><i />未答 {{ progress.unanswered }}</span>
              <span><i class="is-flag" />标记 {{ progress.flagged }}</span>
            </div>
          </section>
          <button
            v-if="isMock"
            class="btn btn--secondary btn--block"
            type="button"
            :disabled="submitting"
            @click="confirmOpen = true"
          >
            提交试卷
          </button>
        </aside>
      </div>
    </div>

    <footer v-if="current" class="learn-foot">
      <button class="btn btn--ghost" type="button" :disabled="index <= 0 && atFirstGap" @click="prevAction">
        {{ prevLabel }}
      </button>
      <button class="btn btn--secondary" type="button" @click="toggleFlag">
        {{ isCurrentFlagged ? '取消标记' : '标记' }}
      </button>
      <button
        class="btn btn--primary grow"
        :class="{ 'is-loading': submitting }"
        type="button"
        :disabled="submitting"
        @click="primaryAction"
      >
        {{ submitting ? '提交中…' : primaryLabel }}
      </button>
    </footer>

    <SheetShell v-model:open="sheetOpen" title="答题卡">
      <span class="card__title">答题卡</span>
      <p class="meta">已答 {{ progress.answered }} · 未答 {{ progress.unanswered }} · 标记 {{ progress.flagged }}</p>
      <div class="asheet">
        <button
          v-for="(question, i) in questions"
          :key="question.id"
          class="asheet__no"
          :class="sheetClass(question.id, i)"
          type="button"
          :aria-label="sheetLabel(question.id, i)"
          @click="goTo(i)"
        >
          {{ i + 1 }}
        </button>
      </div>
      <div class="asheet__legend">
        <span><i class="is-done" />已答 {{ progress.answered }}</span>
        <span><i />未答 {{ progress.unanswered }}</span>
        <span><i class="is-flag" />标记 {{ progress.flagged }}</span>
      </div>
      <div class="row">
        <button class="btn btn--secondary grow" type="button" @click="sheetOpen = false">继续作答</button>
        <button class="btn btn--list grow" type="button" :disabled="submitting" @click="requestSubmit">
          {{ isMock ? '提交试卷' : '提交' }}
        </button>
      </div>
    </SheetShell>

    <SheetShell v-model:open="confirmOpen" title="提交确认">
      <span class="card__title">提交这份试卷？</span>
      <p class="meta">提交后答案锁定，不能再改；未答的题按错题处理。</p>
      <div class="banner banner--warn" role="status">
        <UIcon name="i-ph-warning-circle" />
        <span>还有 {{ progress.unanswered }} 题没答 · 标记 {{ progress.flagged }} 题</span>
      </div>
      <div class="row">
        <button class="btn btn--secondary grow" type="button" @click="confirmOpen = false">继续检查</button>
        <button class="btn btn--list grow" type="button" :disabled="submitting" @click="submit">
          {{ submitting ? '提交中…' : '确认提交' }}
        </button>
      </div>
    </SheetShell>
  </section>
</template>
