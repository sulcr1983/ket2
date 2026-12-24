<script setup lang="ts">
/**
 * 通用轻量反馈宿主（底部居中，spec 14 §3.9「Toast」）。
 *
 * 不写 scoped 样式（spec 14 §8.2 第 9 条）；视觉与动效规则在 components.css 的 `.app-toast*`。
 * 只渲染 `useAppToast()` 队列；点一下可提前关掉；离开/归零由 base.css 的 reduced-motion 兜底。
 */
import { useAppToast, dismissAppToast } from '@/ui/composables/appToast'

const { toasts } = useAppToast()

const ICONS: Record<string, string> = {
  ok: 'i-ph-check-circle-fill',
  info: 'i-ph-info',
  warn: 'i-ph-warning-circle-fill',
  error: 'i-ph-warning-octagon-fill',
}
</script>

<template>
  <Teleport to="body">
    <div class="app-toast-host" role="status" aria-live="polite">
      <TransitionGroup name="app-toast">
        <button
          v-for="t in toasts"
          :key="t.id"
          type="button"
          class="app-toast"
          :class="`app-toast--${t.tone}`"
          @click="dismissAppToast(t.id)"
        >
          <span class="app-toast__icon"><UIcon :name="ICONS[t.tone]" /></span>
          <span class="app-toast__text">{{ t.text }}</span>
        </button>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
