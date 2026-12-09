<script setup lang="ts">
/**
 * 首页/快捷入口的统一卡片（D-104）：图标 + 标题 + 副文案 + 右箭头。
 * 页面只传语义，不再各自拼 `.card--tile` 和颜色类。
 */
withDefaults(
  defineProps<{
    icon: string
    title: string
    meta: string
    tone?: 'sky' | 'violet' | 'mint' | 'amber'
  }>(),
  { tone: 'mint' },
)

defineEmits<{ click: [] }>()
</script>

<template>
  <button
    class="quick-card"
    :class="`quick-card--${tone}`"
    type="button"
    @click="$emit('click')"
  >
    <span class="quick-card__icon"><UIcon :name="icon" /></span>
    <span class="quick-card__copy">
      <b>{{ title }}</b>
      <span>{{ meta }}</span>
    </span>
    <UIcon name="i-ph-caret-right" class="quick-card__go" />
  </button>
</template>
