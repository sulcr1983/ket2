/**
 * 返回导航与滚动连续性（T-065 / spec 12 §4 交互）
 *
 * 为什么需要它：
 * 1. 各页面原先的 `back()` 都写死目标（内容包详情 → 商店、学习壳 → 背词页），
 *    从「我的」进商店再返回却回到背词页，与用户的来路不符。
 * 2. 滚动容器是页面内的 `.content`（`.app` 是 `overflow: hidden` 的定高容器），
 *    vue-router 的 `scrollBehavior` 只管 window，因此返回时永远停在顶部。
 *
 * 口径：
 * - 有应用内历史 → `router.back()`，回到真实来路；
 * - 无历史（直接打开/刷新落地）→ 回落到页面声明的目标，避免退出应用。
 * - 历史判定用 vue-router 4 写入的 `history.state.back`：首屏直接打开时为 null/undefined，
 *   比 `history.length > 1` 可靠（后者包含站外历史）。
 */
import { nextTick } from 'vue'
import type { RouteLocationNormalized, RouteLocationRaw, Router } from 'vue-router'
import { useRouter } from 'vue-router'

/**
 * 纯函数：决定返回走浏览器历史还是回落到声明目标。
 *
 * @returns `null` 表示调用方应执行 `router.back()`；否则返回要 push 的 fallback。
 */
export function resolveBackTarget<T>(hasHistory: boolean, fallback: T): T | null {
  return hasHistory ? null : fallback
}

/** vue-router 4 在 `history.state.back` 记录来源路由；首屏直接打开时为 null。 */
export function hasAppHistory(): boolean {
  if (typeof window === 'undefined') return false
  const state = window.history.state as { back?: unknown } | null
  return Boolean(state && state.back)
}

export function useBackNav() {
  const router = useRouter()

  /**
   * 返回上一页；没有应用内历史时回落到 `fallback`。
   * 用 `push` 而不是 `replace`，让用户仍可用浏览器返回键回到当前页。
   */
  function back(fallback: RouteLocationRaw): void {
    const target = resolveBackTarget(hasAppHistory(), fallback)
    if (target === null) router.back()
    else void router.push(target)
  }

  return { back }
}

/* ------------------------------------------------------------------
 * 滚动位置记忆（返回时回到原位置，而不是跳回顶部）
 * ------------------------------------------------------------------ */

/**
 * 参与滚动记忆的页面白名单。
 *
 * 学习四关（quiz/card/read/spell）**刻意不参与**：换词时页面结构会变，
 * 恢复旧位置反而会让用户看到上一词的残留滚动，干扰答题。
 *
 * 词库商店（packs）参与滚动记忆，但**筛选不记忆**：spec 12 §4.3 要求每次进入
 * 恢复默认筛选，因此它的 keyword/tab/sort 必须是页面内 ref（重挂载即重置），
 * 不能像词汇表那样放进模块级单例。
 */
const SCROLL_ROUTES = new Set([
  'home',
  'words',
  'stats',
  'packs',
  'pack',
  'parts',
  'vocab',
  'wrongbook',
  'me',
  'wordSettings',
  'exam',
  'examPack',
])

export function shouldRememberScroll(routeName: unknown): boolean {
  return SCROLL_ROUTES.has(String(routeName ?? ''))
}

/** 滚动容器选择器：`.content` 是各页面的唯一滚动区。 */
const SCROLL_CONTAINER = '.content'

/** 恢复失败时最多重试的时间预算（数据加载中内容高度不足，会被截断）。 */
const RESTORE_BUDGET_MS = 3000

const scrollMemory = new Map<string, number>()

/** 只读访问（供测试与调试）；返回快照副本，避免外部改到内部状态。 */
export function getScrollMemory(): ReadonlyMap<string, number> {
  return new Map(scrollMemory)
}

export function clearScrollMemory(): void {
  scrollMemory.clear()
}

function readScrollTop(): number {
  if (typeof document === 'undefined') return 0
  const el = document.querySelector<HTMLElement>(SCROLL_CONTAINER)
  return el ? el.scrollTop : 0
}

/**
 * 恢复滚动位置。
 *
 * 为什么需要重试：页面加载态先渲染骨架，此时 `scrollHeight` 往往小于目标位置，
 * 直接赋值会被浏览器截断到当前最大可滚距离。
 *
 * 为什么用时间预算而不是固定帧数：列表页要先拉目录/词条，实测商店约 2–3 秒才撑开内容，
 * 固定 12 帧（≈200ms）会在数据到达前就放弃，用户仍然停在顶部。
 */
function restoreScroll(top: number, startedAt = Date.now()): void {
  if (top <= 0 || typeof document === 'undefined') return

  const el = document.querySelector<HTMLElement>(SCROLL_CONTAINER)
  if (!el) {
    if (Date.now() - startedAt < RESTORE_BUDGET_MS) {
      window.requestAnimationFrame(() => restoreScroll(top, startedAt))
    }
    return
  }

  const maxScroll = el.scrollHeight - el.clientHeight
  // 内容还没撑开（加载态），在预算内继续等；超时则退化为当前最大可滚位置
  if (maxScroll < top && Date.now() - startedAt < RESTORE_BUDGET_MS) {
    window.requestAnimationFrame(() => restoreScroll(top, startedAt))
    return
  }
  el.scrollTop = Math.min(top, Math.max(0, maxScroll))
}

/**
 * 在 App 挂载时调用一次，注册全局滚动记忆。
 *
 * @returns 卸载函数（移除守卫），便于测试与热更新清理。
 */
export function installScrollRestoration(router: Router): () => void {
  const stopBefore = router.beforeEach((_to, from: RouteLocationNormalized) => {
    if (shouldRememberScroll(from.name)) {
      scrollMemory.set(from.fullPath, readScrollTop())
    }
    return true
  })

  const stopAfter = router.afterEach((to) => {
    if (!shouldRememberScroll(to.name)) return
    const top = scrollMemory.get(to.fullPath) ?? 0
    if (top <= 0) return
    // 等本页渲染完成（骨架或真实内容）再恢复
    void nextTick(() => restoreScroll(top))
  })

  return () => {
    stopBefore()
    stopAfter()
  }
}
