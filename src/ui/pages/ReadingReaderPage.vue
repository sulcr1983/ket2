<script setup lang="ts">
/**
 * 阅读器与完成反馈（原型 11–16 屏 / spec 04 §3 §4 / spec 14 §3.14；T-156）
 *
 * - 正文：杂志式排版；点词查词（Sheet / 横屏常驻卡）、逐句高亮、译文开关、播放条。
 * - 音频缺失（`audio.status = none`）：顶部提示 + 播放键禁用，读完同样算完成（§7）。
 * - 读完点「完成」：首次完成写 `events(passage/complete)` 并按 D-190 结算；重读不重复结算。
 * - 完成反馈与跟读（可选）在本页内切换，不新增路由：跟读走讯飞句子评测，不写 FSRS。
 * - 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SheetShell from '@/ui/components/SheetShell.vue'
import ReadingWordCard from '@/ui/components/ReadingWordCard.vue'
import MicGlyph from '@/ui/components/MicGlyph.vue'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import { usePageState, type PageState } from '@/ui/composables/usePageState'
import { showAppToast } from '@/ui/composables/appToast'
import { useWordAudioPlayer } from '@/ui/composables/useWordAudioPlayer'
import { createOpId } from '@/kernel/opid'
import { COMPLETION_STARS } from '@/core/reward'
import {
  confirmedKeyWords,
  tokenizeSentence,
  type ReadingPassage,
  type ReadingToken,
} from '@/core/reading'
import { normalizePassageCase } from '@/core/reading-case'
import type { PoolEntry } from '@/core/pack'
import { getReadingPassage, listReadingPassages } from '@/services/content/reading'
import {
  completeReading,
  recordLookup,
  recordPlayFailure,
  recordReadAloud,
  saveReadingPosition,
  startReading,
  type ReadingReadAloudEntry,
} from '@/services/reading/progress'
import { getWordEntries, lookupWord } from '@/services/reading/lookup'
import { addPassageWordsToPack, setPassageWordFavorite } from '@/services/reading/words'
import { getReadingWordStatuses, setReadingWordStatus } from '@/services/reading/word-status'
import {
  readingWordStateOf,
  type ReadingWordState,
  type ReadingWordStatusMap,
} from '@/core/reading-word-status'
import { analyzePassageDifficulty } from '@/services/reading/difficulty'
import type { ReadingDifficultyReport } from '@/core/reading-difficulty'
import { getPassageSentenceAudio, type PassageAudioStatus } from '@/services/reading/audio'
import type { AddWordsToPackResult } from '@/services/learning/add-words'
import { listFavorites } from '@/services/learning/library'
import { settleSession, type SettleResult } from '@/services/pet/settle'
import { getPetView, type PetView } from '@/services/pet/read'
import { getIseKeys } from '@/services/secrets'
import { evaluateSentence, type IseKeys, type IseResult } from '@/platform/ise'
import PronDetail from '@/ui/components/PronDetail.vue'
import { startRecording, type RecordingSession } from '@/platform/recorder'
import { userText } from '@/ui/composables/errorText'

type ReadPhase = 'idle' | 'recording' | 'submitting'

const WAVE_HEIGHTS = ['30%', '70%', '45%', '85%', '55%', '35%', '75%', '40%']

const route = useRoute()
const router = useRouter()
const app = useApp()
const backNav = useBackNav()
const wordAudio = useWordAudioPlayer(() => app.db.value)

const packId = computed(() => String(route.params.packId ?? ''))
const passageId = computed(() => String(route.params.passageId ?? ''))

const loading = ref(true)
const error = ref('')
const passage = ref<ReadingPassage>()
const current = ref(0)
const playing = ref(false)
/** D-301：默认逐句播放；打开后自动读完下一句 */
const autoNext = ref(false)
const showZh = ref(false)
/** D-302：默认逐句聚焦（一次一句 + 卡内播放/跟读），可切「看全文」 */
const focusMode = ref(true)
function showFocus(): void {
  blindListen.value = false
  focusMode.value = true
}
function showFull(): void {
  focusMode.value = false
}
/** D-279：听力训练——盲听模式（隐藏正文，仅听）与难句标记（本地、不写 FSRS） */
const blindListen = ref(false)
const difficult = ref<number[]>([])
const difficultCount = computed(() => difficult.value.length)
function difficultKey(): string {
  return `ket2:listen-difficult:${packId.value}:${passageId.value}`
}
function loadDifficult(): void {
  try {
    const raw = localStorage.getItem(difficultKey())
    difficult.value = raw ? (JSON.parse(raw) as number[]) : []
  } catch {
    difficult.value = []
  }
}
function isDifficult(index: number): boolean {
  return difficult.value.includes(index)
}
function toggleDifficult(): void {
  const set = new Set(difficult.value)
  if (set.has(current.value)) set.delete(current.value)
  else set.add(current.value)
  difficult.value = [...set].sort((a, b) => a - b)
  try {
    localStorage.setItem(difficultKey(), JSON.stringify(difficult.value))
  } catch {
    /* localStorage 不可用时忽略 */
  }
}
function jumpNextDifficult(): void {
  if (!difficult.value.length) return
  const next = difficult.value.find((i) => i > current.value) ?? difficult.value[0]
  goSentence(next)
}
function toggleBlind(): void {
  blindListen.value = !blindListen.value
  if (blindListen.value) {
    showZh.value = false
    void playCurrent()
  }
}
const audioHint = ref('')
const actionError = ref('')
const completing = ref(false)
const done = ref(false)
const firstTime = ref(false)
const settle = ref<SettleResult>()
const pet = ref<PetView>()
const nextPassageId = ref('')
const keyWordRows = ref<Array<{ eid: string; entry: PoolEntry }>>([])

