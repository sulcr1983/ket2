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
import { shortZhOf } from '@/core/zh-gloss'
import {
  MEMORY_MAX_PAIRS,
  buildMemoryDeck,
  canPlayMemory,
  isMemoryMatch,
  type MemoryCard,
  type MemoryWord,
} from '@/core/memory-match'
import { loadMemoryRecord, saveMemoryResult, type MemoryRecord } from '@/services/game/memory-match'
import {
  GAME_POOL_CAP,
  addGameCoverage,
  loadGameCoverage,
  orderByCoverage,
  pickByCoverage,
  resetGameCoverage,
} from '@/services/game/coverage'

/** 每 5 关为一个大轮：第 5 关结算显示「本轮全部完成」，下一关回到第 1 关。 */
const MAX_LEVELS = 5
const MEMORY_GAME_ID = 'memory-match'

const route = useRoute()
const router = useRouter()
const app = useApp()

const packId = String(route.params.packId ?? '')
const loading = ref(true)
const error = ref('')
const packName = ref('')
const words = shallowRef<MemoryWord[]>([])
const record = ref<MemoryRecord | null>(null)
const packTotal = ref(0)

const phase = ref<'intro' | 'playing' | 'result'>('intro')
// 2026-12-30 用户反馈：结算页要能“下一关”继续玩（每关 = 新牌局）
const level = ref(1)
const coveredCount = ref(0)
const usableTotal = ref(0)
/** 已练词集合（内存镜像，结算后刷新），每局抽词时用来优先新词。 */
const coveredSet = ref<Set<string>>(new Set())
const cycleDone = ref(false)
const isFinalLevel = computed(() => level.value >= MAX_LEVELS)
let roundEids: string[] = []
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
    packTotal.value = pack.words?.length ?? 0
    const eids = shuffle((pack.words ?? []).map((w) => w.eid)).slice(0, 200)
    const [index, entries] = await Promise.all([
      loadMediaIndexFromPublic().catch(() => undefined),
      getMany<PoolEntry>(db, 'entries', eids),
    ])
    const collected: MemoryWord[] = []
    for (const entry of entries) {
      if (!entry) continue
      const en = String(entry.w ?? '').trim()
      const zh = shortZhOf(entry as unknown as Record<string, unknown>)
      if (!en || !zh) continue
      const media = mediaOfEntry(index, entry)
      const w: MemoryWord = { eid: entry.eid, en, zh }
      if (media?.image) w.image = media.image
      if (media?.wordAudio) w.audio = media.wordAudio
      collected.push(w)
      // 覆盖进度按整个词库统计，这里多收集一些候选（每局只用前 MEMORY_MAX_PAIRS*2 个）
      if (collected.length >= GAME_POOL_CAP) break
    }
    const coverage = loadGameCoverage(MEMORY_GAME_ID, packId)
    usableTotal.value = collected.length
    coveredCount.value = Math.min(coverage.eids.size, collected.length)
    coveredSet.value = coverage.eids
    // 保留整个词库做池：每局开始再抽本局 6 对，下一关才会换词（D-361）
    words.value = orderByCoverage(collected, coverage.eids)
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
  // 每局从整个词库里抽 6 对（优先没练过的词），避免下一关还是同一批词
  const picked = pickByCoverage(words.value, coveredSet.value, MEMORY_MAX_PAIRS * 2)
  cards.value = buildMemoryDeck(picked, MEMORY_MAX_PAIRS)
  roundEids = [...new Set(cards.value.map((c) => c.eid))]
  flipped.value = []
  matched.value = new Set()
  moves.value = 0
  busy.value = false
  cycleDone.value = false
  phase.value = 'playing'
}

function nextLevel(): void {
  level.value = level.value >= MAX_LEVELS ? 1 : level.value + 1
  startGame()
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
  // 词库覆盖：记下本局练过的词；练满整个词库给「词库通关」并重置，下一轮重新开始
  const total = usableTotal.value
  const covered = addGameCoverage(MEMORY_GAME_ID, packId, roundEids)
  coveredCount.value = Math.min(covered, total)
  if (total > 0 && covered >= total) {
    cycleDone.value = true
    resetGameCoverage(MEMORY_GAME_ID, packId)
  }
  // 刷新内存镜像，下次开局优先未练词
  coveredSet.value = loadGameCoverage(MEMORY_GAME_ID, packId).eids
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
            <span class="chip">词库 {{ packTotal }} 词</span>
            <span class="chip chip--mint">每局 {{ MEMORY_MAX_PAIRS }} 对</span>
            <span v-if="usableTotal" class="chip">本词库已练 {{ coveredCount }}/{{ usableTotal }}</span>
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
          :class="{ 'mm-card--up': isFlipped(card), 'mm-card--done': matched.has(card.eid), 'mm-card--text': card.kind === 'en' || !card.image }"
          type="button"
          :aria-label="isFlipped(card) ? card.label : '扣着的卡片'"
          :aria-pressed="isFlipped(card)"
          @click="flip(card)"
        >
          <span class="mm-card__inner">
            <span class="mm-card__face mm-card__back"><UIcon name="i-ph-leaf" /></span>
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
      <div class="card wc-card wc-card--result">
        <img class="game-award" src="/assets/generated/medal@2x.webp" alt="" />
        <h1 class="wc-title">{{ isFinalLevel ? '本轮 5 关全部完成！' : '全部配对完成！' }}</h1>
        <div class="wc-stars" aria-hidden="true">
          <UIcon v-for="n in 3" :key="n" :name="stars(n) ? 'i-ph-star-fill' : 'i-ph-star'" />
        </div>
        <p class="wc-score">{{ moves }} 步</p>
        <p class="meta wc-sub">共 {{ pairsTotal }} 对</p>
        <p class="meta wc-sub">平均 {{ (moves / Math.max(1, pairsTotal)).toFixed(1) }} 步配对 · 最少 {{ pairsTotal }} 步</p>
        <p v-if="cycleDone" class="meta wc-sub">词库通关！下一轮从第 1 关重新开始。</p>
        <p v-else class="meta wc-sub">本词库已练 {{ coveredCount }} / {{ usableTotal }} 词</p>
        <div class="wc-facts">
          <span class="chip">第 {{ level }} 关</span>
          <span v-if="record" class="chip chip--mint">最佳步数：{{ record.bestMoves }}</span>
          <span v-if="record" class="chip">已玩 {{ record.plays }} 局</span>
        </div>
        <button class="btn btn--primary wc-start" type="button" @click="nextLevel">下一关</button>
        <button class="btn btn--secondary" type="button" @click="goBack">返回游戏中心</button>
      </div>
    </div>
  </section>
</template>
