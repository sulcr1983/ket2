/**
 * 生产页面审计共享库（check-pages 与 ui-gap-audit 共用）
 *
 * 只包含设备矩阵、页面清单、量测函数和 Chromium 定位；
 * 不在这里写业务夹具或截图流程，避免把门禁与诊断混在一起。
 */
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/** 五档必测视口（docs/spec/10 §3 / spec 14 §8.2 第 11 条） */
export const DEVICES = [
  { id: '375', w: 375, h: 667, label: '小屏手机' },
  { id: '412', w: 412, h: 915, label: '手机' },
  { id: '768', w: 768, h: 1024, label: '平板竖屏' },
  { id: '1024', w: 1024, h: 768, label: '平板横屏' },
  { id: '1280', w: 1280, h: 800, label: '大平板/桌面' },
]

/** 横向滚动容器：内部元素越界属正常，改为验证「滑到底可见可点」 */
export const SCROLLERS = '.alpha-bar, .row--scroll'

/** 逐页路由（与 src/shell/router.ts 对齐；学习页与结果页只可直达，故按 hash 访问） */
export const PAGES = [
  { id: 'home', path: '/' },
  { id: 'words', path: '/words' },
  { id: 'packs', path: '/packs' },
  { id: 'pack', path: '/pack/ket-core-parts' },
  { id: 'parts', path: '/pack/ket-core-parts/parts' },
  { id: 'quiz', path: '/learn/ket-core-parts/quiz?kind=new' },
  { id: 'card', path: '/learn/ket-core-parts/card?kind=new' },
  { id: 'read', path: '/learn/ket-core-parts/read?kind=new' },
  { id: 'spell', path: '/learn/ket-core-parts/spell?kind=new' },
  { id: 'stats', path: '/stats' },
  { id: 'me', path: '/me' },
  { id: 'vocab', path: '/words/list' },
  { id: 'wrongbook', path: '/words/wrong' },
  { id: 'word-settings', path: '/words/settings' },
  { id: 'xunfei', path: '/me/xunfei' },
  { id: 'result', path: '/result' },
  { id: 'reward', path: '/reward' },
]

/** 每页等多久再量测：学习页要等队列装配完，商店要等目录拉完 */
export const SETTLE_MS = 1800

export function loadChromium() {
  try {
    const require = createRequire(resolve(root, 'tests', 'package.json'))
    return require('playwright-core').chromium
  } catch {
    return null
  }
}

export function findChrome() {
  return [
    process.env.CHROME_PATH,
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1228/chrome-win64/chrome.exe`,
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1227/chrome-win64/chrome.exe`,
  ].find((p) => p && existsSync(p))
}

/** 在页面内量测：返回该页的五个观测项（函数会被序列化到 page.evaluate） */
export function measure() {
  const doc = document.documentElement
  const scrollers = [...document.querySelectorAll('.alpha-bar, .row--scroll')]
  const inScroller = (el) => scrollers.some((s) => s.contains(el))

  const overflowEls = []
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect()
    if (r.width <= 0) continue
    if (r.right <= window.innerWidth + 1 && r.left >= -1) continue
    if (inScroller(el)) continue
    overflowEls.push(`${el.tagName}.${String(el.className).slice(0, 50)}@${Math.round(r.right)}`)
  }

  let clipped = false
  const content = document.querySelector('.content, .learn-main')
  if (content) {
    const cb = content.getBoundingClientRect()
    const first = content.firstElementChild?.getBoundingClientRect()
    if (first && first.height > 0) clipped = first.top < cb.top - 0.5
  }

  const scrollerChecks = scrollers.map((s) => {
    const before = s.scrollLeft
    s.scrollLeft = s.scrollWidth
    const last = s.lastElementChild?.getBoundingClientRect()
    const sb = s.getBoundingClientRect()
    const ok = !last || (last.right <= sb.right + 1 && last.left >= sb.left - 1)
    s.scrollLeft = before
    return { cls: String(s.className).slice(0, 40), scrollable: s.scrollWidth > s.clientWidth, lastVisibleAtEnd: ok }
  })

  const visible = (el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }

  // 主色令牌的实际计算值：放一个隐藏探针，避免解析 var() 链
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;background:var(--color-primary)'
  document.body.appendChild(probe)
  const primaryToken = getComputedStyle(probe).backgroundColor
  probe.remove()

  const primaryLarge = [...document.querySelectorAll('.btn--primary:not(.btn--sm)')].find(
    (el) => visible(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true',
  )
  const primary =
    primaryLarge ||
    [...document.querySelectorAll('.btn--primary')].find(
      (el) => visible(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true',
    )
  const tabbar = [...document.querySelectorAll('.tabbar')].find(visible)
  const opt = [...document.querySelectorAll('.opt')].find(visible)
  const tapSelector =
    '.btn, .iconbtn, .tab, .list__item, .opt, .segmented button, .stepper button, .switch, .audio, .mic'
  const tapHeights = [...document.querySelectorAll(tapSelector)]
    .filter(visible)
    .map((el) => el.getBoundingClientRect().height)
  const truncSelector = '.btn, .segmented button, .tab'
  const truncated = [...document.querySelectorAll(truncSelector)]
    .filter(visible)
    .filter((el) => el.scrollWidth > el.clientWidth + 1).length

  const app = document.querySelector('.app') || document.body
  const styles = {
    bodyFont: parseFloat(getComputedStyle(app).fontSize),
    primaryBg: primary ? getComputedStyle(primary).backgroundColor : null,
    primaryToken,
    primaryH: primary ? primary.getBoundingClientRect().height : null,
    primaryLargeH: primaryLarge ? primaryLarge.getBoundingClientRect().height : null,
    tabbarH: tabbar ? tabbar.getBoundingClientRect().height : null,
    contentMax: content ? getComputedStyle(content).maxWidth : null,
    optH: opt ? opt.getBoundingClientRect().height : null,
    minTap: tapHeights.length ? Math.min(...tapHeights) : null,
    truncated,
  }

  return {
    scrollWidth: doc.scrollWidth,
    viewportWidth: window.innerWidth,
    overflowCount: overflowEls.length,
    overflowEls: overflowEls.slice(0, 6),
    clipped,
    scrollerChecks,
    styles,
  }
}