const lookupWordText = ref('')
const lookupStatus = ref<'found' | 'missing' | ''>('')
const lookupEntry = ref<PoolEntry>()
const lookupOpen = ref(false)
const lookupBusy = ref(false)
const lookupMessage = ref('')
/** A 方案（D-281）：横屏辅助信息（句子/重点词/难度）默认收起、正文优先；竖屏默认展开。 */
const asideOpen = ref(true)
const favEids = ref<Set<string>>(new Set())
const wordStatusMap = ref<ReadingWordStatusMap>({})
const difficulty = ref<ReadingDifficultyReport>()

/** 读后小测：用本篇重点词生成「选词义」选择题，读完在完成页即可自测，纯前端、零新数据（D-268 增强）。 */
interface ReadingQuizQuestion {
  key: string
  prompt: string
  options: string[]
  answer: string
}
const quizQuestions = ref<ReadingQuizQuestion[]>([])
const quizChoices = ref<Record<number, string>>({})
const quizSubmitted = ref(false)

function buildQuiz(words: Array<{ eid: string; entry: PoolEntry }>): void {
  quizQuestions.value = []
  quizChoices.value = {}
  quizSubmitted.value = false
  const rows = words.filter((row) => typeof row.entry.zh === 'string' && row.entry.zh.trim())
  if (rows.length < 2) return
  const pool = [...new Set(rows.map((row) => row.entry.zh as string))]
  if (pool.length < 4) return
  const picked: ReadingQuizQuestion[] = []
  for (const row of rows.slice(0, 3)) {
    const answer = row.entry.zh as string
    const distractors = pool.filter((zh) => zh !== answer).slice(0, 3)
    if (distractors.length < 3) continue
    const options = [answer, ...distractors].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
    picked.push({ key: row.eid, prompt: `「${row.entry.w}」在这篇课文里是什么意思？`, options, answer })
  }
  quizQuestions.value = picked
}

function chooseQuiz(index: number, value: string): void {
  if (quizSubmitted.value) return
  quizChoices.value = { ...quizChoices.value, [index]: value }
}

const quizCorrectCount = computed(() =>
  quizQuestions.value.reduce((sum, q, i) => sum + (quizChoices.value[i] === q.answer ? 1 : 0), 0),
)

function submitQuiz(): void {
  if (quizSubmitted.value) return
  if (Object.keys(quizChoices.value).length < quizQuestions.value.length) return
  quizSubmitted.value = true
}

const readPhase = ref<ReadPhase>('idle')
const readScore = ref<number | null>(null)
const readScored = ref(false)
const readDetail = ref<IseResult | null>(null)
const readHint = ref('')
const readCount = ref(0)
/** D-302：最近跟读历史（来自 readingProgress.readAloud.history，最多 20 条） */
const readHistory = ref<ReadingReadAloudEntry[]>([])
const recentReadHistory = computed(() =>
  [...readHistory.value]
    .slice(-5)
    .reverse()
    .map((h) => ({
      ...h,
      no: sentences.value.findIndex((s) => s.sid === h.sid) + 1,
      time: (() => {
        const d = new Date(h.at)
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      })(),
    })),
)
const keys = ref<IseKeys | null>(null)
let recording: RecordingSession | undefined

/** 横屏（≥1024 且 landscape）：查词卡常驻右侧辅助栏，不弹 Sheet（spec 14 §2.6.1）。 */
const wide = ref(false)
let wideQuery: MediaQueryList | undefined

const pageState = computed<PageState>(() => (loading.value ? 'loading' : error.value ? 'error' : ''))
usePageState(pageState)

const sentences = computed(() => passage.value?.sentences ?? [])
/** 展示层大小写规范化（D-301）：不动源数据与音频，只清理全大写片段 */
const displaySentences = computed(() => sentences.value.map((s) => ({ ...s, en: normalizePassageCase(s.en) })))
const lastIndex = computed(() => Math.max(0, sentences.value.length - 1))
const hasAudio = computed(() => passage.value?.audio.status === 'ok')
const tokenized = computed(() => displaySentences.value.map((sentence) => tokenizeSentence(sentence)))
const passageMeta = computed(() => {
  const p = passage.value
  return p ? `${p.level} · ${p.sentences.length} 句 · ${p.words} 词` : ''
})
const statusText = computed(() => {
  const position = `第 ${current.value + 1} / ${sentences.value.length} 句`
  if (!hasAudio.value) return `${position} · 暂无音频`
  return `${position} · ${playing.value ? '播放中' : '已暂停'}`
})
const readAloudSentence = computed(() => displaySentences.value[current.value])
const stars = computed(() => (firstTime.value ? (settle.value?.stars ?? COMPLETION_STARS) : 0))
const energyDelta = computed(() => (firstTime.value ? (settle.value?.energyDelta ?? 0) : 0))
const energy = computed(() => pet.value?.state.energy ?? 0)
const streak = computed(() => pet.value?.state.dayStreak ?? 0)
const lookupFav = computed(() => (lookupEntry.value ? favEids.value.has(lookupEntry.value.eid) : false))
const lookupWordState = computed<ReadingWordState | ''>(() =>
  lookupWordText.value ? (readingWordStateOf(wordStatusMap.value, lookupWordText.value) ?? '') : '',
)
function tokenWordState(token: ReadingToken): ReadingWordState | undefined {
  return readingWordStateOf(wordStatusMap.value, token.text)
}
const readLabel = computed(() => {
  if (readPhase.value === 'recording') return '停止并评分'
  if (readPhase.value === 'submitting') return '评分中…'
  return readScored.value ? '再读一次' : '点我开始跟读'
})

let audio: HTMLAudioElement | null = null
let objectUrl = ''
let playToken = 0

function newOpId(): string {
  return createOpId(app.deviceId.value)
}

function syncWide(): void {
  wide.value = Boolean(wideQuery?.matches)
  // D-305：本课信息在两端都默认收起，避免窄栏里出现长条；用户需要时再展开
  asideOpen.value = false
}

