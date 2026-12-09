<script setup lang="ts">
/**
 * 应用外壳（原型 jade-v3.html `.app > .rail + .app__body`）
 *
 * - 竖屏：底部 tabbar；横屏（≥900px 且 landscape）：左侧 88px 图标栏（spec 14 §6）
 * - 结构直接采用原型；样式来自 `src/ui/components.css`，本组件不写 scoped（spec 14 §8.2 第 9 条）
 *
 * 顶层页面（home/words/stats）：显示底部导航；学习会话/详情等沉浸页：隐藏底栏，走页面自己的顶栏
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import AppTabbar from '@/ui/components/AppTabbar.vue'
import { useApp } from '@/ui/composables/useApp'
import { applyFontSize } from '@/ui/composables/useFontSize'
import { installScrollRestoration } from '@/ui/composables/useBackNav'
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

/**
 * 离线细条（spec 14 §3.10）：只在断网时显示一句说明，不做弹窗、不阻断已装内容。
 * 用 navigator.onLine + online/offline 事件，与平台层 isOffline 口径一致。
 */
const offline = ref(false)

function syncOnlineState(): void {
  offline.value = typeof navigator !== 'undefined' && navigator.onLine === false
}

/** 自动应用更新只在顶层 tab 与页面可见时进行（D-083：安全时机切换） */
const AUTO_APPLY_ROUTES = new Set(['home', 'words', 'stats'])
const AUTO_APPLY_SECONDS = 15

const app = useApp()

const updateReady = ref(false)
const updating = ref(false)
const autoApplySuppressed = ref(false)
const autoCountdown = ref(0)
let runUpdate: (() => Promise<void>) | null = null
let autoApplyTimer: number | undefined

const disposeUpdate = onAppUpdateReady((apply) => {
  runUpdate = apply
  updateReady.value = true
  autoApplySuppressed.value = false
  scheduleAutoApply()
})

/** 返回时恢复 `.content` 滚动位置（T-065）；学习四关不参与，见 useBackNav 白名单 */
const disposeScrollRestoration = installScrollRestoration(router)

onUnmounted(() => {
  disposeUpdate()
  disposeScrollRestoration()
  window.clearInterval(autoApplyTimer)
  document.removeEventListener('visibilitychange', scheduleAutoApply)
  window.removeEventListener('online', syncOnlineState)
  window.removeEventListener('offline', syncOnlineState)
})

/**
 * 顶层 tab + 页面可见 + 用户未点「稍后」时，倒计时后自动切换。
 * 学习四关、内容包/设置等页面只显示提示，避免打断操作。
 */
function scheduleAutoApply(): void {
  window.clearInterval(autoApplyTimer)
  autoApplyTimer = undefined
  autoCountdown.value = 0
  if (!updateReady.value || autoApplySuppressed.value) return
  if (!AUTO_APPLY_ROUTES.has(activeName.value)) return
  if (document.visibilityState !== 'visible') return

  autoCountdown.value = AUTO_APPLY_SECONDS
  autoApplyTimer = window.setInterval(() => {
    autoCountdown.value -= 1
    if (autoCountdown.value <= 0) {
      window.clearInterval(autoApplyTimer)
      autoApplyTimer = undefined
      void applyUpdateNow()
    }
  }, 1000)
}

watch(() => [updateReady.value, activeName.value], scheduleAutoApply)

async function applyUpdateNow(): Promise<void> {
  if (!runUpdate || updating.value) return
  updating.value = true
  window.clearInterval(autoApplyTimer)
  try {
    await runUpdate()
  } finally {
    updating.value = false
  }
}

function later(): void {
  updateReady.value = false
  autoApplySuppressed.value = true
  window.clearInterval(autoApplyTimer)
  autoCountdown.value = 0
}

onMounted(async () => {
  document.addEventListener('visibilitychange', scheduleAutoApply)
  syncOnlineState()
  window.addEventListener('online', syncOnlineState)
  window.addEventListener('offline', syncOnlineState)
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
      <div class="offline-bar" :class="{ 'is-on': offline }" role="status" aria-live="polite">
        <UIcon name="i-ph-wifi-slash" />
        <span>现在离线，已下载的内容可以继续学。</span>
      </div>
      <div v-if="updateReady && !isLearningRoute" class="lightbar">
        <div class="banner banner--warn">
          <span class="grow">
            {{
              autoCountdown > 0
                ? `发现新版本，${autoCountdown} 秒后自动更新`
                : '有新版本可用，学完这一轮再切换也可以。'
            }}
          </span>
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
