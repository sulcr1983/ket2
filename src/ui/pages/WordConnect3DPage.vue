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
import GamePackSwitch from '@/ui/components/GamePackSwitch.vue'
import { userText } from '@/ui/composables/errorText'
import { getInstalledPack } from '@/services/content/read'
import { loadMediaIndexFromPublic, mediaOfEntry } from '@/services/content/media'
import { getMany } from '@/platform/idb'
import type { PoolEntry } from '@/core/pack'
import { shuffle } from '@/core/listening-match'
import {
  WORD_CONNECT_GAME_ID,
  WORD_CONNECT_MIN_WORDS,
  WORD_CONNECT_MAX_WORDS,
  dedupeWordConnectWords,
  parseWordConnectResult,
  type WordConnectGameWord,
  type WordConnectResult,
} from '@/core/word-connect'
import { shortZhOf } from '@/core/zh-gloss'
import {
  loadWordConnectRecord,
  saveWordConnectResult,
  type WordConnectRecord,
} from '@/services/game/word-connect-3d'

const GAME_SRC = '/game/word-connect-3d/'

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
const startStage = ref(0)
const iframeKey = ref(0)
const frameReady = ref(false)
const frameRef = ref<HTMLIFrameElement | null>(null)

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

// 结算页「下一关」可用性（Game QA Round 1.2）。
// 原实现只在通关（victory）时出现，导致「超时失败 → 没有下一关可走」。现改为：
// 只要还有下一关就提供入口（失败/超时同样可继续），仅在最后一关或主动退出时不显示。
const hasNextLevel = computed(() => {
  const r = result.value
  if (!r || r.reason === 'exit') return false
  if (!r.stageCount) return false
  return (r.stageIndex ?? 0) + 1 < r.stageCount
})

function newSessionId(): string {
  return `wc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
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
    const [index, entries] = await Promise.all([
      loadMediaIndexFromPublic().catch(() => undefined),
      getMany<PoolEntry>(db, 'entries', eids),
    ])
    const collected: WordConnectGameWord[] = []
    for (const entry of entries) {
      if (!entry) continue
      const word = String(entry.w ?? '').trim()
      const zh = shortZhOf(entry as unknown as Record<string, unknown>)
      if (!word || !zh) continue
      const media = mediaOfEntry(index, entry)
      collected.push({
        eid: entry.eid,
        word,
        zh,
        imageUrl: media?.image ?? '',
        audioUrl: media?.wordAudio ?? '',
      })
      if (collected.length >= WORD_CONNECT_MAX_WORDS) break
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
        startStage: startStage.value,
        words: words.value,
      },
    },
    window.location.origin,
  )
  frameReady.value = true
}

function startGame(stage = 0): void {
  if (!canStart.value) return
  startStage.value = Math.max(0, Math.floor(stage) || 0)
  result.value = null
  sessionId.value = newSessionId()
  frameReady.value = false
  iframeKey.value += 1
  phase.value = 'playing'
}

// 下一关：沿用游戏已有关卡系统，从当前关的下一关重新开局（iframe 重建，仅传起始关号）
function nextLevel(): void {
  const r = result.value
  if (!r) return
  startGame((r.stageIndex ?? 0) + 1)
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
  // 游戏内「退出本局」回传 abandoned + reason=exit：经既有校验后落库，并回游戏中心。
  // 宿主左上「返回游戏中心」不走这条（Phase 3A / D-348：宿主立即离开，不等上报、不落成绩）。
  if (parsed.status === 'abandoned' && parsed.reason === 'exit') {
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
    phase.value = 'intro'
    void router.push({ name: 'games' })
  }
}

function goBack(): void {
  // Phase 3A（D-348）：宿主「返回游戏中心」立即离开，不等待 iframe 上报成绩。
  // 实测 3D 渲染占满主线程时，等待 + 兜底计时器会被拖到 0.8–6.8s，表现为「点了返回没反应」。
  // 主动退出不产生成绩（与 Phase 2B.2「退出不计分」一致）；iframe 随组件卸载一并销毁。
  phase.value = 'intro'
  void router.push({ name: 'games' })
}

onMounted(() => {
  window.addEventListener('message', onMessage)
  void load()
})

onBeforeUnmount(() => {
  window.removeEventListener('message', onMessage)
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

    <div v-else-if="phase === 'intro'" class="content wc-content">
      <div class="card wc-card wc-card--intro">
        <div class="wc-hero wc-hero--shot" aria-hidden="true">
          <img class="wc-hero__img" src="/game/word-connect-3d/art/cover.png" alt="" loading="lazy" />
          <span class="wc-hero__veil" />
          <span class="wc-hero__badge"><UIcon name="i-ph-puzzle-piece" /></span>
        </div>
        <div class="wc-card__body">
          <h1 class="wc-title">3D 单词连连看</h1>
          <p class="wc-lead">旋转棋盘，连出英中配对；卡住可用提示、洗牌、冰冻。</p>
          <div class="wc-facts">
            <span class="chip">可用词 {{ words.length }}</span>
            <span v-if="record" class="chip">最高 {{ record.bestScore }} 分</span>
          </div>
          <button class="btn btn--primary wc-start" type="button" :disabled="!canStart" @click="startGame()">
            开始游戏
          </button>
          <p v-if="!canStart" class="wc-lead" role="status">
            当前词库可用单词不足（至少 {{ WORD_CONNECT_MIN_WORDS }} 个），请回背单词切换词库。
          </p>
          <button class="wc-link" type="button" @click="goBack">返回游戏中心</button>
        </div>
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
          <template v-if="result.matchedCount != null">已配对 {{ result.matchedCount }} 对</template>
        </p>
        <p class="meta wc-sub">
          用时 {{ Math.round(result.durationMs / 1000) }} 秒<template v-if="result.stageCount"> · 第 {{ (result.stageIndex ?? 0) + 1 }}/{{ result.stageCount }} 关</template>
        </p>
        <div class="wc-facts">
          <span v-if="record" class="chip chip--mint">最高分：{{ record.bestScore }}</span>
          <span v-if="record" class="chip">已玩 {{ record.plays }} 次</span>
        </div>
        <button v-if="hasNextLevel" class="btn btn--primary wc-start" type="button" @click="nextLevel">下一关</button>
        <button class="btn" :class="hasNextLevel ? 'btn--secondary' : 'btn--primary wc-start'" type="button" @click="startGame()">再玩一次</button>
        <button class="btn btn--secondary" type="button" @click="goBack">返回游戏中心</button>
      </div>
    </div>
  </section>
</template>