/** 辅助栏 <details> 展开状态与 asideOpen 同步，避免绑定值与用户点击互相打架。 */
function onAsideToggle(event: Event): void {
  asideOpen.value = (event.currentTarget as HTMLDetailsElement).open
}

function stopAudio(): void {
  playToken += 1
  if (audio) {
    audio.onended = null
    audio.onerror = null
    audio.pause()
    audio = null
  }
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl)
    objectUrl = ''
  }
  playing.value = false
}

function audioHintOf(status: PassageAudioStatus): string {
  if (status === 'offline') return '现在离线，这一句的音频还没缓存，可以先读文本。'
  if (status === 'missing') return '这一句的音频不在本机，可以先读文本。'
  return '这一句的音频没能取到，可以再试一次。'
}

function scrollToCurrent(): void {
  const sentence = readAloudSentence.value
  if (!sentence || typeof document === 'undefined') return
  document
    .querySelector<HTMLElement>(`[data-sid="${sentence.sid}"]`)
    ?.scrollIntoView({ block: 'nearest' })
}

/** 切到完成反馈时把内容区滚回顶部：用户是滚到正文末尾才点「完成」的。 */
function scrollContentToTop(): void {
  if (typeof document === 'undefined') return
  const content = document.querySelector<HTMLElement>('.content')
  if (content) content.scrollTop = 0
}

async function savePosition(index: number): Promise<void> {
  const db = app.db.value
  if (!db) return
  try {
    await saveReadingPosition(db, {
      packId: packId.value,
      passageId: passageId.value,
      sentenceIndex: index,
    })
  } catch (e) {
    actionError.value = `阅读位置没能保存：${userText(e)}`
  }
}

async function playCurrent(): Promise<void> {
  const db = app.db.value
  const sentence = readAloudSentence.value
  if (!db || !sentence || !hasAudio.value) return

  stopAudio()
  const token = playToken
  playing.value = true
  audioHint.value = ''

  const result = await getPassageSentenceAudio(sentence.audio)
  if (token !== playToken) return
  /**
   * 只有「已缓存 / 刚取到」才交给 `<audio>`：离线未缓存（`offline`）、本机没有（`missing`）、
   * 取失败（`failed`）都在加载阶段就判定，提示语才准——`offline` 仍带 `url`，
   * 交给 `<audio>` 会退化成 `onerror` 的「放不出来」，分不清是没缓存还是解码失败。
   */
  if (result.status !== 'cached' && result.status !== 'fetched') {
    playing.value = false
    audioHint.value = audioHintOf(result.status)
    void recordPlayFailure(db, {
      packId: packId.value,
      passageId: passageId.value,
      sid: sentence.sid,
      reason: result.status,
      opId: newOpId(),
      deviceId: app.deviceId.value,
    }).catch(() => undefined)
    return
  }

  const url = result.url ?? URL.createObjectURL(result.blob as Blob)
  objectUrl = result.url ? '' : url
  const element = new Audio(url)
  audio = element
  element.onended = () => {
    if (audio !== element) return
    // 默认逐句：读完当前句即停；「连播」或「盲听」才自动进入下一句（D-301）
    const continuous = autoNext.value || blindListen.value
    if (continuous && current.value < lastIndex.value) goSentence(current.value + 1)
    else stopAudio()
  }
  element.onerror = () => {
    if (audio !== element) return
    stopAudio()
    audioHint.value = '这一句的音频放不出来，可以先读文本。'
    void recordPlayFailure(db, {
      packId: packId.value,
      passageId: passageId.value,
      sid: sentence.sid,
      reason: 'decode',
      opId: newOpId(),
      deviceId: app.deviceId.value,
    }).catch(() => undefined)
  }
  try {
    await element.play()
  } catch {
    if (token !== playToken) return
    stopAudio()
    audioHint.value = '浏览器阻止了播放，点一下播放键再试。'
  }
}

function togglePlay(): void {
  if (playing.value) stopAudio()
  else void playCurrent()
}

function goSentence(index: number): void {
  if (!passage.value) return
  const next = Math.min(Math.max(0, index), lastIndex.value)
  const wasPlaying = playing.value
  current.value = next
  resetReadFeedback()
  void savePosition(next)
  void nextTick(scrollToCurrent)
  if (wasPlaying) void playCurrent()
}

/** D-292：换句时清掉上一句的跟读评分，避免把上一句分数显示在新句上。 */
function resetReadFeedback(): void {
  readHint.value = ''
  readScore.value = null
  readScored.value = false
  readDetail.value = null
}

async function tapToken(token: ReadingToken, sid: string): Promise<void> {
  const db = app.db.value
  if (!token.word || !db) return
  lookupWordText.value = token.text
  lookupMessage.value = ''
  lookupBusy.value = true
  try {
    const result = await lookupWord(db, token.text)
    lookupStatus.value = result.status
    lookupEntry.value = result.entry
    void recordLookup(db, {
      passageId: passageId.value,
      sid,
      word: token.text,
      ...(result.entry ? { eid: result.entry.eid } : {}),
      opId: newOpId(),
      deviceId: app.deviceId.value,
    }).catch(() => undefined)
  } catch (e) {
    lookupStatus.value = 'missing'
    lookupEntry.value = undefined
    lookupMessage.value = `查词失败：${userText(e)}`
  } finally {
    lookupBusy.value = false
  }
  lookupOpen.value = true
}

function openKeyWord(row: { eid: string; entry: PoolEntry }): void {
  lookupWordText.value = row.entry.w
  lookupStatus.value = 'found'
  lookupEntry.value = row.entry
  lookupMessage.value = ''
  lookupOpen.value = true
}

function pct(ratio: number): string {
  return `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`
}

