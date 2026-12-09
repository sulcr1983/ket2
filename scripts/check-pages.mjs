#!/usr/bin/env node
/**
 * 生产页面五档图门禁（docs/spec/10 §3 / docs/spec/14 §8.2 第 11 条）
 *
 * 与 `check-visual.mjs` 的分工：
 *   - `check-visual.mjs` 检查**原型**（硬编码色值、死令牌、插画缩比、空壳）。
 *   - 本脚本检查**生产应用**在五个必测视口下逐页的真实渲染。
 *
 * 每一档逐页记录（任一不达标即退出码 1）：
 *   1. 页面根横向溢出：documentElement.scrollWidth 必须等于视口宽
 *   2. 页面级越界元素数：必须为 0（横向滚动容器内部元素不计，见 IGNORE_IN_SCROLLER）
 *   3. console error / pageerror 数：必须为 0
 *   4. 首块是否被吸顶栏裁切：firstElementChild.top >= content.top
 *   5. 横向滚动容器可操作性：滚到底后最后一个元素必须落在容器可视区
 *
 * 用法：
 *   node scripts/check-pages.mjs                      # 需先起 dev server
 *   node scripts/check-pages.mjs --base http://localhost:5173
 *   node scripts/check-pages.mjs --devices            # 只跑五档矩阵（默认即是）
 *   node scripts/check-pages.mjs --json               # 机器可读
 *   node scripts/check-pages.mjs --headed             # 有头，人工观察
 *
 * 前置：`tests/` 下装有 playwright-core 且本地有 Chromium；缺失时跳过并给出提示（不算失败）。
 * 输出：tests/results/pages-<date>.json 与 screenshots/pages-<date>/<device>/<page>.png
 */
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const JSON_OUT = args.includes('--json')
const HEADED = args.includes('--headed')
const baseArg = args.indexOf('--base')
const BASE = baseArg >= 0 ? args[baseArg + 1] : process.env.PAGE_BASE || 'http://localhost:5173'

/** 五档必测视口（docs/spec/10 §3 / spec 14 §8.2 第 11 条） */
const DEVICES = [
  { id: '375', w: 375, h: 667, label: '小屏手机' },
  { id: '412', w: 412, h: 915, label: '手机' },
  { id: '768', w: 768, h: 1024, label: '平板竖屏' },
  { id: '1024', w: 1024, h: 768, label: '平板横屏' },
  { id: '1280', w: 1280, h: 800, label: '大平板/桌面' },
]

/** 横向滚动容器：内部元素越界属正常，改为验证「滑到底可见可点」 */
const SCROLLERS = '.alpha-bar, .row--scroll'

/** 逐页路由（与 src/shell/router.ts 对齐；学习页与结果页只可直达，故按 hash 访问） */
const PAGES = [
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
]

/** 每页等多久再量测：学习页要等队列装配完，商店要等目录拉完 */
const SETTLE_MS = 1800

const today = new Date().toISOString().slice(0, 10)
const resultsDir = resolve(root, 'tests', 'results')
const shotsDir = resolve(root, 'tests', 'results', 'screenshots', `pages-${today}`)

function loadChromium() {
  try {
    const require = createRequire(resolve(root, 'tests', 'package.json'))
    return require('playwright-core').chromium
  } catch {
    return null
  }
}

function findChrome() {
  return [
    process.env.CHROME_PATH,
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1228/chrome-win64/chrome.exe`,
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1227/chrome-win64/chrome.exe`,
  ].find((p) => p && existsSync(p))
}

/** 在页面内量测：返回该页的五个观测项 */
function measure() {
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

  // 首块是否被吸顶栏裁切（.content 自带 padding-top，首块 top 必须不高于容器顶）
  let clipped = false
  const content = document.querySelector('.content, .learn-main')
  if (content) {
    const cb = content.getBoundingClientRect()
    const first = content.firstElementChild?.getBoundingClientRect()
    if (first && first.height > 0) clipped = first.top < cb.top - 0.5
  }

  // 横向滚动容器：滚到底后最后一个元素必须完整可见
  const scrollerChecks = scrollers.map((s) => {
    const before = s.scrollLeft
    s.scrollLeft = s.scrollWidth
    const last = s.lastElementChild?.getBoundingClientRect()
    const sb = s.getBoundingClientRect()
    const ok = !last || (last.right <= sb.right + 1 && last.left >= sb.left - 1)
    s.scrollLeft = before
    return { cls: String(s.className).slice(0, 40), scrollable: s.scrollWidth > s.clientWidth, lastVisibleAtEnd: ok }
  })

  return {
    scrollWidth: doc.scrollWidth,
    viewportWidth: window.innerWidth,
    overflowCount: overflowEls.length,
    overflowEls: overflowEls.slice(0, 6),
    clipped,
    scrollerChecks,
  }
}

