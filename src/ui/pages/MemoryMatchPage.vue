<script setup lang="ts">
/**
 * 翻牌记忆（G3 / D-337）
 *
 * 纯 Vue + CSS 的 2D 小游戏：一个词拆成英文卡与中文卡（有图带图），扣着翻，配对即消除。
 * 词库沿用游戏中心选中的 `currentGamePackId`（route param）；成绩只存 localStorage `ket2:game:memory-match:<packId>`，不写 IDB / FSRS。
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
import { wordZhOf } from '@/core/word-connect'
import {
  MEMORY_MAX_PAIRS,
  buildMemoryDeck,
  canPlayMemory,
  isMemoryMatch,
  type MemoryCard,
  type MemoryWord,
} from '@/core/memory-match'
import { loadMemoryRecord, saveMemoryResult, type MemoryRecord } from '@/services/game/memory-match'

const route = useRoute()
const router = useRouter()
const app = useApp()

const packId = String(route.params.packId ?? '')
const loading = ref(true)
const error = ref('')
const packName = ref('')
const words = shallowRef<MemoryWord[]>([])
const record = ref<MemoryRecord | null>(null)

const phase = ref<'intro' | 'playing' | 'result'>('intro')
const cards = shallowRef<MemoryCard[]>([])
const flipped = ref<number[]>([])
const matched = ref<Set<string>>(new Set())
const moves = ref(0)
const busy = ref(false)
let flipTimer: ReturnType<typeof setTimeout> | null = null

const pairsTotal = computed(() => new Set(cards.value.map((c) => c.eid)).size)
const matchedPairs = computed(() => matched.value.size)
const canStart = computed(() => canPlayMemory(words.value))

function clearFlipTimer(): void {
  if (flipTimer) {
    clearTimeout(flipTimer)
    flipTimer = null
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
      error.value = '当前词库包不可用或尚未安装，请回游戏中心切换词库。'
      return
    }
    packName.value = pack.name
    const eids = shuffle((pack.words ?? []).map((w) => w.eid)).slice(0, 200)
    const [index, entries] = await Promise.all([
      loadMediaIndexFromPublic().catch(() => undefined),
      getMany<PoolEntry>(db, 'entries', eids),
    ])
    const collected: MemoryWord[] = []
    for (const entry of entries) {
      if (!entry) continue
      const en = String(entry.w ?? '').trim()
      const zh = wordZhOf(entry as unknown as Record<string, unknown>)
      if (!en || !zh) continue
      const media = mediaOfEntry(index, entry)
      const w: MemoryWord = { eid: entry.eid, en, zh }
      if (media?.image) w.image = media.image
      if (media?.wordAudio) w.audio = media.wordAudio
      collected.push(w)
      if (collected.length >= MEMORY_MAX_PAIRS * 2) break
    }
    words.value = collected
    record.value = loadMemoryRecord(packId)
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

function playAudio(card: MemoryCard): void {
  if (!card.audio) return
  try {
    const a = new Audio(card.audio)
    void a.play().catch(() => undefined)
  } catch {
    /* 音频失败不阻断游戏 */
  }
}

function startGame(): void {
  if (!canStart.value) return
  clearFlipTimer()
  cards.value = buildMemoryDeck(words.value, MEMORY_MAX_PAIRS)
  flipped.value = []
  matched.value = new Set()
  moves.value = 0
  busy.value = false
  phase.value = 'playing'
}

function isFlipped(card: MemoryCard): boolean {
  return flipped.value.includes(card.id) || matched.value.has(card.eid)
}

function flip(card: MemoryCard): void {
  if (busy.value || matched.value.has(card.eid) || flipped.value.includes(card.id)) return
  if (flipped.value.length >= 2) return
  flipped.value = [...flipped.value, card.id]
  if (flipped.value.length < 2) return

  moves.value += 1
  const [firstId, secondId] = flipped.value
  const a = cards.value.find((c) => c.id === firstId)
  const b = cards.value.find((c) => c.id === secondId)
  if (!a || !b) return
  busy.value = true

  if (isMemoryMatch(a, b)) {
    const next = new Set(matched.value)
    next.add(a.eid)
    matched.value = next
    playAudio(a)
    flipped.value = []
    busy.value = false
    if (next.size >= pairsTotal.value) finish()
    return
  }

  clearFlipTimer()
  flipTimer = setTimeout(() => {
    flipTimer = null
    flipped.value = []
    busy.value = false
  }, 760)
}

function finish(): void {
  clearFlipTimer()
  const saved = saveMemoryResult({ packId, moves: moves.value })
  if (saved) record.value = saved
  phase.value = 'result'
}

const starCount = computed(() => {
  const ideal = Math.max(1, pairsTotal.value)
  if (moves.value <= ideal * 1.6) return 3
  if (moves.value <= ideal * 2.6) return 2
  return 1
})
function stars(n: number): boolean {
  return n <= starCount.value
}

function goBack(): void {
  void router.push({ name: 'games' })
}

onMounted(() => void load())
onBeforeUnmount(clearFlipTimer)
</script>

