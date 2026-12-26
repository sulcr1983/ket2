<script setup lang="ts">
/**
 * 统计页（D-246 / BLUEPRINT §8.1 / docs/spec/09 / 契约 §9.0.1）
 *
 * 口径：
 * - 默认全部已安装词包，可筛选单个词库；切库不丢历史（D-246）。
 * - 今日条独立于范围；范围 KPI 与趋势按范围分桶（今日按小时、7/30 天按天、全部按月）。
 * - 连续天数由真实学习日推导；Anki 式指标全部可追溯到 reviews/events/cards。
 * - 图表仅本页使用 chart.js@4（按需注册），热力网格仍用 CSS。
 *
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  STATS_MODULES,
  type DailyPoint,
  type ModuleStats,
  type StatsDashboard,
  type StatsKpiKey,
  type StatsModuleId,
  type StatsRange,
  type StatsRetentionBucket,
  type StatsWordItem,
} from '@/services/stats'
import { useApp } from '@/ui/composables/useApp'
import { loadStatsDashboard } from '@/services/stats-worker-client'
import { useVocabFilters, type VocabBucket } from '@/ui/composables/vocabFilters'
import SheetShell from '@/ui/components/SheetShell.vue'
import StatsCalendar from '@/ui/components/StatsCalendar.vue'
import StatsChart from '@/ui/components/StatsChart.vue'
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
const moduleId = ref<StatsModuleId>('words')
const range = ref<StatsRange>('7d')
/** 词库筛选；undefined = 全部已安装词库（D-246）。 */
const selectedPackId = ref<string | undefined>(undefined)

const sheetOpen = ref(false)
const sheetMode = ref<SheetMode>('weak')

const modules = computed<ModuleStats[]>(() => {
  if (dashboard.value) return dashboard.value.modules
  return STATS_MODULES.map((meta) => ({ id: meta.id, label: meta.label, available: true }))
})

const activeModule = computed(() => modules.value.find((item) => item.id === moduleId.value))
const words = computed(() => modules.value.find((item) => item.id === 'words'))
const isWords = computed(() => moduleId.value === 'words')
const analytics = computed(() => dashboard.value?.analytics)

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

const todayStudyTimeMs = computed(() => dashboard.value?.todayStudyTimeMs ?? null)
const studyTimeTotal = computed(() => analytics.value?.studyTime.total ?? null)