async function run() {
  const chromium = loadChromium()
  if (!chromium) {
    console.log('[skip] 未找到 playwright-core（在 tests/ 下安装后可用）——skip/unrun 不计通过')
    return null
  }
  const executablePath = findChrome()
  if (!executablePath) {
    console.log('[skip] 找不到本地 Chromium（设置 CHROME_PATH 或 npx playwright install chromium）——skip/unrun 不计通过')
    return null
  }

  const browser = await chromium.launch({ executablePath, headless: !HEADED })
  const report = { base: BASE, date: today, devices: DEVICES.length, pages: PAGES.length, rows: [], failures: [] }

  try {
    for (const device of DEVICES) {
      const ctx = await browser.newContext({
        viewport: { width: device.w, height: device.h },
        deviceScaleFactor: 1,
      })
      const page = await ctx.newPage()
      mkdirSync(resolve(shotsDir, device.id), { recursive: true })

      for (const target of PAGES) {
        const runtimeErrors = []
        const onErr = (e) => runtimeErrors.push(`PAGEERROR ${e.message}`)
        const onConsole = (m) => {
          if (m.type() === 'error') runtimeErrors.push(`CONSOLE ${m.text().slice(0, 120)}`)
        }
        page.on('pageerror', onErr)
        page.on('console', onConsole)

        await page.goto(`${BASE}/#${target.path}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
        await page.waitForTimeout(SETTLE_MS)

        const m = await page.evaluate(measure).catch((e) => ({ error: String(e) }))
        await page.screenshot({ path: resolve(shotsDir, device.id, `${target.id}.png`) }).catch(() => {})

        page.off('pageerror', onErr)
        page.off('console', onConsole)

        const row = {
          device: device.id,
          page: target.id,
          path: target.path,
          ...m,
          runtimeErrors: runtimeErrors.length,
          runtimeDetail: runtimeErrors.slice(0, 3),
        }
        report.rows.push(row)

        const bad = []
        if (m.error) bad.push(`量测异常 ${m.error}`)
        if (m.scrollWidth > m.viewportWidth) bad.push(`页面横向溢出 ${m.scrollWidth}>${m.viewportWidth}`)
        if (m.overflowCount > 0) bad.push(`越界元素 ${m.overflowCount}：${m.overflowEls.join(', ')}`)
        if (m.clipped) bad.push('首块被吸顶栏裁切')
        if (runtimeErrors.length > 0) bad.push(`运行时错误 ${runtimeErrors.length}：${runtimeErrors[0]}`)
        for (const s of m.scrollerChecks || []) {
          if (!s.lastVisibleAtEnd) bad.push(`滚动容器末端不可见：${s.cls}`)
        }
        if (bad.length) report.failures.push({ device: device.id, page: target.id, issues: bad })
      }
      await ctx.close()
    }
  } finally {
    await browser.close()
  }

  mkdirSync(resultsDir, { recursive: true })
  const outFile = resolve(resultsDir, `pages-${today}.json`)
  writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`)

  if (JSON_OUT) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    console.log(`生产页面五档门禁：${report.devices} 档 × ${report.pages} 页 = ${report.rows.length} 组合`)
    for (const d of DEVICES) {
      const rows = report.rows.filter((r) => r.device === d.id)
      const fails = report.failures.filter((f) => f.device === d.id)
      console.log(`  ${d.id.padEnd(5)}（${d.label}）${rows.length} 页 · 失败 ${fails.length}`)
    }
    console.log(`  截图 ${shotsDir.replace(root + '/', '').replace(/\\/g, '/')}`)
    console.log(`  结果 ${outFile.replace(root + '/', '').replace(/\\/g, '/')}`)
    if (report.failures.length) {
      console.log('\n失败明细：')
      for (const f of report.failures) console.log(`  [${f.device}] ${f.page} → ${f.issues.join(' | ')}`)
    }
  }

  return report
}

const report = await run()
if (report && report.failures.length > 0) process.exitCode = 1
