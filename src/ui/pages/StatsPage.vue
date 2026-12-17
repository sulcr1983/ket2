<script setup lang="ts">
/**
 * 统计页（BLUEPRINT §8.1 / docs/spec/09 / 契约 §9.0）
 *
 * 口径：
 * - 只算 reviews 的 new/review 首答；drill/browse 不计入。
 * - 当前词库范围；连续天数取 pet.dayStreak（全应用）。
 * - 四模块 Tab 全部开放（D-209）；另有学习日历（整月 + 每日详情）与宠物小屋入口。
 *
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import {
  getStatsDashboard,
  STATS_MODULES,
  type ModuleStats,
  type StatsDashboard,
  type StatsKpiKey,
  type StatsModuleId,
  type StatsRange,
  type StatsWordItem,
} from '@/services/stats'
import { getPetView, type PetView } from '@/services/pet/read'
import { applyPetUnlocks } from '@/services/pet/unlocks'
import { itemById } from '@/core/pet-unlocks'
import { useApp } from '@/ui/composables/useApp'
import { useVocabFilters, type VocabBucket } from '@/ui/composables/vocabFilters'
import SheetShell from '@/ui/components/SheetShell.vue'
import StatsCalendar from '@/ui/components/StatsCalendar.vue'
import PetHouse from '@/ui/components/PetHouse.vue'
import { userText } from '@/ui/composables/errorText'

type SheetMode = 'weak' | 'forget' | 'wrong' | 'spell'

const RANGES: Array<{ id: StatsRange; label: string }> = [
  { id: 'today', label: '今日' },
  { id: '7d', label: '近 7 天' },
  { id: '30d', label: '近 30 天' },
  { id: 'all', label: '全部' },
]

const MODULE_ICONS: Record<StatsModuleId, string> = {
  words: 'i-ph-books',
  exam: 'i-ph-exam',
  reading: 'i-ph-book-open',
  speaking: 'i-ph-microphone',
}

const KPI_META: Record<StatsKpiKey, { tone: string; icon: string }> = {
  new: { tone: 'sky', icon: 'i-ph-plus' },
  review: { tone: 'violet', icon: 'i-ph-arrows-clockwise' },
  accuracy: { tone: 'amber', icon: 'i-ph-target' },
  streak: { tone: 'tint', icon: 'i-ph-lightning-fill' },
  sessions: { tone: 'sky', icon: 'i-ph-check-square' },
  degrade: { tone: 'coral', icon: 'i-ph-warning' },
}

const router = useRouter()
const app = useApp()
const filters = useVocabFilters()

const loading = ref(true)
const error = ref('')
// D-211：整份仪表盘（四模块趋势/列表）只整体替换，shallowRef 避免深度代理数百个嵌套对象
const dashboard = shallowRef<StatsDashboard>()
const pet = shallowRef<PetView>()
const moduleId = ref<StatsModuleId>('words')
const range = ref<StatsRange>('7d')

const sheetOpen = ref(false)
const sheetMode = ref<SheetMode>('weak')
const petHouseOpen = ref(false)

const modules = computed<ModuleStats[]>(() => {
  if (dashboard.value) return dashboard.value.modules
  return STATS_MODULES.map((meta) => ({ id: meta.id, label: meta.label, available: true }))
})

const equippedItem = computed(() => itemById(pet.value?.state.equipped))

const activeModule = computed(() => modules.value.find((item) => item.id === moduleId.value))
const words = computed(() => modules.value.find((item) => item.id === 'words'))
const isWords = computed(() => moduleId.value === 'words')

const summary = computed(
  () =>
    words.value?.summary ?? {
      newLearned: 0,
      reviewed: 0,
      correct: 0,
      total: 0,
      accuracy: null,
    },
)

const today = computed(
  () =>
    words.value?.today ?? {
      dayKey: '',
      newLearned: 0,
      reviewed: 0,
      correct: 0,
      total: 0,
      accuracy: null,
    },
)

const heroMeta = computed(() => {
  if (!isWords.value) {
    return activeModule.value?.label ?? ''
  }
  if (!dashboard.value?.packId) return '还没有选词库 · 去词库商店选一个'
  const pack = dashboard.value.packName ?? app.packMeta.value?.name ?? '当前词库'
  // 范围由页内范围选择器承担，hero 不重复（D-214）
  return `当前词库：${pack}`
})

/** 真题 / 阅读 / 口语 Tab 的 KPI 卡（全部来自 `events` 的真实事实）。 */
const moduleKpis = computed(() =>
  (activeModule.value?.kpis ?? []).map((item) => {
    const meta = KPI_META[item.key]
    const value =
      item.unit === '%'
        ? accuracyText(item.value)
        : item.value === null
          ? '—'
          : `${item.value}${item.unit ? ` ${item.unit}` : ''}`
    return {
      key: item.key,
      label: item.label,
      value,
      tone: meta.tone,
      icon: meta.icon,
      hint: item.hint ?? dashboard.value?.rangeLabel ?? '',
    }
  }),
)

