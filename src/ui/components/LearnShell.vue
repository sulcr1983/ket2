<script setup lang="ts">
/**
 * 学习壳（spec 12 §4.6：所有关卡共用一个学习壳）
 *
 * 结构对齐原型 .learnbar / .learn-main / .learn-foot：
 * - 顶栏：退出（不弹确认，自动保存）+ 第 N / M 词 + 进度条 + 关卡 chip + 右侧操作
 * - 中部：关卡内容
 * - 底栏：跳过 + 主操作
 *
 * 四关（识别/词卡/朗读/拼写）都用它，避免各写一套头部与底栏。
 */
import { computed } from 'vue'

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

const pct = computed(() => {
  if (props.total <= 0) return 0
  return Math.min(100, Math.round((props.index / props.total) * 100))
})

const countText = computed(() =>
  props.total > 0 ? `第 ${props.index} / ${props.total} 词` : '准备中',
)
</script>

<template>
  <div class="learn">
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
          <span class="progress__fill" :style="{ width: pct + '%' }" />
        </div>
      </div>

      <span class="chip chip--mint">{{ stage }}</span>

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
      <div class="learn-col">
        <slot />
      </div>
    </div>

    <footer class="learn-foot">
      <UButton
        v-if="canSkip"
        color="neutral"
        variant="ghost"
        size="lg"
        label="跳过"
        @click="emit('skip')"
      />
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
  </div>
</template>

<style scoped>
.learn {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  background: var(--color-bg);
}

/* 顶栏（原型 .learnbar） */
.learnbar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 60px;
  padding: var(--space-2) var(--page-pad);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-line);
}

.learnbar__mid {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.learnbar__count {
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  color: var(--color-text-muted);
}

.progress {
  height: var(--bar-h-thin);
  border-radius: var(--radius-pill);
  background: var(--color-surface-muted);
  overflow: hidden;
}

.progress__fill {
  display: block;
  height: 100%;
  border-radius: var(--radius-pill);
  background: var(--color-primary);
  transition: width var(--dur-mid) var(--ease-out);
}

.chip {
  display: inline-flex;
  align-items: center;
  padding: 3px var(--space-2);
  border-radius: var(--radius-pill);
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  white-space: nowrap;
}

.chip--mint {
  background: var(--color-accent-mint-container);
  color: var(--color-primary);
}

/* 内容区 */
.learn-main {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  padding: var(--space-4) var(--page-pad);
  overflow-y: auto;
}

.learn-col {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1;
  min-width: 0;
}

/* 底栏（原型 .learn-foot） */
.learn-foot {
  flex: 0 0 auto;
  display: flex;
  gap: var(--space-2);
  padding: var(--space-3) var(--page-pad) calc(var(--space-4) + env(safe-area-inset-bottom, 0px));
  background: var(--color-surface);
  border-top: 1px solid var(--color-line);
}
</style>