const heroMeta = computed(() => {
  if (!isWords.value) return activeModule.value?.label ?? ''
  if (!dashboard.value?.packOptions?.length) return '还没有选词库 · 去词库商店选一个'
  if (!dashboard.value.packId) return '当前范围：全部词库'
  const pack = dashboard.value.packName ?? '当前词库'
  return `当前范围：${pack}`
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

const trend = computed(() => words.value?.trend ?? [])
const activity = computed(() => words.value?.activity ?? [])

const rangeLabelText = computed(() => dashboard.value?.rangeLabel ?? '近 7 天')
const trendLabel = computed(() => {
  const prefix = range.value === 'today' ? '今日 24 小时' : range.value === 'all' ? '最近 12 个月' : `最近 ${trend.value.length} 天`
  return `${prefix}学习趋势：深色为新学，浅色为复习`
})
const rangeFootLabel = computed(() => {
  if (range.value === 'all') return '最近 12 个月按月'
  if (range.value === 'today') return '今日按小时'
  return '每日 0 点按本地时间重置'
})

const trendDatasets = computed(() => [
  { label: '新学', data: trend.value.map((point) => point.newLearned), color: 'primary', stack: 'total' },
  { label: '复习', data: trend.value.map((point) => point.reviewed), color: 'mint', stack: 'total' },
])

/** 图表文字摘要：不依赖颜色/悬浮也能读出量级（ui-ux 可访问性）。 */
const trendSummary = computed(() => {
  const totalNew = trend.value.reduce((sum, point) => sum + point.newLearned, 0)
  const totalReview = trend.value.reduce((sum, point) => sum + point.reviewed, 0)
  if (range.value === 'today') return `今日合计：新学 ${totalNew} · 复习 ${totalReview}`
  const count = Math.max(1, trend.value.length)
  const unit = range.value === 'all' ? '月均' : '日均'
  const avg = (value: number) => Number(value.toFixed(1)).toString()
  return `${unit}新学 ${avg(totalNew / count)} · 复习 ${avg(totalReview / count)}`
})

const activeDays = computed(() => {
  const points = activity.value
  const take = range.value === 'today' ? 1 : range.value === '7d' ? 7 : range.value === '30d' ? 30 : 365
  return points.slice(-take).filter((point) => point.active).length
})

const activeDaysHint = computed(() =>
  range.value === 'all' ? '最近 12 个月' : rangeLabelText.value,
)

const kpiCards = computed(() => {
  const label = rangeLabelText.value
  const byKey = new Map((words.value?.kpis ?? []).map((item) => [item.key, item]))
  const valueOf = (key: StatsKpiKey): number | null => byKey.get(key)?.value ?? null
  return [
    {
      key: 'new',
      label: `${label}新学`,
      value: String(valueOf('new') ?? 0),
      tone: 'sky',
      icon: 'i-ph-plus',
      hint: '',
    },
    {
      key: 'review',
      label: `${label}复习`,
      value: String(valueOf('review') ?? 0),
      tone: 'violet',
      icon: 'i-ph-arrows-clockwise',
      hint: '',
    },
    {
      key: 'accuracy',
      label: '正确率',
      value: accuracyText(valueOf('accuracy')),
      tone: 'amber',
      icon: 'i-ph-target',
      hint: label,
    },
    {
      key: 'active',
      label: '活跃天数',
      value: `${activeDays.value} 天`,
      tone: 'tint',
      icon: 'i-ph-calendar-blank',
      hint: activeDaysHint.value,
    },
  ]
})

const hasActivity = computed(() => activity.value.some((point) => point.active))
const activityMax = computed(() => Math.max(1, ...activity.value.map((point) => point.total)))
const activeDayCount12 = computed(() => activity.value.filter((point) => point.active).length)
const heatMeta = computed(() =>
  hasActivity.value
    ? `${activeDayCount12.value} 天有学习 · 单日最高 ${activityMax.value} 次`
    : '还没有学习记录',
)

const heatCells = computed<Array<DailyPoint | null>>(() => {
  const points = activity.value
  if (points.length === 0) return []
  const leading = (parseDayKey(points[0].dayKey).getDay() + 6) % 7
  return [...Array.from({ length: leading }, () => null), ...points]
})

const forecast = computed(
  () => analytics.value?.forecast ?? { days: [], overdue: 0, dailyLoad: 0 },
)
const forecastDayHasData = computed(() => forecast.value.days.some((day) => day.count > 0))
const forecastDatasets = computed(() => [
  { label: '待复习', data: forecast.value.days.map((day) => day.count), color: 'sky' },
])

const retentionRows = computed(() => analytics.value?.retention ?? [])

const answers = computed(() => analytics.value?.answers ?? [])
const answerHasData = computed(() => answers.value.some((row) => row.total > 0))
const answerDatasets = computed(() => [
  { label: '答错', data: answers.value.map((row) => row.again), color: 'coral', stack: 'total' },
  { label: '答对', data: answers.value.map((row) => row.good), color: 'mint', stack: 'total' },
])

const intervals = computed(() => analytics.value?.intervals ?? [])
const stability = computed(() => analytics.value?.stability ?? [])
const intervalDatasets = computed(() => [
  { label: '卡片数', data: intervals.value.map((bucket) => bucket.count), color: 'violet' },
])
const stabilityDatasets = computed(() => [
  { label: '卡片数', data: stability.value.map((bucket) => bucket.count), color: 'mint' },
])

const moduleTrend = computed(() => activeModule.value?.trend ?? [])
const moduleTrendHasData = computed(() => moduleTrend.value.some((point) => point.total > 0))
const moduleTrendDatasets = computed(() => [
  {
    label: activeModule.value?.label ?? '数量',
    data: moduleTrend.value.map((point) => point.total),
    color: 'sky',
  },
])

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
      label: '未学习',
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
      sub: '答错 ≥ 2 次',
      tone: 'sky',
      icon: 'i-ph-warning-circle',
    },
    {
      mode: 'forget' as SheetMode,
      label: '易忘词',
      value: String(value.forgetfulCount ?? 0),
      sub: '遗忘 ≥ 2 次',
      tone: 'amber',
      icon: 'i-ph-brain',
    },
    {
      mode: 'wrong' as SheetMode,
      label: '错题',
      value: String(value.wrongCount ?? 0),
      sub: '错题本中的词',
      tone: 'violet',
      icon: 'i-ph-books',
    },
    {
      mode: 'spell' as SheetMode,
      label: '拼写错误',
      value: String(value.spellingErrorCount ?? 0),
      sub: '按所选范围统计',
      tone: 'coral',
      icon: 'i-ph-keyboard',
    },
  ]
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
  if (sheetMode.value === 'weak') return '当前筛选范围 · 答错 ≥ 2 次的词，按错误次数排序'
  if (sheetMode.value === 'forget') return '当前筛选范围 · 遗忘 ≥ 2 次的词，按遗忘次数排序'
  if (sheetMode.value === 'wrong') return '当前筛选范围 · 错题本中的词，按最近错误时间排序'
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

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function parseDayKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function accuracyText(value: number | null): string {
  return value === null ? '—' : `${Math.round(value * 100)}%`
}

