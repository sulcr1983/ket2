#!/usr/bin/env node
/**
 * 生产页面五档图门禁（docs/spec/10 §3 / docs/spec/14 §8.2 第 11 条）
 *
 * 与 `check-visual.mjs` 的分工：
 *   - `check-visual.mjs` 检查**原型**（硬编码色值、死令牌、插画缩比、空壳）。
 *   - 本脚本检查**生产应用**在五个必测视口下逐页的真实渲染。
 *
 * 设备矩阵、页面清单、量测函数与 Chromium 定位在 `scripts/lib/page-audit.mjs`，
 * 与 `ui-gap-audit.mjs` 共用同一套驱动，避免复制浏览器逻辑。
 *
 * 每一档逐页记录（任一不达标即退出码 1）：
 *   1. 页面根横向溢出：documentElement.scrollWidth 必须等于视口宽
 *   2. 页面级越界元素数：必须为 0（横向滚动容器内部元素不计，见 SCROLLERS）
 *   3. console error / pageerror 数：必须为 0
 *   4. 首块是否被吸顶栏裁切：firstElementChild.top >= content.top
 *   5. 横向滚动容器可操作性：滚到底后最后一个元素必须落在容器可视区
 *
 * 用法：
 *   node scripts/check-pages.mjs                      # 需先起 dev server
 *   node scripts/check-pages.mjs --base http://localhost:5173
 *   node scripts/check-pages.mjs --page card --device 1024   # 定向：--page/--device 逗号分隔（D-232）
 *   node scripts/check-pages.mjs --devices            # 只跑五档矩阵（默认即是）
 *   node scripts/check-pages.mjs --json               # 机器可读
 *   node scripts/check-pages.mjs --headed             # 有头，人工观察
 *
 * 前置：`tests/` 下装有 playwright-core 且本地有 Chromium；缺失时跳过并给出提示（不算失败）。
 * 输出：tests/results/pages-<date>.json 与 screenshots/pages-<date>/<device>/<page>.png
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  DEVICES,
  PAGES,
  SETTLE_MS,
  findChrome,
  filterTargets,
  loadChromium,
  measure,
  readFilterArg,
  root,
  runPrepare,
} from './lib/page-audit.mjs'
import { seedQuiz, seedReading, seedSpeaking } from './lib/fixture-seed.mjs'

const args = process.argv.slice(2)
const JSON_OUT = args.includes('--json')
const HEADED = args.includes('--headed')
const baseArg = args.indexOf('--base')
const BASE = baseArg >= 0 ? args[baseArg + 1] : process.env.PAGE_BASE || 'http://localhost:5173'
/** 定向过滤（D-232）：--page / --device 逗号分隔；缺省 = 全量；未知 id 或空选集退出 1 */
const TARGET_PAGES = filterTargets(PAGES, readFilterArg(args, '--page'), '页面')
const TARGET_DEVICES = filterTargets(DEVICES, readFilterArg(args, '--device'), '档位')

