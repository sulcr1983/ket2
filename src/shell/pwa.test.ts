import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

/**
 * PWA 更新机制（D-224）
 *
 * 采用 vite-plugin-pwa 官方 `virtual:pwa-register`（内部 workbox-window）：
 * - autoUpdate 模式由 Workbox 处理 skipWaiting / clientsClaim / 首次安装不触发更新；
 * - 周期检查沿用官方 Periodic SW Updates 片段（先 no-store 抓 sw.js 再 registration.update()）；
 * - 应用壳只保留业务策略：安全页面静默刷新、学习/下载/阅读不打断、无提示痕迹。
 */
describe('PWA update via official virtual:pwa-register (D-224)', () => {
  const pwa = read('src/shell/pwa.ts')
  const app = read('src/ui/App.vue')

  it('uses the official virtual module instead of hand-rolled SW lifecycle', () => {
    expect(pwa).toContain("import { registerSW } from 'virtual:pwa-register'")
    expect(pwa).toContain('registerSW({')
    expect(pwa).toContain('immediate: true')
    expect(pwa).toContain('onNeedReload()')
    expect(pwa).toContain('onRegisteredSW(url, reg)')
    expect(pwa).toContain('onRegisterError(error)')
    // 手写的 controllerchange / 自己调 register / HTML hash 兜底全部移除
    expect(pwa).not.toContain("addEventListener('controllerchange'")
    expect(pwa).not.toContain('navigator.serviceWorker.register(')
    expect(pwa).not.toContain('hasNewHtmlBuild')
    expect(pwa).not.toContain('waitForInstalled')
  })

  it('follows the official periodic SW update snippet with edge-case guards', () => {
    expect(pwa).toContain('const PERIODIC_CHECK_MS = 60 * 1000')
    expect(pwa).toContain('const VISIBLE_CHECK_GAP_MS = 5 * 1000')
    expect(pwa).toContain('fetch(swUrl, {')
    expect(pwa).toContain("cache: 'no-store'")
    expect(pwa).toContain("'cache-control': 'no-cache'")
    expect(pwa).toContain('if (!resp || resp.status !== 200) return')
    expect(pwa).toContain('await reg.update()')
    expect(pwa).toContain('if (reg.installing || !navigator.onLine) return')
    expect(pwa).toContain("document.addEventListener('visibilitychange'")
    expect(pwa).toContain("window.addEventListener('online'")
    expect(pwa).toContain("window.addEventListener('focus'")
    expect(read('src/ui/App.vue')).toContain('void checkForUpdate(false)')
  })

  it('ships one app chunk and immutable asset headers so the new SW installs fast', () => {
    const vite = read('vite.config.ts')
    expect(vite).toContain('inlineDynamicImports: true')
    expect(vite).toContain('D-224')
    const headers = read('public/_headers')
    expect(headers).toContain('/assets/*')
    expect(headers).toContain('Cache-Control: public, max-age=31536000, immutable')
    expect(headers).toContain('/sw.js')
    expect(headers).toContain('Cache-Control: no-cache, must-revalidate')
  })

  it('keeps the app-level policy: instant silent reload on safe pages, never during sessions', () => {
    expect(app).toContain('const AUTO_APPLY_BLOCK = new Set([')
    for (const name of [
      "'quiz'",
      "'card'",
      "'read'",
      "'spell'",
      "'examPractice'",
      "'examMock'",
      "'speakingSession'",
      "'result'",
      "'reward'",
      "'readingPassage'",
      "'packs'",
      "'pack'",
    ]) {
      expect(app).toContain(name)
    }
    expect(app).not.toContain('AUTO_APPLY_ROUTES')
    expect(app).toContain('const AUTO_APPLY_MS = 400')
    // 自动更新不弹「正在更新」提示（无痕迹）
    expect(app).not.toContain("showUpdateNotice('updating'")
    expect(app).toContain('if (AUTO_APPLY_BLOCK.has(activeName.value)) return')
  })
})

describe('manual update check prefers the server version (D-258)', () => {
  const pwa = read('src/shell/pwa.ts')
  const check = read('src/ui/composables/updateCheck.ts')

  it('uses shorter waits and checks the remote changelog version first', () => {
    expect(pwa).toContain('const CHECK_TIMEOUT_MS = 2500')
    expect(pwa).toContain('const REGISTER_TIMEOUT_MS = 1500')
    expect(pwa).toContain('const DOWNLOAD_WAIT_MS = 15 * 1000')
    expect(pwa).toContain('fetchRemoteChangelog')
    expect(pwa).toContain('compareVersion')
    expect(pwa).toContain("'downloading'")
    expect(pwa).toContain('onFound')
  })

  it('shares one update-check flow between Me and Changelog pages', () => {
    expect(check).toContain('export async function runUpdateCheck')
    expect(check).toContain("showUpdateNotice('found', '发现新版本'")
    expect(read('src/ui/pages/MePage.vue')).toContain('runUpdateCheck')
    expect(read('src/ui/pages/ChangelogPage.vue')).toContain('runUpdateCheck')
  })
})
