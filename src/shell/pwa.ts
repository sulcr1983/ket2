type UpdateApplier = (apply: () => Promise<void>) => void

export type UpdateCheckResult = 'updated' | 'latest' | 'offline' | 'error' | 'pending'

let updateHandler: UpdateApplier | null = null
let registration: ServiceWorkerRegistration | undefined
let pendingUpdate = false
let watching = false
let lastCheckAt = 0
/** 新 SW 接管后是否已经刷新过，防止 controllerchange 反复触发 reload */
let reloading = false
/**
 * 页面加载时是否已被旧 SW 控制（D-173）。
 *
 * 首次安装时原本没有 controller；`controllerchange` 触发时 controller 已经指向新 SW，
 * 不能再靠「controller 非空」判断。否则首次打开会被误判为更新并 reload，
 * 打断首启词池下载。
 */
let hadController = false

/**
 * D-162：采用 Workbox 官方 autoUpdate 的时序。
 *
 * 原值 30 分钟 + 加载后不检查，导致用户打开应用后最长要等半小时才发现新版本。
 * 现在：注册即检查、5 分钟复查、回到前台 1 分钟节流。
 */
const PERIODIC_CHECK_MS = 5 * 60 * 1000
const VISIBLE_CHECK_GAP_MS = 60 * 1000
/** 手动检查的超时：慢网下 update() 本身可能几秒，2.5s 会误报 error */
const CHECK_TIMEOUT_MS = 6000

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
  /**
   * D-173：首次安装时页面原本没有 controller。`register()` 之后立即调用
   * `checkForUpdate(true)`，此时 `reg.installing` 是首次安装本身，不是新版本；
   * 若不拦住，会被当成更新并自动 reload，打断首启词池下载。
   */
  if (!hadController) return false
  const controlled = navigator.serviceWorker.controller
  return Boolean(
    reg.waiting ||
      reg.installing ||
      (controlled && reg.active && reg.active !== controlled),
  )
}

/**
 * D-162：新 SW 接管后自动刷新一次（Workbox autoUpdate 的标准做法）。
 *
 * `skipWaiting` + `clientsClaim` 让新 SW 立即接管并触发 `controllerchange`。
 * 学习四关正在作答时不刷新，保持 D-083「不打断」；其余页面直接 reload。
 */
function watchControllerChange(): void {
  if (!('serviceWorker' in navigator)) return
  hadController = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return
    if (!navigator.serviceWorker.controller) return
    if (!hadController) {
      // D-173：首次安装接管。页面资源本来就是网络加载的，不刷新；
      // 刷新会打断首启词池下载/安装。
      hadController = true
      return
    }
    reloading = true
    window.location.reload()
  })
}

function watchRegistration(reg: ServiceWorkerRegistration): void {
  if (watching) return
  watching = true
  reg.addEventListener('updatefound', () => {
    const sw = reg.installing
    sw?.addEventListener('statechange', () => {
      // D-173：首次安装不算「有新版本」；只有原本已被旧 SW 控制才提示/自动更新。
      if (sw.state === 'installed' && hadController) notifyReady()
    })
  })
  if (reg.waiting) notifyReady()
  window.setInterval(() => void checkForUpdate(), PERIODIC_CHECK_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkForUpdate()
  })
}

/**
 * D-162：原生注册，显式 `updateViaCache: 'none'`。
 *
 * 之前交给 `vite-plugin-pwa` 注入的 `/registerSW.js`（`injectRegister: 'script'`），
 * 它只调用 `register('/sw.js', { scope: '/' })`，没有 `updateViaCache`，
 * `sw.js` 仍可能被 HTTP 缓存住，导致「检查更新」拿到旧脚本。
 *
 * 现在 `injectRegister: false`，由这里注册；`ready` 后**立即**检查一次。
 */
export function registerAppShell(): void {
  /**
   * dev 环境不注册 Service Worker（2026-12-11 修）。
   *
   * 根因：`public/sw.js` 不存在——它由 `vite-plugin-pwa` 在**构建时**生成到 `dist/`。
   * dev 下请求 `/sw.js` 会被 Vite 回退成 `index.html`，浏览器校验 MIME 得到
   * `text/html` 而非 `application/javascript`，于是每次开页面都报：
   *   `[pwa] register failed SecurityError: ... unsupported MIME type ('text/html')`
   * 这条错误还会被 `check:pages` 计为「运行时错误」，让五档门禁恒红（实测 5 处 home 失败）。
   *
   * dev 下本来也不需要 SW：HMR 自己管缓存，SW 反而会缓存旧壳干扰开发。
   */
  if (!import.meta.env.PROD) return

  if (!('serviceWorker' in navigator)) {
    console.warn('[pwa] serviceWorker unsupported')
    return
  }

  watchControllerChange()

  navigator.serviceWorker
    .register('/sw.js', { scope: '/', updateViaCache: 'none' })
    .then((reg) => {
      registration = reg
      console.info('[pwa] registered', reg.scope)
      watchRegistration(reg)
      // D-162：注册完成立刻查一次，用户不必等下一个周期
      void checkForUpdate(true)
    })
    .catch((error) => {
      console.error('[pwa] register failed', error)
      // 注册失败仍尝试用已有 registration 接管检查/更新
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (!reg) return
          registration = reg
          watchRegistration(reg)
        })
        .catch(() => undefined)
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
