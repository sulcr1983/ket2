<script setup lang="ts">
/**
 * 学习日历（T-105 / D-209 / spec 09 §2.4）。
 *
 * 当月整月网格（周一为首列），可回看最近 12 个月；每天一格按当日学习动作数分 0–4 级；
 * 点某天打开每日详情（完成模块 / 单词 / 真题 / 口语 / 阅读 / 各模块实测时长）。
 * 样式全部来自 `src/ui/components.css`，本组件不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import SheetShell from '@/ui/components/SheetShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { userText } from '@/ui/composables/errorText'
import {
  getDayDetail,
  getMonthCalendar,
  type CalendarDay,
  type CalendarModuleId,
  type DayDetail,
  type MonthCalendar,
} from '@/services/calendar'

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']
const MODULE_NAMES: Record<CalendarModuleId, string> = {
  words: '背单词',
  exam: '真题',
  reading: '读课文',
  speaking: '口语',
}

const app = useApp()

const now = new Date()
const year = ref(now.getFullYear())
const month = ref(now.getMonth() + 1)
// D-211：月历与每日详情都只整体替换，shallowRef 避免对 42 天明细做深度响应式代理
const calendar = shallowRef<MonthCalendar>()
const loading = ref(true)
const error = ref('')
const detail = shallowRef<DayDetail>()
const detailOpen = ref(false)
const detailLoading = ref(false)

const todayKey = computed(() => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
})

const summary = computed(() => {
  if (!calendar.value) return '正在汇总…'
  if (calendar.value.activeDays === 0) return '这个月还没有学习记录'
  return `${calendar.value.activeDays} 天有学习 · 点一天看详情`
})

const detailTitle = computed(() => detail.value?.label ?? '当天详情')

async function load(): Promise<void> {
  const db = app.db.value
  if (!db) return
  loading.value = true
  error.value = ''
  try {
    calendar.value = await getMonthCalendar(db, {
      year: year.value,
      month: month.value,
      packId: app.currentPackId.value,
      now: Date.now(),
    })
  } catch (e) {
    error.value = userText(e, '日历没能加载，稍后再试。')
  } finally {
    loading.value = false
  }
}

function shift(delta: number): void {
  const date = new Date(year.value, month.value - 1 + delta, 1)
  year.value = date.getFullYear()
  month.value = date.getMonth() + 1
  void load()
}

async function openDay(dayKey: string): Promise<void> {
  const db = app.db.value
  if (!db) return
  detailOpen.value = true
  detailLoading.value = true
  try {
    detail.value = await getDayDetail(db, { dayKey, packId: app.currentPackId.value })
  } catch (e) {
    detail.value = undefined
    error.value = userText(e, '这一天的详情没能加载。')
  } finally {
    detailLoading.value = false
  }
}

function dayLabel(day: CalendarDay): string {
  const modules = day.modules.map((id) => MODULE_NAMES[id]).join('、')
  return `${day.day} 日，${day.actions > 0 ? `学习 ${day.actions} 次（${modules}）` : '没有学习'}${day.dayKey === todayKey.value ? '，今天' : ''}`
}

function moduleName(id: CalendarModuleId): string {
  return MODULE_NAMES[id]
}

function percent(value: number | null): string {
  return value === null ? '—' : `${Math.round(value * 100)}%`
}

function duration(ms: number | null): string {
  if (ms === null) return '未计时'
  const minutes = Math.floor(ms / 60_000)
  return minutes <= 0 ? '不到 1 分钟' : `${minutes} 分钟`
}

watch(
  () => app.currentPackId.value,
  () => {
    void load()
  },
)

onMounted(() => {
  void load()
})
</script>

<template>
  <section class="card card--cal stats-cal" :aria-busy="loading">
    <div class="stats-card__head">
      <div>
        <div class="card__title">学习日历</div>
        <p class="meta" role="status" aria-live="polite">{{ summary }}</p>
      </div>
      <div class="row">
        <button
          class="iconbtn"
          type="button"
          aria-label="上个月"
          :disabled="!calendar?.canPrev || loading"
          @click="shift(-1)"
        >
          <UIcon name="i-ph-caret-left" />
        </button>
        <span class="stats-cal__month">{{ calendar?.label ?? '—' }}</span>
        <button
          class="iconbtn"
          type="button"
          aria-label="下个月"
          :disabled="!calendar?.canNext || loading"
          @click="shift(1)"
        >
          <UIcon name="i-ph-caret-right" />
        </button>
      </div>
    </div>

    <div v-if="error" class="banner banner--error" role="alert">{{ error }}</div>

    <div class="stats-cal__scroll" :class="{ 'is-loading': loading && !!calendar }">
      <div class="stats-cal__weekdays" aria-hidden="true">
        <span v-for="weekday in WEEKDAYS" :key="weekday">{{ weekday }}</span>
      </div>
      <p
        v-if="loading && !calendar"
        class="meta stats-cal__loading"
        role="status"
        aria-live="polite"
      >
        正在加载学习日历…
      </p>
      <div
        v-if="calendar"
        class="stats-cal__grid"
        role="group"
        :aria-label="`${calendar.label}学习日历`"
      >
        <span
          v-for="blank in calendar.leading"
          :key="`blank-${blank}`"
          class="stats-cal__blank"
          aria-hidden="true"
        />
        <button
          v-for="day in calendar.days"
          :key="day.dayKey"
          type="button"
          class="stats-cal__cell"
          :class="{ 'is-today': day.dayKey === todayKey }"
          :data-level="day.level"
          :disabled="day.future"
          :aria-label="dayLabel(day)"
          @click="openDay(day.dayKey)"
        >
          {{ day.day }}
        </button>
      </div>
    </div>

    <div class="stats-cal__legend" role="img" aria-label="图例：格子颜色越深，当天学习动作越多">
      <span>少</span>
      <i data-level="1" /><i data-level="2" /><i data-level="3" /><i data-level="4" />
      <span>多</span>
    </div>
  </section>

  <SheetShell v-model:open="detailOpen" :title="detailTitle">
    <p class="card__title">{{ detailTitle }}</p>
    <p v-if="detailLoading" class="meta">正在汇总…</p>
    <template v-else-if="detail">
      <p class="meta">
        {{
          detail.modules.length
            ? `完成模块：${detail.modules.map(moduleName).join('、')}`
            : '这一天没有学习记录。'
        }}
      </p>
      <div v-if="detail.modules.length" class="stats-sheet">
        <div v-if="detail.modules.includes('words')" class="stats-sheet__row">
          <span class="grow">
            <b class="entry__name">背单词</b>
            <span class="entry__sub">
              新学 {{ detail.words.newLearned }} · 复习 {{ detail.words.reviewed }} · 正确率
              {{ percent(detail.words.accuracy) }}
            </span>
          </span>
          <span class="chip chip--mint">{{ duration(detail.durationMs.words) }}</span>
        </div>
        <div v-if="detail.modules.includes('exam')" class="stats-sheet__row">
          <span class="grow">
            <b class="entry__name">真题</b>
            <span class="entry__sub">
              {{ detail.quiz.sessions }} 套 · 得分 {{ detail.quiz.score }}/{{ detail.quiz.total }} · 正确率
              {{ percent(detail.quiz.accuracy) }}
            </span>
          </span>
          <span class="chip chip--mint">{{ duration(detail.durationMs.exam) }}</span>
        </div>
        <div v-if="detail.modules.includes('reading')" class="stats-sheet__row">
          <span class="grow">
            <b class="entry__name">读课文</b>
            <span class="entry__sub">读完 {{ detail.reading.completed }} 篇</span>
          </span>
          <span class="chip chip--mint">{{ duration(detail.durationMs.reading) }}</span>
        </div>
        <div v-if="detail.modules.includes('speaking')" class="stats-sheet__row">
          <span class="grow">
            <b class="entry__name">口语</b>
            <span class="entry__sub">
              完成 {{ detail.speaking.completed }} 次 · {{ detail.speaking.turns }} 轮 · 平均分
              {{ detail.speaking.avgScore === null ? '—' : Math.round(detail.speaking.avgScore) }}
            </span>
          </span>
          <span class="chip chip--mint">{{ duration(detail.durationMs.speaking) }}</span>
        </div>
      </div>
      <p class="meta">时长只显示实测值；阅读与口语暂未计时，不估算。</p>
    </template>
  </SheetShell>
</template>
