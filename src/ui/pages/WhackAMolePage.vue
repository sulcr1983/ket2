<script setup lang="ts">
/**
 * 英语打地鼠（whack-a-mole）
 *
 * Vue 宿主职责：按 route packId 读已安装词库包 → 过滤「有英文 + 有中文 + 有音频」的词条 →
 * 用 core/whack-a-mole 生成题目 → 通过 postMessage 交给隔离 iframe（Phaser 4 游戏本体）；
 * 结果回来后先校验来源与结构，再由服务写入 localStorage `ket2:game:whack-a-mole:<packId>`。
 * 不写 IDB/FSRS，不运行时读取内容 JSON 供词，不手写单词。
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import GamePackSwitch from '@/ui/components/GamePackSwitch.vue'
import { userText } from '@/ui/composables/errorText'
import { getInstalledPack } from '@/services/content/read'
import { loadMediaIndexFromPublic, mediaOfEntry } from '@/services/content/media'
import { getMany } from '@/platform/idb'
import type { PoolEntry } from '@/core/pack'
import { listAvailablePacks, type AvailablePack } from '@/services/content/catalog-source'
import { setGamePackId } from '@/services/content/catalog'
import { shuffle } from '@/core/listening-match'
import { wordZhOf } from '@/core/word-connect'
import {
  WHACK_GAME_ID,
  WHACK_MIN_WORDS,
  WHACK_MOLES,
  buildWhackQuestions,
  createWhackRoundTracker,
  dedupeWhackWords,
  questionTimeLimitMs,
  recordWhackAnswer,
  settleWhackRound,
  type WhackPace,
  type WhackQuestion,
  type WhackResult,
  type WhackRoundTracker,
  type WhackWord,
} from '@/core/whack-a-mole'
import {
  loadWhackRecord,
  saveWhackResult,
  type WhackRecord,
} from '@/services/game/whack-a-mole'

const GAME_SRC_BASE = '/game/whack-a-mole/'
const AUDIO_CACHE = 'content-media-v1'
const gameLayout = ref<'mobile' | 'tablet-portrait' | 'tablet-landscape'>('tablet-landscape')
const gameSrc = computed(() => `${GAME_SRC_BASE}?layout=${gameLayout.value}`)

const route = useRoute()
const router = useRouter()
const app = useApp()

const packId = String(route.params.packId ?? '')
const loading = ref(true)
const error = ref('')
const packName = ref('')
const words = shallowRef<WhackWord[]>([])
const record = ref<WhackRecord | null>(null)
const phase = ref<'intro' | 'playing' | 'result'>('intro')
const result = ref<WhackResult | null>(null)
const sessionId = ref('')
const iframeKey = ref(0)
const frameReady = ref(false)
const frameRef = ref<HTMLIFrameElement | null>(null)
const pendingQuit = ref(false)
const offlineNotice = ref('')
const audioWarn = ref('')
const packs = ref<AvailablePack[]>([])
const roundSize = ref(10)
const pace = ref<WhackPace>('standard')
const resultInvalid = ref(false)
let roundTracker: WhackRoundTracker | null = null
let quitTimer: ReturnType<typeof setTimeout> | null = null
let roundQuestions = shallowRef<WhackQuestion[]>([])

const canStart = computed(() => words.value.length >= WHACK_MIN_WORDS)
const resultStars = computed(() => {
  const total = result.value?.total ?? 0
  const correct = result.value?.correct ?? 0
  if (!total) return 1
  const ratio = correct / total
  if (ratio >= 0.85) return 3
  if (ratio >= 0.5) return 2
  return 1
})

function teardownFrame(): void {
  try {
    frameRef.value?.remove()
  } catch {
    /* 已移除 */
  }
  frameRef.value = null
  frameReady.value = false
}

let leaveScheduled = false
/** 延迟离开：不能在 iframe 的 message 回调里同步卸载 iframe（Chromium 会持有该文档导致泄漏）。 */
function scheduleLeave(): void {
  if (leaveScheduled) return
  leaveScheduled = true
  setTimeout(() => {
    leaveScheduled = false
    teardownFrame()
    phase.value = 'intro'
    void router.push({ name: 'games' })
  }, 60)
}

