<script setup lang="ts">
/**
 * 口语对话轮次（原型 20–24 屏 / spec 03 §3 §4 §5 §7 / spec 14 §4.2；T-160）
 *
 * 学习壳（learnbar / learn-main / learn-rail / learn-col / col-b--detail / learn-foot），
 * 气泡列表（`.bubbles`，页内滚动）+ 贴底回应区（`.respond`，固定在拇指区）。
 * 状态：空闲 / 录音中 / 评分中 / 文字替代 / 麦克风拒绝 / 评测不可用 / 离线——
 * **失败降级不阻断**，「跳过 / 继续」始终可用（§10.4）。
 * 参考表达：横屏常驻右侧辅助栏，竖屏 / 手机点「看参考表达」弹 Sheet（与真题答题卡同口径）。
 * 录音与评测都走服务层（`beginSpokenTurn`），本页不直碰录音器与 ISE；
 * 原始录音只在内存里交给结果页，离开本页即取消并丢弃（§5）。
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SheetShell from '@/ui/components/SheetShell.vue'
import SpeakingRefCard from '@/ui/components/SpeakingRefCard.vue'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import { createOpId } from '@/kernel/opid'
import type { SpeakingScene, SpeakingTurn } from '@/core/pack'
import type {
  SpeakingAnswerKind,
  SpeakingDegradeReason,
  SpeakingSession,
  SpeakingTurnAnswer,
} from '@/core/speaking'
import { getSpeakingScene } from '@/services/content/speaking'
import {
  answerSpeakingTurn,
  completeSpeakingSession,
  getSpeakingSession,
  recordSpeakingDegrade,
} from '@/services/speaking/session'
import { beginSpokenTurn, type SpokenTurnRecording } from '@/services/speaking/record'
import { getSpeakingTurnAudio } from '@/services/speaking/audio'
import { rememberSpeakingRecording } from '@/ui/composables/speakingRecordings'
import { userText } from '@/ui/composables/errorText'
import { settleSession } from '@/services/pet/settle'

type Phase = 'idle' | 'recording' | 'submitting' | 'completing'

const WAVE_HEIGHTS = ['30%', '70%', '45%', '85%', '55%', '35%', '75%', '40%']

const route = useRoute()
const router = useRouter()
const app = useApp()
const backNav = useBackNav()

const sessionId = computed(() => String(route.params.sessionId ?? ''))

const loading = ref(true)
const error = ref('')
const actionError = ref('')
const session = ref<SpeakingSession>()
const scene = ref<SpeakingScene>()
const phase = ref<Phase>('idle')
const textMode = ref(false)
const degrade = ref<SpeakingDegradeReason | ''>('')
const textDraft = ref('')
const offline = ref(false)
const audioHint = ref('')
const playingId = ref('')
const elapsedMs = ref(0)
/** 气泡列表（页内滚动）：换轮后滚到最新一条，当前问题不被历史挤出去。 */
const bubblesEl = ref<HTMLElement>()
/** 参考表达 Sheet（竖屏 / 手机）；横屏由右侧辅助栏常驻显示。 */
const refOpen = ref(false)
/** 横屏（≥1024 且 landscape）：参考表达常驻右侧辅助栏，不弹 Sheet（与阅读器查词同口径）。 */
const wide = ref(false)
let wideQuery: MediaQueryList | undefined

let recording: SpokenTurnRecording | undefined
let timer: number | undefined
let audio: HTMLAudioElement | null = null
let audioUrl = ''
let playToken = 0
/** 已经记过 TTS 降级的轮次：同一轮不重复写事件。 */
const ttsRecorded = new Set<string>()

const turns = computed(() => scene.value?.turns ?? [])
const total = computed(() => session.value?.turnIds.length ?? 0)
const index = computed(() => session.value?.turnIndex ?? 0)
const allDone = computed(() => total.value > 0 && index.value >= total.value)
const currentTurn = computed<SpeakingTurn | undefined>(() => turns.value[index.value])
const partnerName = computed(() => (scene.value?.mode === 'part2' ? '同伴' : '考官'))

