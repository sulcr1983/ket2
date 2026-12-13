<script setup lang="ts">
/**
 * 词汇表（原型 jade-v3.html `data-screen="vocab"` / spec 05 §1 / 契约 §7）
 *
 * 结构**直接采用原型**（lightbar / search / chip--outline 筛选 / vlist vlist-grid /
 * vlist__row / vlist__meta / chip），样式全部来自 `src/ui/components.css`，
 * 本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 数据只走 listVocabulary（契约 §7），不直接读 cards 表。
 * 口径：未掌握 = 无卡或 state=New 且未首答；学习中 = 有卡未达掌握；已掌握 = state=Review 且达阈值。
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import SheetShell from '@/ui/components/SheetShell.vue'
import { resetVocabFilters, useVocabFilters } from '@/ui/composables/vocabFilters'
import { listVocabulary, setFavorite, type VocabularyItem } from '@/services/learning/library'

const app = useApp()
const backNav = useBackNav()

const loading = ref(true)
const error = ref('')
const items = ref<VocabularyItem[]>([])
// 筛选放模块级单例：返回本页时筛选与滚动位置保持一致，不会出现"换了内容却停在中间"
const { keyword, bucket, letter, expanded } = useVocabFilters()
const busy = ref('')
/** D-111：详情统一走底部 Sheet，不再行内展开整页 */
const sheetOpen = ref(false)
const PAGE_SIZE = 120
const visibleLimit = ref(PAGE_SIZE)

const BUCKETS = [
  ['all', '全部'],
  ['new', '未掌握'],
  ['learning', '学习中'],
  ['mastered', '已掌握'],
] as const

const BUCKET_LABEL: Record<string, string> = {
  new: '未掌握',
  learning: '学习中',
  mastered: '已掌握',
}

const BUCKET_CHIP: Record<string, string> = {
  new: 'chip--outline',
  learning: 'chip--mint',
  mastered: '',
}

const filtered = computed(() => {
  let rows = items.value
  if (bucket.value !== 'all') rows = rows.filter((i) => i.bucket === bucket.value)
  if (letter.value) rows = rows.filter((i) => i.w[0]?.toUpperCase() === letter.value)
  const kw = keyword.value.trim().toLowerCase()
  if (kw) rows = rows.filter((i) => i.w.toLowerCase().includes(kw) || i.zh.includes(kw))
  return rows
})

const letters = computed(() =>
  [
    ...new Set(
      items.value
        .map((i) => i.w[0]?.toUpperCase())
        .filter((c): c is string => Boolean(c && /[A-Z]/.test(c))),
    ),
  ].sort(),
)

/**
 * D-168（2026-12-11）：平板竖屏左筛选栏实测空洞 606px——搜索 + 4 个 chip + 字母条
 * 只占到 348px，下面全是死白。填充必须用**真实增量信息**，不得拉伸卡片（D-168 修订）、
 * 也不得复制右列已有数字（D-148）。这里给筛选本身补计数：孩子按字母/按掌握度筛词时，
 * 「这个字母下有几个词」是筛选决策真正需要、此前却看不到的信息。
 */
const bucketCounts = computed(() => {
  const counts: Record<string, number> = { all: items.value.length, new: 0, learning: 0, mastered: 0 }
  for (const it of items.value) counts[it.bucket] = (counts[it.bucket] ?? 0) + 1
  return counts
})

const visibleItems = computed(() => filtered.value.slice(0, visibleLimit.value))
const hasMore = computed(() => visibleLimit.value < filtered.value.length)

/** 筛选变化时收起详情并回到首批，避免详情显示已被筛掉的词。 */
watch([keyword, bucket, letter], () => {
  expanded.value = null
  visibleLimit.value = PAGE_SIZE
})

watch(
  () => items.value.length,
  () => {
    visibleLimit.value = PAGE_SIZE
  },
)

const masteredCount = computed(() => items.value.filter((i) => i.bucket === 'mastered').length)
const expandedItem = computed(() => items.value.find((i) => i.eid === expanded.value))
const hasFilters = computed(
  () => Boolean(keyword.value.trim()) || bucket.value !== 'all' || Boolean(letter.value),
)
const sourceName = computed(
  () => app.current.value?.meta.name ?? expandedItem.value?.packId ?? '当前词库',
)

const CARD_STATES = ['新词', '学习中', '复习中', '重学中']
function cardState(card?: Record<string, unknown>): string {
  const state = Number(card?.state ?? 0)
  return CARD_STATES[state] ?? '学习中'
}

