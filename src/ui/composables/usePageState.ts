/**
 * 页面级状态同步（spec 14 §3.10 / §3.14；T-152）
 *
 * 加载 / 空 / 错误三态走 `.app[data-state]` + `.state-view`：状态块常驻 DOM，
 * 由 CSS 决定显示哪一块并隐藏其余内容。`data-state` 是 `.app` 上的单值属性，
 * 所以卸载时必须清掉，避免串到下一页。
 * 离线不用它：`.offline-bar.is-on` 由 `App.vue` 按 `navigator.onLine` 控制。
 */
import { onUnmounted, watch, type Ref } from 'vue'

export type PageState = 'loading' | 'empty' | 'error' | ''

export function usePageState(state: Ref<PageState>): void {
  function apply(value: PageState): void {
    const app = typeof document === 'undefined' ? null : document.querySelector('.app')
    if (!app) return
    if (value) app.setAttribute('data-state', value)
    else app.removeAttribute('data-state')
  }

  watch(state, apply, { immediate: true, flush: 'post' })
  onUnmounted(() => apply(''))
}