const answerByTurn = computed(
  () => new Map((session.value?.answers ?? []).map((answer) => [answer.turnId, answer])),
)
/** 已答轮次 + 当前轮次：对方气泡在前，我的回答气泡在后。 */
const rows = computed(() =>
  turns.value.slice(0, Math.min(index.value + 1, turns.value.length)).map((turn, i) => ({
    turn,
    current: i === index.value && !allDone.value,
    answer: answerByTurn.value.get(turn.turnId),
  })),
)

const headerCount = computed(() =>
  allDone.value ? `已走完 ${total.value} / ${total.value} 轮` : `第 ${index.value + 1} / ${total.value} 轮`,
)
const headerPct = computed(() =>
  total.value > 0 ? Math.round((index.value / total.value) * 100) : 0,
)
const lastScore = computed(() => {
  const scored = (session.value?.answers ?? []).filter((answer) => answer.scored)
  const last = scored[scored.length - 1]
  return typeof last?.score === 'number' ? last.score : null
})
const timerText = computed(() => {
  const seconds = Math.floor(elapsedMs.value / 1000)
  return `00:${String(seconds).padStart(2, '0')}`
})

const showText = computed(() => textMode.value || degrade.value === 'mic-denied')
/**
 * 空闲 / 录音中：回应区麦克风是唯一的开始 / 停止操作（D-222）。
 * 底栏此时不再渲染第二个主按钮，避免「点麦克风还是点开始说」的犹豫。
 */
const micOnly = computed(
  () =>
    !allDone.value &&
    (phase.value === 'idle' || phase.value === 'recording') &&
    !showText.value &&
    !degrade.value,
)
const primaryLabel = computed(() => {
  if (allDone.value) return phase.value === 'completing' ? '正在记录…' : '完成对话'
  if (phase.value === 'submitting') return '评分中…'
  if (showText.value) return '提交文字'
  if (degrade.value) return '继续'
  return ''
})
const primaryDisabled = computed(
  () =>
    phase.value === 'submitting' ||
    phase.value === 'completing' ||
    (!allDone.value && showText.value && !textDraft.value.trim()),
)

function newOpId(): string {
  return createOpId(app.deviceId.value)
}

/**
 * 把气泡列表滚到最新一条。
 *
 * 历史气泡超过一屏时列表自己滚动（`.bubbles`），回应区固定在拇指区；
 * 换轮后滚到底，当前问题才不会被历史挤出去。
 */
function scrollToLatest(): void {
  void nextTick(() => {
    const list = bubblesEl.value
    if (list) list.scrollTop = list.scrollHeight
  })
}

function answerText(answer: SpeakingTurnAnswer): string {
  if (answer.kind === 'text') return answer.text ?? ''
  if (answer.kind === 'skip') return '这一轮跳过了'
  if (!answer.scored) return '这一轮没评分'
  const weak = answer.weakWords?.length
    ? `（注意 ${answer.weakWords.map((item) => item.word).join('、')}）`
    : ''
  return `我说了：${answer.score} 分${weak}`
}

function degradeText(reason: SpeakingDegradeReason): string {
  switch (reason) {
    case 'mic-denied':
      return '没有拿到麦克风权限。可以先用文字回答，或跳过这一轮。'
    case 'mic-unavailable':
      return '这台设备暂时无法录音，这一轮先不评分。'
    case 'recording-empty':
      return '没有录到声音，这一轮先不评分。'
    case 'recording-decode':
      return '录音没能解析，这一轮先不评分。'
    case 'ise-no-key':
      return '语音评分还没开通，这一轮先不评分。'
    case 'ise-offline':
      return '现在离线，评测没法提交，这一轮先不评分。'
    case 'ise-invalid-text':
      return '这句参考表达太长，评测服务不收，这一轮先不评分。'
    default:
      return '评测服务暂时不可用，这一轮先不评分。'
  }
}

function audioHintOf(status: string): string {
  if (status === 'offline') return '现在离线，这一句的音频还没缓存，可以先读文本。'
  if (status === 'missing') return '这一句的音频不在本机，可以先读文本。'
  return '这一句的音频没能取到，可以再试一次。'
}

