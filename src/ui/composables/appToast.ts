import { ref } from 'vue'

/**
 * 全站轻量操作反馈（统一 Toast / Snackbar，spec 14 §3.9）。
 *
 * 只承载「瞬时、非阻断」的操作确认：收藏成功、加入复习、导出完成等。
 * 表单保存 / 存储申请这类需要持续可见的结果继续用页面内 `.banner`（D-217），
 * 两者职责不同，不互相替代。
 *
 * 与 `updateNotice`（顶部、更新专用、D-103）分开：那个有 persist 语义与更新术语，
 * 这里只做底部居中的通用轻反馈，不掺业务。
 */
export type AppToastTone = 'ok' | 'info' | 'warn' | 'error'

export interface AppToastItem {
  id: number
  tone: AppToastTone
  text: string
}

const toasts = ref<AppToastItem[]>([])
let seq = 0

export function useAppToast() {
  return { toasts }
}

/** 关掉一条（点一下也能关） */
export function dismissAppToast(id: number): void {
  toasts.value = toasts.value.filter((t) => t.id !== id)
}

/**
 * 弹一条轻量反馈。默认 2000ms 自动消失；同屏最多 3 条，超出挤掉最早的。
 * 时长 <=0 表示常驻（需手动点掉，一般不要用）。
 */
export function showAppToast(text: string, tone: AppToastTone = 'ok', durationMs = 2000): void {
  const id = ++seq
  toasts.value = [...toasts.value, { id, tone, text }].slice(-3)
  if (durationMs > 0) window.setTimeout(() => dismissAppToast(id), durationMs)
}

export const toastOk = (text: string, durationMs?: number): void => showAppToast(text, 'ok', durationMs)
export const toastInfo = (text: string, durationMs?: number): void => showAppToast(text, 'info', durationMs)
export const toastWarn = (text: string, durationMs?: number): void => showAppToast(text, 'warn', durationMs)
export const toastError = (text: string, durationMs?: number): void => showAppToast(text, 'error', durationMs)
