<script setup lang="ts">
/**
 * 真题练习 / 模拟考（原型 04–07 / spec 02 §3.2 §4 / spec 14 §4.2；T-152）
 *
 * 两种模式共用一个学习壳（learnbar / learn-main / learn-col / col-b--detail / learn-foot），
 * 差别只在：模拟考有倒计时按钮、提交前不出解析、提交前二次确认。
 *
 * 规则：
 * - 答案、标记、跳过、位置自动保存；退出 / 刷新后回到原位置（AC-Q01 / AC-Q03）。
 * - 练习：作答后看解析，可改答案；模拟考：提交前不看解析，提交后锁定（AC-Q02）。
 * - 计时只累计真实活跃时间：页面隐藏或离开时停表，回来时重新挂载（`resumeQuizSession`）。
 * - 判分与计时口径都在 `core/quiz.ts`，本页不自己算。
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { whenAudioUnlocked } from '@/ui/composables/useAudioUnlock'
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
import { AUDIO_BASE } from '@/platform/audio-base'
import { primeFeedbackSound, playCorrectSound } from '@/ui/composables/feedbackSound'
import { getLearningSettings, updateLearningSettings } from '@/services/settings'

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
/** 练习模式 mc3：答对/答错的选项记录（答错只标红可重选，答对落库并跳下一题）。 */
const mcRight = ref<Record<string, number>>({})
const mcWrong = ref<Record<string, number[]>>({})
const pickError = ref('')
/** D-302：答对提示（练习模式，绿色）与手动展开解析 */
const pickOk = ref(false)
const explainOpen = ref(false)
/** D-273：题目朗读音频播放状态（当前题 audio 形如 q/q001.mp3，走音频根 R2）。 */
const audioPlaying = ref(false)
const audioHint = ref('')
let questionAudio: HTMLAudioElement | null = null
let questionObjectUrl = ''
let questionToken = 0
let questionPendingCancel: null | (() => void) = null
/** D-274：自动读题开关（进题目自动播报；设置持久化 quizAutoRead，默认开）。 */
const autoRead = ref(true)

function stopQuestionAudio(): void {
  questionToken += 1
  if (questionPendingCancel) {
    questionPendingCancel()
    questionPendingCancel = null
  }
  if (questionAudio) {
    questionAudio.onended = null
    questionAudio.onerror = null
    questionAudio.pause()
    questionAudio = null
  }
  if (questionObjectUrl) {
    URL.revokeObjectURL(questionObjectUrl)
    questionObjectUrl = ''
  }
  audioPlaying.value = false
}

/**
 * D-275：题目音频路径。题库写了 `audio` 就用它；没写（旧版本题库、更新前已开的旧会话）
 * 则按发布约定 `q/<题目id>.mp3` 兜底推导——R2 的 q/ 前缀已覆盖全部题库，
 * 缺文件时播放自然失败并走下面的降级提示。
 */
function questionAudioPath(q?: QuizQuestion): string {
  if (!q) return ''
  const declared = String(q.audio ?? '').trim()
  if (declared) return declared
  const id = String(q.id ?? '').trim()
  return id && /^[A-Za-z0-9_.-]+$/.test(id) ? `q/${id}.mp3` : ''
}

