<script setup lang="ts">
/**
 * 听音连单词（D-314 / D-318）
 *
 * 玩法（顺序出题）：从背单词页进入直接用当前背单词包开局，自动播第一个词；用户直接点右侧对应单词；
 * 答对画连线 + 两侧淡出 + 自动播下一个词；答错抖动 + 低沉「咚咚」+ 停在当前词可重试；
 * 4 组全部配对显示完成反馈并可进入下一轮；「换词库」为游戏内二级页（仅当前包有词音词 < 4 时自动进入）。
 *
 * 口径：
 * - 抽当前词库包内有词音的词（含未学词），不足 4 个提示换包不开局；
 * - 错题只写 cards.wrong* + events(words/listening-match)，不写 reviews / 不改 FSRS；
 * - 同轮每词最多计 1 次错、1 次对（core 状态机保证）；连对 2 次移出错题本；反馈音效常开无开关。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SpeakerGlyph from '@/ui/components/SpeakerGlyph.vue'
import SheetShell from '@/ui/components/SheetShell.vue'
import { useApp } from '@/ui/composables/useApp'
import GamePackSwitch from '@/ui/components/GamePackSwitch.vue'
import { useWordAudioPlayer } from '@/ui/composables/useWordAudioPlayer'
import {
  playCorrectSound,
  playRoundCompleteSound,
  playWrongSound,
  primeFeedbackSound,
} from '@/ui/composables/feedbackSound'
import { userText } from '@/ui/composables/errorText'
import { getInstalledPack } from '@/services/content/read'
import { loadMediaIndexFromPublic } from '@/services/content/media'
import { getMany } from '@/platform/idb'
import type { PoolEntry } from '@/core/pack'
import { listAvailablePacks, type AvailablePack } from '@/services/content/catalog-source'
import { setGamePackId } from '@/services/content/catalog'
import { getListeningBest, recordListeningMatchAttempt, setListeningBest } from '@/services/learning/listening-match'
import { listWrongBook } from '@/services/learning/library'
import {
  MATCH_ROUND_SIZE,
  answerMatch,
  clearMatchWrong,
  createMatchRound,
  hintNoteOf,
  hintZhOf,
  isMatchRoundComplete,
  pickRoundWords,
  shuffle,
  type MatchRoundState,
  type MatchWord,
} from '@/core/listening-match'

const route = useRoute()
const router = useRouter()
const app = useApp()

const TONE_KEYS = ['mint', 'sky', 'amber', 'violet'] as const

const activePackId = ref(String(route.params.packId ?? ''))
const mode = computed<'game' | 'drill'>(() => (route.query.mode === 'drill' ? 'drill' : 'game'))
const packName = ref('')

const audio = useWordAudioPlayer(() => app.db.value)
const audioHint = audio.hint

const loading = ref(true)
const error = ref('')
const recordError = ref('')
const view = ref<'game' | 'pick'>('game')
const pickHint = ref('')

const pool = shallowRef<MatchWord[]>([])
const usedEids = new Set<string>()

/** 抽一轮新词：优先抽「本次会话还没出现过」的词，池子用尽再重置（保证每轮尽量是全新的词）。 */
function pickFreshRound(size: number): MatchWord[] {
  const target = Math.max(1, Math.min(size, pool.value.length))
  let fresh = pool.value.filter((w) => !usedEids.has(w.eid))
  if (fresh.length < target) {
    usedEids.clear()
    fresh = pool.value.slice()
  }
  const picked = pickRoundWords(fresh, target)
  picked.forEach((w) => usedEids.add(w.eid))
  return picked
}
const match = shallowRef<MatchRoundState>(createMatchRound([]))
const completed = ref(false)
const wrongPair = ref<{ leftEid: string; rightEid: string } | null>(null)
const linePaths = ref<Array<{ eid: string; d: string }>>([])
const boardEl = ref<HTMLElement | null>(null)
const doneTime = ref(0)
/** 连对后隐现提示：中文 + 大概内容（D-323） */
const hint = ref<{ key: number; w: string; zh: string; note: string } | null>(null)