async function openDifficultyWord(word: string): Promise<void> {
  const db = app.db.value
  if (!db) return
  lookupWordText.value = word
  lookupMessage.value = ''
  lookupBusy.value = true
  try {
    const result = await lookupWord(db, word)
    lookupStatus.value = result.status
    lookupEntry.value = result.entry
  } catch (e) {
    lookupStatus.value = 'missing'
    lookupEntry.value = undefined
    lookupMessage.value = `查词失败：${userText(e)}`
  } finally {
    lookupBusy.value = false
  }
  lookupOpen.value = true
}

async function toggleFavorite(): Promise<void> {
  const db = app.db.value
  const entry = lookupEntry.value
  if (!db || !entry || lookupBusy.value) return
  const next = !favEids.value.has(entry.eid)
  lookupBusy.value = true
  lookupMessage.value = ''
  try {
    await setPassageWordFavorite(db, { eid: entry.eid, fav: next })
    const updated = new Set(favEids.value)
    if (next) updated.add(entry.eid)
    else updated.delete(entry.eid)
    favEids.value = updated
    showAppToast(next ? '已收藏到当前词库' : '已取消收藏', next ? 'ok' : 'info')
  } catch (e) {
    showAppToast(`没能收藏：${userText(e)}`, 'error')
  } finally {
    lookupBusy.value = false
  }
}

function addResultText(result: AddWordsToPackResult): string {
  const parts: string[] = []
  if (result.created.length) parts.push(`已加入 ${result.created.length} 个词`)
  if (result.existing.length) parts.push(`${result.existing.length} 个词已经在背词里`)
  if (result.notInPack.length) parts.push(`${result.notInPack.length} 个词当前词库没有覆盖`)
  if (result.notFound.length) parts.push(`${result.notFound.length} 个词词池里没有`)
  return parts.join('；') || '没有可加入的词'
}

