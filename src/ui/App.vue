<script setup lang="ts">
/**
 * 应用外壳（原型 jade-v3.html `.app > .rail + .app__body`）
 *
 * - 竖屏：底部 tabbar；横屏（≥900px 且 landscape）：左侧 88px 图标栏（spec 14 §6）
 * - 结构直接采用原型；样式来自 `src/ui/components.css`，本组件不写 scoped（spec 14 §8.2 第 9 条）
 *
 * 顶层页面（home/words/stats）：显示底部导航；学习会话/详情等沉浸页：隐藏底栏，走页面自己的顶栏
 */
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import AppTabbar from '@/ui/components/AppTabbar.vue'
import { useApp } from '@/ui/composables/useApp'
import { applyFontSize } from '@/ui/composables/useFontSize'
import { getLearningSettings } from '@/services/settings'
import { onAppUpdateReady } from '@/shell/pwa'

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

/** 学习四关内不弹更新提示，避免答题/录音被打断（D-083）。 */
const LEARNING_ROUTES = new Set(['quiz', 'card', 'read', 'spell'])
const isLearningRoute = computed(() => LEARNING_ROUTES.has(activeName.value))

const app = useApp()

const updateReady = ref(false)
const updating = ref(false)
let runUpdate: (() => Promise<void>) | null = null

const disposeUpdate = onAppUpdateReady((apply) => {
  runUpdate = apply
  updateReady.value = true
})

onUnmounted(disposeUpdate)

async function applyUpdateNow(): Promise<void> {
  if (!runUpdate || updating.value) return
  updating.value = true
  try {
    await runUpdate()
  } finally {
    updating.value = false
  }
}

function later(): void {
  updateReady.value = false
}

onMounted(async () => {
  await app.boot()
  const db = app.db.value
  if (!db) return
  const settings = await getLearningSettings(db)
  applyFontSize(settings.fontSize)
})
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
      <div v-if="updateReady && !isLearningRoute" class="lightbar">
        <div class="banner banner--warn">
          <span class="grow">有新版本可用，学完这一轮再切换也可以。</span>
          <button class="btn btn--secondary btn--sm" type="button" @click="later">稍后</button>
          <button
            class="btn btn--primary btn--sm"
            type="button"
            :disabled="updating"
            @click="applyUpdateNow"
          >
            {{ updating ? '更新中…' : '立即更新' }}
          </button>
        </div>
      </div>
      <RouterView v-slot="{ Component }">
        <component :is="Component" />
      </RouterView>
      <AppTabbar v-if="showTabbar" />
    </div>
  </div>
</template>
