<script setup lang="ts">
/**
 * 学习日历（T-105 / D-209 / spec 09 §2.4）。
 *
 * 当月整月网格（周一为首列），可回看最近 12 个月；每天一格按当日学习动作数分 0–4 级；
 * 点某天打开每日详情（完成模块 / 单词 / 真题 / 口语 / 阅读 / 各模块实测时长）。
 * 样式全部来自 `src/ui/components.css`，本组件不写 scoped（spec 14 §8.2 第 9 条）。
 */
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import StatsDayDetail from '@/ui/components/StatsDayDetail.vue'
import { useApp } from '@/ui/composables/useApp'
import { userText } from '@/ui/composables/errorText'
import {
  getMonthCalendar,
  type CalendarDay,
  type CalendarModuleId,
  type MonthCalendar,
} from '@/services/calendar'

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']
const MODULE_NAMES: Record<CalendarModuleId, string> = {
  words: '背单词',
  exam: '真题',
  reading: '读课文',
  speaking: '口语',
}

const props = defineProps<{
  /** 词库筛选；不传 = 全部已安装词库（D-246）。 */
  packId?: string
}>()

const app = useApp()

const now = new Date()
const year = ref(now.getFullYear())
const month = ref(now.getMonth() + 1)
// D-211：月历与每日详情都只整体替换，shallowRef 避免对 42 天明细做深度响应式代理
const calendar = shallowRef<MonthCalendar>()
const loading = ref(true)
const error = ref('')
const detailOpen = ref(false)
const selectedDayKey = ref('')

const todayKey = computed(() => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
})

const summary = computed(() => {
  if (!calendar.value) return '正在汇总…'
  if (calendar.value.activeDays === 0) return '这个月还没有学习记录'
  return `${calendar.value.activeDays} 天有学习 · 点一天看详情`
})

async function load(): Promise<void> {
  const db = app.db.value
  if (!db) return
  loading.value = true
  error.value = ''
  try {
    calendar.value = await getMonthCalendar(db, {
      year: year.value,
      month: month.value,
      ...(props.packId ? { packId: props.packId } : {}),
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

function openDay(dayKey: string): void {
  selectedDayKey.value = dayKey
  detailOpen.value = true
}

function dayLabel(day: CalendarDay): string {
  const modules = day.modules.map((id) => MODULE_NAMES[id]).join('、')
  return `${day.day} 日，${day.actions > 0 ? `学习 ${day.actions} 次（${modules}）` : '没有学习'}${day.dayKey === todayKey.value ? '，今天' : ''}`
}

watch(
  () => props.packId,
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

  <StatsDayDetail
    :open="detailOpen"
    :day-key="selectedDayKey"
    :pack-id="props.packId"
    @update:open="(value) => (detailOpen = value)"
  />
</template>