async function addWords(words: string[]): Promise<void> {
  const db = app.db.value
  const p = passage.value
  if (!db || !p || words.length === 0 || lookupBusy.value) return
  lookupBusy.value = true
  lookupMessage.value = ''
  try {
    const result = await addPassageWordsToPack(db, {
      passageId: p.passageId,
      words,
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    lookupMessage.value = addResultText(result)
  } catch (e) {
    lookupMessage.value = `没能加入背词：${userText(e)}`
  } finally {
    lookupBusy.value = false
  }
}

async function markWordState(state: ReadingWordState | null): Promise<void> {
  const db = app.db.value
  if (!db || !lookupWordText.value || lookupBusy.value) return
  lookupBusy.value = true
  lookupMessage.value = ''
  try {
    wordStatusMap.value = await setReadingWordStatus(db, { word: lookupWordText.value, state })
    const label =
      state === 'learning' ? '学习中' : state === 'known' ? '已知' : state === 'ignored' ? '忽略' : '未标注'
    lookupMessage.value = `已标记为「${label}」。`
  } catch (e) {
    lookupMessage.value = `没能记录生词状态：${userText(e)}`
  } finally {
    lookupBusy.value = false
  }
}

async function speakWord(): Promise<void> {
  const entry = lookupEntry.value
  if (!entry) return
  lookupMessage.value = ''
  await wordAudio.play(entry.eid, {
    missingHint: '这个词暂时没有发音。',
    blockedHint: '浏览器阻止了播放，点一下再试。',
  })
  if (wordAudio.hint.value) lookupMessage.value = wordAudio.hint.value
}

async function loadNext(): Promise<void> {
  const db = app.db.value
  const p = passage.value
  if (!db || !p) return
  const list = await listReadingPassages(db, packId.value).catch(() => [])
  const index = list.findIndex((item) => item.passageId === p.passageId)
  nextPassageId.value = index >= 0 ? (list[index + 1]?.passageId ?? '') : ''
}

async function complete(): Promise<void> {
  const db = app.db.value
  const p = passage.value
  if (!db || !p || completing.value) return
  completing.value = true
  actionError.value = ''
  stopAudio()
  try {
    const opId = newOpId()
    const result = await completeReading(db, {
      packId: packId.value,
      passageId: p.passageId,
      opId,
      deviceId: app.deviceId.value,
    })
    firstTime.value = !result.alreadyCompleted
    readCount.value = result.progress.readAloud?.count ?? readCount.value
    if (!result.alreadyCompleted) {
      // D-190：结算 opId = 完成 opId + `_settle`，与完成事件不共用 opId
      settle.value = await settleSession(db, {
        kind: 'passage',
        summary: { completed: 1 },
        opId: `${opId}_settle`,
        deviceId: app.deviceId.value,
      })
    }
    pet.value = await getPetView(db).catch(() => undefined)
    await loadNext()
    done.value = true
    await nextTick()
    scrollContentToTop()
  } catch (e) {
    actionError.value = `没能记录完成，可以再试一次：${userText(e)}`
  } finally {
    completing.value = false
  }
}

function reasonText(reason: string): string {
  switch (reason) {
    case 'no-key':
      return '语音评分还没开通，这次不评分。'
    case 'offline':
      return '当前离线，本次未评分。'
    case '48195':
      return '语音服务暂时不可用，本次未评分。'
    case 'denied':
      return '没有麦克风权限，本次未评分。'
    case 'no-device':
    case 'unsupported':
      return '这台设备暂时无法录音，本次未评分。'
    case 'invalid-text':
      return '这一句太长，评测服务不收，本次未评分。'
    case 'invalid-audio':
    case 'empty':
    case 'decode':
      return '没有录到声音，本次未评分，可以再试一次。'
    default:
      return '语音服务暂时不可用，本次未评分。'
  }
}

async function toggleRead(): Promise<void> {
  if (readPhase.value === 'recording') {
    await stopAndEvaluate()
    return
  }
  if (readPhase.value === 'submitting') return

  readHint.value = ''
  readScore.value = null
  readScored.value = false
  readDetail.value = null
  const started = await startRecording({
    onAutoStop: () => {
      void stopAndEvaluate()
    },
  })
  if (!('stop' in started)) {
    readHint.value = reasonText(started.reason)
    return
  }
  recording = started
  readPhase.value = 'recording'
}

async function stopAndEvaluate(): Promise<void> {
  const db = app.db.value
  const p = passage.value
  const sentence = readAloudSentence.value
  const session = recording
  if (!db || !p || !sentence || !session) return

  readPhase.value = 'submitting'
  const outcome = await session.stop()
  recording = undefined

  let evaluated: Awaited<ReturnType<typeof evaluateSentence>>
  if (!outcome.ok) {
    evaluated = { ok: false, reason: 'invalid-audio' }
    readHint.value = reasonText(outcome.reason)
  } else {
    evaluated = await evaluateSentence({ refText: sentence.en, pcm: outcome.pcm }, { keys: keys.value })
    if (!evaluated.ok) readHint.value = reasonText(evaluated.reason)
  }

  if (evaluated.ok) {
    readScored.value = true
    readScore.value = evaluated.result.score
    readDetail.value = evaluated.result
  }

  try {
    const result = await recordReadAloud(db, {
      packId: packId.value,
      passageId: p.passageId,
      sid: sentence.sid,
      scored: evaluated.ok,
      ...(evaluated.ok ? { score: evaluated.result.score } : {}),
      ...(evaluated.ok ? {} : { reason: evaluated.reason }),
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    readCount.value = result.progress.readAloud?.count ?? readCount.value
    readHistory.value = result.progress.readAloud?.history ?? readHistory.value
  } catch {
    // 事件写入失败不阻断完成反馈
  }

  readPhase.value = 'idle'
}

function exit(): void {
  stopAudio()
  recording?.cancel()
  recording = undefined
  backNav.back({ name: 'reading' })
}

/** 完成反馈里的「回课文列表」：明确回模块首页，不走历史返回（避免回到上一篇阅读器）。 */
function goList(): void {
  stopAudio()
  recording?.cancel()
  recording = undefined
  void router.push({ name: 'reading' })
}

function goNext(): void {
  if (!nextPassageId.value) return
  void router.replace({
    name: 'readingPassage',
    params: { packId: packId.value, passageId: nextPassageId.value },
  })
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  done.value = false
  firstTime.value = false
  settle.value = undefined
  nextPassageId.value = ''
  showZh.value = false
  lookupStatus.value = ''
  lookupEntry.value = undefined
  lookupOpen.value = false
  lookupMessage.value = ''
  difficulty.value = undefined
  quizQuestions.value = []
  quizChoices.value = {}
  quizSubmitted.value = false
  audioHint.value = ''
  actionError.value = ''
  readHint.value = ''
  readScore.value = null
  readScored.value = false
  readDetail.value = null
  focusMode.value = true
  stopAudio()

  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    const p = await getReadingPassage(db, passageId.value)
    if (!p) {
      error.value = '这篇课文已经不在本机了。'
      return
    }
    passage.value = p
    const started = await startReading(db, {
      packId: packId.value,
      passageId: p.passageId,
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    // 已读完的篇重读时从第 1 句开始：原先恢复到最后一句，播放一下就「读完结束」，流程走不下去
    current.value = started.progress.completedAt !== undefined ? 0 : started.progress.sentenceIndex
    readCount.value = started.progress.readAloud?.count ?? 0
    readHistory.value = started.progress.readAloud?.history ?? []
    loadDifficult()
    keys.value = await getIseKeys(db).catch(() => null)

    const refs = confirmedKeyWords(p)
    const entries = await getWordEntries(db, refs.map((ref) => ref.eid))
    keyWordRows.value = refs
      .map((ref, index) => ({ eid: ref.eid, entry: entries[index] }))
      .filter((row): row is { eid: string; entry: PoolEntry } => Boolean(row.entry))
    buildQuiz(keyWordRows.value)
    favEids.value = new Set((await listFavorites(db).catch(() => [])).map((item) => item.eid))
    wordStatusMap.value = await getReadingWordStatuses(db).catch(() => ({}))
    difficulty.value = await analyzePassageDifficulty(db, p).catch(() => undefined)

    // D-222：进入页面从正文顶部开始（D-159 贴顶），不再自动滚到「当前句」——
    // 大字体 / 长文下会把标题滚到吸顶栏后面，读者也从中间开始看。切句 / 播放时的跟随保留。
    await nextTick()
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

watch([packId, passageId], () => {
  void load()
}, { immediate: true })

onMounted(() => {
  if (typeof window === 'undefined' || !window.matchMedia) return
  wideQuery = window.matchMedia('(min-width: 1024px) and (orientation: landscape)')
  syncWide()
  wideQuery.addEventListener('change', syncWide)
})

onBeforeUnmount(() => {
  stopAudio()
  recording?.cancel()
  recording = undefined
  wideQuery?.removeEventListener('change', syncWide)
})
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="exit">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">
          {{ done ? '读完啦' : passage?.title ?? '课文' }}
          <span class="topbar__sub">{{ done ? passage?.title : passageMeta }}</span>
        </div>
        <button
          v-if="!done"
          class="iconbtn iconbtn--plain"
          type="button"
          :aria-label="showZh ? '关闭译文' : '显示译文'"
          :aria-pressed="showZh"
          @click="showZh = !showZh"
        >
          <UIcon name="i-ph-translate" />
        </button>
      </div>
    </div>

    <div class="content content--split content--col-b-plain content--col-b content--detail content--reader">
      <!-- 阅读器 -->
      <template v-if="passage && !done">
        <div class="col-a">
          <div v-if="actionError" class="banner banner--error" role="alert">
            <UIcon name="i-ph-warning-circle-fill" />
            <span>{{ actionError }}</span>
          </div>

          <div v-if="!hasAudio" class="banner banner--warn" role="status">
            <UIcon name="i-ph-speaker-slash" />
            <span>这篇课文暂时没有音频，可以先读文本；读完同样算完成。</span>
          </div>

          <div v-if="audioHint" class="banner banner--warn" role="status">
            <UIcon name="i-ph-info" />
            <span>{{ audioHint }}</span>
          </div>

          <!-- D-302：默认逐句聚焦（一次一句，播放/切句在卡内）；「看全文」切回整篇 -->
          <article v-if="focusMode && readAloudSentence" class="card reader-focus">
            <div class="row row--between">
              <span class="chip chip--outline">第 {{ current + 1 }} / {{ sentences.length }} 句</span>
              <button class="link" type="button" @click="showFull">看全文</button>
            </div>
            <div class="passage" :class="{ 'passage--zh': showZh }">
              <p class="passage__para">
                <span class="sent is-current" :data-sid="readAloudSentence.sid">
                  <template v-for="(token, tokenIndex) in tokenized[current]" :key="tokenIndex">
                    <button
                      v-if="token.word"
                      class="sent__w"
                      :class="{
                        kw: Boolean(token.eid),
                        'is-learning': tokenWordState(token) === 'learning',
                        'is-ignored': tokenWordState(token) === 'ignored',
                      }"
                      type="button"
                      @click="tapToken(token, readAloudSentence.sid)"
                    >{{ token.text }}</button>
                    <template v-else>{{ token.text }}</template>
                  </template>
                </span>
              </p>
              <p v-if="showZh && readAloudSentence.zh" class="muted">{{ readAloudSentence.zh }}</p>
            </div>
            <div class="reader-focus__controls">
              <button class="btn btn--primary" type="button" :disabled="!hasAudio" @click="togglePlay">
                <UIcon :name="playing ? 'i-ph-pause' : 'i-ph-play'" />
                {{ playing ? '暂停' : '播放本句' }}
              </button>
              <button
                class="iconbtn iconbtn--plain"
                type="button"
                aria-label="上一句"
                :disabled="current <= 0"
                @click="goSentence(current - 1)"
              >
                <UIcon name="i-ph-caret-left" />
              </button>
              <button
                class="iconbtn iconbtn--plain"
                type="button"
                aria-label="下一句"
                :disabled="current >= lastIndex"
                @click="goSentence(current + 1)"
              >
                <UIcon name="i-ph-caret-right" />
              </button>
              <button
                v-if="current >= lastIndex"
                class="btn btn--secondary btn--sm"
                type="button"
                :disabled="completing"
                @click="complete"
              >
                {{ completing ? '记录中…' : '完成本篇' }}
              </button>
              <span class="reader-bar__status">{{ statusText }}</span>
            </div>
          </article>

          <article v-else class="card">
            <div class="row row--between">
              <span class="section-title">全文</span>
              <button class="link" type="button" @click="showFocus">逐句模式</button>
            </div>
            <div class="passage" :class="{ 'passage--zh': showZh, 'passage--blind': blindListen }">
              <h1 class="passage__title">{{ passage.title }}</h1>
              <p class="passage__meta">{{ passageMeta }}</p>
              <p class="passage__para">
                <template v-for="(sentence, index) in sentences" :key="sentence.sid">
                  <span
                    class="sent"
                    :class="{ 'is-current': index === current, 'is-read': index < current }"
                    :data-sid="sentence.sid"
                  >
                    <template v-for="(token, tokenIndex) in tokenized[index]" :key="tokenIndex">
                      <button
                        v-if="token.word"
                        class="sent__w"
                        :class="{
                          kw: Boolean(token.eid),
                          'is-learning': tokenWordState(token) === 'learning',
                          'is-ignored': tokenWordState(token) === 'ignored',
                        }"
                        type="button"
                        @click="tapToken(token, sentence.sid)"
                      >{{ token.text }}</button>
                      <template v-else>{{ token.text }}</template>
                    </template>
                    <span v-if="showZh" class="sent__zh">{{ sentence.zh }}</span>
                  </span>
                  {{ ' ' }}
                </template>
              </p>
            </div>
            <button
              class="btn btn--secondary btn--block"
              type="button"
              :disabled="completing"
              @click="complete"
            >
              {{ completing ? '正在记录…' : '读完了，完成这一篇' }}
            </button>
          </article>

          <!-- D-292：逐句跟读 + AI 打分（讯飞句子评测）——放在正文流程里，当前句跟着高亮句走 -->
          <section v-if="readAloudSentence" class="card" aria-label="逐句跟读">
            <div class="row row--between">
              <span class="section-title">跟读本句 · AI 打分</span>
              <span class="chip chip--outline">第 {{ current + 1 }} 句</span>
            </div>
            <p v-if="!focusMode" class="ex__en">{{ readAloudSentence.en }}</p>
            <div class="stack stack--sm center">
              <button
                class="mic"
                :class="{ 'is-recording': readPhase === 'recording' }"
                type="button"
                :disabled="readPhase === 'submitting'"
                :aria-label="readLabel"
                @click="toggleRead"
              >
                <MicGlyph />
              </button>
              <p class="mic__state">{{ readLabel }}</p>
              <div v-if="readPhase === 'recording'" class="wave" aria-hidden="true">
                <i v-for="(h, i) in WAVE_HEIGHTS" :key="i" :style="{ '--h': h }" />
              </div>
            </div>
            <div v-if="readScored" class="card card--tint stack stack--sm">
              <div class="row row--between">
                <b>本次评分</b>
                <span class="chip chip--mint">{{ readScore }} 分</span>
              </div>
              <PronDetail :result="readDetail" />
            </div>
            <div v-else-if="readHint" class="card card--tint stack stack--sm">
              <div class="row row--between">
                <b>本次评分</b>
                <span class="chip chip--outline">未评分</span>
              </div>
              <p class="muted">{{ readHint }}</p>
            </div>
            <div v-if="recentReadHistory.length" class="read-history">
              <span class="section-title">最近跟读</span>
              <div class="read-history__list">
                <span v-for="(h, i) in recentReadHistory" :key="i" class="read-history__item">
                  第 {{ h.no }} 句 · {{ h.scored ? `${h.score} 分` : '未评分' }} · {{ h.time }}
                </span>
              </div>
            </div>
          </section>
        </div>

        <details class="col-b reader-aside" :open="asideOpen" @toggle="onAsideToggle">
          <summary class="reader-aside__summary">
            本课信息
            <small>
              {{ keyWordRows.length ? `${keyWordRows.length} 个重点词` : '重点词' }}
              <template v-if="difficulty"> · 难度 {{ difficulty.level || '—' }}</template>
            </small>
          </summary>

          <section v-if="difficultCount" class="card">
            <span class="section-title">难句</span>
            <div class="reader-chips">
              <button
                v-for="i in difficult"
                :key="i"
                class="chip chip--amber"
                type="button"
                @click="goSentence(i)"
              >
                第 {{ i + 1 }} 句
              </button>
            </div>
          </section>

          <section v-if="keyWordRows.length" class="card">
            <span class="section-title">重点词</span>
            <div class="reader-chips">
              <button
                v-for="row in keyWordRows"
                :key="row.eid"
                class="chip chip--outline"
                type="button"
                @click="openKeyWord(row)"
              >
                {{ row.entry.w }}
              </button>
            </div>
            <button
              class="btn btn--secondary btn--sm"
              type="button"
              :disabled="lookupBusy"
              @click="addWords(keyWordRows.map((row) => row.entry.w))"
            >
              全部加入背词
            </button>
            <p v-if="lookupMessage" class="meta">{{ lookupMessage }}</p>
          </section>

          <section v-if="difficulty" class="card">
            <span class="section-title">词汇难度</span>
            <p class="meta">
              难度 {{ difficulty.level || '—' }} · 覆盖 {{ pct(difficulty.coverage) }} · 生词
              {{ pct(difficulty.newWordRatio) }}
            </p>
            <div v-if="difficulty.topUnknown.length" class="reader-chips">
              <button
                v-for="word in difficulty.topUnknown"
                :key="word"
                class="chip chip--outline"
                type="button"
                @click="openDifficultyWord(word)"
              >
                {{ word }}
              </button>
            </div>
          </section>
        </details>

        <aside class="col-b--detail" aria-label="查词">
          <ReadingWordCard
            v-if="lookupStatus"
            :word="lookupWordText"
            :status="lookupStatus"
            :entry="lookupEntry"
            :fav="lookupFav"
            :busy="lookupBusy"
            :message="lookupMessage"
            :pool-ver="app.pool.value?.ver ?? ''"
            :word-state="lookupWordState"
            @favorite="toggleFavorite"
            @add="addWords(lookupEntry ? [lookupEntry.w] : [])"
            @speak="speakWord"
            @status="markWordState"
            @close="lookupStatus = ''"
          />
          <section v-else class="card">
            <span class="card__title">查词</span>
            <p class="meta">点正文里的词，这里会显示释义、音标和例句。</p>
          </section>
        </aside>
      </template>

      <!-- 完成反馈（原型 16 屏） -->
      <template v-else-if="passage && done">
        <div class="col-a">
          <section class="card card--center">
            <img class="ill ill--result" src="/assets/generated/lumi-win@2x.webp" alt="" width="128" height="128" loading="lazy" decoding="async" />
            <span class="card__title">这篇读完了</span>
            <p class="meta">{{ passageMeta }}</p>
            <div v-if="stars > 0" class="stars" aria-hidden="true">
              <UIcon v-for="n in stars" :key="n" name="i-ph-star-fill" />
            </div>
          </section>

          <div class="row">
            <button
              v-if="nextPassageId"
              class="btn btn--primary grow"
              type="button"
              @click="goNext"
            >
              继续下一篇
            </button>
            <button class="btn btn--secondary grow" type="button" @click="goList">
              回课文列表
            </button>
          </div>

          <section v-if="quizQuestions.length" class="card">
            <span class="card__title">读后小测</span>
            <p class="meta">用本篇重点词测一测，看看是不是真的读懂了。</p>
            <div class="stack stack--sm">
              <div v-for="(q, qi) in quizQuestions" :key="q.key" class="stack stack--sm">
                <p class="entry__name">{{ qi + 1 }}. {{ q.prompt }}</p>
                <div class="row row--wrap">
                  <button
                    v-for="opt in q.options"
                    :key="opt"
                    class="chip"
                    :class="
                      !quizSubmitted
                        ? quizChoices[qi] === opt
                          ? 'chip--mint'
                          : 'chip--outline'
                        : opt === q.answer
                          ? 'chip--mint'
                          : quizChoices[qi] === opt
                            ? 'chip--amber'
                            : 'chip--outline'
                    "
                    type="button"
                    @click="chooseQuiz(qi, opt)"
                  >{{ opt }}</button>
                </div>
              </div>
              <button
                v-if="!quizSubmitted"
                class="btn btn--primary btn--block"
                type="button"
                :disabled="Object.keys(quizChoices).length < quizQuestions.length"
                @click="submitQuiz"
              >
                提交答案
              </button>
              <p v-else class="meta">答对 {{ quizCorrectCount }} / {{ quizQuestions.length }} 题。生词可在下面「重点词复习」加入背词。</p>
            </div>
          </section>

          <section class="card">
            <span class="card__title">重点词复习</span>
            <div v-if="keyWordRows.length" class="list">
              <button
                v-for="row in keyWordRows"
                :key="row.eid"
                class="list__item"
                type="button"
                @click="openKeyWord(row)"
              >
                <span class="grow">
                  <span class="entry__name">{{ row.entry.w }}</span>
                  <span class="entry__sub">{{ row.entry.zh ?? '' }}</span>
                </span>
                <UIcon name="i-ph-caret-right" />
              </button>
            </div>
            <p v-else class="meta">本篇还没有确认的重点词。</p>
            <button
              v-if="keyWordRows.length"
              class="btn btn--secondary btn--block"
              type="button"
              :disabled="lookupBusy"
              @click="addWords(keyWordRows.map((row) => row.entry.w))"
            >
              全部加入背词
            </button>
            <p v-if="lookupMessage" class="meta">{{ lookupMessage }}</p>
          </section>
        </div>

        <div class="col-b">
          <section class="card card--tint">
            <div class="row row--between">
              <span class="card__title">本次奖励</span>
              <span v-if="firstTime" class="chip chip--mint">能量 +{{ energyDelta }}</span>
            </div>
            <template v-if="firstTime">
              <div class="progress">
                <div class="progress__fill" :style="{ '--p': energy + '%' }" />
              </div>
              <p class="meta">能量 {{ energy }} / 100 · 连续 {{ streak }} 天</p>
              <p v-if="pet && !pet.enabled" class="meta">宠物已关闭：只展示结算数值，不写宠物。</p>
            </template>
            <p v-else class="meta">这篇之前已经读完，重读不重复结算。</p>
          </section>

          <section class="card">
            <span class="card__title">跟读（可选）</span>
            <p class="meta">已跟读 {{ readCount }} 次。</p>
            <p v-if="readAloudSentence" class="ex__en">{{ readAloudSentence.en }}</p>

            <div class="stack stack--sm center">
              <button
                class="mic"
                :class="{ 'is-recording': readPhase === 'recording' }"
                type="button"
                :disabled="readPhase === 'submitting'"
                :aria-label="readLabel"
                @click="toggleRead"
              >
                <MicGlyph />
              </button>
              <p class="mic__state">{{ readLabel }}</p>
              <div v-if="readPhase === 'recording'" class="wave" aria-hidden="true">
                <i v-for="(h, i) in WAVE_HEIGHTS" :key="i" :style="{ '--h': h }" />
              </div>
            </div>

            <div v-if="readScored" class="card card--tint stack stack--sm">
              <div class="row row--between">
                <b>本次评分</b>
                <span class="chip chip--mint">{{ readScore }} 分</span>
              </div>
              <PronDetail :result="readDetail" />
            </div>
            <div v-else-if="readHint" class="card card--tint stack stack--sm">
              <div class="row row--between">
                <b>本次评分</b>
                <span class="chip chip--outline">未评分</span>
              </div>
              <p class="muted">{{ readHint }}</p>
            </div>
          </section>
        </div>

        <aside class="col-b--detail" aria-label="结算口径">
          <section class="card card--sky">
            <p class="section-title">这次结算了什么</p>
            <p class="meta">读完一篇 = 完成一次阅读任务，结算星星与能量。</p>
            <p class="meta">不按阅读时长估算；阅读完成不代表词汇已掌握。</p>
          </section>
        </aside>
      </template>

      <div class="state-view" data-state="loading" role="status" aria-live="polite">
        <span v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取课文…</p>
      </div>

      <div class="state-view" data-state="error">
        <div class="empty" role="alert">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <p class="empty__title">课文没能加载</p>
          <p class="meta">{{ error }}</p>
          <button class="btn btn--primary" type="button" @click="load">重试</button>
        </div>
      </div>
    </div>

    <div v-if="passage && !done && !focusMode" class="reader-bar">
      <button class="btn btn--primary" type="button" :disabled="!hasAudio" @click="togglePlay">
        <UIcon :name="playing ? 'i-ph-pause' : 'i-ph-play'" />
        {{ playing ? '暂停' : '播放本句' }}
      </button>
      <button class="btn btn--secondary btn--sm" type="button" :disabled="!hasAudio" @click="toggleBlind">
        {{ blindListen ? '退出盲听' : '盲听' }}
      </button>
      <button
        class="btn btn--secondary btn--sm"
        type="button"
        :aria-pressed="autoNext"
        @click="autoNext = !autoNext"
      >
        {{ autoNext ? '连播：开' : '连播：关' }}
      </button>
      <button class="btn btn--secondary btn--sm" type="button" @click="toggleDifficult">
        {{ isDifficult(current) ? '取消难句' : '标记难句' }}
      </button>
      <button v-if="difficultCount" class="chip chip--amber" type="button" @click="jumpNextDifficult">
        难句 {{ difficultCount }}
      </button>
      <button
        class="iconbtn iconbtn--plain"
        type="button"
        aria-label="上一句"
        :disabled="current <= 0"
        @click="goSentence(current - 1)"
      >
        <UIcon name="i-ph-caret-left" />
      </button>
      <button
        class="iconbtn iconbtn--plain"
        type="button"
        aria-label="下一句"
        :disabled="current >= lastIndex"
        @click="goSentence(current + 1)"
      >
        <UIcon name="i-ph-caret-right" />
      </button>
      <span v-if="current < lastIndex" class="reader-bar__status">{{ statusText }}</span>
      <!-- 到最后一句时底栏直接给「完成本篇」：读完/听完正好接上，不用再回头找按钮 -->
      <button
        v-else
        class="btn btn--secondary"
        type="button"
        :disabled="completing"
        @click="complete"
      >
        {{ completing ? '记录中…' : '完成本篇' }}
      </button>
    </div>

    <SheetShell v-model:open="lookupOpen" :title="lookupWordText ? `查词：${lookupWordText}` : '查词'">
      <ReadingWordCard
        :word="lookupWordText"
        :status="lookupStatus"
        :entry="lookupEntry"
        :fav="lookupFav"
        :busy="lookupBusy"
        :message="lookupMessage"
        :pool-ver="app.pool.value?.ver ?? ''"
        :word-state="lookupWordState"
        @favorite="toggleFavorite"
        @add="addWords(lookupEntry ? [lookupEntry.w] : [])"
        @speak="speakWord"
        @status="markWordState"
        @close="lookupOpen = false"
      />
    </SheetShell>
  </section>
</template>