const moduleEmpty = computed(() =>
  (activeModule.value?.kpis ?? []).every((item) => item.value === null || item.value === 0),
)

const kpiCards = computed(() => {
  const label = dashboard.value?.rangeLabel ?? '近 7 天'
  const byKey = new Map((words.value?.kpis ?? []).map((item) => [item.key, item]))
  const valueOf = (key: StatsKpiKey): number | null => byKey.get(key)?.value ?? null
  return [
    {
      key: 'new',
      label: `${label}新学`,
      value: String(valueOf('new') ?? 0),
      tone: 'sky',
      icon: 'i-ph-plus',
      hint: byKey.get('new')?.hint ?? '所选范围',
    },
    {
      key: 'review',
      label: `${label}复习`,
      value: String(valueOf('review') ?? 0),
      tone: 'violet',
      icon: 'i-ph-arrows-clockwise',
      hint: byKey.get('review')?.hint ?? '所选范围',
    },
    {
      key: 'accuracy',
      label: '正确率',
      value: accuracyText(valueOf('accuracy')),
      tone: 'amber',
      icon: 'i-ph-target',
      hint: byKey.get('accuracy')?.hint ?? '所选范围',
    },
    {
      key: 'streak',
      label: '连续学习天数',
      value: `${valueOf('streak') ?? 0} 天`,
      tone: 'tint',
      icon: 'i-ph-lightning-fill',
      hint: byKey.get('streak')?.hint ?? '全应用',
    },
  ]
})

const masteryRows = computed(() => {
  const mastery = words.value?.mastery
  if (!mastery || mastery.total === 0) return []
  return [
    {
      label: '已掌握',
      count: mastery.mastered,
      pct: Math.round((mastery.mastered / mastery.total) * 100),
      bucket: 'mastered' as VocabBucket,
    },
    {
      label: '学习中',
      count: mastery.learning,
      pct: Math.round((mastery.learning / mastery.total) * 100),
      bucket: 'learning' as VocabBucket,
    },
    {
      label: '未掌握',
      count: mastery.newCount,
      pct: Math.round((mastery.newCount / mastery.total) * 100),
      bucket: 'new' as VocabBucket,
    },
  ]
})

const attentionCards = computed(() => {
  const value = words.value
  if (!value) return []
  return [
    {
      mode: 'weak' as SheetMode,
      label: '薄弱词',
      value: String(value.weakCount ?? 0),
      sub: '错误 ≥ 2 次，优先重练',
      tone: 'sky',
      icon: 'i-ph-warning-circle',
    },
    {
      mode: 'forget' as SheetMode,
      label: '易忘词',
      value: String(value.forgetfulCount ?? 0),
      sub: 'FSRS 遗忘 ≥ 2 次',
      tone: 'amber',
      icon: 'i-ph-brain',
    },
    {
      mode: 'wrong' as SheetMode,
      label: '错题',
      value: String(value.wrongCount ?? 0),
      sub: '错题本中的全部词',
      tone: 'violet',
      icon: 'i-ph-books',
    },
    {
      mode: 'spell' as SheetMode,
      label: '拼写错误',
      value: String(value.spellingErrorCount ?? 0),
      sub: '按所选范围统计次数',
      tone: 'coral',
      icon: 'i-ph-keyboard',
    },
  ]
})

const trend = computed(() => words.value?.trend ?? [])
const activity = computed(() => words.value?.activity ?? [])

