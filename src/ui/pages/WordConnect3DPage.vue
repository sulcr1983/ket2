<script setup lang="ts">
/**
 * 3D 单词连连看（G1）
 *
 * Vue 宿主职责：读取当前词库包（route param）→ 过滤可用词条/解析 ket2 媒体 → 通过 postMessage 交给隔离 iframe；
 * iframe 只负责游戏逻辑/渲染/结算；结果回来先校验来源与结构，再保存到 localStorage 的 ket2:game:word-connect-3d:<packId>。
 * 不写 IDB / FSRS；iframe 使用 public/game/word-connect-3d 的本地 vendor。
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { userText } from '@/ui/composables/errorText'
import { getEntry, getInstalledPack } from '@/services/content/read'
import { getWordMedia } from '@/services/content/media'
import { shuffle } from '@/core/listening-match'
import {
  WORD_CONNECT_GAME_ID,
  WORD_CONNECT_MIN_WORDS,
  WORD_CONNECT_MAX_WORDS,
  dedupeWordConnectWords,
  parseWordConnectResult,
  wordZhOf,
  type WordConnectGameWord,
  type WordConnectResult,
} from '@/core/word-connect'
import {
  loadWordConnectRecord,
  saveWordConnectResult,
  type WordConnectRecord,
} from '@/services/game/word-connect-3d'

const GAME_SRC = '/game/word-connect-3d/index.html'

const route = useRoute()
const router = useRouter()
const app = useApp()

const packId = String(route.params.packId ?? '')
const loading = ref(true)
const error = ref('')
const packName = ref('')
const words = shallowRef<WordConnectGameWord[]>([])
const record = ref<WordConnectRecord | null>(null)
const phase = ref<'intro' | 'playing' | 'result'>('intro')
const result = ref<WordConnectResult | null>(null)
const sessionId = ref('')
const iframeKey = ref(0)
const frameReady = ref(false)
const frameRef = ref<HTMLIFrameElement | null>(null)
const pendingQuit = ref(false)
let quitTimer: ReturnType<typeof setTimeout> | null = null

const canStart = computed(() => words.value.length >= WORD_CONNECT_MIN_WORDS)
const resultTitle = computed(() => {
  const r = result.value
  if (!r) return ''
  if (r.status === 'completed') return '本局完成！'
  if (r.reason === 'timeup') return '时间到了'
  return '已退出本局'
})
const resultStars = computed(() => {
  const score = result.value?.score ?? 0
  if (score >= 800) return 3
  if (score >= 400) return 2
  return 1
})

function newSessionId(): string {
  return `wc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

function clearQuitTimer(): void {
  if (quitTimer) {
    clearTimeout(quitTimer)
    quitTimer = null
  }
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
    const pack = await getInstalledPack(db, packId)
    if (!pack) {
      error.value = '当前词库包不可用或尚未安装，请回背单词切换词库。'
      return
    }
    packName.value = pack.name
    const eids = shuffle((pack.words ?? []).map((w) => w.eid)).slice(0, 400)
    const collected: WordConnectGameWord[] = []
    const CHUNK = 20
    for (let i = 0; i < eids.length && collected.length < WORD_CONNECT_MAX_WORDS; i += CHUNK) {
      const chunk = eids.slice(i, i + CHUNK)
      const entries = await Promise.all(chunk.map((eid) => getEntry(db, eid)))
      const pending: WordConnectGameWord[] = []
      for (const entry of entries) {
        if (!entry) continue
        const word = String(entry.w ?? '').trim()
        const zh = wordZhOf(entry as unknown as Record<string, unknown>)
        if (!word || !zh) continue
        pending.push({ eid: entry.eid, word, zh })
      }
      if (!pending.length) continue
      const medias = await Promise.all(
        pending.map((item) => getWordMedia(db, item.eid).catch(() => null)),
      )
      pending.forEach((item, idx) => {
        const media = medias[idx]
        if (media?.image) item.imageUrl = media.image
        if (media?.wordAudio) item.audioUrl = media.wordAudio
        collected.push(item)
      })
    }
    words.value = dedupeWordConnectWords(collected)
    record.value = loadWordConnectRecord(packId)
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
        gameId: WORD_CONNECT_GAME_ID,
        packId,
        packName: packName.value,
        sessionId: sessionId.value,
        words: words.value,
      },
    },
    window.location.origin,
  )
  frameReady.value = true
}

function startGame(): void {
  if (!canStart.value) return
  result.value = null
  pendingQuit.value = false
  clearQuitTimer()
  sessionId.value = newSessionId()
  frameReady.value = false
  iframeKey.value += 1
  phase.value = 'playing'
}

function handleResult(raw: unknown): void {
  const parsed = parseWordConnectResult(raw, { packId, sessionId: sessionId.value })
  if (!parsed) return
  const saved = saveWordConnectResult({
    packId,
    score: parsed.score,
    status: parsed.status,
    playedAt: parsed.playedAt,
    durationMs: parsed.durationMs,
  })
  if (saved) record.value = saved
  clearQuitTimer()
  // 退出意图统一：宿主返回按钮（pendingQuit）与游戏内「退出本局」（abandoned + reason=exit）
  // 都必须回到游戏中心。后者原先只走结算页，是因为紧随其后的 exit 消息会因 iframe 先被卸载
  // 而通不过 event.source 校验，不能依赖它。成绩仍照常保存。
  if (pendingQuit.value || (parsed.status === 'abandoned' && parsed.reason === 'exit')) {
    pendingQuit.value = false
    phase.value = 'intro'
    void router.push({ name: 'games' })
    return
  }
  result.value = parsed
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
  if (data.type === 'result') {
    handleResult(data.payload)
    return
  }
  if (data.type === 'error') {
    const msg =
      data.payload &&
      typeof data.payload === 'object' &&
      typeof (data.payload as { message?: unknown }).message === 'string'
        ? (data.payload as { message: string }).message
        : '游戏启动失败'
    error.value = msg
    phase.value = 'intro'
    return
  }
  if (data.type === 'exit') {
    clearQuitTimer()
    pendingQuit.value = false
    phase.value = 'intro'
    void router.push({ name: 'games' })
  }
}

function goBack(): void {
  if (phase.value === 'playing' && frameRef.value?.contentWindow) {
    pendingQuit.value = true
    try {
      frameRef.value.contentWindow.postMessage(
        { source: 'ket2-game', type: 'quit' },
        window.location.origin,
      )
    } catch {
      /* iframe 已卸载：直接返回 */
    }
    clearQuitTimer()
    quitTimer = setTimeout(() => {
      quitTimer = null
      pendingQuit.value = false
      void router.push({ name: 'games' })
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
})
</script>

