import { registerSW } from 'virtual:pwa-register'

type UpdateApplier = (apply: () => Promise<void>) => void

export type UpdateCheckResult = 'updated' | 'latest' | 'offline' | 'error'

let updateHandler: UpdateApplier | null = null
let updateSW: ((reloadPage?: boolean) => Promise<void>) | null = null
let registration: ServiceWorkerRegistration | undefined
let pendingUpdate = false
let watching = false
let lastCheckAt = 0

/** 页面打开期间的定期检查（vite-plugin-pwa「Periodic SW updates」官方做法） */
const PERIODIC_CHECK_MS = 30 * 60 * 1000
/** 回到前台时的检查节流，避免每次切换都请求 sw.js */
const VISIBLE_CHECK_GAP_MS = 5 * 60 * 1000
/** update() 之后等待新 SW 进入 waiting 的上限（大壳在慢网下需要时间） */
const WAIT_FOR_WAITING_MS = 5000

function notifyReady(): void {
  pendingUpdate = true
  updateHandler?.(() => applyAppUpdate())
}

/**
 * 注册应用壳。更新策略为 prompt（D-083）：不自动 skipWaiting，
 * 由 UI 在安全时机调用 `applyAppUpdate()`。
 */
export function registerAppShell(): void {
  updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      notifyReady()
    },
    onRegisteredSW(_swUrl, reg) {
      registration = reg
      if (!reg || watching) return
      watching = true
      // PWA 常驻时页面不会重新加载，只在 navigate 时检查会永远拿不到新版本。
      window.setInterval(() => void checkForUpdate(), PERIODIC_CHECK_MS)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void checkForUpdate()
      })
    },
  })
}

export function onAppUpdateReady(handler: UpdateApplier): () => void {
  updateHandler = handler
  if (pendingUpdate) handler(() => applyAppUpdate())
  return () => {
    if (updateHandler === handler) updateHandler = null
  }
}

export async function applyAppUpdate(): Promise<void> {
  await updateSW?.(true)
}

/**
 * 主动检查更新：设置页「检查更新」、定期检查、回到前台检查共用。
 *
 * 已有 waiting 的 SW 时直接重新提示——用户点过「稍后」后，
 * 不能让横幅永久消失（否则测试机一直停留在旧版本）。
 */
export async function checkForUpdate(force = false): Promise<UpdateCheckResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline'
  registration ??= await navigator.serviceWorker.getRegistration().catch(() => undefined)
  if (!registration) return 'error'

  if (registration.waiting) {
    notifyReady()
    return 'updated'
  }

  // 手动「检查更新」必须真正发起检查，不受回到前台检查的节流限制。
  if (!force && Date.now() - lastCheckAt < VISIBLE_CHECK_GAP_MS) return 'latest'
  lastCheckAt = Date.now()

  try {
    await registration.update()
    const startedAt = Date.now()
    const deadline = startedAt + WAIT_FOR_WAITING_MS
    let sawInstalling = false
    while (Date.now() < deadline) {
      // pendingUpdate 说明 workbox-window 已触发 onNeedRefresh（新 SW 已就绪）
      if (registration.waiting || pendingUpdate) {
        notifyReady()
        return 'updated'
      }
      if (registration.installing) {
        sawInstalling = true
      } else if (sawInstalling) {
        // 安装结束却没有 waiting：本次更新失败/被放弃，按最新处理
        break
      } else if (Date.now() - startedAt >= 1200) {
        // 1.2s 内没有出现安装：服务端没有新版本
        break
      }
      await new Promise((resolve) => setTimeout(resolve, 300))
    }
    if (registration.waiting || pendingUpdate) {
      notifyReady()
      return 'updated'
    }
    return 'latest'
  } catch {
    return 'error'
  }
}