function newSessionId(): string {
  return `wm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

/** 三端布局：移动端 <768；平板横屏 ≥1024 且横向；其余（平板竖屏）为主区+侧栏。 */
function currentLayout(): 'mobile' | 'tablet-portrait' | 'tablet-landscape' {
  if (typeof window === 'undefined') return 'tablet-landscape';
  if (window.innerWidth < 768) return 'mobile';
  if (window.innerWidth >= 1024 && window.innerWidth > window.innerHeight) return 'tablet-landscape';
  return 'tablet-portrait';
}
function clearQuitTimer(): void {
  if (quitTimer) {
    clearTimeout(quitTimer)
    quitTimer = null
  }
}
function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false
}

/** 离线时只保留「音频已缓存」的词，避免开局后没声音还假装能玩。 */
async function filterOfflineReady(all: WhackWord[]): Promise<{ kept: WhackWord[]; missing: number }> {
  if (isOnline() || typeof caches === 'undefined') return { kept: all, missing: 0 }
  let cache: Cache | null = null
  try {
    cache = await caches.open(AUDIO_CACHE)
  } catch {
    cache = null
  }
  if (!cache) return { kept: [], missing: all.length }
  const kept: WhackWord[] = []
  let missing = 0
  for (const w of all) {
    const hit = await cache.match(w.audioUrl).catch(() => undefined)
    if (hit) kept.push(w)
    else missing += 1
  }
  return { kept, missing }
}

/** 只预取本局题目会用到的目标词音频（在线时写入 content-media-v1 缓存）。 */
async function prefetchAudio(urls: string[]): Promise<{ ok: number; missing: number }> {
  const uniq = [...new Set(urls.filter(Boolean))]
  if (!uniq.length || typeof caches === 'undefined') return { ok: 0, missing: uniq.length }
  let cache: Cache | null = null
  try {
    cache = await caches.open(AUDIO_CACHE)
  } catch {
    cache = null
  }
  if (!cache) return { ok: 0, missing: uniq.length }
  let ok = 0
  let missing = 0
  const online = isOnline()
  for (const url of uniq) {
    const hit = await cache.match(url).catch(() => undefined)
    if (hit) {
      ok += 1
      continue
    }
    if (!online) {
      missing += 1
      continue
    }
    try {
      const res = await fetch(url, { cache: 'no-cache' })
      if (res && res.status === 200) {
        await cache.put(url, res.clone())
        ok += 1
      } else {
        missing += 1
      }
    } catch {
      missing += 1
    }
  }
  return { ok, missing }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    let db = app.db.value
    if (!db) {
      await app.boot()
      db = app.db.value
    }
    if (!db) throw new Error('数据库还没有准备好，请稍后再试。')
    if (!packId) throw new Error('没有指定词库包。')
    const [allPacks, pack] = await Promise.all([
      listAvailablePacks(db),
      getInstalledPack(db, packId),
    ])
    packs.value = allPacks.filter((p) => p.state !== 'available')
    if (!pack) {
      error.value = '当前词库包不可用或尚未安装，请回游戏中心切换词库。'
      return
    }
    packName.value = pack.name
    const eids = shuffle((pack.words ?? []).map((w) => w.eid)).slice(0, 400)
    const [index, entries] = await Promise.all([
      loadMediaIndexFromPublic().catch(() => undefined),
      getMany<PoolEntry>(db, 'entries', eids),
    ])
    const collected: WhackWord[] = []
    for (const entry of entries) {
      if (!entry) continue
      const word = String(entry.w ?? '').trim()
      const zh = wordZhOf(entry as unknown as Record<string, unknown>)
      if (!word) continue
      const media = mediaOfEntry(index, entry)
      if (media?.wordAudio) {
        collected.push({ eid: entry.eid, word, zh, audioUrl: media.wordAudio })
        if (collected.length >= 40) break
      }
    }
    let list = dedupeWhackWords(collected)
    if (!isOnline()) {
      const filtered = await filterOfflineReady(list)
      list = filtered.kept
      offlineNotice.value =
        filtered.missing > 0
          ? `当前离线：本词库有 ${filtered.missing} 个单词音频尚未缓存（已跳过），可用词数 ${list.length}。`
          : ''
    } else {
      offlineNotice.value = ''
    }
    words.value = list
    record.value = loadWhackRecord(packId)
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

function sendLaunch(): void {
  const frame = frameRef.value
  const win = frame?.contentWindow
  if (!win) return
  win.postMessage(
    {
      source: 'ket2-game',
      type: 'launch',
      payload: {
        gameId: WHACK_GAME_ID,
        packId,
        packName: packName.value,
        sessionId: sessionId.value,
        questions: roundQuestions.value,
      },
    },
    window.location.origin,
  )
  frameReady.value = true
}

async function startGame(): Promise<void> {
  if (!canStart.value) return
  error.value = ''
  result.value = null
  pendingQuit.value = false
  audioWarn.value = ''
  clearQuitTimer()
  sessionId.value = newSessionId()
  const questions = buildWhackQuestions(words.value, roundSize.value, WHACK_MOLES).map((q, i, arr) => ({
    ...q,
    timeLimitMs: questionTimeLimitMs(i, arr.length, pace.value),
  }))
  if (!questions.length) {
    error.value = `当前词库可用词不足以开局（至少 ${WHACK_MIN_WORDS} 个有音频的词），请回游戏中心切换词库。`
    return
  }
  const prep = await prefetchAudio(questions.map((q) => q.target.audioUrl))
  if (prep.missing > 0) {
    audioWarn.value = isOnline()
      ? `有 ${prep.missing} 个单词音频暂未准备好，游戏中可能听不到。`
      : `当前离线：有 ${prep.missing} 个本局单词音频还没缓存，请先联网进入一次。`
  }
  roundQuestions.value = questions
  roundTracker = createWhackRoundTracker(packId, sessionId.value, questions)
  resultInvalid.value = false
  frameReady.value = false
  gameLayout.value = currentLayout()
  iframeKey.value += 1
  phase.value = 'playing'
}

function handleResult(raw: unknown): void {
  const payload = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null
  const status = payload?.status
  const reason = payload?.reason
  clearQuitTimer()

  // 主动退出 / 中断：不产生正式成绩，也不增加完成局数。
  if (pendingQuit.value || status === 'abandoned' || reason === 'exit') {
    pendingQuit.value = false
    scheduleLeave()
    return
  }

  // 只接受「本局、本次会话」的完成结果；其余一律忽略（防串局/延迟消息）。
  if (
    !payload ||
    payload.gameId !== WHACK_GAME_ID ||
    payload.packId !== packId ||
    payload.sessionId !== sessionId.value ||
    status !== 'completed' ||
    !roundTracker
  ) {
    return
  }
  // 同一局已结算：重复/延迟 result 静默忽略（幂等，不改成绩、不改页面）
  if (roundTracker.settled) return

  // 父页面最终结算：分数由答题事件复算，iframe 上报的 score/correct/total 不采信。
  const settled = settleWhackRound(roundTracker, {
    status: 'completed',
    reason: reason === 'timeup' ? 'timeup' : 'victory',
    durationMs: typeof payload.durationMs === 'number' ? payload.durationMs : 0,
    playedAt: typeof payload.playedAt === 'number' ? payload.playedAt : 0,
  })
  if (!settled) {
    // 事件不齐、跳号、越界、重复结算等：不写成绩，只提示。
    resultInvalid.value = true
    result.value = null
    phase.value = 'result'
    return
  }
  const saved = saveWhackResult({
    packId,
    score: settled.score,
    correct: settled.correct,
    total: settled.total,
    at: settled.playedAt,
  })
  if (saved) record.value = saved
  resultInvalid.value = false
  result.value = settled
  phase.value = 'result'
}

function onMessage(event: MessageEvent): void {
  const frame = frameRef.value
  if (!frame || event.source !== frame.contentWindow) return
  if (event.origin !== window.location.origin) return
  const data = event.data as { source?: unknown; type?: unknown; payload?: unknown } | null
  if (!data || typeof data !== 'object' || data.source !== 'ket2-game') return
  if (data.type === 'ready') {
    sendLaunch()
    return
  }
  if (data.type === 'answer') {
    if (roundTracker) {
      const recorded = recordWhackAnswer(roundTracker, data.payload)
      roundTracker = recorded.tracker
    }
    return
  }
  if (data.type === 'result') {
    handleResult(data.payload)
    return
  }
  if (data.type === 'error') {
    const msg =
      data.payload && typeof data.payload === 'object' && typeof (data.payload as { message?: unknown }).message === 'string'
        ? (data.payload as { message: string }).message
        : '游戏启动失败'
    error.value = msg
    phase.value = 'intro'
    return
  }
  if (data.type === 'exit') {
    clearQuitTimer()
    pendingQuit.value = false
    scheduleLeave()
  }
}

async function onPackChange(event: Event): Promise<void> {
  const next = (event.target as HTMLSelectElement).value
  if (!next || next === packId) return
  const db = app.db.value
  if (db) {
    try {
      await setGamePackId(db, next)
    } catch {
      /* 指针写失败不阻断切换 */
    }
  }
  window.location.hash = `#/games/${next}/whack-a-mole`
  window.location.reload()
}