// 本地日期命名（sv-SE 输出 YYYY-MM-DD）；用 UTC 会在凌晨把结果写到前一天
const today = new Date().toLocaleDateString('sv-SE')
const resultsDir = resolve(root, 'tests', 'results')
const shotsDir = resolve(root, 'tests', 'results', 'screenshots', `pages-${today}`)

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

  /**
   * 打开目标页。带夹具的页面（真题 / 阅读）在首启整页刷新时可能丢一次 hash 导航，
   * 于是量到的是上一页而不是目标页——这里确认路由真的到位，不到就重试。
   */
  async function openTarget(page, target) {
    const url = `${BASE}/#${target.path}`
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
    if (!target.fixture) return true
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const ok = await page
        .evaluate((p) => location.hash.startsWith(`#${p}`), target.path)
        .catch(() => false)
      if (ok) return true
      await page.waitForTimeout(800)
      await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
    }
    return page
      .evaluate((p) => location.hash.startsWith(`#${p}`), target.path)
      .catch(() => false)
  }

  const browser = await chromium.launch({ executablePath, headless: !HEADED })
  const report = { base: BASE, date: today, devices: TARGET_DEVICES.length, pages: TARGET_PAGES.length, rows: [], failures: [] }

  try {
    for (const device of TARGET_DEVICES) {
      const ctx = await browser.newContext({
        viewport: { width: device.w, height: device.h },
        deviceScaleFactor: 1,
      })
      const page = await ctx.newPage()
      mkdirSync(resolve(shotsDir, device.id), { recursive: true })

      for (const target of TARGET_PAGES) {
        const runtimeErrors = []
        const onErr = (e) => runtimeErrors.push(`PAGEERROR ${e.message}`)
        const onConsole = (m) => {
          if (m.type() === 'error') runtimeErrors.push(`CONSOLE ${m.text().slice(0, 120)}`)
        }
        page.on('pageerror', onErr)
        page.on('console', onConsole)

        // 真题 / 阅读 / 口语页面依赖题库 / 课文包 / 口语包与会话夹具；其余页面保持「不注入夹具」的既有口径不变。
        if (target.fixture === 'quiz') await seedQuiz(page)
        else if (target.fixture === 'reading') await seedReading(page)
        else if (target.fixture === 'speaking') await seedSpeaking(page)

        const onRoute = await openTarget(page, target)
        // 等该页真正渲染（哨兵元素）：hash 到了不等于换页完成，首档冷启动时尤其慢
        let rendered = true
        if (target.ready) {
          await page.waitForSelector(target.ready, { timeout: 15000 }).catch(() => {})
          rendered = await page
            .evaluate((sel) => !!document.querySelector(sel), target.ready)
            .catch(() => false)
        }
        await page.waitForTimeout(SETTLE_MS)
        // 页内视图（完成反馈）：点一下再等目标元素；没进到视图就不能量
        const prepared = await runPrepare(page, target.prepare)

        /**
         * 量测后确认应用真的挂载着：首启整页刷新（装池 / SW 更新）会让量测落在
         * 空文档上，而空文档「无溢出、无越界」——那是假通过，不是通过。
         */
        let m = null
        let mounted = false
        for (let attempt = 0; attempt < 3 && !mounted; attempt += 1) {
          await page.waitForFunction(() => !!document.querySelector('.app'), null, { timeout: 8000 }).catch(() => {})
          m = await page.evaluate(measure).catch((e) => ({ error: String(e) }))
          mounted = await page.evaluate(() => !!document.querySelector('.app')).catch(() => false)
          if (!mounted) {
            await page.waitForTimeout(800)
            await page.goto(`${BASE}/#${target.path}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
            await page.waitForTimeout(SETTLE_MS)
            // 重新导航会丢掉页内视图，补做一次进入动作
            await runPrepare(page, target.prepare)
          }
        }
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
        if (!onRoute) bad.push(`路由未到位（当前 ${await page.evaluate(() => location.hash).catch(() => '?')}）`)
        if (target.ready && !rendered) bad.push(`页面未渲染（缺 ${target.ready}，量到的可能是上一页）`)
        if (target.prepare && !prepared) bad.push(`页内视图未进入（${target.prepare.waitFor}）`)
        if (!mounted) bad.push('应用未挂载（量到的是空文档）')
        if (m.error) bad.push(`量测异常 ${m.error}`)
        if (m.scrollWidth > m.viewportWidth) bad.push(`页面横向溢出 ${m.scrollWidth}>${m.viewportWidth}`)
        if (m.overflowCount > 0) bad.push(`越界元素 ${m.overflowCount}：${m.overflowEls.join(', ')}`)
        if (m.clipped) bad.push('首块被吸顶栏裁切')
        if (runtimeErrors.length > 0) bad.push(`运行时错误 ${runtimeErrors.length}：${runtimeErrors[0]}`)
        for (const s of m.scrollerChecks || []) {
          if (!s.lastVisibleAtEnd) bad.push(`滚动容器末端不可见：${s.cls}`)
        }

        const st = m.styles || {}
        // D-150：正文下限按端分档。spec14 §2.4 规定移动端（<768）--fs-body = 15px，
        // 平板及以上仍为 16px。原先写死 16px 会与移动端字号档直接冲突，
        // 导致 375/412 两档恒定居于「违规」，门槛失去可执行性。
        const bodyFloor = device.w < 768 ? 15 : 16
        if (st.bodyFont && st.bodyFont < bodyFloor) {
          bad.push(`正文字号 ${st.bodyFont}px < ${bodyFloor}px`)
        }
        if (st.primaryBg && st.primaryToken && st.primaryBg !== st.primaryToken) {
          bad.push(`主按钮背景 ${st.primaryBg} ≠ ${st.primaryToken}`)
        }
        if (st.primaryLargeH != null && st.primaryLargeH < 52) bad.push(`主按钮高度 ${st.primaryLargeH}px < 52px`)
        if (st.primaryH != null && st.primaryH < 44) bad.push(`主按钮高度 ${st.primaryH}px < 44px`)
        if (st.optH != null && st.optH < 62) bad.push(`选项高度 ${st.optH}px < 62px`)
        if (st.minTap != null && st.minTap < 44) bad.push(`最小触控 ${st.minTap}px < 44px`)
        if (st.tabbarH != null && Math.round(st.tabbarH) !== 64) bad.push(`底栏高度 ${st.tabbarH}px ≠ 64px`)
        const expectedMax = device.w >= 900 ? '980px' : device.w >= 700 ? '760px' : null
        if (expectedMax && st.contentMax && st.contentMax !== 'none' && st.contentMax !== expectedMax) {
          bad.push(`内容列宽 ${st.contentMax} ≠ ${expectedMax}`)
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
    for (const d of TARGET_DEVICES) {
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
