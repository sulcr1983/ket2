<script setup lang="ts">
/**
 * 页面顶栏（spec 12 §3.2 / spec 14 §3）
 * - 返回：左侧，教学页不显示多余入口
 * - 标题 / 副标题
 * - 右侧操作插槽
 */
import { useRouter } from 'vue-router'

withDefaults(
  defineProps<{
    title?: string
    subtitle?: string
    back?: boolean | string
  }>(),
  { title: '', subtitle: '', back: false },
)

const router = useRouter()

function goBack(target: boolean | string) {
  if (typeof target === 'string') router.push({ name: target })
  else if (window.history.length > 1) router.back()
  else router.push({ name: 'home' })
}
</script>

<template>
  <header class="appbar">
    <UButton
      v-if="back"
      class="appbar__back"
      color="neutral"
      variant="ghost"
      square
      aria-label="返回"
      icon="i-ph-caret-left"
      @click="goBack(back)"
    />
    <span v-else class="appbar__spacer" />

    <div class="appbar__mid">
      <span class="appbar__title">{{ title }}</span>
      <span v-if="subtitle" class="appbar__sub">{{ subtitle }}</span>
    </div>

    <div class="appbar__right">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.appbar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--topbar-h);
  padding: 0 var(--page-pad);
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-line);
}

.appbar__back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--icon-btn);
  height: var(--icon-btn);
  border: 0;
  border-radius: var(--radius-ctl);
  background: transparent;
  color: var(--color-text);
  font-size: var(--icon-md);
  cursor: pointer;
}

.appbar__back:hover {
  background: var(--color-surface-muted);
}

.appbar__spacer {
  width: var(--icon-btn);
  flex: 0 0 auto;
}

.appbar__mid {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  flex: 1;
}

.appbar__title {
  font-size: var(--fs-h3);
  font-weight: var(--fw-bold);
  color: var(--color-text);
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.appbar__sub {
  font-size: var(--fs-meta);
  color: var(--color-text-subtle);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.appbar__right {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  flex: 0 0 auto;
}
</style>
