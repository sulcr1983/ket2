<script setup lang="ts">
/**
 * 应用外壳（原型 jade-v3.html `.app > .rail + .app__body`）
 *
 * - 竖屏：底部 tabbar；横屏（≥900px 且 landscape）：左侧 88px 图标栏（spec 14 §6）
 * - 结构直接采用原型；样式来自 `src/ui/components.css`，本组件不写 scoped（spec 14 §8.2 第 9 条）
 *
 * 顶层页面（home/words/stats）：显示底部导航；学习会话/详情等沉浸页：隐藏底栏，走页面自己的顶栏
 */
import { computed } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import AppTabbar from '@/ui/components/AppTabbar.vue'

/** 显示底部导航的顶层页面 */
const TAB_ROUTES = new Set(['home', 'words', 'stats'])

const route = useRoute()
const router = useRouter()
const showTabbar = computed(() => TAB_ROUTES.has(String(route.name ?? '')))

/** 横屏左侧图标栏（原型 .rail）：首页 / 背单词 / 统计 + 我的 */
const RAIL_ITEMS = [
  { name: 'home', label: '首页', icon: 'i-ph-house' },
  { name: 'words', label: '背单词', icon: 'i-ph-books' },
  { name: 'stats', label: '统计', icon: 'i-ph-chart-bar' },
  { name: 'me', label: '我的', icon: 'i-ph-gear' },
]

const activeName = computed(() => String(route.name ?? ''))
</script>

<template>
  <div class="app">
    <nav class="rail" aria-label="主导航">
      <button
        v-for="item in RAIL_ITEMS"
        :key="item.name"
        class="rail__item"
        :class="{ 'is-on': activeName === item.name }"
        type="button"
        @click="router.push({ name: item.name })"
      >
        <UIcon :name="item.icon" />
        <span>{{ item.label }}</span>
      </button>
    </nav>

    <div class="app__body">
      <RouterView v-slot="{ Component }">
        <component :is="Component" />
      </RouterView>
      <AppTabbar v-if="showTabbar" />
    </div>
  </div>
</template>
