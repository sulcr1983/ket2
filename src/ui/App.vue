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
import { GAME_ROUTE_NAMES } from '@/services/game/registry'
import { RouterView, useRoute, useRouter } from 'vue-router'
import AppTabbar from '@/ui/components/AppTabbar.vue'
import SheetShell from '@/ui/components/SheetShell.vue'
import UpdateNotice from '@/ui/components/UpdateNotice.vue'
import AppToast from '@/ui/components/AppToast.vue'
import { useApp } from '@/ui/composables/useApp'
import { applyFontSize } from '@/ui/composables/useFontSize'
import { installScrollRestoration } from '@/ui/composables/useBackNav'
import { watchReveals } from '@/ui/composables/useReveals'
import { showUpdateNotice } from '@/ui/composables/updateNotice'
import { getLearningSettings } from '@/services/settings'
import { autoUpdateInstalledPacks } from '@/services/content/auto-update'
import { checkForUpdate, onAppUpdateReady } from '@/shell/pwa'
import { installPointerEffects } from '@/ui/composables/useMotion'

/** 显示底部导航的顶层页面 */
const TAB_ROUTES = new Set([
  'home',
  'words',
  'stats',
  // 2026-12-11 修复：「我的」原先不在集合里 → 手机上既无底栏也无 rail，
  // 一旦 back() 回不到首页就彻底死锁（用户实测）。补齐主入口。
  'me',
  'xunfei',
  // D-258：更新记录独立页归属「我的」子页
  'changelog',
  // D-110：内容包与词库相关子页显示底栏，归属「背单词」
  'packs',
  'pack',
  'parts',
  'vocab',
  'wrongbook',
  'wordSettings',
  // D-179：真题模块首页与套题详情显示底栏；练习 / 模拟考（学习壳）与成绩报告隐藏
  'exam',
  'examPack',
  // T-156：读课文模块首页显示底栏；阅读器是沉浸页，隐藏
  'reading',
  // T-160：口语模块首页与场景说明显示底栏；对话轮次与统一反馈是沉浸页，隐藏
  'speaking',
  'speakingScene',
  // D-337：游戏中心是顶层 tab，显示底栏；具体游戏页（沉浸）仍隐藏
  'games',
])

const route = useRoute()
const router = useRouter()
const showTabbar = computed(() => TAB_ROUTES.has(String(route.name ?? '')))

/** 横屏左侧图标栏（原型 .rail）：六项导航 + 我的（D-179） */
const RAIL_ITEMS: Array<{ name: string; label: string; icon: string }> = [
  { name: 'home', label: '首页', icon: 'i-ph-house' },
  { name: 'words', label: '背单词', icon: 'i-ph-books' },
  { name: 'games', label: '游戏', icon: 'i-ph-game-controller' },
  { name: 'exam', label: '真题', icon: 'i-ph-exam' },
  { name: 'reading', label: '读课文', icon: 'i-ph-book-open' },
  { name: 'speaking', label: '口语', icon: 'i-ph-microphone' },
  { name: 'stats', label: '统计', icon: 'i-ph-chart-bar' },
  { name: 'me', label: '我的', icon: 'i-ph-gear' },
]

const activeName = computed(() => String(route.name ?? ''))

/** 学习会话中不弹更新提示，避免答题/录音被打断（D-083）。 */
const LEARNING_ROUTES = new Set(['quiz', 'card', 'read', 'spell', 'examPractice', 'examMock'])
const isLearningRoute = computed(() => LEARNING_ROUTES.has(activeName.value))

/** rail 归属：学习四关与词库子页都归「背单词」；真题子页归「真题」 */
const RAIL_WORDS_ROUTES = new Set([
  'quiz',
  'card',
  'read',
  'spell',
  'packs',
  'pack',
  'parts',
  'vocab',
  'wrongbook',
  'wordSettings',
])
/** D-337 / Phase 3A（D-348）：游戏子页归「游戏」——名取自唯一注册表 */
const RAIL_GAMES_ROUTES = GAME_ROUTE_NAMES
const RAIL_EXAM_ROUTES = new Set(['examPack', 'examPractice', 'examMock', 'examReport'])
/** 阅读器归属「读课文」（T-156） */
const RAIL_READING_ROUTES = new Set(['readingPassage'])
/** 口语子页归属「口语」（T-160） */
const RAIL_SPEAKING_ROUTES = new Set(['speakingScene', 'speakingSession', 'speakingResult'])
/** 「我的」子页归属「我的」（D-258；更新记录页） */
const RAIL_ME_ROUTES = new Set(['changelog'])
const railActive = computed(() =>
  RAIL_WORDS_ROUTES.has(activeName.value)
    ? 'words'
    : RAIL_GAMES_ROUTES.has(activeName.value)
      ? 'games'
      : RAIL_EXAM_ROUTES.has(activeName.value)
      ? 'exam'
      : RAIL_READING_ROUTES.has(activeName.value)
        ? 'reading'
        : RAIL_SPEAKING_ROUTES.has(activeName.value)
          ? 'speaking'
          : RAIL_ME_ROUTES.has(activeName.value)
            ? 'me'
            : activeName.value,
)

