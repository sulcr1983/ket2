/**
 * 底部抽屉（spec 14 §3.9：危险操作二次确认用 Sheet）
 *
 * 为什么单独抽 composable：
 * - `.sheet` / `.sheet__panel` 样式早已在 components.css 定义，但全站从未使用；
 * - Esc 关闭与焦点归位是每个抽屉都要做对的细节，写在页面里必然各写一遍且容易漏。
 *
 * 口径：
 * - 打开时记录当前焦点，关闭时归还（键盘/读屏用户不会"丢焦点"）；
 * - 打开后焦点移入面板第一个可聚焦元素；
 * - Esc 关闭并在捕获阶段阻止冒泡，避免同时触发页面级快捷键。
 */
import { nextTick, onScopeDispose, watch, type Ref } from 'vue'

/** 面板内可聚焦元素（与浏览器默认 tab 顺序一致，排除 tabindex="-1"） */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * 纯函数：该按键是否应当关闭抽屉。
 * 目前只认 Esc；抽出来是为了让"关闭键"这条契约可被单测覆盖。
 */
export function isSheetDismissKey(key: string): boolean {
  return key === 'Escape'
}

/**
 * @param isOpen 可写 ref（父组件的 `v-model:open`）；composable 直接读写它。
 */
export function useSheet(isOpen: Ref<boolean>) {
  let restoreFocusTo: HTMLElement | null = null
  let panel: HTMLElement | null = null
  let listening = false

  /** 由模板 ref 传入面板根元素 */
  function setPanel(el: unknown): void {
    panel = el instanceof HTMLElement ? el : null
  }

  function onKeydown(event: KeyboardEvent): void {
    if (!isSheetDismissKey(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    isOpen.value = false
  }

  function listen(): void {
    if (listening || typeof document === 'undefined') return
    document.addEventListener('keydown', onKeydown, true)
    listening = true
  }

  function detach(): void {
    if (!listening || typeof document === 'undefined') return
    document.removeEventListener('keydown', onKeydown, true)
    listening = false
  }

  watch(isOpen, async (value) => {
    if (typeof document === 'undefined') return

    if (value) {
      const active = document.activeElement
      restoreFocusTo = active instanceof HTMLElement ? active : null
      listen()
      // 等面板真正显示（display: flex）后再聚焦，否则 focus() 无效
      await nextTick()
      const target = panel?.querySelector<HTMLElement>(FOCUSABLE) ?? panel
      target?.focus()
      return
    }

    detach()
    const back = restoreFocusTo
    restoreFocusTo = null
    back?.focus()
  })

  // 组件卸载时兜底解绑（避免"打开状态下离开页面"留下全局监听）
  onScopeDispose(() => {
    detach()
    restoreFocusTo = null
    panel = null
  })

  return { setPanel, detach }
}
