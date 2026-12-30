<script setup lang="ts">
/**
 * 底部导航（原型 jade-v3.html `.tabbar > .tab`）
 *
 * - 七项：首页 / 背单词 / 游戏 / 真题 / 读课文 / 口语 / 统计（D-337 在 D-179 六项基础上新增「游戏」）；
 *   「我的」在首页右上角与横屏 `.rail`
 * - 游戏独立成顶层 tab（D-337）：3D 连连看 / 小镇等游戏子页归属「游戏」高亮；
 *   听音连单词仍是背单词的学习工具，归属「背单词」
 * - 读课文（T-156）与口语（T-160）都已上线：可点；对话轮次与统一反馈是沉浸页，不显示底栏
 * - 图标 Phosphor（spec 14 §7）；结构/类名来自原型，样式来自 `src/ui/components.css`
 * - 本组件不写 scoped（spec 14 §8.2 第 9 条）
 */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { GAME_ROUTE_NAMES } from '@/services/game/registry'

interface Tab {
  name: string
  label: string
  icon: string
  iconOn: string
}

const TABS: Tab[] = [
  { name: 'home', label: '首页', icon: 'i-ph-house', iconOn: 'i-ph-house-fill' },
  { name: 'words', label: '背单词', icon: 'i-ph-books', iconOn: 'i-ph-books-fill' },
  { name: 'games', label: '游戏', icon: 'i-ph-game-controller', iconOn: 'i-ph-game-controller-fill' },
  { name: 'exam', label: '真题', icon: 'i-ph-exam', iconOn: 'i-ph-exam-fill' },
  {
    name: 'reading',
    label: '读课文',
    icon: 'i-ph-book-open',
    iconOn: 'i-ph-book-open-fill',
  },
  {
    name: 'speaking',
    label: '口语',
    icon: 'i-ph-microphone',
    iconOn: 'i-ph-microphone-fill',
  },
  { name: 'stats', label: '统计', icon: 'i-ph-chart-bar', iconOn: 'i-ph-chart-bar-fill' },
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

/** D-337 / Phase 3A（D-348）：这些子页面归属「游戏」tab 高亮——名取自唯一注册表 */
const GAMES_SUBPAGES = GAME_ROUTE_NAMES

/** 这些子页面归属「真题」tab 高亮 */
const EXAM_SUBPAGES = new Set(['examPack', 'examPractice', 'examMock', 'examReport'])

/** 这些子页面归属「读课文」tab 高亮（T-156） */
const READING_SUBPAGES = new Set(['readingPassage'])

/** 这些子页面归属「口语」tab 高亮（T-160） */
const SPEAKING_SUBPAGES = new Set(['speakingScene'])

const route = useRoute()
const router = useRouter()
const current = computed(() => {
  const name = String(route.name ?? '')
  if (WORDS_SUBPAGES.has(name)) return 'words'
  if (GAMES_SUBPAGES.has(name)) return 'games'
  if (EXAM_SUBPAGES.has(name)) return 'exam'
  if (READING_SUBPAGES.has(name)) return 'reading'
  if (SPEAKING_SUBPAGES.has(name)) return 'speaking'
  return name
})
</script>

<template>
  <nav class="tabbar tabbar--six" aria-label="底部主导航">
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