<template>
  <section class="screen wc-screen">
    <header class="wc-topbar">
      <button class="iconbtn" type="button" aria-label="返回游戏中心" @click="goBack">
        <UIcon name="i-ph-arrow-left" />
      </button>
      <span class="wc-brand"><UIcon name="i-ph-puzzle-piece" /> 3D 单词连连看</span>
      <span class="wc-grow" />
      <span v-if="packName" class="wc-pack"><UIcon name="i-ph-books" /> {{ packName }}</span>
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

    <div v-else-if="phase === 'intro'" class="content wc-content">
      <div class="card wc-card">
        <img class="wc-cover" src="/game/word-connect-3d/art/cover.png" alt="" loading="lazy" />
        <span class="wc-mark"><UIcon name="i-ph-puzzle-piece" /></span>
        <h1 class="wc-title">3D 单词连连看</h1>
        <p class="meta wc-sub">在 3D 棋盘上配对英文和中文，连成两折线就能消除。</p>
        <div class="wc-facts">
          <span class="chip chip--mint">词库：{{ packName }}</span>
          <span class="chip">可用词数：{{ words.length }}</span>
          <span v-if="record" class="chip">最高分：{{ record.bestScore }}</span>
        </div>
        <ul class="wc-howto">
          <li>点两个方块配对（英文 ↔ 中文），连成两折线就能消除</li>
          <li>拖动旋转 3D 棋盘，双指 / 滚轮缩放；卡住时用「提示 / 洗牌 / 冰冻」</li>
          <li>倒计时内把棋盘上的方块全部配对完就过关</li>
        </ul>
        <p class="meta">词库跟随背单词当前词库，换词库请回背单词切换。</p>
        <p v-if="!canStart" class="meta" role="status">
          当前词库可用单词不足（至少 {{ WORD_CONNECT_MIN_WORDS }} 个），请回背单词切换词库后再试。
        </p>
        <button class="btn btn--primary wc-start" type="button" :disabled="!canStart" @click="startGame">
          开始游戏
        </button>
        <button class="btn btn--secondary" type="button" @click="goBack">返回游戏中心</button>
      </div>
    </div>

    <div v-else-if="phase === 'playing'" class="wc-stage">
      <div v-if="!frameReady" class="wc-wait" role="status">正在打开 3D 棋盘…</div>
      <iframe
        :key="iframeKey"
        ref="frameRef"
        class="wc-frame"
        :src="GAME_SRC"
        :title="`3D 单词连连看 · ${packName}`"
        allow="autoplay"
      />
    </div>

    <div v-else-if="phase === 'result' && result" class="content wc-content">
      <div class="card wc-card">
        <span class="wc-mark"><UIcon name="i-ph-trophy" /></span>
        <h1 class="wc-title">{{ resultTitle }}</h1>
        <div class="wc-stars" aria-hidden="true">
          <UIcon v-for="n in 3" :key="n" :name="n <= resultStars ? 'i-ph-star-fill' : 'i-ph-star'" />
        </div>
        <p class="wc-score">{{ result.score }}</p>
        <p class="meta wc-sub">
          词库：{{ packName }}<template v-if="result.matchedCount != null"> · 已配对 {{ result.matchedCount }} 对</template>
        </p>
        <div class="wc-facts">
          <span v-if="record" class="chip chip--mint">最高分：{{ record.bestScore }}</span>
          <span v-if="record" class="chip">已玩 {{ record.plays }} 次</span>
        </div>
        <button class="btn btn--primary wc-start" type="button" @click="startGame">再玩一次</button>
        <button class="btn btn--secondary" type="button" @click="goBack">返回游戏中心</button>
      </div>
    </div>
  </section>
</template>