/* ---------- 对方台词 / 示范音频 ---------- */

function stopAudio(): void {
  playToken += 1
  if (audio) {
    audio.onended = null
    audio.onerror = null
    audio.pause()
    audio = null
  }
  if (audioUrl) {
    URL.revokeObjectURL(audioUrl)
    audioUrl = ''
  }
  playingId.value = ''
}

async function playPath(key: string, path: string, turnId: string): Promise<void> {
  stopAudio()
  if (!path) {
    audioHint.value = '这一句没有音频，先看文本。'
    return
  }
  const token = playToken
  playingId.value = key
  audioHint.value = ''

  const result = await getSpeakingTurnAudio(path)
  if (token !== playToken) return
  if (result.status !== 'cached' && result.status !== 'fetched') {
    playingId.value = ''
    audioHint.value = audioHintOf(result.status)
    void recordTtsDegrade(turnId)
    return
  }

  const url = result.url ?? URL.createObjectURL(result.blob as Blob)
  audioUrl = result.url ? '' : url
  const element = new Audio(url)
  audio = element
  element.onended = () => {
    if (audio === element) stopAudio()
  }
  element.onerror = () => {
    if (audio !== element) return
    stopAudio()
    audioHint.value = '这一句的音频放不出来，可以先读文本。'
    void recordTtsDegrade(turnId)
  }
  try {
    await element.play()
  } catch {
    if (token !== playToken) return
    stopAudio()
    audioHint.value = '浏览器阻止了播放，点一下喇叭再试。'
  }
}

/** 播放失败只记一次降级事件（离线 TTS 失败 → 显示文本；允许跳过，§7）。 */
async function recordTtsDegrade(turnId: string): Promise<void> {
  const db = app.db.value
  if (!db || ttsRecorded.has(turnId)) return
  ttsRecorded.add(turnId)
  await recordSpeakingDegrade(db, {
    sessionId: sessionId.value,
    turnId,
    reason: 'tts-unavailable',
    opId: newOpId(),
    deviceId: app.deviceId.value,
  }).catch(() => undefined)
}

function playTurn(turn: SpeakingTurn): void {
  void playPath(turn.turnId, turn.audio, turn.turnId)
}

function playSample(turn: SpeakingTurn): void {
  void playPath(`${turn.turnId}-a`, turn.sampleAudio, turn.turnId)
}

/* ---------- 录音 / 文字 / 跳过 ---------- */

function stopTimer(): void {
  if (timer !== undefined) window.clearInterval(timer)
  timer = undefined
}

function resetTurnState(): void {
  phase.value = 'idle'
  textMode.value = false
  degrade.value = ''
  textDraft.value = ''
  recording = undefined
  stopTimer()
  elapsedMs.value = 0
}

async function startRecording(): Promise<void> {
  const db = app.db.value
  const turn = currentTurn.value
  if (!db || !turn || phase.value !== 'idle') return
  actionError.value = ''
  audioHint.value = ''
  stopAudio()

  const started = await beginSpokenTurn(db, {
    sessionId: sessionId.value,
    turnId: turn.turnId,
    refText: turn.sample,
    opId: newOpId(),
    deviceId: app.deviceId.value,
    recording: { onAutoStop: () => void stopAndSubmit() },
  })
  if (started.status !== 'recording') {
    degrade.value = started.reason
    return
  }
  recording = started.recording
  phase.value = 'recording'
  elapsedMs.value = 0
  timer = window.setInterval(() => {
    elapsedMs.value = recording?.elapsedMs() ?? 0
  }, 200)
}

async function stopAndSubmit(): Promise<void> {
  const db = app.db.value
  const turn = currentTurn.value
  const active = recording
  if (!db || !turn || !active || phase.value === 'submitting') return

  phase.value = 'submitting'
  stopTimer()
  let answered = false
  try {
    const outcome = await active.stop()
    recording = undefined
    if (outcome.status === 'scored') {
      // 原始录音只留在内存里给结果页回听，离开结果页即删（§5）。
      rememberSpeakingRecording(sessionId.value, turn.turnId, outcome.pcm)
      session.value = outcome.session
      answered = true
    } else {
      degrade.value = outcome.reason
    }
  } catch (e) {
    actionError.value = `这次回答没保存，可以再试一次：${userText(e)}`
  } finally {
    phase.value = 'idle'
    elapsedMs.value = 0
  }
  const next = currentTurn.value
  if (answered && next) void playTurn(next)
}

