<script setup lang="ts">
/**
 * 四态容器（spec 12 §4 开头：每页都需要 加载 / 空 / 错误 / 离线）
 * 依据 spec 14 §3 状态块规范：
 * - 状态块占满内容区并垂直居中（不要贴顶留大片空白）
 * - 空态/错误态必须有插画 + 标题 + 说明 + 下一步动作
 * - 错误态额外给错误详情，便于排查
 */

withDefaults(
  defineProps<{
    state?: 'ready' | 'loading' | 'empty' | 'error'
    /** 空态标题与说明 */
    emptyTitle?: string
    emptyText?: string
    emptyAction?: string
    /** 错误态 */
    errorTitle?: string
    errorText?: string
    errorDetail?: string
    retryText?: string
    loadingText?: string
  }>(),
  {
    state: 'ready',
    emptyTitle: '这里还没有内容',
    emptyText: '装一个词库就可以开始。',
    emptyAction: '去词库商店',
    errorTitle: '本地数据暂时读不出来',
    errorText: '手滑了或者存储被占用，重试一次通常就好。已下载的内容不会丢。',
    errorDetail: '',
    retryText: '重试',
    loadingText: '正在读取本地内容…',
  },
)

const emit = defineEmits<{
  (e: 'retry'): void
  (e: 'empty-action'): void
}>()
</script>

<template>
  <!-- 正常内容 -->
  <div v-if="state === 'ready'" class="state-ready">
    <slot />
  </div>

  <!-- 加载 -->
  <div v-else-if="state === 'loading'" class="state-view" role="status" aria-live="polite">
    <div class="skeleton" style="width: 60%" />
    <div class="skeleton" />
    <div class="skeleton" style="width: 80%" />
    <div class="skeleton" style="height: 64px" />
    <p class="state-meta">{{ loadingText }}</p>
  </div>

  <!-- 空 -->
  <div v-else-if="state === 'empty'" class="state-view state-view--center">
    <div class="state-empty">
      <img class="state-art" src="@/../assets/generated/emptyshelf-96@2x.webp" alt="" />
      <p class="state-title">{{ emptyTitle }}</p>
      <p class="state-meta">{{ emptyText }}</p>
      <UButton color="primary" variant="solid" :label="emptyAction" @click="emit('empty-action')" />
    </div>
  </div>

  <!-- 错误 -->
  <div v-else class="state-view state-view--center">
    <div class="state-empty">
      <img class="state-art" src="@/../assets/generated/emptyshelf-96@2x.webp" alt="" />
      <p class="state-title">{{ errorTitle }}</p>
      <p class="state-meta">{{ errorText }}</p>
      <UButton color="primary" variant="solid" :label="retryText" @click="emit('retry')" />
      <div v-if="errorDetail" class="state-detail">
        <UIcon name="i-ph-warning-circle-fill" />
        <span>错误信息：{{ errorDetail }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.state-ready {
  display: contents;
}

.state-view {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1 1 auto;
  padding: var(--space-4) var(--page-pad) var(--space-6);
}

/* 空/错误：占满并垂直居中，避免"贴顶 + 下方大片空白" */
.state-view--center {
  justify-content: center;
  align-items: center;
  text-align: center;
}

.state-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  max-width: 360px;
}

.state-art {
  width: var(--ill-empty);
  height: var(--ill-empty);
  object-fit: contain;
}

.state-title {
  margin: 0;
  font-size: var(--fs-strong);
  font-weight: var(--fw-bold);
  color: var(--color-text);
}

.state-meta {
  margin: 0;
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
  line-height: 1.5;
}

.state-btn {
  margin-top: var(--space-2);
  min-height: var(--tap-min);
  padding: 0 var(--space-5);
  border: 0;
  border-radius: var(--radius-pill);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-size: var(--fs-body);
  font-weight: var(--fw-bold);
  cursor: pointer;
}

.state-detail {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-3);
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-row);
  background: var(--color-state-danger-container);
  color: var(--color-state-danger-on-container);
  font-size: var(--fs-meta);
  text-align: left;
}

.skeleton {
  height: 16px;
  border-radius: var(--radius-ctl);
  background: var(--color-surface-muted);
  animation: skeleton-pulse 1.6s var(--ease-out) infinite;
}

@keyframes skeleton-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}
</style>
