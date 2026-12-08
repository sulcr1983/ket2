<script setup lang="ts">
/**
 * 底部导航（spec 12 §3.1：3 tab —— 首页 / 背单词 / 统计）
 * 图标：Phosphor（@iconify-json/ph，spec 14 §7）
 * 尺寸令牌：--tabbar-h（64px），触控 ≥56px（spec 14 §3）
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'

interface Tab {
  name: string
  label: string
  icon: string
  iconOn: string
}

const TABS: Tab[] = [
  { name: 'home', label: '首页', icon: 'i-ph-house', iconOn: 'i-ph-house-fill' },
  { name: 'words', label: '背单词', icon: 'i-ph-books', iconOn: 'i-ph-books-fill' },
  { name: 'stats', label: '统计', icon: 'i-ph-chart-bar', iconOn: 'i-ph-chart-bar-fill' },
]

/** 这些子页面归属「背单词」tab 高亮 */
const WORDS_SUBPAGES = new Set([
  'pack',
  'packs',
  'parts',
  'guide',
  'quiz',
  'card',
  'read',
  'spell',
  'result',
  'reward',
  'vocab',
  'wrongbook',
])

const route = useRoute()
const current = computed(() => {
  const name = String(route.name ?? '')
  return WORDS_SUBPAGES.has(name) ? 'words' : name
})
</script>

<template>
  <nav class="tabbar" aria-label="主导航">
    <RouterLink
      v-for="tab in TABS"
      :key="tab.name"
      :to="{ name: tab.name }"
      class="tabbar__item"
      :class="{ 'is-on': current === tab.name }"
      :aria-current="current === tab.name ? 'page' : undefined"
    >
      <UIcon :name="current === tab.name ? tab.iconOn : tab.icon" class="tabbar__icon" />
      <span class="tabbar__label">{{ tab.label }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.tabbar {
  position: sticky;
  bottom: 0;
  z-index: 20;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  height: var(--tabbar-h);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  background: var(--color-surface);
  border-top: 1px solid var(--color-line);
}

.tabbar__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 56px;
  font-size: var(--fs-meta);
  font-weight: var(--fw-semibold);
  color: var(--color-text-subtle);
  text-decoration: none;
  transition: color 160ms var(--ease-out);
}

.tabbar__item.is-on {
  color: var(--color-primary);
}

.tabbar__icon {
  font-size: var(--icon-md);
}

.tabbar__label {
  white-space: nowrap;
}
</style>
