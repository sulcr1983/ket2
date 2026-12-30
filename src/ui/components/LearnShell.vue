<script setup lang="ts">
/**
 * 学习壳（原型 jade-v3.html `.learnbar / .learn-main / .learn-wrap / .learn-col / .learn-foot`）
 *
 * 结构**直接采用原型**，样式全部来自 `src/ui/components.css`（原型组件层），
 * 本组件不写 scoped 样式（spec 14 §8.2 第 9 条：禁止重写组件层已有的类）。
 *
 * 四关（识别/词卡/朗读/拼写）共用，避免各写一套头部与底栏。
 * 业务按钮统一用 `.btn`（D-117：UButton 不再承载业务按钮）；
 * 尺寸/圆角来自 `components.css`，不再依赖 Nuxt 主题变体。
 */
import { computed } from 'vue'
import SpeakerGlyph from '@/ui/components/SpeakerGlyph.vue'
import { useLearningSession } from '@/ui/composables/useLearningSession'

const props = withDefaults(
  defineProps<{
    /** 当前第几个词（1 起） */
    index: number
    total: number
    /** 关卡名（识别 / 词卡 / 朗读 / 拼写） */
    stage: string
    /** 是否显示跳过按钮 */
    canSkip?: boolean
    /** 主按钮文案；为空则不显示主按钮 */
    primaryLabel?: string
    /** 主按钮 loading / 禁用 */
    primaryBusy?: boolean
    primaryDisabled?: boolean
    /** 顶栏右侧额外操作（如切换题型） */
    rightIcon?: string
    rightLabel?: string
    /** 横屏右侧步骤提示栏（词卡 / 朗读等页内容重复时关闭） */
    showAside?: boolean
    /** 加载中：仅真正准备数据时显示「准备中」；空结果 / 异常不应显示 */
    loading?: boolean
  }>(),
  {
    canSkip: true,
    primaryLabel: '',
    primaryBusy: false,
    primaryDisabled: false,
    rightIcon: '',
    rightLabel: '',
    showAside: true,
    loading: false,
  },
)

const emit = defineEmits<{
  (e: 'exit'): void
  (e: 'skip'): void
  (e: 'primary'): void
  (e: 'right'): void
}>()

/** 进度百分比（原型用 --p 数据变量，不写死宽度） */
const pct = computed(() => {
  if (props.total <= 0) return 0
  return Math.min(100, Math.round((props.index / props.total) * 100))
})

const countText = computed(() => {
  if (props.loading) return '准备中'
  return props.total > 0 ? `第 ${props.index} / ${props.total} 词` : ''
})

/** 横屏 learn-rail 的本轮统计（原型 aside.learn-rail） */
const session = useLearningSession()
const isNewSession = computed(() => session.plan.value?.kind === 'new')

/** 手机窄屏状态栏：本轮统计与今日新词余量压进一行，不折行堆高（D-252） */
const compactStatus = computed(() =>
  isNewSession.value && session.plan.value
    ? `共 ${props.total} 词 · 已完成 ${session.completedCount.value} · 已跳过 ${session.skippedCount.value} · 今日新词 剩 ${session.remainingQuota.value ?? 0}/${session.wordPerDay.value ?? 0}`
    : `共 ${props.total} 词 · 已完成 ${session.completedCount.value} · 已跳过 ${session.skippedCount.value}`,
)
</script>

<template>
  <section class="screen">
    <header class="learnbar">
      <button
        class="iconbtn iconbtn--plain"
        type="button"
        aria-label="退出学习"
        @click="emit('exit')"
      >
        <UIcon name="i-ph-x" />
      </button>

      <div class="learnbar__mid">
        <span v-if="countText" class="learnbar__count">{{ countText }}</span>
        <div v-if="loading || total > 0" class="progress">
          <span class="progress__fill" :style="{ '--p': pct + '%' }" />
        </div>
      </div>

      <span class="chip chip--mint" title="当前关卡">{{ stage }}关</span>

      <button
        v-if="rightIcon"
        class="iconbtn iconbtn--plain"
        type="button"
        :aria-label="rightLabel || '切换'"
        @click="emit('right')"
      >
        <SpeakerGlyph v-if="rightIcon === 'i-ph-speaker-high'" />
        <UIcon v-else :name="rightIcon" />
      </button>
    </header>

    <div class="learn-main">
      <div class="learn-wrap">
        <!-- 横屏（≥1024 landscape）的「本轮信息栏」：本轮 / 已完成 / 已跳过 / 今日新词 竖排 4 项
             （spec 14 学习四关横屏骨架：进度信息栏 + 主区）。手机 / 竖屏隐藏，改由顶部一行 .learn-status 承担。 -->
        <aside v-if="total > 0" class="learn-rail" aria-label="本轮信息">
          <span class="card__title">本轮学习</span>
          <div class="stat stat--mint">
            <div class="stat__value">{{ total }}</div>
            <div class="stat__label">词</div>
          </div>
          <div class="stat stat--sky">
            <div class="stat__value">{{ session.completedCount.value }}</div>
            <div class="stat__label">已完成</div>
          </div>
          <div class="stat stat--amber">
            <div class="stat__value">{{ session.skippedCount.value }}</div>
            <div class="stat__label">已跳过</div>
          </div>
          <div v-if="isNewSession" class="stat stat--quota">
            <div class="stat__value">{{ session.remainingQuota.value ?? 0 }}/{{ session.wordPerDay.value ?? 0 }}</div>
            <div class="stat__label">今日新词</div>
          </div>
        </aside>

        <div class="learn-col">
          <p v-if="total > 0" class="meta learn-status" role="status">{{ compactStatus }}</p>
          <div class="learn-body">
            <slot />
          </div>
        </div>

        <!-- 旧的「按步完成 / 操作提示」横屏说明栏已移除：app 不做文档式说明堆砌（用户反馈）。
             showAside prop 仅为调用方兼容保留，不再渲染任何内容。 -->
      </div>
    </div>

    <footer class="learn-foot">
      <button
        v-if="canSkip"
        class="btn btn--ghost"
        type="button"
        aria-describedby="learn-skip-hint"
        @click="emit('skip')"
      >
        跳过
      </button>
      <!-- 跳过会写错题本，这条后果必须在按钮上可被读屏关联（T-065 自解释） -->
      <span v-if="canSkip" id="learn-skip-hint" class="sr-only">
        跳过会把这个词放进错题本，先不算答错；不影响本次进度。
      </span>
      <span class="learn-foot__spacer" aria-hidden="true"></span>
      <slot name="foot" />
      <button
        v-if="primaryLabel"
        class="btn btn--primary"
        :class="{ 'is-loading': primaryBusy }"
        type="button"
        :disabled="primaryDisabled || primaryBusy"
        @click="emit('primary')"
      >
        {{ primaryBusy ? '处理中…' : primaryLabel }}
      </button>
    </footer>
  </section>
</template>
