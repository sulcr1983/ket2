<script setup lang="ts">
/**
 * 3D 小镇听音送货（G5 / T-231 二期）
 *
 * Vue 宿主职责：读取当前词库包（route param）→ 过滤有图有音的可用词条 → 通过 postMessage 交给隔离 iframe；
 * iframe 只负责 3D 场景/听音二选一/送达动画；进度回来先校验来源与结构，再保存到 localStorage 的 ket2:game:town-3d:<packId>。
 * 不写 IDB / FSRS；iframe 使用 public/game/town-3d 的本地 vendor。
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
  TOWN3D_GAME_ID,
  TOWN3D_MIN_WORDS,
  TOWN3D_MAX_WORDS,
  dedupeTownWords,
  parseTownProgress,
  type Town3DGameWord,
  type Town3DProgress,
  parseTownResult,
  type Town3DResult,
} from '@/core/town-3d'
import { wordZhOf } from '@/core/word-connect'
import {
  loadTown3DRecord,
  saveTown3DProgress,
  type Town3DRecord,
} from '@/services/game/town-3d'

const GAME_SRC = '/game/town-3d/'

const route = useRoute()
const router = useRouter()
const app = useApp()

const packId = String(route.params.packId ?? '')
const loading = ref(true)
const error = ref('')
const packName = ref('')
const words = shallowRef<Town3DGameWord[]>([])
const record = ref<Town3DRecord | null>(null)
const phase = ref<'intro' | 'playing' | 'result'>('intro')
const roundResult = ref<Town3DResult | null>(null)
// 关卡数（用户 2026-12-30 要求「要有下一关」）：每完成一局 +1，结算页据此提供「下一关」。
const level = ref(1)
const resultStars = computed(() => {
  const d = roundResult.value?.delivered ?? 0
  if (d >= 10) return 3
  if (d >= 6) return 2
  return 1
})
const sessionId = ref('')
const iframeKey = ref(0)
const frameReady = ref(false)
const frameRef = ref<HTMLIFrameElement | null>(null)

const canStart = computed(() => words.value.length >= TOWN3D_MIN_WORDS)

function newSessionId(): string {
  return `tw_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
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
    const collected: Town3DGameWord[] = []
    for (const entry of entries) {
      if (!entry) continue
      const word = String(entry.w ?? '').trim()
      const zh = wordZhOf(entry as unknown as Record<string, unknown>)
      if (!word || !zh) continue
      const media = mediaOfEntry(index, entry)
      collected.push({
        eid: entry.eid,
        word,
        zh,
        imageUrl: media?.image ?? '',
        audioUrl: media?.wordAudio ?? '',
      })
      if (collected.length >= TOWN3D_MAX_WORDS) break
    }
    words.value = dedupeTownWords(collected)
    record.value = loadTown3DRecord(packId)
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

function sendLaunch(): void {
  const win = frameRef.value?.contentWindow
  if (!win) return
  win.postMessage(
    {
      source: 'ket2-game',
      type: 'launch',
      payload: {
        gameId: TOWN3D_GAME_ID,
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

function nextLevel(): void {
  level.value += 1
  startGame()
}

function startGame(): void {
  if (!canStart.value) return
  roundResult.value = null
  sessionId.value = newSessionId()
  frameReady.value = false
  iframeKey.value += 1
  phase.value = 'playing'
}

function handleProgress(raw: unknown): void {
  const parsed: Town3DProgress | null = parseTownProgress(raw, {
    packId,
    sessionId: sessionId.value,
  })
  if (!parsed) return
  const saved = saveTown3DProgress({
    packId,
    delivered: parsed.delivered,
    streak: parsed.streak,
    bestStreak: parsed.bestStreak,
  })
  if (saved) record.value = saved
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
  if (data.type === 'progress') {
    handleProgress(data.payload)
    return
  }
  if (data.type === 'result') {
    const parsed = parseTownResult(data.payload, { packId, sessionId: sessionId.value })
    if (!parsed) return
    roundResult.value = parsed
    phase.value = 'result'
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
  }
}

function goBack(): void {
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
      <span class="wc-brand"><UIcon name="i-ph-truck" /> 3D 小镇听音送货</span>
      <span class="wc-grow" />
      <GamePackSwitch :pack-name="packName" />
    </header>

    <div v-if="loading" class="content wc-content" role="status" aria-live="polite" aria-busy="true">
      <div class="stack">
        <div class="skeleton" />
        <div class="skeleton" />
        <div class="skeleton" />
        <p class="meta">正在准备小镇订单…</p>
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
          <img class="wc-hero__img" src="/game/town-3d/art/town.png" alt="" loading="lazy" />
          <span class="wc-hero__veil" />
          <span class="wc-hero__badge"><UIcon name="i-ph-truck" /></span>
        </div>
        <div class="wc-card__body">
          <h1 class="wc-title">3D 小镇听音送货</h1>
          <p class="wc-lead">听单词，选对词图，卡车送货上门；选错不扣分。</p>
          <div class="wc-facts">
            <span class="chip">可用词 {{ words.length }}</span>
            <span v-if="record" class="chip">已送达 {{ record.delivered }}</span>
            <span v-if="record" class="chip">最佳连对 {{ record.bestStreak }}</span>
          </div>
          <button class="btn btn--primary wc-start" type="button" :disabled="!canStart" @click="startGame">
            开始送货
          </button>
          <p v-if="!canStart" class="wc-lead" role="status">
            当前词库有图有音的单词不足（至少 {{ TOWN3D_MIN_WORDS }} 个），请回背单词切换词库。
          </p>
          <button class="wc-link" type="button" @click="goBack">返回游戏中心</button>
        </div>
      </div>
    </div>

    <div v-else-if="phase === 'result' && roundResult" class="content wc-content">
      <div class="card wc-card">
        <span class="wc-mark"><UIcon name="i-ph-truck" /></span>
        <h1 class="wc-title">第 {{ level }} 关送完啦！</h1>
        <div class="wc-stars" aria-hidden="true">
          <UIcon v-for="n in 3" :key="n" :name="n <= resultStars ? 'i-ph-star-fill' : 'i-ph-star'" />
        </div>
        <p class="wc-score">{{ roundResult.delivered }} 单</p>
        <p class="meta wc-sub">最佳连对 {{ roundResult.bestStreak }}</p>
        <p class="meta wc-sub">本局按要求送出 {{ roundResult.delivered }} 单，每单都是听音选图送对门。</p>
        <div class="wc-facts">
          <span v-if="record" class="chip chip--mint">累计送达 {{ record.delivered }}</span>
          <span v-if="record" class="chip">最佳连对 {{ record.bestStreak }}</span>
        </div>
        <button class="btn btn--primary wc-start" type="button" @click="nextLevel">下一关</button>
        <button class="btn btn--secondary" type="button" @click="startGame">再玩本关</button>
        <button class="btn btn--secondary" type="button" @click="goBack">返回游戏中心</button>
      </div>
    </div>

    <div v-else class="wc-stage">
      <div v-if="!frameReady" class="wc-wait" role="status">正在打开 3D 小镇…</div>
      <iframe
        :key="iframeKey"
        ref="frameRef"
        class="wc-frame"
        :src="GAME_SRC"
        :title="`3D 小镇听音送货 · ${packName}`"
        allow="autoplay"
      />
    </div>
  </section>
</template>
