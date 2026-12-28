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
import { getGamePackId, setGamePackId } from '@/services/content/catalog'
import { loadWordConnectRecord } from '@/services/game/word-connect-3d'
import { loadTown3DRecord } from '@/services/game/town-3d'
import { loadMemoryRecord } from '@/services/game/memory-match'
import { loadImageChoiceRecord } from '@/services/game/image-choice'

type Tone = 'mint' | 'sky' | 'amber' | 'violet'

interface GameCard {
  id: string
  name: string
  sub: string
  desc: string
  icon: string
  cover: string
  routeName: string
  tone: Tone
  ready: boolean
}

/** 游戏清单：ready 的可进，soon 的占位（即将开放）。 */
const GAMES: GameCard[] = [
  {
    id: 'word-connect-3d',
    name: '单词连连看',
    sub: '中英配对 · 3D 棋盘',
    desc: '在 3D 棋盘上配对英文和中文，连成两折线就能消除。',
    icon: 'i-ph-puzzle-piece',
    cover: '/game/hub/board.webp',
    routeName: 'wordConnect3d',
    tone: 'amber',
    ready: true,
  },
  {
    id: 'town-3d',
    name: '小镇听音送货',
    sub: '听音选图 · 3D 小镇',
    desc: '听居民要的单词，从两张词图里选对的，卡车送到他家。',
    icon: 'i-ph-truck',
    cover: '/game/hub/town.webp',
    routeName: 'town3d',
    tone: 'sky',
    ready: true,
  },
  {
    id: 'listen-match',
    name: '听音连单词',
    sub: '听音拼词 · 四词一局',
    desc: '听发音，把打乱的单词按正确顺序连起来。',
    icon: 'i-ph-speaker-high',
    cover: '/game/hub/listen.webp',
    routeName: 'listenMatch',
    tone: 'mint',
    ready: true,
  },
  {
    id: 'memory-match',
    name: '翻牌记忆',
    sub: '词图配对 · 翻牌',
    desc: '翻开卡片，找出单词和它图片的配对。',
    icon: 'i-ph-cards',
    cover: '/game/hub/memory.webp',
    routeName: 'memoryMatch',
    tone: 'violet',
    ready: true,
  },
  {
    id: 'image-choice',
    name: '听音辨图',
    sub: '听音选图 · 四选一',
    desc: '听单词，从四张图里选出正确的那张。',
    icon: 'i-ph-image',
    cover: '/game/hub/choice.webp',
    routeName: 'imageChoice',
    tone: 'amber',
    ready: true,
  },
]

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
const packCount = computed(
  () => packs.value.find((p) => p.packId === packId.value)?.count ?? 0,
)
/** 侧栏用的本包成绩行：只列真实有成绩的玩法，没玩过不编造。 */
const statRows = computed(() =>
  GAMES.filter((g) => stats.value[g.id]).map((g) => ({
    id: g.id,
    name: g.name,
    stat: stats.value[g.id],
  })),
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
  const ic = loadImageChoiceRecord(id)
  if (ic && ic.plays > 0) next['image-choice'] = `最佳答对 ${ic.bestCorrect} 题 · 已玩 ${ic.plays} 局`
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
    const stored = await getGamePackId(db)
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

function openGame(game: GameCard): void {
  if (!game.ready || !packId.value) return
  router.push({ name: game.routeName, params: { packId: packId.value } })
}

onMounted(load)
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
      <div class="gm-layout">
        <div class="gm-main">
      <p class="meta gh-hint">所有游戏都用「{{ packName }}」练习；切换词库不影响背单词进度。</p>
      <div class="gh-grid">
        <button
          v-for="g in GAMES"
          :key="g.id"
          class="card gh-card"
          :class="{ 'gh-card--soon': !g.ready }"
          type="button"
          :disabled="!g.ready"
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
            <span v-else-if="!g.ready" class="chip">即将开放</span>
          </span>
        </button>
      </div>
        </div>
        <aside class="gm-side" aria-label="本包游戏成绩与说明">
          <p class="gm-side__title">当前词库</p>
          <div class="gm-side__row">
            <span>{{ packName }}</span>
            <span class="gm-side__val">{{ packCount }}</span>
          </div>
          <p class="gm-side__title">本包成绩</p>
          <p v-if="!statRows.length" class="gm-side__note">还没有成绩记录，玩一局就会出现在这里。</p>
          <div v-for="r in statRows" :key="r.id" class="gm-side__row">
            <span>{{ r.name }}</span>
            <span class="gm-side__stat">{{ r.stat }}</span>
          </div>
          <p class="gm-side__note">成绩只存本机，按词库包分别记录；游戏不改动背单词进度与学习记录。</p>
        </aside>
      </div>
      <p class="meta gh-foot">成绩只存本机，按词库包分别记录；游戏不改动背单词进度与学习记录。</p>
    </div>
  </section>
</template>
