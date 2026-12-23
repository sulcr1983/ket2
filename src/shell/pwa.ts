/**
 * PWA 应用壳注册与更新（D-224：改用 vite-plugin-pwa 官方 `virtual:pwa-register`）
 *
 * 不再自己维护 `register()` / `updatefound` / `controllerchange` / `hadController`：
 * - `virtual:pwa-register` 内部就是 Google 的 `workbox-window`（vite-plugin-pwa 官方推荐入口）；
 * - `registerType: 'autoUpdate'` 下 Workbox 负责「新 SW 装好 → skipWaiting → clientsClaim」，
 *   并在新 SW 激活后触发 `onNeedReload`（首次安装不会触发，D-173 由 workbox-window 的
 *   `isUpdate` 标记原生保证）；
 * - 定期检查沿用官方「Periodic SW Updates」片段：先 `fetch(swUrl, { cache: 'no-store' })`
 *   绕开 HTTP 缓存，再 `registration.update()`；离线 / 已有 worker 在安装时跳过。
 *
 * 本文件只保留业务策略：什么时候检查、什么时候允许刷新（不打断学习 / 下载 / 阅读）、
 * 以及设置页「检查更新」的结果口径。
 */
import { registerSW } from 'virtual:pwa-register'
import { compareVersion, fetchRemoteChangelog } from './changelog'
import { getAppInfo } from '@/services/system/app-info'

type UpdateApplier = (apply: () => Promise<void>) => void

/**
 * D-258：`downloading` = 服务器已有新版本，但新 SW 超过等待时间仍未接管
 * （构建传播期间可能出现；后台接管后仍会自动刷新）。
 */
export type UpdateCheckResult =
  | 'updated'
  | 'latest'
  | 'offline'
  | 'error'
  | 'pending'
  | 'downloading'

export interface CheckForUpdateOptions {
  /** 服务器版本高于本地时立即回调：调用方切到「发现新版本，正在下载更新」 */
  onFound?: () => void
}

let updateHandler: UpdateApplier | null = null
let registration: ServiceWorkerRegistration | undefined
let swUrl = '/sw.js'
let registered = false
let pendingUpdate = false
/** 注册完成前先到的检查请求在这里等 */
let registerWaiters: Array<() => void> = []
/** 手动检查时等待新 SW 激活（onNeedReload）的等待者 */
let pendingWaiters: Array<(ok: boolean) => void> = []
let updateFoundSeq = 0
/** 等待「本次探测触发 updatefound」的临时等待者 */
let foundWaiters: Array<() => void> = []
let lastCheckAt = 0

const PERIODIC_CHECK_MS = 60 * 1000
const VISIBLE_CHECK_GAP_MS = 5 * 1000
/** D-258：检查更新改为版本号优先后缩短等待，避免点了“没反应” */
const CHECK_TIMEOUT_MS = 2500
const REGISTER_TIMEOUT_MS = 1500
const ACTIVATE_TIMEOUT_MS = 4000
/** 服务器已有新版本时，等新 SW 下载并接管的最长时间（D-258） */
const DOWNLOAD_WAIT_MS = 15 * 1000

function notifyReady(): void {
  if (pendingUpdate) return
  pendingUpdate = true
  const waiters = pendingWaiters
  pendingWaiters = []
  waiters.forEach((resolve) => resolve(true))
  updateHandler?.(() => applyAppUpdate())
}

function waitPending(timeoutMs: number): Promise<boolean> {
  if (pendingUpdate) return Promise.resolve(true)
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      const index = pendingWaiters.indexOf(done)
      if (index >= 0) pendingWaiters.splice(index, 1)
      window.clearTimeout(timer)
      resolve(ok)
    }
    const timer = window.setTimeout(() => done(false), timeoutMs)
    pendingWaiters.push(done)
  })
}

/**
 * `registration.update()` resolve 后，新 worker 的 updatefound 事件可能晚一个任务才派发；
 * 给一小段等待窗口，避免把「刚发现新版本」误报成 latest。
 */
function waitFoundChange(before: number, timeoutMs: number): Promise<boolean> {
  if (updateFoundSeq > before) return Promise.resolve(true)
  return new Promise((resolve) => {
    const done = () => {
      window.clearTimeout(timer)
      resolve(updateFoundSeq > before)
    }
    const timer = window.setTimeout(() => {
      const index = foundWaiters.indexOf(done)
      if (index >= 0) foundWaiters.splice(index, 1)
      resolve(updateFoundSeq > before)
    }, timeoutMs)
    foundWaiters.push(done)
  })
}

function waitRegistered(timeoutMs: number): Promise<ServiceWorkerRegistration | undefined> {
  if (registered) return Promise.resolve(registration)
  return new Promise((resolve) => {
    const finish = () => {
      window.clearTimeout(timer)
      resolve(registration)
    }
    const timer = window.setTimeout(finish, timeoutMs)
    registerWaiters.push(finish)
  })
}

/** 官方周期检查片段：先抓一次最新 sw.js（绕开 HTTP 缓存），成功后再 update() */
async function probe(reg: ServiceWorkerRegistration): Promise<'ok' | 'error' | 'timeout'> {
  const work = (async () => {
    try {
      const resp = await fetch(swUrl, {
        cache: 'no-store',
        headers: { cache: 'no-store', 'cache-control': 'no-cache' },
      })
      if (!resp || resp.status !== 200) return 'error' as const
      await reg.update()
      return 'ok' as const
    } catch {
      return 'error' as const
    }
  })()
  const timeout = new Promise<'timeout'>((resolve) =>
    window.setTimeout(() => resolve('timeout'), CHECK_TIMEOUT_MS),
  )
  return Promise.race([work, timeout])
}