async function answer(kind: SpeakingAnswerKind, reason?: SpeakingDegradeReason): Promise<void> {
  const db = app.db.value
  const turn = currentTurn.value
  if (!db || !turn || phase.value !== 'idle') return
  actionError.value = ''
  try {
    const update = await answerSpeakingTurn(db, {
      sessionId: sessionId.value,
      turnId: turn.turnId,
      kind,
      ...(kind === 'text' ? { text: textDraft.value } : {}),
      ...(reason ? { reason } : {}),
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    session.value = update.session
    resetTurnState()
    const next = currentTurn.value
    if (next) void playTurn(next)
  } catch (e) {
    actionError.value = `这次回答没保存，可以再试一次：${userText(e)}`
  }
}

function submitText(): void {
  if (!textDraft.value.trim()) return
  void answer('text')
}

function skip(): void {
  void answer('skip', degrade.value || undefined)
}

function retry(): void {
  degrade.value = ''
  textMode.value = false
  audioHint.value = ''
}

function useText(): void {
  textMode.value = true
  degrade.value = ''
}

/* ---------- 完成 / 退出 ---------- */

async function complete(): Promise<void> {
  const db = app.db.value
  if (!db || !session.value || phase.value === 'completing') return
  phase.value = 'completing'
  actionError.value = ''
  try {
    const completed = await completeSpeakingSession(db, {
      sessionId: sessionId.value,
      opId: newOpId(),
      deviceId: app.deviceId.value,
    })
    // D-209：完成一次对话即结算（opId 幂等；结果页会再读一次用于展示）。结算失败不挡完成。
    await settleSession(db, {
      kind: 'speaking',
      summary: { completed: completed.result.total },
      opId: `${sessionId.value}_settle`,
      deviceId: app.deviceId.value,
    }).catch(() => undefined)
    stopAudio()
    await router.replace({ name: 'speakingResult', params: { sessionId: sessionId.value } })
  } catch (e) {
    actionError.value = `没能记录完成，可以再试一次：${userText(e)}`
    phase.value = 'idle'
  }
}

function primary(): void {
  if (allDone.value) {
    void complete()
    return
  }
  if (showText.value) {
    submitText()
    return
  }
  if (degrade.value) skip()
}

function exit(): void {
  stopAudio()
  recording?.cancel()
  recording = undefined
  stopTimer()
  backNav.back({
    name: 'speakingScene',
    params: { packId: session.value?.packId ?? '', sceneId: session.value?.sceneId ?? '' },
  })
}

function syncOnline(): void {
  offline.value = typeof navigator !== 'undefined' && navigator.onLine === false
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  actionError.value = ''
  session.value = undefined
  scene.value = undefined
  resetTurnState()
  stopAudio()
  ttsRecorded.clear()

  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    const found = await getSpeakingSession(db, sessionId.value)
    if (!found) {
      error.value = '这次对话已经不在本机了。'
      return
    }
    if (found.status === 'completed') {
      await router.replace({ name: 'speakingResult', params: { sessionId: sessionId.value } })
      return
    }
    const foundScene = await getSpeakingScene(db, found.sceneId)
    if (!foundScene) {
      error.value = '这个场景已经不在本机了。'
      return
    }
    session.value = found
    scene.value = foundScene
    const turn = currentTurn.value
    if (turn) void playTurn(turn)
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

watch(sessionId, () => {
  void load()
}, { immediate: true })

/** 换轮后把气泡列表滚到最新一条（当前问题不被历史挤出去）。 */
watch(
  () => currentTurn.value?.turnId,
  () => {
    scrollToLatest()
  },
)

/** 音频提示出现 / 消失会改变列表可用高度，滚到底才不会被挤出去。 */
watch(audioHint, () => {
  scrollToLatest()
})

function syncWide(): void {
  wide.value = Boolean(wideQuery?.matches)
}

onMounted(() => {
  syncOnline()
  window.addEventListener('online', syncOnline)
  window.addEventListener('offline', syncOnline)
  if (typeof window !== 'undefined' && window.matchMedia) {
    wideQuery = window.matchMedia('(min-width: 1024px) and (orientation: landscape)')
    syncWide()
    wideQuery.addEventListener('change', syncWide)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('online', syncOnline)
  window.removeEventListener('offline', syncOnline)
  wideQuery?.removeEventListener('change', syncWide)
  stopAudio()
  recording?.cancel()
  recording = undefined
  stopTimer()
})
</script>

<template>
  <section class="screen">
    <header class="learnbar">
      <button class="iconbtn iconbtn--plain" type="button" aria-label="退出对话" @click="exit">
        <UIcon name="i-ph-x" />
      </button>
      <div class="learnbar__mid">
        <span class="learnbar__count">{{ headerCount || '准备中' }}</span>
        <div class="progress">
          <span class="progress__fill" :style="{ '--p': headerPct + '%' }" />
        </div>
      </div>
      <span class="chip chip--mint">口语</span>
    </header>

    <div class="learn-main">
      <div class="learn-wrap">
        <aside class="learn-rail card">
          <span class="card__title">本轮</span>
          <div class="stat stat--mint">
            <div class="stat__value">{{ total }}</div>
            <div class="stat__label">轮</div>
          </div>
          <div class="stat stat--sky">
            <div class="stat__value">{{ index }}</div>
            <div class="stat__label">已完成</div>
          </div>
          <div class="stat stat--amber">
            <div class="stat__value">{{ lastScore === null ? '—' : lastScore }}</div>
            <div class="stat__label">上轮评分</div>
          </div>
        </aside>

        <div class="learn-col">
          <div v-if="actionError" class="banner banner--error" role="alert">
            <UIcon name="i-ph-warning-circle-fill" />
            <span>{{ actionError }}</span>
          </div>
          <div v-if="audioHint" class="banner banner--warn" role="status">
            <UIcon name="i-ph-speaker-slash" />
            <span>{{ audioHint }}</span>
          </div>

          <template v-if="loading">
            <div class="stack" role="status" aria-live="polite" aria-busy="true">
              <span v-for="i in 3" :key="i" class="skeleton" />
              <p class="meta">正在准备对话…</p>
            </div>
          </template>
          <div v-else-if="error" class="empty" role="alert">
            <p class="empty__title">这次对话没能加载</p>
            <p class="meta">{{ error }}</p>
            <button class="btn btn--primary" type="button" @click="router.push({ name: 'speaking' })">
              回口语首页
            </button>
          </div>

          <template v-else-if="scene && session">
            <div ref="bubblesEl" class="bubbles">
              <template v-for="row in rows" :key="row.turn.turnId">
                <div class="bubble bubble--peer">
                  <span class="bubble__role">{{ partnerName }}</span>
                  <p class="bubble__text">{{ row.turn.prompt }}</p>
                  <div v-if="row.current" class="bubble__row">
                    <button
                      class="audio"
                      :class="{ 'is-playing': playingId === row.turn.turnId }"
                      type="button"
                      aria-label="再听一遍"
                      @click="playTurn(row.turn)"
                    >
                      <UIcon name="i-ph-speaker-high" />
                    </button>
                    <span class="meta">{{ row.turn.audio ? '再听一遍' : '这一句没有音频，先看文本' }}</span>
                    <!-- 参考表达：横屏常驻右侧辅助栏，竖屏 / 手机弹 Sheet（与真题答题卡同口径） -->
                    <button v-if="!wide" class="link" type="button" @click="refOpen = true">
                      看参考表达
                    </button>
                  </div>
                </div>
                <div v-if="row.answer" class="bubble bubble--me">
                  <span class="bubble__role">我</span>
                  <p class="bubble__text">{{ answerText(row.answer) }}</p>
                </div>
              </template>
            </div>

            <section v-if="allDone" class="card respond">
              <p class="mic__state">全部轮次都走完了</p>
              <p class="meta">点「完成对话」看统一反馈。</p>
            </section>

            <section v-else-if="phase === 'recording'" class="card respond">
              <button class="mic is-recording" type="button" aria-label="停止录音" @click="stopAndSubmit">
                <UIcon name="i-ph-microphone" />
              </button>
              <div class="wave" aria-hidden="true">
                <i v-for="(h, i) in WAVE_HEIGHTS" :key="i" :style="{ '--h': h }" />
              </div>
              <p class="mic__timer">{{ timerText }}</p>
              <p class="mic__state">正在录音，说完再点一下</p>
            </section>

            <section v-else-if="phase === 'submitting'" class="card respond">
              <button class="mic" type="button" disabled aria-label="评分中">
                <UIcon name="i-ph-microphone" />
              </button>
              <p class="mic__state">评分中…</p>
            </section>

            <section v-else-if="showText" class="card respond">
              <div v-if="degrade === 'mic-denied'" class="banner banner--warn" role="status">
                <UIcon name="i-ph-microphone-slash" />
                <span>{{ degradeText('mic-denied') }}</span>
              </div>
              <textarea
                v-model="textDraft"
                class="input input--area"
                placeholder="用英语写下你的回答"
                aria-label="用文字回答"
              />
              <p class="meta">文字回答不评分，但这一轮算完成。</p>
            </section>

            <section v-else-if="degrade" class="card respond">
              <div class="banner banner--warn" role="status">
                <UIcon name="i-ph-warning-circle" />
                <span>{{ degradeText(degrade) }}</span>
              </div>
              <p class="meta">不影响完成；可以重试一次，或直接继续。</p>
              <button class="btn btn--secondary" type="button" @click="retry">
                <UIcon name="i-ph-arrows-clockwise" />
                重试
              </button>
            </section>

            <section v-else class="card respond">
              <div v-if="offline" class="banner banner--warn" role="status">
                <UIcon name="i-ph-wifi-slash" />
                <span>离线中：系统语音可能不可用，先看文本。</span>
              </div>
              <button class="mic" type="button" aria-label="开始录音" @click="startRecording">
                <UIcon name="i-ph-microphone" />
              </button>
              <p class="mic__state">点一下开始说</p>
              <button class="link" type="button" @click="useText">用文字回答</button>
            </section>
          </template>
        </div>

        <aside v-if="currentTurn" class="col-b--detail" aria-label="参考表达">
          <SpeakingRefCard
            :turn="currentTurn"
            :playing="playingId === `${currentTurn.turnId}-a`"
            @play-sample="playSample(currentTurn)"
          />
        </aside>
      </div>
    </div>

    <footer v-if="!loading && !error" class="learn-foot">
      <button
        v-if="!allDone"
        class="btn btn--ghost"
        :class="{ grow: micOnly }"
        type="button"
        :disabled="phase !== 'idle'"
        @click="skip"
      >
        跳过这一轮
      </button>
      <!-- 空闲 / 录音中由回应区麦克风承担唯一主操作（D-222），底栏不重复渲染主按钮 -->
      <button
        v-if="!micOnly"
        class="btn btn--primary grow"
        :class="{ 'is-loading': phase === 'submitting' || phase === 'completing' }"
        type="button"
        :disabled="primaryDisabled"
        @click="primary"
      >
        {{ primaryLabel }}
      </button>
    </footer>

    <!-- 参考表达 Sheet：竖屏 / 手机用；横屏由右侧辅助栏常驻显示 -->
    <SheetShell v-model:open="refOpen" title="参考表达">
      <SpeakingRefCard
        v-if="currentTurn"
        :turn="currentTurn"
        :playing="playingId === `${currentTurn.turnId}-a`"
        @play-sample="playSample(currentTurn)"
      />
      <button class="btn btn--list btn--block" type="button" @click="refOpen = false">
        知道了
      </button>
    </SheetShell>
  </section>
</template>