const isDenseTrend = computed(() => range.value === '30d' || range.value === 'all')
const trendMax = computed(() =>
  Math.max(1, ...trend.value.map((point) => Math.max(point.newLearned, point.reviewed))),
)
const activityMax = computed(() =>
  Math.max(1, ...activity.value.map((point) => point.total)),
)

const trendLabel = computed(() => {
  const count = trend.value.length
  return `最近 ${count} 天学习趋势：深色为新学，浅色为复习`
})

const sheetTitle = computed(() => {
  const count =
    sheetMode.value === 'weak'
      ? (words.value?.weakCount ?? 0)
      : sheetMode.value === 'forget'
        ? (words.value?.forgetfulCount ?? 0)
        : sheetMode.value === 'wrong'
          ? (words.value?.wrongCount ?? 0)
          : (words.value?.spellingErrorCount ?? 0)
  const label = {
    weak: '薄弱词',
    forget: '易忘词',
    wrong: '错题',
    spell: '拼写错误',
  }[sheetMode.value]
  const unit = sheetMode.value === 'spell' ? ' 次' : ' 个'
  return `${label} · ${count}${unit}`
})

const sheetSub = computed(() => {
  if (sheetMode.value === 'weak') return '当前词库 · 错题中错误 ≥ 2 次的词，按错误次数排序'
  if (sheetMode.value === 'forget') return '当前词库 · FSRS 遗忘 ≥ 2 次的词，按遗忘次数排序'
  if (sheetMode.value === 'wrong') return '当前词库 · 错题本中的全部词，按最近错误时间排序'
  return `所选范围（${dashboard.value?.rangeLabel ?? '近 7 天'}）· 拼写提交错误次数`
})

const sheetItems = computed<StatsWordItem[]>(() => {
  if (sheetMode.value === 'weak') return words.value?.weakWords ?? []
  if (sheetMode.value === 'forget') return words.value?.forgetfulWords ?? []
  if (sheetMode.value === 'wrong') return words.value?.wrongWords ?? []
  return words.value?.spellingErrors ?? []
})

const generatedTime = computed(() => {
  if (!dashboard.value) return ''
  return new Date(dashboard.value.generatedAt).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  })
})

function accuracyText(value: number | null): string {
  return value === null ? '—' : `${Math.round(value * 100)}%`
}

function barHeight(value: number): string {
  if (value <= 0) return '0%'
  return `${Math.max(4, Math.round((value / trendMax.value) * 100))}%`
}

function heatLevel(total: number): number {
  if (total <= 0) return 0
  return Math.min(4, Math.ceil((total / activityMax.value) * 4))
}

function heatLabel(dayKey: string, total: number): string {
  return `${dayKey}，学习 ${total} 次`
}

function moduleIcon(id: StatsModuleId): string {
  return MODULE_ICONS[id]
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) throw new Error('数据库还没准备好')
    const [next, petView] = await Promise.all([
      getStatsDashboard(db, {
        range: range.value,
        packId: app.currentPackId.value,
        now: Date.now(),
      }),
      applyPetUnlocks(db).then(() => getPetView(db)),
    ])
    dashboard.value = next
    pet.value = petView
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

async function selectRange(id: StatsRange) {
  if (range.value === id) return
  range.value = id
  await load()
}

function selectModule(id: StatsModuleId) {
  moduleId.value = id
}

function openSheet(mode: SheetMode) {
  sheetMode.value = mode
  sheetOpen.value = true
}

function goWrongbook() {
  sheetOpen.value = false
  router.push({ name: 'wrongbook' })
}

function goVocab(bucket: VocabBucket) {
  sheetOpen.value = false
  filters.bucket.value = bucket
  router.push({ name: 'vocab' })
}

onMounted(load)
</script>