/** 学习会话中离开需要确认；当前项不跳转（D-117 决策 4-B） */
const railConfirmOpen = ref(false)
const pendingRail = ref('')

function railGo(name: string): void {
  if (name === railActive.value) return
  // 学习会话中切换导航：答案/续练点已即时落库，直接离开即可，不再弹确认框（用户反馈）
  router.push({ name })
}

function confirmRailGo(): void {
  const name = pendingRail.value
  pendingRail.value = ''
  railConfirmOpen.value = false
  if (name) router.push({ name })
}

function cancelRailGo(): void {
  pendingRail.value = ''
  railConfirmOpen.value = false
}

/**
 * 离线细条（spec 14 §3.10）：只在断网时显示一句说明，不做弹窗、不阻断已装内容。
 * 用 navigator.onLine + online/offline 事件，与平台层 isOffline 口径一致。
 */
const offline = ref(false)

function syncOnlineState(): void {
  offline.value = typeof navigator !== 'undefined' && navigator.onLine === false
}

/**
 * 自动应用更新：页面可见且不在「进行中的任务 / 不可打断页」时静默刷新（D-083、D-224）。
 *
 * 旧实现只允许 home/words/stats/exam 四个顶层页，用户停在「我的 / 阅读器 / 词汇表」时
 * 新版本即使已接管也不会生效；现在改为排除法：只有学习会话、成绩/奖励（内存态）、
 * 阅读器（滚动位置）、内容包商店/详情（可能正在下载）不自动刷新，其余页面 400ms 后无感切换。
 * 新 SW 由 Workbox autoUpdate 在激活时接管，刷新即拿到新壳；不弹「正在更新」提示（无痕迹）。
 */
const AUTO_APPLY_BLOCK = new Set([
  ...LEARNING_ROUTES,
  'speakingSession',
  'result',
  'reward',
  'readingPassage',
  'packs',
  'pack',
])
const AUTO_APPLY_MS = 400

const app = useApp()

const updateReady = ref(false)
const updating = ref(false)
let runUpdate: (() => Promise<void>) | null = null
let autoApplyTimer: number | undefined

/**
 * D-162：发现新版本时不再提示，直接静默更新。
 *
 * 原实现会弹「发现新版本 / 正在为你自动更新」并 `persist: true`，等于让用户
 * 盯着一个他无法决策的状态。现在：顶层页面 1.2s 后自动接管刷新；
 * 学习四关内不打断（D-083），回到顶层后再执行。只有失败才提示。
 */
const disposeUpdate = onAppUpdateReady((apply) => {
  runUpdate = apply
  updateReady.value = true
  scheduleAutoApply()
})

/** 返回时恢复 `.content` 滚动位置（T-065）；学习四关不参与，见 useBackNav 白名单 */
const disposeScrollRestoration = installScrollRestoration(router)

/**
 * 入场动效（spec 14 §2.7.1）：只用于浏览型页面。
 * 学习四关的题干/选项/按钮禁止入场位移（§1 原则 6），笔试/朗读同理。
 */
const REVEAL_ROUTES = new Set([
  'home',
  'packs',
  'pack',
  'parts',
  'stats',
  'me',
  'vocab',
  'wrongbook',
  'exam',
  'examPack',
  'reading',
  'speaking',
  'speakingScene',
])
let disposeReveals: (() => void) | null = null

function syncReveals(): void {
  disposeReveals?.()
  disposeReveals = null
  if (!REVEAL_ROUTES.has(activeName.value)) return
  // 路由切换后 DOM 才更新，等一帧再开始观察
  window.setTimeout(() => {
    if (REVEAL_ROUTES.has(activeName.value)) disposeReveals = watchReveals()
  }, 0)
}

watch(activeName, syncReveals, { flush: 'post' })

/**
 * 跳过导航直达主内容（D-214）：hash 路由下 href="#main" 默认跳转会污染路由，
 * 因此拦截默认行为，聚焦 main 并把当前滚动容器回到顶部。
 */
function skipToMain(): void {
  const main = document.getElementById('main')
  if (!main) return
  const scroller = main.querySelector<HTMLElement>('.content, .learn-main')
  if (scroller) scroller.scrollTop = 0
  main.focus({ preventScroll: true })
}