/** @param auto 自动读题（静默失败，不弹提示）；手动点按钮时才给“放不出来/被阻止”提示。 */
async function playQuestionAudio(auto = false): Promise<void> {
  const path = questionAudioPath(current.value)
  if (!path) return
  stopQuestionAudio()
  audioHint.value = ''
  audioPlaying.value = true
  const itemId = String(current.value?.id ?? '')
  const token = questionToken
  try {
    // 同背单词：先 fetch 成 blob，用同源 objectURL 播放，避免 iOS 对跨域 <audio> 的拦截
    const res = await fetch(`${AUDIO_BASE}/${path}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const blob = await res.blob()
    if (token !== questionToken) return
    questionObjectUrl = URL.createObjectURL(blob)
    const el = new Audio(questionObjectUrl)
    questionAudio = el
    el.onended = () => {
      if (questionAudio === el) {
        questionAudio = null
        audioPlaying.value = false
      }
    }
    el.onerror = () => {
      if (questionAudio !== el) return
      questionAudio = null
      audioPlaying.value = false
      audioHint.value = auto ? '' : '题目音频放不出来，直接读题作答即可。'
    }
    await el.play()
    audioHint.value = ''
  } catch (error) {
    const name = (error as { name?: string } | null)?.name
    const blocked =
      name === 'NotAllowedError' ||
      name === 'SecurityError' ||
      /autoplay|user.{0,20}interact|play\(\) failed/i.test(String((error as Error)?.message ?? ''))
    if (auto && blocked) {
      // D-139 同理：自动读题被策略拦截 → 等下一次用户手势补播；离开页面时由 stopQuestionAudio 取消
      questionPendingCancel = whenAudioUnlocked(`exam-audio:${itemId}`, () => {
        questionPendingCancel = null
        void playQuestionAudio(false)
      })
      audioPlaying.value = false
      return
    }
    audioPlaying.value = false
    audioHint.value = auto
      ? ''
      : blocked
        ? '浏览器拦截了播放，点一下「听题目」再试。'
        : '题目音频加载失败，直接读题作答即可。'
  }
}

function toggleQuestionAudio(): void {
  if (audioPlaying.value) stopQuestionAudio()
  else void playQuestionAudio(false)
}

/** D-274：自动读题开关——写回设置；打开时立即读当前题。 */
async function toggleAutoRead(): Promise<void> {
  const db = app.db.value
  autoRead.value = !autoRead.value
  if (autoRead.value && currentAudioPath.value) void playQuestionAudio(true)
  if (!db) return
  try {
    await updateLearningSettings(db, { quizAutoRead: autoRead.value })
  } catch {
    // 写设置失败不阻断作答：本页仍按当前开关生效
  }
}

const total = computed(() => questions.value.length)
const index = computed(() => {
  const position = session.value?.position ?? 0
  return Math.min(Math.max(0, position), Math.max(0, total.value - 1))
})
const current = computed<QuizQuestion | undefined>(() => questions.value[index.value])
/** D-275：当前题的音频路径（题库未写 audio 时按 id 兜底），驱动「听题目 / 自动读题」是否出现。 */
const currentAudioPath = computed(() => questionAudioPath(current.value))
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

/**
 * Part 4 选择题完形：set-stem 的 block.text 里带 `[[n]]` 占位。
 * 拆成「文字 / 空位」段，短文内联渲染编号空（当前空高亮、已填显示所填词、点空跳转对应子题），
 * 对齐剑桥 A2 Key Part 4 机考形态（短文内联编号空 + 下方每空 A/B/C）。
 */
type GapSegment = { type: 'text'; value: string } | { type: 'gap'; n: number }
function splitGapSegments(text: string): GapSegment[] {
  const segments: GapSegment[] = []
  const pattern = /\[\[(\d+)\]\]/g
  let cursor = 0
  for (const match of text.matchAll(pattern)) {
    const at = match.index ?? 0
    if (at > cursor) segments.push({ type: 'text', value: text.slice(cursor, at) })
    segments.push({ type: 'gap', n: Number(match[1]) })
    cursor = at + match[0].length
  }
  if (cursor < text.length) segments.push({ type: 'text', value: text.slice(cursor) })
  return segments.length ? segments : [{ type: 'text', value: text }]
}
const stemBlockSegments = computed<GapSegment[][]>(() =>
  stemBlocks.value.map((block) => splitGapSegments(block.text ?? '')),
)
/** 当前这篇短文的所有子题（同 setId 的 mc3），用于「已填空」回显和点空跳转。 */
const stemChildren = computed<QuizQuestion[]>(() => {
  const setId = current.value?.setId
  if (!setId) return []
  return questions.value.filter((q) => q.setId === setId && q.type === 'mc3')
})
/** 空号 → 已填的选项文本（只显示答对/已保存的答案，不回显错误尝试）。 */
const gapAnsweredText = computed<Record<string, string>>(() => {
  const map: Record<string, string> = {}
  const answers = session.value?.answers ?? {}
  for (const q of stemChildren.value) {
    const ans = answers[q.id]
    if (typeof ans === 'number' && q.options?.[ans] != null && q.subLabel) {
      map[q.subLabel] = q.options[ans]
    }
  }
  return map
})
/** 点短文里的空位 → 跳到对应子题。 */
function goToGap(n: number): void {
  const setId = current.value?.setId
  const idx = questions.value.findIndex((q) => q.setId === setId && Number(q.subLabel) === n)
  if (idx >= 0) goTo(idx)
}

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
  // 练习 mc3：答错后不自动揭晓，用户点「看解析」才展开（D-302）
  return q.type === 'mc3' ? explainOpen.value : false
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
/** 当前题是否已作答（底栏主按钮在未答时显示「跳过」，与旧题头跳过合并，D-302） */
const answeredCurrent = computed(() => {
  const q = current.value
  return q ? isAnswered(session.value?.answers[q.id]) : false
})
const primaryLabel = computed(() => {
  if (isCloze.value && !atLastGap.value) return '下一空'
  if (isLast.value) return isMock.value ? '提交试卷' : '完成练习'
  if (!isCloze.value && !answeredCurrent.value) return '跳过'
  return '下一题'
})
const prevLabel = computed(() => (isCloze.value && !atFirstGap.value ? '上一空' : '上一题'))

let ticker: number | undefined
let chain: Promise<void> = Promise.resolve()

/** 练习模式答对后短暂反馈再自动下一题（D-256）；模拟考不自动。 */
const AUTO_NEXT_MS = 800
let autoNextTimer: number | undefined

function clearAutoNext(): void {
  if (autoNextTimer !== undefined) {
    window.clearTimeout(autoNextTimer)
    autoNextTimer = undefined
  }
}

function scheduleAutoNext(): void {
  clearAutoNext()
  if (isMock.value || isLast.value) return
  autoNextTimer = window.setTimeout(() => {
    autoNextTimer = undefined
    if (session.value?.status === 'draft') goTo(index.value + 1)
  }, AUTO_NEXT_MS)
}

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
  if (isMock.value) return { 'is-picked': currentAnswer.value === optionIndex }
  const saved = currentAnswer.value
  // D-292：练习模式答对会落库，刷新后以 session.answers 兜底回显（此前只认内存里的 mcRight）
  const right = mcRight.value[q.id] ?? (typeof saved === 'number' ? saved : undefined)
  if (right !== undefined) return optionIndex === right ? { 'is-correct': true } : {}
  const wrong = mcWrong.value[q.id] ?? []
  return wrong.includes(optionIndex) ? { 'is-wrong': true } : {}
}

/** 练习模式 mc3：已答对 / 答错过的选项禁用，防止改答案。 */
function isMcDisabled(q: QuizQuestion, optionIndex: number): boolean {
  // 模拟考提交前允许改答案（官方数字考试说明：You can change your answers at any time during the test）
  if (isMock.value) return false
  if (typeof currentAnswer.value === 'number' || mcRight.value[q.id] !== undefined) return true
  return (mcWrong.value[q.id] ?? []).includes(optionIndex)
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
  const flag = session.value?.flags[qid] ? '，已收藏' : ''
  return `第 ${position + 1} 题${state}${flag}`
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  sheetOpen.value = false
  confirmOpen.value = false
  actionError.value = ''
  brokenImages.value = {}
  mcRight.value = {}
  mcWrong.value = {}
  pickError.value = ''
  pickOk.value = false
  explainOpen.value = false
  clearAutoNext()
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    autoRead.value = (await getLearningSettings(db)).quizAutoRead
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
    // D-274：首次进入 / 刷新后也按设置自动读当前题（D-275：路径按 id 兜底，旧题库同样生效）
    if (autoRead.value && currentAudioPath.value) void playQuestionAudio(true)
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
  // 点击同步栈内解锁音频，保证答对「叮」一声能发声（与背单词一致）
  primeFeedbackSound()
  clearAutoNext()
  // 模拟考：选一次即锁定（不揭晓对错，交卷统一复盘）
  if (isMock.value) {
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
    return
  }
  // 练习：答对落库、绿色提示并自动跳下一题；答错只标红、提示、可重选，点「看解析」才揭晓
  if (optionIndex === q.answer) {
    mcRight.value = { ...mcRight.value, [q.id]: optionIndex }
    pickError.value = ''
    pickOk.value = true
    explainOpen.value = false
    playCorrectSound()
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
    scheduleAutoNext()
  } else {
    const arr = mcWrong.value[q.id] ?? []
    if (!arr.includes(optionIndex)) mcWrong.value = { ...mcWrong.value, [q.id]: [...arr, optionIndex] }
    pickOk.value = false
    explainOpen.value = false
    pickError.value = '答错了，再选一次～'
  }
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
  clearAutoNext()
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
  clearAutoNext()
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
    if (!isCloze.value && !answeredCurrent.value) {
      skip()
      return
    }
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

watch(current, () => {
  clearAutoNext()
  syncGapDraft()
  stopQuestionAudio()
  audioHint.value = ''
  pickError.value = ''
  pickOk.value = false
  explainOpen.value = false
  // D-274：进入题目自动读题（设置可关；D-275：audio 缺失时按题目 id 兜底推导）
  if (autoRead.value && currentAudioPath.value) void playQuestionAudio(true)
})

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
  clearAutoNext()
  stopQuestionAudio()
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
        <div class="learn-col" :class="current ? `qcard--p${current.part}` : ''">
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
              </div>

              <div v-if="stemBlocks.length" class="qcard__blocks">
                <div v-for="(block, i) in stemBlocks" :key="i" class="qcard__block">
                  <b v-if="block.label || block.title">
                    <template v-if="block.label">Text {{ block.label }}</template>
                    <template v-if="block.title">{{ block.label ? ' · ' : '' }}{{ block.title }}</template>
                  </b>
                  <p class="qcard__gapped">
                    <template v-for="(seg, si) in stemBlockSegments[i]" :key="si">
                      <span v-if="seg.type === 'text'">{{ seg.value }}</span>
                      <button
                        v-else
                        type="button"
                        class="qcard__slot"
                        :class="{
                          'is-current': String(seg.n) === current.subLabel,
                          'is-filled': Boolean(gapAnsweredText[String(seg.n)]),
                        }"
                        :aria-label="`第 ${seg.n} 空`"
                        @click="goToGap(seg.n)"
                      >
                        <span class="qcard__slot-no">{{ seg.n }}</span>
                        <span v-if="gapAnsweredText[String(seg.n)]" class="qcard__slot-word">
                          {{ gapAnsweredText[String(seg.n)] }}
                        </span>
                      </button>
                    </template>
                  </p>
                </div>
              </div>

              <template v-if="!current.setId">
                <p
                  v-if="current.prompt"
                  :class="current.type === 'cloze' ? 'qcard__instruction' : 'qcard__text qcard__question'"
                >
                  <UIcon v-if="current.type === 'cloze'" name="i-ph-info" />
                  <span>{{ current.prompt }}</span>
                </p>
                <p v-if="current.type === 'cloze'" class="qcard__text qcard__paper">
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
                <p v-else-if="current.text" class="qcard__text qcard__paper">{{ current.text }}</p>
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
                每个空填一个单词（大小写、前后空格不影响判分）；底部「上一空 / 下一空」切换当前空。
              </p>
            </section>

            <!-- D-296：右栏容器（说明条 → 音频控件 → 题目 → 答错提示 → 选项 → 解析），横屏第 2 列纵向紧凑排列 -->
            <div class="qcard__side">
            <!-- D-296：说明条（For each question…）也移到右栏顶部，左栏只留短文/题干主体 -->
            <p v-if="stemPrompt" class="qcard__instruction">
              <UIcon name="i-ph-info" />
              <span>{{ stemPrompt }}</span>
            </p>

            <!-- D-296：听题目 / 自动读题移到右栏（与选项同列），左栏专注题卡主体 -->
            <div v-if="currentAudioPath" class="qcard__audio">
              <div class="row">
                <button
                  class="audio audio--label"
                  type="button"
                  :aria-label="audioPlaying ? '停止播放题目' : '听题目'"
                  @click="toggleQuestionAudio"
                >
                  <UIcon name="i-ph-speaker-high" />
                  {{ audioPlaying ? '播放中…' : '听题目' }}
                </button>
                <button
                  class="chip"
                  :class="autoRead ? 'chip--mint' : 'chip--outline'"
                  type="button"
                  role="switch"
                  :aria-checked="autoRead"
                  aria-label="自动读题开关"
                  @click="toggleAutoRead"
                >
                  <UIcon :name="autoRead ? 'i-ph-speaker-high' : 'i-ph-speaker-slash'" />
                  自动读题：{{ autoRead ? '开' : '关' }}
                </button>
              </div>
              <p v-if="audioHint" class="meta">{{ audioHint }}</p>
            </div>

            <!-- D-294：setId 子题（Part 2 匹配 / Part 3 长文 / Part 4 选词）的题目放在选项上方（横屏右栏首行） -->
            <p v-if="current.setId" class="qcard__text qcard__question">
              <span class="qcard__qno">{{ current.subLabel }}</span>
              <span class="qcard__qtext">{{ current.prompt }}</span>
            </p>

            <div v-if="current.type === 'mc3' && (pickError || pickOk)" class="pick-row" role="status">
              <p v-if="pickOk" class="pick-hint pick-hint--ok">答对了</p>
              <p v-else class="pick-hint">{{ pickError }}</p>
              <button
                v-if="pickError"
                class="btn btn--secondary btn--sm"
                type="button"
                @click="explainOpen = true"
              >
                看解析
              </button>
            </div>
            <div v-if="current.type === 'mc3'" class="opts opts--single">
              <button
                v-for="(option, i) in current.options"
                :key="i"
                type="button"
                class="opt"
                :class="optionClass(current, i)"
                :disabled="isMcDisabled(current, i)"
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
            </div>
          </template>
        </div>
      </div>
    </div>

    <footer v-if="current" class="learn-foot">
      <button class="btn btn--ghost" type="button" :disabled="index <= 0 && atFirstGap" @click="prevAction">
        {{ prevLabel }}
      </button>
      <button class="btn btn--secondary" type="button" @click="toggleFlag">
        {{ isCurrentFlagged ? '取消收藏' : '收藏' }}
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
      <p class="meta">已答 {{ progress.answered }} · 未答 {{ progress.unanswered }} · 收藏 {{ progress.flagged }}</p>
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
        <span><i class="is-flag" />收藏 {{ progress.flagged }}</span>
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
        <span>还有 {{ progress.unanswered }} 题没答 · 收藏 {{ progress.flagged }} 题</span>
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
