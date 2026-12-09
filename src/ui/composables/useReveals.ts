/**
 * 入场动效观察器（spec 14 §2.7.1）
 *
 * 采用 MIT 许可的开源实现思路（scrolltide/ai-studio-skill `patterns/reveals.md`）：
 * 元素的显示/隐藏完全由 CSS 决定，这里只负责在元素首次进入视口时打上 `.is-in`。
 *
 * 三条硬性正确性（规范 §2.7.1）：
 * 1. **无 JS 时内容必须可见**：隐藏规则只在 `<html class="js">` 时生效（见 index.html 头部脚本）。
 * 2. `prefers-reduced-motion: reduce` 下由 CSS 直接给终态，不依赖本模块。
 * 3. 不支持 IntersectionObserver 时，直接标记全部可见——宁可不做动效，也不能把内容藏起来。
 *
 * 设计要点：把 `IntersectionObserver` 与 DOM 依赖做成可注入参数，便于在 node 环境单测。
 */

/** 观察器需要的最小接口；只为可测试而声明，不追求完整 IntersectionObserver 类型。 */
export interface RevealObserverLike {
  observe(target: Element): void
  unobserve(target: Element): void
  disconnect(): void
}

export interface WatchRevealsDeps {
  /** 根容器，默认 document */
  root?: ParentNode & Node
  /** 构造观察器；返回 null 表示环境不支持 */
  createObserver?: (onIntersect: (el: Element) => void) => RevealObserverLike | null
  /** 是否用 MutationObserver 追踪后插入的节点，默认 true */
  watchLater?: boolean
  /** 构造 MutationObserver；返回 null 表示不支持 */
  createMutationObserver?: (onChange: () => void, target: Node) => { disconnect(): void } | null
  /** 兜底定时器（默认 2s 后放出首屏元素）；注入以便 node 单测 */
  setTimer?: (fn: () => void, ms: number) => number
  /** 清理兜底定时器 */
  clearTimer?: (handle: number) => void
  /** 视口高度来源；node 环境无 window 时注入 */
  viewportHeight?: () => number
}

const REVEAL = '[data-reveal]'
const SHOWN = 'is-in'

/**
 * 监听 root 内所有 `[data-reveal]`，首次进入视口时加 `.is-in`（只触发一次，回滚不复播）。
 *
 * @returns 清理函数；调用后断开所有观察器。
 */
export function watchReveals(deps: WatchRevealsDeps = {}): () => void {
  const root = deps.root ?? document
  const createObserver = deps.createObserver ?? defaultCreateObserver
  const watchLater = deps.watchLater ?? true
  const createMutationObserver = deps.createMutationObserver ?? defaultCreateMutationObserver
  // 注意：默认实现必须惰性求值——`??` 右侧在 node/单测环境没有 window，直接写会在求值时抛错
  const setTimer =
    deps.setTimer ?? ((fn: () => void, ms: number) => globalThis.setTimeout(fn, ms) as unknown as number)
  const clearTimer = deps.clearTimer ?? ((handle: number) => globalThis.clearTimeout(handle))
  const viewportHeight =
    deps.viewportHeight ?? (() => (typeof window === 'undefined' ? 0 : window.innerHeight))

  const pending = (): Element[] =>
    Array.from(root.querySelectorAll(REVEAL)).filter((el) => !el.classList.contains(SHOWN))

  const showAll = (): void => {
    for (const el of pending()) el.classList.add(SHOWN)
  }

  // 环境不支持 → 全部直接可见，绝不把内容藏起来。
  const observer = createObserver((el) => {
    el.classList.add(SHOWN)
    observer?.unobserve(el)
  })
  if (!observer) {
    showAll()
    return () => {}
  }

  const observePending = (): void => {
    for (const el of pending()) observer.observe(el)
  }
  observePending()

  // 兜底（开源原文明确提醒）：观察器存在但永不回调时，内容会永久隐藏。
  // 2s 后无条件放出首屏可见的元素，宁可少一次动画，也不能白屏。
  const showFirstScreen = (): void => {
    const h = viewportHeight()
    for (const el of root.querySelectorAll(REVEAL)) {
      if (el.classList.contains(SHOWN)) continue
      const rect = el.getBoundingClientRect()
      if (rect.top < h) el.classList.add(SHOWN)
    }
  }
  const fallback = setTimer(showFirstScreen, 2000)

  // 客户端路由切换 / 懒加载会插入新节点，需要补观察。
  // 注意：不要直接写 `root === document`——在 node/单测环境没有 document 全局。
  const mo = watchLater
    ? createMutationObserver(() => observePending(), mutationRootOf(root))
    : null

  return () => {
    clearTimer(fallback)
    mo?.disconnect()
    observer.disconnect()
  }
}

function defaultCreateObserver(onIntersect: (el: Element) => void): RevealObserverLike | null {
  if (typeof IntersectionObserver === 'undefined') return null
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) onIntersect(entry.target)
      }
    },
    // 元素露出约 90% 视口高度时入场，避免刚探出一点就播完
    { rootMargin: '0px 0px -10% 0px' },
  )
  return io
}

/** MutationObserver 要挂在 body 上才能捕捉整棵树的增删；非 document 根直接挂在自身。 */
function mutationRootOf(root: ParentNode & Node): Node {
  const asDoc = root as unknown as { body?: Node }
  return asDoc.body ?? (root as Node)
}

function defaultCreateMutationObserver(
  onChange: () => void,
  target: Node,
): { disconnect(): void } | null {
  if (typeof MutationObserver === 'undefined') return null
  const mo = new MutationObserver(onChange)
  mo.observe(target, { childList: true, subtree: true })
  return mo
}