function wireRegistration(reg: ServiceWorkerRegistration): void {
  // updatefound 序号用于手动「检查更新」判断本次是否真的发现了新版本
  reg.addEventListener('updatefound', () => {
    updateFoundSeq += 1
    const waiters = foundWaiters
    foundWaiters = []
    waiters.forEach((resolve) => resolve())
  })
  /** 后台探测统一入口：官方边界处理（安装中跳过、离线不查）+ 5 秒节流防抖 */
  const backgroundCheck = (): void => {
    if (reg.installing || !navigator.onLine) return
    if (Date.now() - lastCheckAt < VISIBLE_CHECK_GAP_MS) return
    lastCheckAt = Date.now()
    void probe(reg)
  }
  window.setInterval(backgroundCheck, PERIODIC_CHECK_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') backgroundCheck()
  })
  // 桌面 / PWA 窗口重新聚焦（从后台切回来）也立刻探测，手机端由 visibilitychange 覆盖
  window.addEventListener('focus', backgroundCheck)
  window.addEventListener('online', backgroundCheck)
}

/**
 * 注册应用壳（dev 不注册：Workbox 只在构建时生成 `/sw.js`）。
 * 已受旧 SW 控制的页面注册后立即静默探测一次，部署后下次打开/回到前台即生效。
 */
export function registerAppShell(): void {
  if (!import.meta.env.PROD) return
  if (!('serviceWorker' in navigator)) {
    console.warn('[pwa] serviceWorker unsupported')
    return
  }
  const hadController = Boolean(navigator.serviceWorker.controller)

  registerSW({
    immediate: true,
    onNeedReload() {
      notifyReady()
    },
    onRegisteredSW(url, reg) {
      swUrl = url || '/sw.js'
      registration = reg
      registered = true
      const waiters = registerWaiters
      registerWaiters = []
      waiters.forEach((resolve) => resolve())
      if (!reg) return
      wireRegistration(reg)
      // 打开应用即检查一次：只对已受控页面（更新场景）触发；首次安装不打扰
      if (hadController && !reg.installing) {
        window.setTimeout(() => {
          if (navigator.onLine && !reg.installing) {
            lastCheckAt = Date.now()
            void probe(reg)
          }
        }, 300)
      }
    },
    onRegisterError(error) {
      console.error('[pwa] register failed', error)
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

/**
 * 应用更新并刷新页面。
 * Workbox autoUpdate 在触发 onNeedReload 前已完成 skipWaiting + clientsClaim，
 * 此时 reload 一定拿到新壳；若手动检查先返回 updated，则等激活信号最多 4 秒再刷新。
 */
export async function applyAppUpdate(): Promise<void> {
  if (!pendingUpdate) await waitPending(ACTIVATE_TIMEOUT_MS)
  window.location.reload()
}

/**
 * 主动检查更新：设置页「检查更新」、更新记录页、回到前台、周期检查共用。
 * 返回口径 'updated' | 'latest' | 'offline' | 'error' | 'pending' | 'downloading'。
 *
 * D-258：手动检查（force=true）并行做两件事——拉取服务器 changelog 拿最新版本号 + 原有 SW probe；
 * - 远端版本 > 本地：立即回调 onFound，等待新 SW 接管（最长 15s），接管后自动刷新；
 * - 远端版本 = 本地：立即返回 latest，不再等 SW 安装；
 * - 远端获取失败：退回原 SW 判定。
 * 后台探测（force=false）保持原有轻量逻辑。
 */
export async function checkForUpdate(
  force = false,
  options: CheckForUpdateOptions = {},
): Promise<UpdateCheckResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline'
  if (pendingUpdate) return 'updated'

  const reg = registration ?? (await waitRegistered(REGISTER_TIMEOUT_MS))
  if (!reg) return 'error'

  if (!force && Date.now() - lastCheckAt < VISIBLE_CHECK_GAP_MS) return 'latest'
  lastCheckAt = Date.now()

  const foundBefore = updateFoundSeq
  const probePromise = probe(reg)

  if (force) {
    const remote = await fetchRemoteChangelog()
    const localVersion = getAppInfo().version ?? ''
    if (remote && remote.length > 0 && localVersion) {
      const remoteLatest = remote[0].version
      const cmp = compareVersion(remoteLatest, localVersion)
      if (cmp > 0) {
        options.onFound?.()
        const ok = await waitPending(DOWNLOAD_WAIT_MS)
        return ok ? 'updated' : 'downloading'
      }
      if (pendingUpdate) return 'updated'
      return 'latest'
    }
  }

  const outcome = await probePromise
  if (pendingUpdate) return 'updated'
  if (outcome === 'error') return 'error'

  // update() resolve 后 updatefound 可能稍晚派发：等一小段窗口再判断 latest
  if (updateFoundSeq === foundBefore) {
    await waitFoundChange(foundBefore, 450)
  }
  if (pendingUpdate) return 'updated'

  /**
   * 本次 update() 触发了 updatefound（或新 worker 正在安装）：
   * autoUpdate 会自动 skipWaiting，激活后 Workbox 触发 onNeedReload → pendingUpdate。
   */
  if (updateFoundSeq > foundBefore) {
    const ok = await waitPending(ACTIVATE_TIMEOUT_MS)
    return ok ? 'updated' : 'pending'
  }
  return outcome === 'timeout' ? 'pending' : 'latest'
}
