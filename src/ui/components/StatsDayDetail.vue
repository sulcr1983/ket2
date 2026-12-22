<script setup lang="ts">
/**
 * 每日详情抽屉（D-209 / D-246）：统计页热力图与学习日历共用。
 * 时长只显示实测值；阅读与口语暂未计时，不估算。
 */
import { ref, watch } from 'vue'
import SheetShell from '@/ui/components/SheetShell.vue'
import { useApp } from '@/ui/composables/useApp'
import { userText } from '@/ui/composables/errorText'
import {
  getDayDetail,
  type CalendarModuleId,
  type DayDetail,
} from '@/services/calendar'

const props = defineProps<{
  open: boolean
  dayKey: string
  /** 词库筛选；不传 = 全部已安装词库（D-246）。 */
  packId?: string
}>()

const emit = defineEmits<{ (e: 'update:open', value: boolean): void }>()

const MODULE_NAMES: Record<CalendarModuleId, string> = {
  words: '背单词',
  exam: '真题',
  reading: '读课文',
  speaking: '口语',
}

const app = useApp()
const detail = ref<DayDetail>()
const loading = ref(false)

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

async function load(): Promise<void> {
  const db = app.db.value
  if (!db || !props.dayKey) return
  loading.value = true
  try {
    detail.value = await getDayDetail(db, {
      dayKey: props.dayKey,
      ...(props.packId ? { packId: props.packId } : {}),
    })
  } catch (e) {
    detail.value = undefined
    console.error(userText(e, '这一天的详情没能加载。'))
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.open, props.dayKey, props.packId],
  () => {
    if (props.open) void load()
  },
  { immediate: true },
)
</script>

<template>
  <SheetShell
    :open="open"
    :title="detail?.label ?? '当天详情'"
    @update:open="(value) => emit('update:open', value)"
  >
    <p class="card__title">{{ detail?.label ?? '当天详情' }}</p>
    <p v-if="loading" class="meta">正在汇总…</p>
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
    <p v-else class="meta">暂时没有这一天的记录。</p>
  </SheetShell>
</template>
