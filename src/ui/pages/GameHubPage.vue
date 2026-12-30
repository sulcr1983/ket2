<script setup lang="ts">
/**
 * 游戏中心（D-337）
 *
 * 独立顶层 tab：先选词库包，再进游戏。切包只写 `currentGamePackId`，不动背单词当前包、不影响学习进度。
 * 所有游戏都用同一个「游戏词库包」练习；每个游戏进入后自行按包供词（有图有音优先）。
 * 卡片封面用游戏内真实 3D 渲染截图，成绩取本机 `ket2:game:*` 记录。
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import { userText } from '@/ui/composables/errorText'
import { listAvailablePacks, type AvailablePack } from '@/services/content/catalog-source'
import { ensureGamePackId, setGamePackId } from '@/services/content/catalog'
import { loadWordConnectRecord } from '@/services/game/word-connect-3d'
import { loadTown3DRecord } from '@/services/game/town-3d'
import { loadMemoryRecord } from '@/services/game/memory-match'
import { loadWhackRecord } from '@/services/game/whack-a-mole'
import { preloadGameShell, warmUpGames } from '@/services/game/preload'
import { GAME_DEFS, type GameDef } from '@/services/game/registry'

/** 游戏清单来自唯一注册表（Phase 3A / D-348）；听音辨图已下架。 */
const GAMES = GAME_DEFS

const router = useRouter()
const app = useApp()

const loading = ref(true)
const error = ref('')
const packs = ref<AvailablePack[]>([])
const packId = ref('')
const stats = ref<Record<string, string>>({})

const packName = computed(
  () => packs.value.find((p) => p.packId === packId.value)?.name ?? '',
)

/** 本包游戏成绩：只读本机记录，没玩过就不显示。 */
function readStats(): void {
  const id = packId.value
  if (!id) {
    stats.value = {}
    return
  }
  const next: Record<string, string> = {}
  const wc = loadWordConnectRecord(id)
  if (wc && wc.plays > 0) next['word-connect-3d'] = `最高 ${wc.bestScore} 分 · 已玩 ${wc.plays} 局`
  const town = loadTown3DRecord(id)
  if (town && town.delivered > 0) next['town-3d'] = `已送达 ${town.delivered} 单 · 最佳连对 ${town.bestStreak}`
  const mm = loadMemoryRecord(id)
  if (mm && mm.plays > 0) next['memory-match'] = `最少 ${mm.bestMoves} 步 · 已玩 ${mm.plays} 局`
  const wh = loadWhackRecord(id)
  if (wh && wh.plays > 0) next['whack-a-mole'] = `最高 ${wh.bestScore} 分 · 已玩 ${wh.plays} 局`
  stats.value = next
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
    if (!db) {
      error.value = '数据库还没有准备好，请稍后再试。'
      return
    }
    const all = await listAvailablePacks(db)
    packs.value = all.filter((p) => p.state !== 'available')
    // Phase 3A（D-348）：进入游戏中心时初始化/修复游戏词库指针（只写 currentGamePackId）
    const stored = await ensureGamePackId(db)
    packId.value =
      stored && packs.value.some((p) => p.packId === stored)
        ? stored
        : (packs.value[0]?.packId ?? '')
    readStats()
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

async function onPackChange(event: Event): Promise<void> {
  const next = (event.target as HTMLSelectElement).value
  const db = app.db.value
  if (!db || !next) return
  try {
    await setGamePackId(db, next)
    packId.value = next
    readStats()
  } catch (e) {
    error.value = userText(e)
  }
}

function openGame(game: GameDef): void {
  if (!packId.value) return
  // 点击即开始预取游戏壳，与路由跳转、宿主页读词库并行
  void preloadGameShell(game.id)
  router.push({ name: game.routeName, params: { packId: packId.value } })
}

onMounted(() => {
  void load()
  warmUpGames()
})
</script>

<template>
  <section class="screen wc-screen">
    <header class="wc-topbar">
      <span class="wc-brand"><UIcon name="i-ph-game-controller" /> 游戏中心</span>
      <span class="wc-grow" />
      <label class="gh-packbar">
        <UIcon name="i-ph-books" />
        <select
          class="gh-select"
          :value="packId"
          aria-label="切换游戏词库包"
          @change="onPackChange"
        >
          <option v-for="p in packs" :key="p.packId" :value="p.packId">
            {{ p.name }}（{{ p.count }} 词）
          </option>
        </select>
      </label>
    </header>

    <div v-if="loading" class="content wc-content" role="status" aria-live="polite" aria-busy="true">
      <div class="stack">
        <div class="skeleton" />
        <div class="skeleton" />
        <div class="skeleton" />
        <p class="meta">正在准备游戏…</p>
      </div>
    </div>

    <div v-else-if="error" class="content wc-content">
      <div class="empty" role="alert">
        <p class="empty__title">暂时打不开游戏</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="load">重试</button>
      </div>
    </div>

    <div v-else-if="!packs.length" class="content wc-content">
      <div class="empty">
        <p class="empty__title">还没有已安装的词库</p>
        <p class="meta">先去词库商店装一个，再回来玩游戏。</p>
        <button class="btn btn--primary" type="button" @click="router.push({ name: 'packs' })">
          去词库商店
        </button>
      </div>
    </div>

    <div v-else class="content wc-content">
      <div class="gh-grid">
        <button
          v-for="g in GAMES"
          :key="g.id"
          class="card gh-card"
          type="button"
          @pointerenter="preloadGameShell(g.id)"
          @focus="preloadGameShell(g.id)"
          @click="openGame(g)"
        >
          <span class="gh-cover">
            <img class="gh-cover__img" :src="g.cover" alt="" loading="lazy" decoding="async" />
            <span class="gh-cover__badge" :class="`gh-cover__badge--${g.tone}`">
              <UIcon :name="g.icon" />
            </span>
          </span>
          <span class="gh-body">
            <span class="entry__name">{{ g.name }}</span>
            <span class="entry__sub">{{ g.sub }}</span>
            <span class="gh-card__desc">{{ g.desc }}</span>
            <span v-if="stats[g.id]" class="chip chip--mint gh-card__stat">{{ stats[g.id] }}</span>
          </span>
        </button>
      </div>
    </div>
  </section>
</template>
