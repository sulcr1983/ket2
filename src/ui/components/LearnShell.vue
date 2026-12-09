<script setup lang="ts">
/**
 * 学习壳（原型 jade-v3.html `.learnbar / .learn-main / .learn-wrap / .learn-col / .learn-foot`）
 *
 * 结构**直接采用原型**，样式全部来自 `src/ui/components.css`（原型组件层），
 * 本组件不写 scoped 样式（spec 14 §8.2 第 9 条：禁止重写组件层已有的类）。
 *
 * 四关（识别/词卡/朗读/拼写）共用，避免各写一套头部与底栏。
 * 按钮用 Nuxt UI 的 UButton（spec 14 §7「优先 Nuxt UI v4 组件」），
 * 尺寸/圆角由 vite.config.ts 的 ui 变体按原型对齐。
 */
import { computed } from 'vue'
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
  }>(),
  {
    canSkip: true,
    primaryLabel: '',
    primaryBusy: false,
    primaryDisabled: false,
    rightIcon: '',
    rightLabel: '',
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

const countText = computed(() =>
  props.total > 0 ? `第 ${props.index} / ${props.total} 词` : '准备中',
)

/** 横屏 learn-rail 的本轮统计（原型 aside.learn-rail） */
const session = useLearningSession()
</script>

<template>
  <section class="screen">
    <header class="learnbar">
      <UButton
        color="neutral"
        variant="ghost"
        square
        aria-label="退出学习"
        icon="i-ph-x"
        @click="emit('exit')"
      />

      <div class="learnbar__mid">
        <span class="learnbar__count">{{ countText }}</span>
        <div class="progress">
          <span class="progress__fill" :style="{ '--p': pct + '%' }" />
        </div>
      </div>

      <span class="chip chip--mint" title="当前关卡">{{ stage }}关</span>

      <UButton
        v-if="rightIcon"
        color="neutral"
        variant="ghost"
        square
        :aria-label="rightLabel || '切换'"
        :icon="rightIcon"
        @click="emit('right')"
      />
    </header>

    <div class="learn-main">
      <div class="learn-wrap">
        <aside class="learn-rail card">
          <span class="card__title">本轮</span>
          <div class="stat stat--mint">
            <div class="stat__value">{{ total }}</div>
            <div class="stat__label">个词</div>
          </div>
          <div class="stat stat--sky">
            <div class="stat__value">{{ session.completedCount.value }}</div>
            <div class="stat__label">已完成</div>
          </div>
          <div class="stat stat--amber">
            <div class="stat__value">{{ session.skippedCount.value }}</div>
            <div class="stat__label">已跳过</div>
          </div>
        </aside>
        <div class="learn-col">
          <slot />
        </div>
      </div>
    </div>

    <footer class="learn-foot">
      <UButton
        v-if="canSkip"
        color="neutral"
        variant="ghost"
        size="lg"
        label="跳过"
        aria-describedby="learn-skip-hint"
        @click="emit('skip')"
      />
      <!-- 跳过会写错题本，这条后果必须在按钮上可被读屏关联（T-065 自解释） -->
      <span id="learn-skip-hint" class="sr-only">
        跳过会把这个词放进错题本，稍后可以重刷；不影响本次进度。
      </span>
      <UButton
        v-if="primaryLabel"
        color="primary"
        variant="solid"
        size="lg"
        block
        :loading="primaryBusy"
        :disabled="primaryDisabled"
        :label="primaryLabel"
        @click="emit('primary')"
      />
    </footer>
  </section>
</template>