<template>
  <section class="screen">
    <div class="hero hero--img hero--stats">
      <div class="topbar">
        <div class="topbar__title">统计</div>
      </div>
      <div class="hero__body">
        <div class="hero__text">
          <p class="hero__meta">{{ heroMeta }}</p>
        </div>
      </div>
    </div>

    <div v-if="loading" class="content content--stats">
      <div class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 6" :key="i" class="skeleton" />
        <p class="meta">正在汇总…</p>
      </div>
    </div>

    <div v-else-if="error" class="content content--stats">
      <div class="empty" role="alert">
        <p class="empty__title">统计没能加载</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="load">重试</button>
      </div>
    </div>

    <!-- D-122：去掉自造类 stats-page（原只设 gap，覆盖了 .content--stats 的 16px 行间距） -->
    <div v-else class="content content--float content--stats">
      <div class="card card--float stats-control" data-reveal style="--i: 0">
        <div class="stats-modules" role="tablist" aria-label="学习模块">
          <button
            v-for="item in modules"
            :key="item.id"
            type="button"
            role="tab"
            class="stats-module"
            :class="{ 'is-on': moduleId === item.id, 'is-locked': !item.available }"
            :aria-selected="moduleId === item.id"
            @click="selectModule(item.id)"
          >
            <UIcon class="stats-module__icon" :name="moduleIcon(item.id)" />
            <span>{{ item.label }}</span>
            <UIcon v-if="!item.available" class="stats-module__lock" name="i-ph-lock-simple" />
          </button>
        </div>

        <div class="segmented segmented--full stats-range" role="group" aria-label="统计范围">
          <button
            v-for="item in RANGES"
            :key="item.id"
            type="button"
            :class="{ 'is-on': range === item.id }"
            :aria-pressed="range === item.id"
            @click="selectRange(item.id)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>

      <template v-if="isWords">
        <div v-if="!dashboard?.packId" class="empty card card--tint">
          <p class="empty__title">还没有选词库</p>
          <p class="meta">先去词库商店选一个词库，统计才有归属。</p>
          <button class="btn btn--primary" type="button" @click="router.push({ name: 'packs' })">
            去词库商店
          </button>
        </div>

        <template v-else>
          <div class="stats-main">
            <div class="stats-today">
              <span><b>{{ today.newLearned }}</b> 今日新学</span>
              <span><b>{{ today.reviewed }}</b> 今日复习</span>
              <span><b>{{ accuracyText(today.accuracy) }}</b> 今日正确率</span>
              <span class="stats-streak">
                <UIcon name="i-ph-lightning-fill" />
                连续 {{ dashboard?.dayStreak ?? 0 }} 天
              </span>
            </div>

            <div class="stats stats-kpis">
              <div v-for="card in kpiCards" :key="card.key" class="card" :class="['card--stat', `card--${card.tone}`]">
                <div class="stats-kpi__head">
                  <span class="stats-kpi__icon"><UIcon :name="card.icon" /></span>
                  <span class="stats-kpi__hint">{{ card.hint }}</span>
                </div>
                <div class="stat__value">{{ card.value }}</div>
                <div class="stat__label">{{ card.label }}</div>
              </div>
            </div>

            <div v-if="summary.total === 0" class="banner" role="status">
              <UIcon name="i-ph-info" />
              <span>这段时间还没有学习记录。学完一轮，统计就会长出来。</span>
              <button class="btn btn--ghost" type="button" @click="router.push({ name: 'words' })">
                去背单词
              </button>
            </div>

            <div class="stats-insights">
              <section class="card stats-trend-card">
              <div class="stats-card__head">
                <div>
                  <div class="card__title">学习趋势</div>
                  <p class="meta">今日新学 {{ today.newLearned }} · 复习 {{ today.reviewed }}</p>
                </div>
                <div class="stats-legend" aria-hidden="true">
                  <span><i class="stats-legend__dot stats-legend__dot--new" />新学</span>
                  <span><i class="stats-legend__dot stats-legend__dot--review" />复习</span>
                </div>
              </div>

              <div class="stats-trend" :class="{ 'is-dense': isDenseTrend }" role="img" :aria-label="trendLabel">
                <div
                  v-for="point in trend"
                  :key="point.dayKey"
                  class="stats-trend__group"
                  :title="`${point.label}：新学 ${point.newLearned}，复习 ${point.reviewed}`"
                >
                  <span class="stats-trend__bar" :style="{ '--h': barHeight(point.newLearned) }" />
                  <span
                    class="stats-trend__bar stats-trend__bar--review"
                    :style="{ '--h': barHeight(point.reviewed) }"
                  />
                </div>
              </div>

              <div class="stats-trend__labels" :class="{ 'is-dense': isDenseTrend }" aria-hidden="true">
                <span
                  v-for="(point, index) in trend"
                  :key="point.dayKey"
                >
                  {{
                    isDenseTrend && index % 5 !== 0 && index !== trend.length - 1
                      ? ''
                      : point.label
                  }}
                </span>
              </div>

              <div class="stats-card__foot">
                <span>{{ isDenseTrend ? '最近 30 天' : '最近 7 天' }}</span>
                <span>每日 0 点按本地时间重置</span>
              </div>
            </section>

            <section class="card stats-heat">
              <div class="stats-card__head">
                <div>
                  <div class="card__title">最近 30 天</div>
                  <p class="meta">
                    {{ activity.filter((point) => point.total > 0).length }} 天有学习
                  </p>
                </div>
                <div
                  class="stats-heat__legend"
                  role="img"
                  aria-label="图例：格子颜色越深，当天学习动作越多"
                >
                  <span>少</span>
                  <i data-level="1" /><i data-level="2" /><i data-level="3" /><i data-level="4" />
                  <span>多</span>
                </div>
              </div>
              <div class="stats-heat__grid" role="img" aria-label="最近 30 天学习活跃度">
                <span
                  v-for="point in activity"
                  :key="point.dayKey"
                  class="stats-heat__cell"
                  :data-level="heatLevel(point.total)"
                  :title="heatLabel(point.dayKey, point.total)"
                  :aria-label="heatLabel(point.dayKey, point.total)"
                />
              </div>
            </section>
          </div>
          </div>

          <div class="stats-side">
          <section v-if="words?.mastery" class="card card--tint stats-mastery">
            <div class="stats-card__head">
              <div>
                <div class="card__title">词汇掌握</div>
                <p class="meta">
                  当前词库 {{ words.mastery.total }} 词 · 按 FSRS 状态
                </p>
              </div>
              <b class="stats-mastery__rate">{{ accuracyText(words.mastery.masteryRate) }}</b>
            </div>

            <div class="stats-meters">
              <button
                v-for="row in masteryRows"
                :key="row.label"
                class="stats-meter"
                type="button"
                @click="goVocab(row.bucket)"
              >
                <span>{{ row.label }}</span>
                <span class="stats-meter__track">
                  <span class="stats-meter__fill" :style="{ '--p': `${row.pct}%` }" />
                </span>
                <b>{{ row.count }}</b>
              </button>
            </div>
            <p class="meta">点一行查看词汇表里的对应词；掌握 = FSRS 复习状态。</p>
          </section>

          <div class="stats-attention-block">
          <p class="section-title">需要关注 <span class="meta">点开看 Top 20</span></p>
          <div class="stats">
            <button
              v-for="card in attentionCards"
              :key="card.mode"
              type="button"
              class="card stats-attention"
              :class="`card--${card.tone}`"
              @click="openSheet(card.mode)"
            >
              <div class="stats-attention__head">
                <span class="stats-attention__icon"><UIcon :name="card.icon" /></span>
                <b class="stats-attention__value">{{ card.value }}</b>
              </div>
              <span class="stats-attention__label">{{ card.label }}</span>
              <span class="meta">{{ card.sub }}</span>
              <UIcon class="stats-attention__chevron" name="i-ph-caret-right" />
            </button>
          </div>
          </div>

          <StatsCalendar />

          <div class="stats-side-stack">
          <button
            class="card card--row"
            type="button"
            @click="goVocab('all')"
          >
            <span class="tileicon tileicon--sky"><UIcon name="i-ph-book-open-fill" /></span>
            <span class="grow">
              <span class="entry__name">词汇表</span>
              <span class="entry__sub">{{ words?.mastery?.total ?? 0 }} 词 · {{ words?.mastery?.mastered ?? 0 }} 已掌握</span>
            </span>
            <UIcon name="i-ph-caret-right" />
          </button>

          <section v-if="pet?.enabled" class="card card--row pet-card" aria-label="宠物状态">
            <div class="pet-house__stage">
              <img class="pet__img" src="/assets/generated/lumi-idle@2x.webp" alt="宠物 Lumi" width="64" height="64" loading="lazy" decoding="async" />
              <span
                v-if="equippedItem"
                class="pet-house__badge"
                :class="`pet-house__badge--${equippedItem.tone ?? 'mint'}`"
                :aria-label="`已装扮：${equippedItem.label}`"
              >
                <UIcon :name="equippedItem.icon" />
              </span>
            </div>
            <span class="grow">
              <span class="entry__name">Lumi 的状态</span>
              <span class="entry__sub">
                能量 {{ Math.round(pet.state.energy) }} · 星星 {{ pet.state.totalStars }} · 连签
                {{ pet.state.dayStreak }} 天
              </span>
              <div class="progress">
                <div class="progress__fill" :style="{ '--p': Math.round(pet.state.energy) + '%' }" />
              </div>
              <button class="btn btn--secondary btn--sm" type="button" @click="petHouseOpen = true">
                宠物小屋
              </button>
            </span>
          </section>

          <p class="meta stats-footnote">
            统计只算正常学习与复习，刷题和浏览不计入。薄弱词＝错题中错误≥2次；易忘词＝FSRS
            遗忘≥2次；拼写错误按所选范围统计。用时缺失不估算。统计截至 {{ generatedTime }}，数据仅存本机。
          </p>
          </div>
          </div>
        </template>
      </template>

      <div v-else class="stats-main">
        <div class="stats stats-kpis">
          <div
            v-for="card in moduleKpis"
            :key="card.key"
            class="card"
            :class="['card--stat', `card--${card.tone}`]"
          >
            <div class="stats-kpi__head">
              <span class="stats-kpi__icon"><UIcon :name="card.icon" /></span>
              <span class="stats-kpi__hint">{{ card.hint }}</span>
            </div>
            <div class="stat__value">{{ card.value }}</div>
            <div class="stat__label">{{ card.label }}</div>
          </div>
        </div>

        <div v-if="moduleEmpty" class="banner" role="status">
          <UIcon name="i-ph-info" />
          <span>这段时间还没有{{ activeModule?.label }}记录。去学一轮，统计就会长出来。</span>
        </div>

        <section v-if="moduleId === 'exam' && activeModule?.parts?.length" class="card">
          <div class="stats-card__head">
            <div>
              <div class="card__title">各题型得分</div>
              <p class="meta">所选范围内按题型累计</p>
            </div>
          </div>
          <div class="stats-meters">
            <div v-for="part in activeModule.parts" :key="part.partId" class="stats-meter">
              <span>{{ part.name }}</span>
              <span class="stats-meter__track">
                <span class="stats-meter__fill" :style="{ '--p': `${part.pct}%` }" />
              </span>
              <b>{{ part.score }}/{{ part.total }}</b>
            </div>
          </div>
          <p v-if="activeModule.weakPart" class="meta">
            最需要加强：{{ activeModule.weakPart.name }}（{{ activeModule.weakPart.pct }}%）。
          </p>
        </section>

        <StatsCalendar />
      </div>
    </div>

    <SheetShell v-model:open="sheetOpen" :title="sheetTitle">
      <!-- D-160：Sheet 可见标题统一用 .card__title（SheetShell 的 title 只作 aria-label） -->
      <p class="card__title">{{ sheetTitle }}</p>
      <p class="meta">{{ sheetSub }}</p>
      <div v-if="sheetItems.length" class="stats-sheet">
        <div v-for="item in sheetItems" :key="item.eid" class="stats-sheet__row">
          <span class="grow">
            <b class="entry__name">{{ item.w }}</b>
            <span class="entry__sub">{{ item.zh || '—' }}</span>
          </span>
          <span class="chip chip--mint">{{ item.count }} 次</span>
        </div>
      </div>
      <p v-else class="meta">暂时没有记录。</p>
      <div class="stats-sheet__actions">
        <button class="btn btn--primary" type="button" @click="goWrongbook">去错题本</button>
        <button class="btn btn--ghost" type="button" @click="goVocab('all')">去词汇表</button>
      </div>
    </SheetShell>

    <SheetShell v-model:open="petHouseOpen" title="宠物小屋">
      <p class="card__title">宠物小屋</p>
      <PetHouse @changed="load" />
    </SheetShell>
  </section>
</template>
