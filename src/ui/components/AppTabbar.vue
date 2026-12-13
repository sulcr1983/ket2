<script setup lang="ts">
/**
 * 底部导航（原型 jade-v3.html `.tabbar > .tab`）
 *
 * - 3 tab：首页 / 背单词 / 统计（spec 12 §3.1）
 * - 图标 Phosphor（spec 14 §7）；结构/类名来自原型，样式来自 `src/ui/components.css`
 * - 本组件不写 scoped（spec 14 §8.2 第 9 条）
 */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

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
  // 2026-12-11 修复：「我的」缺 tab 导致该页无任何全局导航、返回失效即死锁。
  { name: 'me', label: '我的', icon: 'i-ph-user', iconOn: 'i-ph-user-fill' },
]

/** 这些子页面归属「背单词」tab 高亮 */
const WORDS_SUBPAGES = new Set([
  'pack',
  'packs',
  'parts',
  'quiz',
  'card',
  'read',
  'spell',
  'result',
  'reward',
  'vocab',
  'wrongbook',
])

/** 归属「我的」tab 高亮 */
const ME_SUBPAGES = new Set(['xunfei'])

const route = useRoute()
const router = useRouter()
const current = computed(() => {
  const name = String(route.name ?? '')
  if (WORDS_SUBPAGES.has(name)) return 'words'
  if (ME_SUBPAGES.has(name)) return 'me'
  return name
})
</script>

<template>
  <nav class="tabbar" aria-label="主导航">
    <button
      v-for="tab in TABS"
      :key="tab.name"
      class="tab"
      :class="{ 'is-active': current === tab.name }"
      type="button"
      :aria-current="current === tab.name ? 'page' : undefined"
      @click="router.push({ name: tab.name })"
    >
      <UIcon :name="current === tab.name ? tab.iconOn : tab.icon" />
      {{ tab.label }}
      <span class="tab__dot" />
    </button>
  </nav>
</template>
