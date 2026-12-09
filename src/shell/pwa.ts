type UpdateApplier = (apply: () => Promise<void>) => void

export type UpdateCheckResult = 'updated' | 'latest' | 'offline' | 'error' | 'pending'

let updateHandler: UpdateApplier | null = null
let registration: ServiceWorkerRegistration | undefined
let pendingUpdate = false
let watching = false
let lastCheckAt = 0

/** 页面打开期间的定期检查 */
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
 * 是否存在“已就绪但页面还没用上”的新 SW。
 *
 * - waiting / installing：新 SW 正在装或等待接管；
 * - active 与当前 controller 不是同一个：新 SW 已接管，但页面还是旧壳。
 * 首次安装时 controller 为空，不算更新，避免一进来就弹“发现新版本”。
 */
function hasPendingWorker(reg: ServiceWorkerRegistration): boolean {
  const controlled = navigator.serviceWorker.controller
  return Boolean(
    reg.waiting ||
      reg.installing ||
      (controlled && reg.active && reg.active !== controlled),
  )
}

function watchRegistration(reg: ServiceWorkerRegistration): void {
  if (watching) return
  watching = true
  reg.addEventListener('updatefound', () => {
    const sw = reg.installing
    sw?.addEventListener('statechange', () => {
      if (sw.state === 'installed' && navigator.serviceWorker.controller) notifyReady()
    })
  })
  if (reg.waiting) notifyReady()
  window.setInterval(() => void checkForUpdate(), PERIODIC_CHECK_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkForUpdate()
  })
}

/**
 * D-116：直接用浏览器原生 Service Worker 注册。
 *
 * 之前依赖 `virtual:pwa-register` 的 `registerSW({ immediate: true })`，
 * 生产上实测 `getRegistration()` 为空、页面从未请求 `sw.js`，
 * “检查更新”因此永远无效。SW 本身由 `vite-plugin-pwa` 生成（skipWaiting +
 * clientsClaim），注册不需要再包一层，直接用原生 API 更可控、失败也可见。
 */
/**
 * D-116：注册交给 `vite-plugin-pwa` 注入的 `/registerSW.js`（injectRegister: 'script'）。
 *
 * 这里只等 SW ready，然后接管“检查更新 / 应用更新”。
 * 不再在应用代码里调用 registerSW，避免生产上注册链路被 tree-shake 或静默失败。
 */
export function registerAppShell(): void {
  if (!('serviceWorker' in navigator)) {
    console.warn('[pwa] serviceWorker unsupported')
    return
  }
  navigator.serviceWorker.ready
    .then((reg) => {
      registration = reg
      console.info('[pwa] ready', reg.scope)
      watchRegistration(reg)
    })
    .catch((error) => {
      console.error('[pwa] ready failed', error)
    })
}

export function onAppUpdateReady(handler: UpdateApplier): () => void {
  updateHandler = handler
  if (pendingUpdate) handler(() => applyAppUpdate())
  return () => {
    if (updateHandler === handler) updateHandler = null
  }
}

/** 等新 SW 安装完成（installing → installed），避免在旧壳上刷新后又看到旧版。 */
async function waitForInstalled(reg?: ServiceWorkerRegistration): Promise<void> {
  const sw = reg?.installing
  if (!sw) return
  if (sw.state === 'installed' || sw.state === 'activated') return
  await new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, 4000)
    sw.addEventListener('statechange', () => {
      if (sw.state === 'installed' || sw.state === 'activated' || sw.state === 'redundant') {
        window.clearTimeout(timer)
        resolve()
      }
    })
  })
}

/**
 * 应用更新并刷新到新版本。
 *
 * `sw.js` 已是 skipWaiting + clientsClaim：新 SW 安装后会立即接管。
 * 这里只需等 installing 完成，然后 reload；不依赖 `updateServiceWorker`。
 */
export async function applyAppUpdate(): Promise<void> {
  const reg =
    registration ?? (await navigator.serviceWorker.getRegistration().catch(() => undefined))
  if (reg) await waitForInstalled(reg)
  window.location.reload()
}

/**
 * 兜底：SW 不可用或安装失败时，直接对比线上 HTML 的入口 JS hash。
 *
 * 用户环境里出现过 SW 注册成功但安装变 redundant、getRegistration() 为空的情况，
 * 这时只靠 registration.update() 永远不会发现新版本。fetch 的 HTML 不走
 * NavigationRoute（非 navigate 请求），能拿到真实的新壳。
 */
async function hasNewHtmlBuild(): Promise<boolean> {
  try {
    const res = await fetch(`/?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return false
    const html = await res.text()
    const latest = html.match(/assets\/index-[A-Za-z0-9_-]+\.js/)?.[0]
    if (!latest) return false
    const current = document.querySelector('script[type="module"]')?.getAttribute('src') ?? ''
    return !current.includes(latest)
  } catch {
    return false
  }
}

/**
 * 主动检查更新：设置页「检查更新」、定期检查、回到前台检查共用。
 */
export async function checkForUpdate(force = false): Promise<UpdateCheckResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline'
  registration ??= await navigator.serviceWorker.getRegistration().catch(() => undefined)

  if (registration && hasPendingWorker(registration)) {
    notifyReady()
    return 'updated'
  }

  // 手动「检查更新」必须真正发起检查，不受回到前台检查的节流限制。
  if (!force && Date.now() - lastCheckAt < VISIBLE_CHECK_GAP_MS) return 'latest'
  lastCheckAt = Date.now()

  try {
    // 无 registration 时不能直接返回 error：还有 HTML 兜底
    if (registration) {
      const update = registration.update().then(
        () => 'done' as const,
        () => 'error' as const,
      )
      const outcome = await Promise.race([
        update,
        new Promise<'timeout'>((resolve) => window.setTimeout(() => resolve('timeout'), CHECK_TIMEOUT_MS)),
      ])
      if (outcome === 'error') return 'error'
      if (hasPendingWorker(registration) || pendingUpdate) {
        notifyReady()
        return 'updated'
      }
    }

    // SW 不可用/安装失败时的兜底：入口 JS hash 变了就是有新版本
    if (await hasNewHtmlBuild()) {
      notifyReady()
      return 'updated'
    }

    return 'latest'
  } catch {
    return 'error'
  }
}
