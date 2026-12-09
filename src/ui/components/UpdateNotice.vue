<script setup lang="ts">
/**
 * 全站更新提示（D-103）：一个浮层承载检查/发现/更新/失败，
 * 不使用黄色警告横幅，也不把“立即更新/稍后”按钮丢给用户。
 */
import { computed } from 'vue'
import { useUpdateNotice } from '@/ui/composables/updateNotice'

const { notice } = useUpdateNotice()

const ICONS: Record<string, string> = {
  checking: 'i-ph-arrows-clockwise',
  latest: 'i-ph-check-circle-fill',
  found: 'i-ph-sparkle',
  updating: 'i-ph-arrows-clockwise',
  offline: 'i-ph-wifi-slash',
  error: 'i-ph-warning-circle-fill',
}

const icon = computed(() => (notice.value ? ICONS[notice.value.kind] : 'i-ph-info'))
const busy = computed(
  () => notice.value?.kind === 'checking' || notice.value?.kind === 'updating',
)
</script>

<template>
  <Teleport to="body">
    <Transition name="update-toast">
      <div
        v-if="notice"
        class="update-toast"
        :class="`update-toast--${notice.kind}`"
        role="status"
        aria-live="polite"
      >
        <span class="update-toast__icon" :class="{ 'is-busy': busy }">
          <UIcon :name="icon" />
        </span>
        <span class="update-toast__copy">
          <b>{{ notice.title }}</b>
          <span>{{ notice.text }}</span>
        </span>
      </div>
    </Transition>
  </Teleport>
</template>