/** D-267 彩蛋：掌握率数字滚动（0 → 实际百分比），配合圆环 CSS 过渡 */
const masteryPct = ref(0)
const masteryText = computed(() => {
  const rate = words.value?.mastery?.masteryRate
  return rate == null ? '—' : `${masteryPct.value}%`
})
watch(
  () => words.value?.mastery?.masteryRate,
  (rate) => {
    const to = rate == null ? 0 : Math.round(rate * 100)
    const from = masteryPct.value
    const start = performance.now()
    const step = (t: number): void => {
      const p = Math.min(1, (t - start) / 900)
      masteryPct.value = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)))
      if (p < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  },
  { immediate: true },
)

function durationText(ms: number | null): string {
  if (ms === null) return '未计时'
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return '不到 1 分钟'
  if (minutes < 60) return `${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest > 0 ? `${hours} 小时 ${rest} 分` : `${hours} 小时`
}

function retentionText(bucket: StatsRetentionBucket): string {
  if (bucket.rate === null) return '—'
  return `${Math.round(bucket.rate * 100)}%（${bucket.passed}/${bucket.passed + bucket.failed}）`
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
    const next = await loadStatsDashboard(db, {
      range: range.value,
      ...(selectedPackId.value ? { packId: selectedPackId.value } : {}),
      now: Date.now(),
    })
    dashboard.value = next
    // 词库被卸载/无效时服务回退到全部词库，筛选器同步回一致状态。
    selectedPackId.value = next.packId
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

async function onPackChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  selectedPackId.value = value || undefined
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
    <div
      v-else
      class="content content--float content--stats"
      :class="{ 'content--stats--module': !isWords }"
    >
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

        <label class="stats-pack">
          <span class="meta">词库</span>
          <select
            class="stats-pack__select"
            :value="selectedPackId ?? ''"
            aria-label="词库筛选"
            @change="onPackChange"
          >
            <option value="">全部词库</option>
            <option
              v-for="pack in dashboard?.packOptions ?? []"
              :key="pack.packId"
              :value="pack.packId"
            >
              {{ pack.name }}
            </option>
          </select>
        </label>
      </div>

      <template v-if="isWords">
        <div v-if="!dashboard?.packOptions?.length" class="empty card card--tint">
          <p class="empty__title">还没有安装词库</p>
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
              <span><b>{{ durationText(todayStudyTimeMs) }}</b> 今日用时</span>
              <span class="stats-streak">
                <UIcon name="i-ph-lightning-fill" />
                连续 {{ dashboard?.dayStreak ?? 0 }} 天
              </span>
            </div>

            <div class="stats stats-kpis">
              <div v-for="card in kpiCards" :key="card.key" class="card" :class="['card--stat', `card--${card.tone}`]">
                <div class="stats-kpi__head">
                  <span class="stats-kpi__icon"><UIcon :name="card.icon" /></span>
                  <span v-if="card.hint" class="stats-kpi__hint">{{ card.hint }}</span>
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
                    <p class="meta">{{ rangeLabelText }} · 新学与复习</p>
                  </div>
                </div>

                <StatsChart
                  v-if="summary.total > 0"
                  :labels="trend.map((point) => point.label)"
                  :datasets="trendDatasets"
                  stacked
                  legend
                  :height="176"
                  :chart-label="trendLabel"
                />
                <p v-else class="meta">这段时间还没有学习记录。</p>
                <p v-if="summary.total > 0" class="meta">{{ trendSummary }}</p>

                <div class="stats-card__foot">
                  <span>{{ rangeFootLabel }}</span>
                  <span>本范围实测用时 {{ durationText(studyTimeTotal) }}</span>
                </div>
              </section>

              <section class="card stats-heat">
                <div class="stats-card__head">
                  <div>
                    <div class="card__title">最近 12 个月</div>
                    <p class="meta">{{ heatMeta }}</p>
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
                <div v-if="hasActivity" class="stats-heat__scroll">
                  <div
                    class="stats-heat__grid stats-heat__grid--year"
                    role="img"
                    aria-label="最近 12 个月学习活跃度"
                  >
                    <template
                      v-for="(cell, index) in heatCells"
                      :key="cell?.dayKey ?? `blank-${index}`"
                    >
                      <span v-if="!cell" class="stats-heat__blank" aria-hidden="true" />
                      <span
                        v-else
                        class="stats-heat__cell"
                        :data-level="heatLevel(cell.total)"
                        :title="heatLabel(cell.dayKey, cell.total)"
                        :aria-label="heatLabel(cell.dayKey, cell.total)"
                      />
                    </template>
                  </div>
                </div>
                <p v-else class="meta">完成一轮学习后这里会出现热力图。</p>
              </section>

              <div class="stats-more">
              <section class="card stats-forecast">
                <div class="stats-card__head">
                  <div>
                    <div class="card__title">未来 14 天待复习</div>
                    <p class="meta">
                      按到期日分桶 · 已逾期 {{ forecast.overdue }} 张 · 日均
                      {{ forecast.dailyLoad }} 张
                    </p>
                  </div>
                </div>
                <StatsChart
                  v-if="forecastDayHasData"
                  :labels="forecast.days.map((day) => day.label)"
                  :datasets="forecastDatasets"
                  :height="140"
                  :chart-label="`未来 14 天待复习预测，已逾期 ${forecast.overdue} 张，日均 ${forecast.dailyLoad} 张`"
                />
                <p v-else-if="forecast.overdue > 0" class="meta">
                  未来 14 天没有新到期的卡片；当前已逾期 {{ forecast.overdue }} 张，建议先完成复习。
                </p>
                <p v-else class="meta">还没有可预测的复习卡。</p>
              </section>

              <section class="card stats-retention">
                <div class="stats-card__head">
                  <div>
                    <div class="card__title">复习留存率</div>
                    <p class="meta">同一天只算第一次作答；熟练 = 复习间隔 ≥ 21 天</p>
                  </div>
                </div>
                <div class="stats-retention__table" role="table" aria-label="复习留存率">
                  <div class="stats-retention__row stats-retention__row--head" role="row">
                    <span role="columnheader">窗口</span>
                    <span role="columnheader">短期</span>
                    <span role="columnheader">熟练</span>
                  </div>
                  <div
                    v-for="row in retentionRows"
                    :key="row.window"
                    class="stats-retention__row"
                    role="row"
                  >
                    <span role="cell">{{ row.label }}</span>
                    <span role="cell">{{ retentionText(row.young) }}</span>
                    <span role="cell">{{ retentionText(row.mature) }}</span>
                  </div>
                </div>
              </section>

              <section class="card stats-answers">
                <div class="stats-card__head">
                  <div>
                    <div class="card__title">答题结果</div>
                    <p class="meta">答错 / 答对 × 新学 / 复习 / 熟练</p>
                  </div>
                </div>
                <StatsChart
                  v-if="answerHasData"
                  :labels="answers.map((row) => row.label)"
                  :datasets="answerDatasets"
                  stacked
                  legend
                  :height="150"
                  chart-label="答题结果"
                />
                <p v-else class="meta">这段时间还没有答题记录。</p>
              </section>

              <div class="stats-chart-grid">
                <section class="card">
                  <div class="stats-card__head">
                    <div>
                      <div class="card__title">复习间隔分布</div>
                      <p class="meta">距离下次复习的天数</p>
                    </div>
                  </div>
                  <StatsChart
                    v-if="intervals.length"
                    :labels="intervals.map((bucket) => bucket.label)"
                    :datasets="intervalDatasets"
                    :height="130"
                    chart-label="复习间隔分布"
                  />
                  <p v-else class="meta">暂无卡片间隔数据。</p>
                </section>
                <section class="card">
                  <div class="stats-card__head">
                    <div>
                      <div class="card__title">记忆稳定性</div>
                      <p class="meta">数值越高，记得越久</p>
                    </div>
                  </div>
                  <StatsChart
                    v-if="stability.length"
                    :labels="stability.map((bucket) => bucket.label)"
                    :datasets="stabilityDatasets"
                    :height="130"
                    chart-label="记忆稳定性"
                  />
                  <p v-else class="meta">暂无记忆稳定性数据。</p>
                </section>
              </div>
              </div>
            </div>
          </div>

          <div class="stats-side">
            <section v-if="words?.mastery" class="card card--tint stats-mastery">
              <div class="stats-card__head">
                <div>
                  <div class="card__title">词汇掌握</div>
                  <p class="meta">{{ words.mastery.total }} 词 · 按学习状态</p>
                </div>
                <div class="stats-mastery__head">
                  <span class="meta">掌握率</span>
                  <div class="mastery-ring" :style="{ '--p': String(masteryPct) }">
                    <svg viewBox="0 0 44 44" aria-hidden="true">
                      <circle class="mastery-ring__bg" cx="22" cy="22" r="18" />
                      <circle class="mastery-ring__fg" cx="22" cy="22" r="18" />
                    </svg>
                    <b class="stats-mastery__rate">{{ masteryText }}</b>
                  </div>
                </div>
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
              <p class="meta">点一行查看对应词；已掌握 = 能稳定回忆的词。</p>
            </section>

            <div class="stats-attention-block">
              <p class="section-title">需要关注 <span class="meta">点开看详情</span></p>
              <div class="stats">
                <button
                  v-for="card in attentionCards"
                  :key="card.mode"
                  type="button"
                  class="card stats-attention"
                  :class="`card--${card.tone}`"
                  :title="card.sub"
                  :aria-label="`${card.label}：${card.sub}`"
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

            <StatsCalendar :pack-id="selectedPackId" />

            <div class="stats-side-stack">
              <p class="meta stats-footnote">
                统计只算正常学习与复习，刷题和浏览不计入。薄弱词＝答错≥2次；易忘词＝遗忘≥2次；拼写错误按所选范围统计。用时缺失不估算。统计截至 {{ generatedTime }}，数据仅存本机。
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

        <section v-if="moduleTrendHasData" class="card">
          <div class="stats-card__head">
            <div>
              <div class="card__title">{{ activeModule?.label }}趋势</div>
              <p class="meta">{{ rangeLabelText }}</p>
            </div>
          </div>
          <StatsChart
            :labels="moduleTrend.map((point) => point.label)"
            :datasets="moduleTrendDatasets"
            :height="150"
            :chart-label="`${activeModule?.label}趋势`"
          />
        </section>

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

        <StatsCalendar :pack-id="selectedPackId" />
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

  </section>
</template>