/** 换词库页：已安装词库包 */
const pickList = ref<AvailablePack[]>([])
const pendingPackId = ref('')
const libOpen = ref(false)
const libs = ref<AvailablePack[]>([])
const bestTime = ref<number | null>(null)
const isRecord = ref(false)
const practiceMode = ref<'normal' | 'wrong'>('normal')
const notice = ref('')

const leftEls = new Map<string, HTMLElement>()
const rightEls = new Map<string, HTMLElement>()
let resolvingTimer: ReturnType<typeof setTimeout> | null = null
let advanceTimer: ReturnType<typeof setTimeout> | null = null
let hintTimer: ReturnType<typeof setTimeout> | null = null
let hintSeq = 0
const HINT_MS = 2400
let observer: ResizeObserver | null = null
let startedAt = 0

const pips = computed(() => {
  const n = match.value.left.length || MATCH_ROUND_SIZE
  return Array.from({ length: n }, (_, i) => i + 1)
})
const roundNo = computed(() => Math.max(1, match.value.round))

function newOpId(deviceId: string): string {
  return `op_${deviceId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

function setLeftRef(eid: string, el: unknown): void {
  if (el instanceof HTMLElement) leftEls.set(eid, el)
  else leftEls.delete(eid)
}
function setRightRef(eid: string, el: unknown): void {
  if (el instanceof HTMLElement) rightEls.set(eid, el)
  else rightEls.delete(eid)
}

function toneClass(index: number): string {
  return 'tone-' + TONE_KEYS[index % TONE_KEYS.length]
}
function lineTone(eid: string): string {
  const i = match.value.matched.indexOf(eid)
  return 'tone-' + TONE_KEYS[(i < 0 ? 0 : i) % TONE_KEYS.length]
}

function updateLines(): void {
  const board = boardEl.value
  if (!board) return
  const base = board.getBoundingClientRect()
  const paths: Array<{ eid: string; d: string }> = []
  for (const eid of match.value.matched) {
    const left = leftEls.get(eid)
    const right = rightEls.get(eid)
    if (!left || !right) continue
    const l = left.getBoundingClientRect()
    const r = right.getBoundingClientRect()
    const x1 = l.right - base.left
    const y1 = l.top + l.height / 2 - base.top
    const x2 = r.left - base.left
    const y2 = r.top + r.height / 2 - base.top
    const mid = (x1 + x2) / 2
    paths.push({
      eid,
      d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${mid.toFixed(1)} ${y1.toFixed(1)}, ${mid.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    })
  }
  linePaths.value = paths
}

/** 从给定 eid 集合里挑出有词音、且英文不重复的词（错词重练复用）。 */
async function collectAudioFromEids(db: IDBDatabase, eidList: string[]): Promise<MatchWord[]> {
  const [index, entries] = await Promise.all([
    loadMediaIndexFromPublic().catch(() => undefined),
    getMany<PoolEntry>(db, 'entries', eidList),
  ])
  const found: MatchWord[] = []
  const seenText = new Set<string>()
  for (const entry of entries) {
    if (!entry?.eid || !entry.w || !entry.slug) continue
    const hasAudio = index ? Boolean(index.entries?.[entry.slug]?.wordAudio) : true
    if (!hasAudio) continue
    const key = entry.w.trim().toLowerCase()
    if (seenText.has(key)) continue
    seenText.add(key)
    found.push({ eid: entry.eid, w: entry.w, zh: hintZhOf(entry), note: hintNoteOf(entry) })
  }
  return found
}

/** 收集某包内有词音的词（含未学词）；最多检查 800 个，收集 48 个候选。 */
async function collectAudioWords(db: IDBDatabase, packId: string): Promise<MatchWord[]> {
  const pack = await getInstalledPack(db, packId)
  if (!pack) return []
  const eids = shuffle((pack.words ?? []).map((word) => word.eid)).slice(0, 800)
  const all = await collectAudioFromEids(db, eids)
  return all.slice(0, 48)
}

function clearTimers(): void {
  if (resolvingTimer) {
    clearTimeout(resolvingTimer)
    resolvingTimer = null
  }
  if (advanceTimer) {
    clearTimeout(advanceTimer)
    advanceTimer = null
  }
  if (hintTimer) {
    clearTimeout(hintTimer)
    hintTimer = null
  }
  hint.value = null
}

/** 连对后隐现提示：中文释义 + 大概内容（D-323）。自动淡入淡出，不需要点击。 */
function showHint(eid: string): void {
  const word = match.value.left.find((w) => w.eid === eid)
  const zh = (word?.zh ?? '').trim()
  const note = (word?.note ?? '').trim()
  if (!zh && !note) return
  hintSeq += 1
  hint.value = { key: hintSeq, w: word?.w ?? '', zh, note }
  if (hintTimer) clearTimeout(hintTimer)
  hintTimer = setTimeout(() => {
    hintTimer = null
    hint.value = null
  }, HINT_MS)
}

function playActive(auto: boolean): void {
  const eid = match.value.activeEid
  if (!eid) return
  void audio.play(eid, {
    auto,
    missingHint: '这个词暂时没有发音。',
    blockedHint: '浏览器阻止了发音，点一下喇叭再试试。',
  })
}

function startRound(words?: MatchWord[], opts?: { keepRound?: boolean }): void {
  clearTimers()
  wrongPair.value = null
  recordError.value = ''
  const size = Math.min(MATCH_ROUND_SIZE, pool.value.length)
  let picked: MatchWord[]
  if (words && words.length) {
    // 重玩本轮：严格保留传入的词（不再重抽）
    picked = words.slice(0, size || MATCH_ROUND_SIZE)
  } else {
    picked = pickFreshRound(size)
  }
  if (!picked.length) {
    pickHint.value = `当前词库「${packName.value || '该词库'}」有词音的词不足，请换一个词库。`
    void openPick()
    return
  }
  const nextNo = opts?.keepRound ? Math.max(1, match.value.round) : match.value.round + 1
  match.value = createMatchRound(picked, Math.random, nextNo)
  completed.value = false
  isRecord.value = false
  linePaths.value = []
  leftEls.clear()
  rightEls.clear()
  startedAt = Date.now()
  void nextTick(() => {
    updateLines()
    playActive(true)
  })
}

async function loadPack(packId: string): Promise<boolean> {
  const db = app.db.value
  if (!db || !packId) {
    error.value = '本地数据还没准备好，请稍后再试。'
    return false
  }
  const pack = await getInstalledPack(db, packId)
  if (!pack) {
    error.value = '当前词库不可用，请回游戏中心切换词库。'
    return false
  }
  packName.value = pack.name
  pool.value = await collectAudioWords(db, packId)
  usedEids.clear()
  bestTime.value = await getListeningBest(db, packId)
  if (pool.value.length < MATCH_ROUND_SIZE) {
    pickHint.value = `当前词库「${pack.name}」有词音的词不足 4 个，请换一个词库。`
    return false
  }
  return true
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    if (!app.db.value) {
      error.value = '本地数据还没准备好，请稍后再试。'
      return
    }
    const ok = await loadPack(activePackId.value)
    if (ok) {
      view.value = 'game'
      startRound()
    } else {
      view.value = 'pick'
      await loadPickList()
    }
  } catch (e) {
    error.value = userText(e, '听音连单词加载失败，请稍后重试。')
  } finally {
    loading.value = false
  }
}

async function loadPickList(): Promise<void> {
  const db = app.db.value
  if (!db) return
  try {
    const all = await listAvailablePacks(db)
    pickList.value = all.filter((p) => p.state !== 'available')
    pendingPackId.value = pickList.value.some((p) => p.packId === activePackId.value)
      ? activePackId.value
      : (pickList.value[0]?.packId ?? '')
  } catch {
    pickList.value = []
  }
}

function openPick(): void {
  clearTimers()
  audio.stop()
  view.value = 'pick'
  void loadPickList()
}

/** 换词库弹层：列已安装词库，点一个直接切换并开局（不再跳整页、不用再点开始）。 */
async function openPackSheet(): Promise<void> {
  const db = app.db.value
  if (!db) return
  try {
    const all = await listAvailablePacks(db)
    libs.value = all.filter((p) => p.state !== 'available')
  } catch {
    libs.value = []
  }
  libOpen.value = true
}

/** 切换（或重开到）指定词库并开局。 */
async function startWithPack(target: string): Promise<void> {
  if (!target) return
  libOpen.value = false
  loading.value = true
  error.value = ''
  try {
    const same = target === activePackId.value && pool.value.length >= MATCH_ROUND_SIZE
    if (!same) {
      const ok = await loadPack(target)
      if (!ok) {
        if (view.value === 'pick') await loadPickList()
        return
      }
    } else {
      usedEids.clear()
    }
    activePackId.value = target
    // Phase 3A（D-348）：游戏内换词库必须同步写入游戏词库指针（独立于背词 currentPackId）
    const db = app.db.value
    if (db) await setGamePackId(db, target)
    await router.replace({ name: 'listenMatch', params: { packId: target }, query: route.query })
    practiceMode.value = 'normal'
    notice.value = ''
    view.value = 'game'
    match.value = createMatchRound([], Math.random, 0)
    startRound()
  } catch (e) {
    error.value = userText(e, '切换词库失败，请稍后再试。')
  } finally {
    loading.value = false
  }
}

function pickStart(): void {
  void startWithPack(pendingPackId.value)
}

function pickPack(p: AvailablePack): void {
  void startWithPack(p.packId)
}

/** 重练错词：把该词库全部有词音的错词组池，每轮抽最多 4 个练（不写 FSRS，答对按连对移出）。 */
async function startWrongPractice(): Promise<void> {
  const db = app.db.value
  if (!db) return
  libOpen.value = false
  try {
    const items = await listWrongBook(db, { packId: activePackId.value })
    const words = await collectAudioFromEids(db, items.map((it) => it.eid))
    if (!words.length) {
      notice.value = '这个词库暂时没有可重练的错词。'
      practiceMode.value = 'normal'
      return
    }
    practiceMode.value = 'wrong'
    pool.value = words
    usedEids.clear()
    notice.value = ''
    view.value = 'game'
    match.value = createMatchRound([], Math.random, 0)
    startRound()
  } catch (e) {
    notice.value = userText(e, '读取错词失败，请稍后再试。')
  }
}

function goStore(): void {
  void router.push({ name: 'packs' })
}

async function recordAttempt(eid: string, correct: boolean): Promise<void> {
  const db = app.db.value
  const deviceId = app.deviceId.value
  if (!db || !deviceId) return
  try {
    await recordListeningMatchAttempt(db, {
      packId: activePackId.value,
      eid,
      correct,
      opId: newOpId(deviceId),
      deviceId,
      mode: mode.value,
    })
    recordError.value = ''
  } catch (e) {
    recordError.value = userText(e, '错题记录保存失败，稍后再试。')
  }
}

function onRight(eid: string): void {
  primeFeedbackSound()
  if (completed.value || match.value.resolving) return
  const eidBefore = match.value.activeEid
  if (!eidBefore || match.value.matched.includes(eid)) return
  const step = answerMatch(match.value, eid)
  match.value = step.state
  const outcome = step.outcome
  if (outcome.kind === 'ignored') return
  if (outcome.kind === 'correct') {
    playCorrectSound()
    showHint(outcome.eid)
    void nextTick(updateLines)
    if (outcome.firstCorrect) void recordAttempt(outcome.eid, true)
    if (outcome.complete || isMatchRoundComplete(step.state)) {
      completed.value = true
      const sec = Math.max(1, Math.round((Date.now() - startedAt) / 1000))
      doneTime.value = sec
      const prevBest = bestTime.value
      if (prevBest == null || sec < prevBest) {
        isRecord.value = true
        bestTime.value = sec
        const db = app.db.value
        if (db) void setListeningBest(db, activePackId.value, sec)
      } else {
        isRecord.value = false
      }
      playRoundCompleteSound()
    } else if (outcome.nextActiveEid) {
      advanceTimer = setTimeout(() => {
        advanceTimer = null
        if (!completed.value) playActive(true)
      }, 420)
    }
  } else {
    wrongPair.value = { leftEid: outcome.errorEid, rightEid: eid }
    playWrongSound()
    if (outcome.firstError) void recordAttempt(outcome.errorEid, false)
    if (resolvingTimer) clearTimeout(resolvingTimer)
    resolvingTimer = setTimeout(() => {
      resolvingTimer = null
      wrongPair.value = null
      match.value = clearMatchWrong(match.value)
    }, 450)
  }
}

function onLeft(eid: string): void {
  primeFeedbackSound()
  if (match.value.matched.includes(eid)) return
  void audio.play(eid, {
    missingHint: '这个词暂时没有发音。',
    blockedHint: '浏览器阻止了发音，再点一次喇叭试试。',
  })
}

function goBack(): void {
  // Phase 3A（D-348）：听音连单词已归入游戏中心，返回统一回游戏中心
  void router.replace({ name: 'games' })
}

watch(
  () => match.value.matched.length,
  () => {
    void nextTick(updateLines)
  },
)

watch(boardEl, (el) => {
  observer?.disconnect()
  observer = null
  if (el && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => updateLines())
    observer.observe(el)
  }
  void nextTick(updateLines)
})

onMounted(() => {
  window.addEventListener('resize', updateLines)
  window.addEventListener('scroll', updateLines, true)
  void load()
})

onBeforeUnmount(() => {
  clearTimers()
  observer?.disconnect()
  observer = null
  window.removeEventListener('resize', updateLines)
  window.removeEventListener('scroll', updateLines, true)
  audio.stop()
})
</script>

<template>
  <section class="screen lm-screen">
    <header class="lm-topbar">
      <button class="iconbtn" type="button" aria-label="返回游戏中心" @click="goBack">
        <UIcon name="i-ph-arrow-left" />
      </button>
      <span class="lm-brand"><UIcon name="i-ph-speaker-high" /> 听音连单词</span>
      <span class="lm-grow" />
      <GamePackSwitch :pack-name="packName" />
    </header>

    <div v-if="loading" class="content lm-content">
      <div class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 3" :key="i" class="skeleton" />
        <p class="meta">正在准备本轮单词…</p>
      </div>
    </div>

    <div v-else-if="error" class="content lm-content">
      <div class="empty" role="alert">
        <p class="empty__title">暂时不能开始</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="goBack">返回游戏中心</button>
      </div>
    </div>

    <!-- 换词库页（游戏内二级） -->
    <div v-else-if="view === 'pick'" class="content lm-content">
      <div class="lm-layout">
        <div class="lm-main-col">
          <div class="card lm-hero">
            <span class="lm-hero__mark"><UIcon name="i-ph-speaker-high" /></span>
            <div class="lm-hero__body">
              <h1 class="lm-title">听音连单词</h1>
              <p class="meta lm-sub">换一个词库包开始，或返回继续本局。</p>
            </div>
          </div>

          <div class="lm-pick-bar">
            <h2 class="lm-pick-title">换词库包</h2>
            <button class="btn btn--sm btn--secondary" type="button" @click="goStore">
              <UIcon name="i-ph-storefront" /> 去词库商店
            </button>
          </div>

          <p v-if="pickHint" class="banner banner--warn" role="status">{{ pickHint }}</p>

          <div class="lm-picks">
            <button
              v-for="p in pickList"
              :key="p.packId"
              type="button"
              class="card card--row lm-pack"
              :class="{ 'card--current': p.packId === pendingPackId }"
              :aria-pressed="p.packId === pendingPackId"
              @click="pendingPackId = p.packId"
            >
              <img
                class="pack__cover"
                src="/assets/generated/pack-64@2x.webp"
                alt=""
                width="64"
                height="64"
                loading="lazy"
                decoding="async"
              />
              <span class="grow">
                <span class="pack__name">{{ p.name }}</span>
                <span class="pack__desc">{{ p.count }} 词{{ p.partCount ? ` · ${p.partCount} 个 Part` : '' }}</span>
              </span>
              <span v-if="p.packId === activePackId" class="chip chip--mint">使用中</span>
            </button>
            <p v-if="!pickList.length" class="meta">还没有已安装的词库，去词库商店装一个吧。</p>
          </div>

          <div class="lm-pick-actions">
            <button class="btn btn--primary" type="button" :disabled="!pendingPackId" @click="pickStart">
              开始
            </button>
            <button class="btn btn--secondary" type="button" @click="view = 'game'">返回游戏</button>
          </div>
        </div>

        <aside class="lm-side">
          <section class="card lm-side-card">
            <p class="lm-side-title">当前游戏词库</p>
            <p class="pack__name">{{ packName || '—' }}</p>
          </section>
          <section class="card lm-side-card">
            <p class="lm-side-title">更多词库</p>
            <p class="meta">其他词库请先到词库商店安装，安装后会出现在这里。</p>
            <button class="btn btn--sm btn--secondary" type="button" @click="goStore">
              <UIcon name="i-ph-storefront" /> 去词库商店
            </button>
          </section>
        </aside>
      </div>
    </div>

    <!-- 游戏页 -->
    <div v-else class="content lm-content">
      <div class="lm-layout">
        <div class="lm-main-col">
          <div class="lm-head-tools">
            <!-- 只在「错词重练」时提示来源；正常模式词库已由顶栏入口显示，不重复（用户 2026-12-30） -->
            <span v-if="practiceMode === 'wrong'" class="lm-pack-chip"><UIcon name="i-ph-storefront" /> 错词重练</span>
            <button class="btn btn--sm btn--secondary" type="button" @click="startWrongPractice">重练错词</button>
            <button class="btn btn--sm btn--secondary" type="button" @click="openPackSheet">换词库</button>
          </div>
          <div v-if="notice" class="banner banner--warn" role="status">{{ notice }}</div>

          <div class="lm-status lm-status--main">
            <span class="lm-pips" aria-hidden="true">
              <span
                v-for="i in pips"
                :key="i"
                class="lm-pip"
                :class="{ 'is-on': i <= match.matched.length }"
              />
            </span>
            <span class="lm-round" aria-live="polite">第 {{ roundNo }} 轮 · {{ match.matched.length }}/{{ match.left.length }}</span>
            <span class="lm-best"><UIcon name="i-ph-trophy-fill" /> 最快 {{ bestTime != null ? bestTime + 's' : '—' }}</span>
            <span class="chip chip--coral lm-round-err">本轮错词 {{ match.roundErrors.length }}</span>
          </div>

          <div ref="boardEl" class="card lm-card">
            <svg class="lm-lines" aria-hidden="true">
              <path v-for="line in linePaths" :key="line.eid" class="lm-line" :class="lineTone(line.eid)" :d="line.d" />
            </svg>

            <div class="lm-col lm-col--left">
              <button
                v-for="(word, index) in match.left"
                :key="word.eid"
                :ref="(el) => setLeftRef(word.eid, el)"
                :data-eid="word.eid"
                type="button"
                class="lm-audio"
                :class="[
                  toneClass(index),
                  {
                    'is-current': word.eid === match.activeEid,
                    'is-matched': match.matched.includes(word.eid),
                    'is-wrong': wrongPair?.leftEid === word.eid,
                  },
                ]"
                :aria-label="`听第 ${index + 1} 个发音`"
                :aria-current="word.eid === match.activeEid ? 'true' : undefined"
                :disabled="match.matched.includes(word.eid)"
                @click="onLeft(word.eid)"
              >
                <SpeakerGlyph />
              </button>
            </div>

            <div class="lm-col lm-col--right">
              <button
                v-for="(word, index) in match.right"
                :key="word.eid"
                :ref="(el) => setRightRef(word.eid, el)"
                :data-eid="word.eid"
                type="button"
                class="lm-word"
                :class="[
                  toneClass((index + 2) % 4),
                  {
                    'is-matched': match.matched.includes(word.eid),
                    'is-wrong': wrongPair?.rightEid === word.eid,
                  },
                ]"
                :disabled="match.matched.includes(word.eid)"
                @click="onRight(word.eid)"
              >
                {{ word.w }}
              </button>
            </div>

            <div v-if="completed" :class="['lm-done', { 'lm-done--record': isRecord }]" role="status" aria-live="polite">
              <div class="lm-confetti" aria-hidden="true"></div>
              <div class="lm-done__stars" aria-hidden="true">
                <span class="lm-done__star"><UIcon name="i-ph-star-fill" /></span>
                <span class="lm-done__star"><UIcon name="i-ph-star-fill" /></span>
                <span class="lm-done__star"><UIcon name="i-ph-star-fill" /></span>
              </div>
              <h2 class="lm-done__title">本轮完成！</h2>
              <p class="meta lm-done__sub">本轮错词 {{ match.roundErrors.length }} · 用时 {{ doneTime }}s</p>
              <p v-if="isRecord" class="lm-record"><UIcon name="i-ph-trophy-fill" /> 新纪录！</p>
              <p v-else-if="bestTime != null" class="meta">最快 {{ bestTime }}s</p>
              <div class="lm-done__actions">
                <button class="btn btn--secondary" type="button" @click="startRound(match.left, { keepRound: true })">重玩本轮</button>
                <button class="btn btn--primary" type="button" @click="startRound()">下一轮</button>
              </div>
            </div>
          </div>

          <p v-if="hint" :key="hint.key" class="lm-hint" role="status" aria-live="polite">
            <span class="lm-hint__word">{{ hint.w }}</span>
            <span v-if="hint.zh" class="lm-hint__zh">{{ hint.zh }}</span>
            <span v-if="hint.note" class="lm-hint__note">{{ hint.note }}</span>
          </p>

          <div v-if="recordError" class="banner banner--error" role="alert">
            <UIcon name="i-ph-warning-circle-fill" />
            <span>{{ recordError }}</span>
          </div>
          <div v-if="audioHint" class="banner banner--warn" role="status">
            <UIcon name="i-ph-info" />
            <span>{{ audioHint }}</span>
          </div>
        </div>

        <aside class="lm-side">
          <section class="card lm-side-card">
            <p class="lm-side-title">本轮信息</p>
            <div class="lm-status lm-status--side">
              <span class="lm-pips" aria-hidden="true">
                <span
                  v-for="i in pips"
                  :key="i"
                  class="lm-pip"
                  :class="{ 'is-on': i <= match.matched.length }"
                />
              </span>
              <span class="lm-round">第 {{ roundNo }} 轮 · 已配对 {{ match.matched.length }}/{{ match.left.length }}</span>
              <span class="chip chip--coral lm-round-err">本轮错词 {{ match.roundErrors.length }}</span>
            </div>
          </section>
          <section class="card lm-side-card">
            <p class="lm-side-title">当前词库</p>
            <p class="pack__name">{{ packName || '—' }}</p>
            <p v-if="bestTime != null" class="meta">最快 {{ bestTime }}s</p>
            <button class="btn btn--sm btn--secondary" type="button" @click="startWrongPractice">重练错词</button>
            <button class="btn btn--sm btn--secondary" type="button" @click="openPackSheet">换词库</button>
          </section>
        </aside>
      </div>
    </div>

    <SheetShell v-model:open="libOpen" title="切换词库">
      <div class="stack">
        <button
          v-for="p in libs"
          :key="p.packId"
          class="card card--row"
          :class="{ 'card--current': p.packId === activePackId }"
          type="button"
          @click="pickPack(p)"
        >
          <img class="pack__cover" src="/assets/generated/pack-64@2x.webp" alt="" width="64" height="64" loading="lazy" decoding="async" />
          <span class="grow">
            <span class="pack__name">{{ p.name }}</span>
            <span class="pack__desc">{{ p.count }} 词{{ p.partCount ? ` · ${p.partCount} 个 Part` : '' }}</span>
          </span>
          <span v-if="p.packId === activePackId" class="chip chip--mint">使用中</span>
        </button>
        <button class="card card--row" type="button" @click="goStore">
          <span class="tileicon tileicon--sky"><UIcon name="i-ph-storefront-fill" /></span>
          <span class="grow">
            <span class="pack__name">词库商店</span>
            <span class="pack__desc">下载新词库</span>
          </span>
          <UIcon name="i-ph-caret-right" />
        </button>
        <p class="meta">点一个词库即可直接切换并开始。</p>
      </div>
    </SheetShell>
  </section>
</template>