<template>
  <section class="screen wc-screen">
    <header class="wc-topbar">
      <button class="iconbtn" type="button" aria-label="返回游戏中心" @click="goBack">
        <UIcon name="i-ph-arrow-left" />
      </button>
      <span class="wc-brand"><UIcon name="i-ph-cards" /> 翻牌记忆</span>
      <span class="wc-grow" />
      <GamePackSwitch :pack-name="packName" />
    </header>

    <div v-if="loading" class="content wc-content" role="status" aria-live="polite" aria-busy="true">
      <div class="stack">
        <div class="skeleton" />
        <div class="skeleton" />
        <p class="meta">正在准备卡牌…</p>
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
          <img class="wc-hero__img" src="/game/hub/memory.webp" alt="" loading="lazy" />
          <span class="wc-hero__veil" />
          <span class="wc-hero__badge"><UIcon name="i-ph-cards" /></span>
        </div>
        <div class="wc-card__body">
          <h1 class="wc-title">翻牌记忆</h1>
          <p class="wc-lead">翻开卡片，配对英文与中文；步数越少越厉害。</p>
          <div class="wc-facts">
            <span class="chip">可用词 {{ words.length }}</span>
            <span v-if="record" class="chip">最佳 {{ record.bestMoves }} 步</span>
          </div>
          <button class="btn btn--primary wc-start" type="button" :disabled="!canStart" @click="startGame">
            开始翻牌
          </button>
          <p v-if="!canStart" class="wc-lead" role="status">
            当前词库有中英文的词不足，请回游戏中心切换词库。
          </p>
          <button class="wc-link" type="button" @click="goBack">返回游戏中心</button>
        </div>
      </div>
    </div>

    <div v-else-if="phase === 'playing'" class="content wc-content mm-play">
      <div class="gm-layout">
        <div class="gm-main">
      <div class="mm-hud">
        <span class="chip">步数 {{ moves }}</span>
        <span class="chip chip--mint">已配对 {{ matchedPairs }} / {{ pairsTotal }}</span>
      </div>
      <div class="mm-grid" role="grid" aria-label="翻牌记忆卡牌">
        <button
          v-for="card in cards"
          :key="card.id"
          class="mm-card"
          :class="{ 'mm-card--up': isFlipped(card), 'mm-card--done': matched.has(card.eid) }"
          type="button"
          :aria-label="isFlipped(card) ? card.label : '扣着的卡片'"
          :aria-pressed="isFlipped(card)"
          @click="flip(card)"
        >
          <span class="mm-card__inner">
            <span class="mm-card__face mm-card__back"><UIcon name="i-ph-question" /></span>
            <span class="mm-card__face mm-card__front">
              <img
                v-if="card.kind === 'zh' && card.image"
                class="mm-card__img"
                :src="card.image"
                :alt="card.label"
                loading="lazy"
                decoding="async"
              />
              <span class="mm-card__word">{{ card.label }}</span>
            </span>
          </span>
        </button>
      </div>
        </div>
        <aside class="gm-side" aria-label="本局与词库信息">
          <p class="gm-side__title">本局</p>
          <div class="gm-side__row">
            <span>步数</span>
            <span class="gm-side__val">{{ moves }}</span>
          </div>
          <div class="gm-side__row">
            <span>已配对</span>
            <span class="gm-side__val">{{ matchedPairs }} / {{ pairsTotal }}</span>
          </div>
          <p class="gm-side__title">当前词库</p>
          <div class="gm-side__row">
            <span>{{ packName }}</span>
          </div>
          <template v-if="record">
            <p class="gm-side__title">历史最佳</p>
            <div class="gm-side__row">
              <span>最少步数</span>
              <span class="gm-side__val">{{ record.bestMoves }}</span>
            </div>
            <div class="gm-side__row">
              <span>已玩</span>
              <span class="gm-side__val">{{ record.plays }} 局</span>
            </div>
          </template>
          <p class="gm-side__note">步数越少成绩越好；成绩按词库包分别记录。</p>
        </aside>
      </div>
    </div>

    <div v-else-if="phase === 'result'" class="content wc-content">
      <div class="card wc-card">
        <span class="wc-mark"><UIcon name="i-ph-trophy" /></span>
        <h1 class="wc-title">全部配对完成！</h1>
        <div class="wc-stars" aria-hidden="true">
          <UIcon v-for="n in 3" :key="n" :name="stars(n) ? 'i-ph-star-fill' : 'i-ph-star'" />
        </div>
        <p class="wc-score">{{ moves }} 步</p>
        <p class="meta wc-sub">共 {{ pairsTotal }} 对</p>
        <p class="meta wc-sub">平均 {{ (moves / Math.max(1, pairsTotal)).toFixed(1) }} 步配对 · 最少 {{ pairsTotal }} 步</p>
        <div class="wc-facts">
          <span v-if="record" class="chip chip--mint">最佳步数：{{ record.bestMoves }}</span>
          <span v-if="record" class="chip">已玩 {{ record.plays }} 局</span>
        </div>
        <button class="btn btn--primary wc-start" type="button" @click="startGame">再来一局</button>
        <button class="btn btn--secondary" type="button" @click="goBack">返回游戏中心</button>
      </div>
    </div>
  </section>
</template>