onUnmounted(() => {
  disposeUpdate()
  disposeScrollRestoration()
  disposeReveals?.()
  window.clearTimeout(autoApplyTimer)
  document.removeEventListener('visibilitychange', scheduleAutoApply)
  window.removeEventListener('online', syncOnlineState)
  window.removeEventListener('offline', syncOnlineState)
})

/**
 * 顶层 tab + 页面可见时，1.2s 后自动切换。
 * 学习四关/详情页不打断；导航回顶层后由 watch 再触发。
 */
function scheduleAutoApply(): void {
  window.clearTimeout(autoApplyTimer)
  autoApplyTimer = undefined
  if (!updateReady.value || updating.value) return
  if (AUTO_APPLY_BLOCK.has(activeName.value)) return
  if (document.visibilityState !== 'visible') return
  autoApplyTimer = window.setTimeout(() => void applyUpdateNow(), AUTO_APPLY_MS)
}

watch(() => [updateReady.value, activeName.value], scheduleAutoApply)
// D-224：SPA 路由切换时顺带静默探测一次（pwa.ts 内 5 秒节流）；部署后用户一导航即发现新版本
watch(activeName, () => {
  void checkForUpdate(false)
})

async function applyUpdateNow(): Promise<void> {
  if (!runUpdate || updating.value) return
  updating.value = true
  window.clearTimeout(autoApplyTimer)
  // D-224：自动更新不弹提示（无痕迹）；手动「检查更新」由设置页自己提示「发现新版本」
  try {
    await runUpdate()
  } catch {
    updateReady.value = false
    showUpdateNotice('error', '更新失败', '稍后再检查一次就好', { persist: false })
  } finally {
    updating.value = false
  }
}

onMounted(async () => {
  document.addEventListener('visibilitychange', scheduleAutoApply)
  syncOnlineState()
  window.addEventListener('online', syncOnlineState)
  window.addEventListener('offline', syncOnlineState)
  syncReveals()
  void installPointerEffects()
  await app.boot()
  const db = app.db.value
  if (!db) return
  const settings = await getLearningSettings(db)
  applyFontSize(settings.fontSize)
  // D-276：启动即静默升级**全部**已安装包（词库 + 真题 / 读课文 / 口语）。
  // 此前只有打开背单词页才升级词库，模块包永远停在旧版（真题没有题目音频即由此而来）。
  // fire-and-forget：不阻塞首屏，失败静默，下次启动再试。
  void autoUpdateInstalledPacks(db)
    .then((result) => {
      // 升级只落库；正在做题/背词时不重载 app 状态，避免打断进行中的会话（下次进入自然读到新版）
      if (result.updated.length && !isLearningRoute.value) void app.reloadCurrent()
    })
    .catch(() => {
      // 自动升级任何异常都不影响使用；下次启动再试
    })
})
</script>

<template>
  <div class="app">
    <a class="skip-link" href="#main" @click.prevent="skipToMain">跳到主要内容</a>
    <nav class="rail" :class="{ 'rail--learning': isLearningRoute }" aria-label="侧边主导航">
      <template v-for="item in RAIL_ITEMS" :key="item.name">
        <div v-if="item.name === 'me'" class="rail__gap" aria-hidden="true" />
        <button
          class="rail__item"
          :class="{ 'is-on': railActive === item.name }"
          type="button"
          :aria-current="railActive === item.name ? 'page' : undefined"
          @click="railGo(item.name)"
        >
          <UIcon :name="item.icon" />
          <span>{{ item.label }}</span>
        </button>
      </template>
    </nav>

    <div class="app__body">
      <div class="offline-bar" :class="{ 'is-on': offline }" role="status" aria-live="polite">
        <UIcon name="i-ph-wifi-slash" />
        <span>现在离线，已下载的内容可以继续学。</span>
      </div>
      <main id="main" class="app__main" tabindex="-1">
        <RouterView v-slot="{ Component }">
          <Transition name="page" mode="out-in">
            <component :is="Component" />
          </Transition>
        </RouterView>
      </main>
      <AppTabbar v-if="showTabbar" />
    </div>
    <UpdateNotice />
    <AppToast />
  </div>

  <SheetShell v-model:open="railConfirmOpen" title="退出本轮学习？">
    <span class="card__title">退出本轮学习？</span>
    <p class="meta">当前进度会保存，下次可以从断点继续。</p>
    <div class="row">
      <button class="btn btn--primary btn--sm grow" type="button" @click="confirmRailGo">
        退出并前往
      </button>
      <button class="btn btn--secondary btn--sm" type="button" @click="cancelRailGo">
        继续学习
      </button>
    </div>
  </SheetShell>
</template>