function fmtDate(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    items.value = await listVocabulary(db)
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

/** 打开详情 Sheet（D-111） */
function openDetail(eid: string): void {
  expanded.value = eid
  sheetOpen.value = true
}

watch(sheetOpen, (open) => {
  if (!open) expanded.value = null
})

/** 主例句只取一条，避免同一句在义项与 kidEx 里重复出现（D-111） */
const primaryExample = computed(() => {
  const item = expandedItem.value
  if (!item) return null
  if (item.kidEx?.en) return { en: item.kidEx.en, zh: item.kidEx.zh }
  for (const sense of item.senses ?? []) {
    if (sense.ex?.en) return { en: sense.ex.en, zh: sense.ex.zh }
  }
  return null
})

async function toggleFav(v: VocabularyItem): Promise<void> {
  const db = app.db.value
  const packId = String((v.card as { packId?: string } | undefined)?.packId ?? app.currentPackId.value ?? '')
  if (!db || !packId || busy.value) return
  busy.value = v.eid
  try {
    await setFavorite(db, { packId, eid: v.eid, fav: !v.fav })
    await load()
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = ''
  }
}

function back(): void {
  // 有应用内历史就回真实来路（从首页、我的或背词页进来都能正确返回）
  backNav.back({ name: 'words' })
}

onMounted(load)
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">
          词汇表
          <span class="topbar__sub">{{ items.length }} 词 · 已掌握 {{ masteredCount }}</span>
        </div>
      </div>
    </div>

    <div class="content content--split">
      <aside class="col-a" aria-label="词汇筛选与索引">
      <label class="search">
        <UIcon name="i-ph-magnifying-glass" />
        <input
          v-model="keyword"
          class="input"
          type="search"
          placeholder="搜索单词或释义"
          aria-label="搜索单词或释义"
        />
      </label>

      <div class="row" role="group" aria-label="筛选">
        <button
          v-for="b in BUCKETS"
          :key="b[0]"
          type="button"
          class="chip chip--outline"
          :class="{ 'is-on': bucket === b[0] }"
          @click="bucket = b[0]"
        >
          {{ b[1] }} · {{ bucketCounts[b[0]] }}
        </button>
      </div>

      <div class="alpha-bar" role="group" aria-label="按首字母筛选">
        <button
          type="button"
          class="chip chip--outline"
          :class="{ 'is-on': letter === '' }"
          @click="letter = ''"
        >
          全部
        </button>
        <button
          v-for="l in letters"
          :key="l"
          type="button"
          class="chip chip--outline"
          :class="{ 'is-on': letter === l }"
          @click="letter = l"
        >
          {{ l }}
        </button>
      </div>
      </aside>

      <div class="col-b">
      <div v-if="loading" class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取词汇…</p>
      </div>

      <div v-else-if="error" class="empty">
        <p class="empty__title">词汇表没能加载</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="load">重试</button>
      </div>

      <div v-else-if="!filtered.length" class="empty" data-reveal style="--i: 0">
        <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" />
        <p class="empty__title">{{ hasFilters ? '没有匹配的单词' : '这个词库还没有单词' }}</p>
        <p class="meta">{{ hasFilters ? '换个筛选或关键词试试。' : '先学一轮，词汇表就会有内容。' }}</p>
        <button
          v-if="hasFilters"
          class="btn btn--secondary"
          type="button"
          @click="resetVocabFilters()"
        >
          清空筛选
        </button>
      </div>

      <template v-else>

        <div class="vlist vlist--rows" data-reveal style="--i: 0">
          <div
            v-for="v in visibleItems"
            :key="v.eid"
            class="vlist__row"
            :class="{ 'is-on': expanded === v.eid }"
            role="button"
            tabindex="0"
            @click="openDetail(v.eid)"
            @keydown.enter.prevent="openDetail(v.eid)"
            @keydown.space.prevent="openDetail(v.eid)"
          >
            <span class="vlist__word">
              <b>{{ v.w }}</b>
              <span v-if="v.ph" class="vlist__ph">{{ v.ph }}</span>
            </span>
            <span class="vlist__meta">
              <span class="list__sub">{{ v.zh }}</span>
            </span>
            <!-- D-150：状态 chip 原先与释义一起塞在 .vlist__meta 内纵排，把该列顶到
                 52px、整行 69px。拆成独立列后行高降到 60px，释义列反而变宽。 -->
            <span class="chip" :class="BUCKET_CHIP[v.bucket]">{{ BUCKET_LABEL[v.bucket] }}</span>
            <button
              class="iconbtn vlist__fav"
              type="button"
              :aria-label="v.fav ? `取消收藏 ${v.w}` : `收藏 ${v.w}`"
              :aria-pressed="v.fav"
              :disabled="busy === v.eid"
              @click.stop="toggleFav(v)"
            >
              <UIcon :name="v.fav ? 'i-ph-star-fill' : 'i-ph-star'" />
            </button>
          </div>
        </div>

        <button
          v-if="hasMore"
          class="btn btn--secondary btn--block"
          type="button"
          @click="visibleLimit += PAGE_SIZE"
        >
          显示更多（剩余 {{ filtered.length - visibleLimit }} 词）
        </button>
        <p class="meta center">共 {{ filtered.length }} 词</p>
      </template>
      </div>

      <!-- D-167：横屏专用词汇概览区；竖屏与手机隐藏，不参与主列表滚动 -->
      <aside class="col-b--detail" aria-label="横屏词汇概览">
        <section class="card card--tint">
          <p class="section-title">词汇概览</p>
          <p class="card__title">{{ items.length }} 词</p>
          <p class="meta">已掌握 {{ masteredCount }} · {{ sourceName }}</p>
        </section>

        <section class="card">
          <p class="section-title">筛选提示</p>
          <p class="meta">按状态或首字母缩小范围；点击词条查看详情。</p>
        </section>
      </aside>
    </div>

    <!-- 词汇详情（D-111）：概览 → 例句与搭配 → 学习状态 → 操作 -->
    <SheetShell v-model:open="sheetOpen" :title="expandedItem ? expandedItem.w : '单词详情'">
      <div v-if="expandedItem" class="stack">
        <!-- D-157：把原来平铺的「一堆 p 标签」重做成四段式层次。
             词头卡（大字+音标+释义+孩子话）→ 例句卡（引用式）→ 状态 KPI 小卡 → 折叠的原始数据。 -->
        <section class="card word-detail__head">
          <div class="row row--between">
            <span class="stack stack--sm">
              <b class="stem__word">{{ expandedItem.w }}</b>
              <span v-if="expandedItem.ph" class="stem__ph">{{ expandedItem.ph }}</span>
            </span>
            <button
              class="chip chip--outline"
              type="button"
              :disabled="busy === expandedItem.eid"
              @click="toggleFav(expandedItem)"
            >
              {{ expandedItem.fav ? '取消收藏' : '收藏' }}
            </button>
          </div>
          <p class="stem__zh">{{ expandedItem.zh }}</p>
          <p v-if="expandedItem.kidZh" class="muted">{{ expandedItem.kidZh }}</p>
        </section>

        <section v-if="primaryExample || expandedItem.kidColl || expandedItem.kidScene" class="card word-detail__quote">
          <p class="section-title">例句与搭配</p>
          <template v-if="primaryExample">
            <p class="ex__en">{{ primaryExample.en }}</p>
            <p v-if="primaryExample.zh" class="muted">{{ primaryExample.zh }}</p>
          </template>
          <p v-if="expandedItem.kidColl" class="meta">常用搭配：{{ expandedItem.kidColl }}</p>
          <p v-if="expandedItem.kidScene" class="meta">什么时候用：{{ expandedItem.kidScene }}</p>
        </section>

        <!-- 状态改成两个 KPI 小卡：数值比一行「错 2 次 · 复习 5 次」更易读 -->
        <div class="stats word-detail__stats">
          <div class="card card--stat card--amber">
            <div class="stat__value">{{ expandedItem.wrongCount }}</div>
            <div class="stat__label">错误次数</div>
          </div>
          <div class="card card--stat card--sky">
            <div class="stat__value">{{ Number(expandedItem.card?.reps ?? 0) }}</div>
            <div class="stat__label">复习次数</div>
          </div>
        </div>

        <section class="stack stack--sm">
          <p class="meta">
            来源：{{ sourceName }} · {{ BUCKET_LABEL[expandedItem.bucket] }}
          </p>
          <p class="meta">
            最近复习：{{ fmtDate(expandedItem.card?.last_review) }} · 下次复习：
            {{ fmtDate(expandedItem.card?.due) }}
          </p>
          <details v-if="expandedItem.defEn?.length" class="details">
            <summary>英文释义</summary>
            <p v-for="(line, index) in expandedItem.defEn.slice(0, 2)" :key="index" class="muted">
              {{ line }}
            </p>
          </details>
          <details class="details">
            <summary>FSRS 技术字段</summary>
            <p class="meta">
              状态 {{ cardState(expandedItem.card) }} · 复习
              {{ Number(expandedItem.card?.reps ?? 0) }} 次 · 稳定度
              {{ Number(expandedItem.card?.stability ?? 0).toFixed(1) }}
            </p>
          </details>
        </section>
      </div>
    </SheetShell>
  </section>
</template>
