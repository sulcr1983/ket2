import { registerSW } from 'virtual:pwa-register'

type UpdateApplier = (apply: () => Promise<void>) => void

export type UpdateCheckResult = 'updated' | 'latest' | 'offline' | 'error' | 'pending'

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
/** 手动检查的超时：浏览器偶发卡在 update()，不能把设置页按钮拖 60s */
const CHECK_TIMEOUT_MS = 2500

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
    // update() 本身可能被浏览器拖住（实测 dev 下 60s）；不能阻塞设置页。
    // 超时后转为后台检查：若新 SW 就绪，workbox 的 onNeedRefresh 会自动应用。
    const update = registration.update().then(
      () => 'done' as const,
      () => 'error' as const,
    )
    const outcome = await Promise.race([
      update,
      new Promise<'timeout'>((resolve) => window.setTimeout(() => resolve('timeout'), CHECK_TIMEOUT_MS)),
    ])
    if (outcome === 'error') return 'error'
    if (registration.waiting || registration.installing || pendingUpdate) {
      notifyReady()
      return 'updated'
    }
    return outcome === 'timeout' ? 'pending' : 'latest'
  } catch {
    return 'error'
  }
}