function goBack(): void {
  if (phase.value === 'playing' && frameRef.value?.contentWindow) {
    pendingQuit.value = true
    try {
      frameRef.value.contentWindow.postMessage({ source: 'ket2-game', type: 'quit' }, window.location.origin)
    } catch {
      /* iframe 已卸载：直接返回 */
    }
    clearQuitTimer()
    quitTimer = setTimeout(() => {
      quitTimer = null
      pendingQuit.value = false
      scheduleLeave()
    }, 1200)
    return
  }
  void router.push({ name: 'games' })
}

onMounted(() => {
  window.addEventListener('message', onMessage)
  void load()
})

onBeforeUnmount(() => {
  window.removeEventListener('message', onMessage)
  clearQuitTimer()
  teardownFrame()
})
</script>

<template>
  <section class="screen wc-screen">
    <header class="wc-topbar">
      <button class="iconbtn" type="button" aria-label="返回游戏中心" @click="goBack">
        <UIcon name="i-ph-arrow-left" />
      </button>
      <span class="wc-brand"><UIcon name="i-ph-game-controller" /> 英语打地鼠</span>
      <span class="wc-grow" />
      <GamePackSwitch :pack-name="packName" />
    </header>

    <div v-if="loading" class="content wc-content" role="status" aria-live="polite" aria-busy="true">
      <div class="stack">
        <div class="skeleton" />
        <div class="skeleton" />
        <div class="skeleton" />
        <p class="meta">正在准备本局单词…</p>
      </div>
    </div>

    <div v-else-if="error" class="content wc-content">
      <div class="empty" role="alert">
        <p class="empty__title">暂时不能开始</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="goBack">返回游戏中心</button>
      </div>
    </div>

    <div v-else class="content wc-content" :class="{ 'wc-content--play': phase === 'playing' }">
      <div class="wc-layout" :class="{ 'wc-layout--play': phase === 'playing' }">
        <div class="gm-main wc-main">
          <div v-if="phase === 'intro'" class="card wc-card wc-card--intro">
            <div class="wc-hero" aria-hidden="true">
              <svg class="wc-hero__mole" viewBox="0 0 136 128" role="img" aria-label="可爱的地鼠">
                <circle cx="25" cy="43" r="18" fill="var(--wc-mole-ear)" stroke="var(--wc-mole-line)" stroke-width="4" />
                <circle cx="111" cy="43" r="18" fill="var(--wc-mole-ear)" stroke="var(--wc-mole-line)" stroke-width="4" />
                <circle cx="25" cy="43" r="9" fill="var(--wc-mole-ear-inner)" />
                <circle cx="111" cy="43" r="9" fill="var(--wc-mole-ear-inner)" />
                <path d="M23 60 C23 25 43 14 68 14 C93 14 113 25 113 60 C113 96 96 121 68 121 C40 121 23 96 23 60 Z" fill="var(--wc-mole-body)" stroke="var(--wc-mole-line)" stroke-width="4" />
                <path d="M36 36 C46 23 62 19 75 21" fill="none" stroke="var(--wc-mole-highlight)" stroke-width="4" stroke-linecap="round" opacity=".55" />
                <ellipse cx="68" cy="82" rx="37" ry="28" fill="var(--wc-mole-belly)" stroke="var(--wc-mole-line)" stroke-width="3.5" />
                <ellipse cx="47" cy="63" rx="7" ry="9" fill="var(--wc-mole-eye)" />
                <ellipse cx="89" cy="63" rx="7" ry="9" fill="var(--wc-mole-eye)" />
                <circle cx="49" cy="59" r="2.6" fill="var(--wc-mole-white)" /><circle cx="91" cy="59" r="2.6" fill="var(--wc-mole-white)" />
                <ellipse cx="38" cy="78" rx="8" ry="5" fill="var(--wc-mole-blush)" opacity=".65" />
                <ellipse cx="98" cy="78" rx="8" ry="5" fill="var(--wc-mole-blush)" opacity=".65" />
                <ellipse cx="68" cy="75" rx="10" ry="7" fill="var(--wc-mole-nose)" stroke="var(--wc-mole-line)" stroke-width="2.5" />
                <path d="M56 91 Q68 97 80 91" fill="none" stroke="var(--wc-mole-line)" stroke-width="3" stroke-linecap="round" />
                <rect x="62" y="91" width="12" height="12" rx="3" fill="var(--wc-mole-white)" stroke="var(--wc-mole-line)" stroke-width="2" />
                <line x1="68" y1="91" x2="68" y2="101" stroke="var(--wc-mole-tooth-line)" stroke-width="1.5" />
              </svg>
              <div class="wc-hero__hole"></div>
            </div>
            <div class="wc-card__body">
              <h1 class="wc-title">英语打地鼠</h1>
              <p class="wc-lead">听发音，点出举着正确英文单词的地鼠。</p>
              <div class="wc-facts">
                <span class="chip">可用词数：{{ words.length }}</span>
                <span v-if="record" class="chip chip--mint">最高分：{{ record.bestScore }}</span>
              </div>
              <label class="gh-packbar">
                <span class="wc-sub">每局题数</span>
                <select v-model.number="roundSize" class="gh-select" aria-label="每局题数">
                  <option :value="8">8 题</option>
                  <option :value="10">10 题</option>
                  <option :value="12">12 题</option>
                  <option :value="15">15 题</option>
                </select>
              </label>
              <label class="gh-packbar">
                <span class="wc-sub">答题节奏</span>
                <select v-model="pace" class="gh-select" aria-label="答题节奏">
                  <option value="relaxed">宽松</option>
                  <option value="standard">标准</option>
                  <option value="challenge">挑战</option>
                </select>
              </label>
              <p v-if="offlineNotice" class="wc-lead" role="status">{{ offlineNotice }}</p>
              <p v-if="!canStart" class="wc-lead" role="status">
                当前词库有音频的词不足（至少 {{ WHACK_MIN_WORDS }} 个），请切换词库。
              </p>
              <button class="btn btn--primary wc-start" type="button" :disabled="!canStart || !!audioWarn" @click="startGame">
                开始
              </button>
              <p v-if="audioWarn" class="wc-lead" role="status">{{ audioWarn }}</p>
              <button class="wc-link" type="button" @click="goBack">返回游戏中心</button>
            </div>
          </div>

          <div v-else-if="phase === 'playing'" class="wc-stage">
            <div v-if="!frameReady" class="wc-wait" role="status">正在打开打地鼠…</div>
            <iframe
              :key="iframeKey"
              ref="frameRef"
              class="wc-frame"
              :src="gameSrc"
              :title="`英语打地鼠 · ${packName}`"
              allow="autoplay"
            />
          </div>

          <div v-else-if="phase === 'result'" class="card wc-card wc-card--result">
            <span class="wc-mark"><UIcon name="i-ph-trophy" /></span>
            <div class="wc-card__body">
              <template v-if="resultInvalid">
                <h1 class="wc-title">本局成绩未记录</h1>
                <p class="meta wc-sub">本局答题数据不完整或校验未通过，没有写入成绩。</p>
                <button class="btn btn--primary wc-start" type="button" @click="startGame">再玩一次</button>
                <button class="btn btn--secondary" type="button" @click="goBack">返回游戏中心</button>
              </template>
              <template v-else-if="result">
                <h1 class="wc-title">
                  {{ result.reason === 'victory' ? '本局完成！' : result.reason === 'timeup' ? '时间到' : '已退出本局' }}
                </h1>
                <div class="wc-result-panel">
                  <div class="wc-stars" aria-hidden="true">
                    <UIcon v-for="n in 3" :key="n" :name="n <= resultStars ? 'i-ph-star-fill' : 'i-ph-star'" />
                  </div>
                </div>
                <p class="wc-score">{{ result.score }}</p>
                <p class="meta wc-sub">
                  答对 {{ result.correct }} / {{ result.total }}
                </p>
                <p class="meta wc-sub">
                  正确率 {{ Math.round((result.correct / Math.max(1, result.total)) * 100) }}% · 用时 {{ Math.round(result.durationMs / 1000) }} 秒
                </p>
                <div class="wc-facts">
                  <span v-if="record" class="chip chip--mint">最高分：{{ record.bestScore }}</span>
                  <span v-if="record" class="chip">已玩 {{ record.plays }} 次</span>
                </div>
                <button class="btn btn--primary wc-start" type="button" @click="startGame">再玩一次</button>
                <button class="btn btn--secondary" type="button" @click="goBack">返回游戏中心</button>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
