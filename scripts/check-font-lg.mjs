#!/usr/bin/env node
/**
 * 大字体档检查（D-117 / spec 14 §6）
 *
 * 在 375/412/768/1024/1280 五档逐页给 body 加 `.font-lg`，检查：
 * 1. 页面根无横向溢出、无页面级越界
 * 2. 正文 ≥ 19px；选项 ≥ 70px；触控 ≥ 44px；底栏 64px
 * 3. 主按钮/分段按钮/底栏文字不截断
 *
 * 用法：npm run check:font-lg（先 npm run dev）
 * 输出：tests/results/font-lg-<date>.json + screenshots/font-lg-<date>/
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DEVICES, PAGES, SETTLE_MS, findChrome, loadChromium, measure, root } from './lib/page-audit.mjs'

const BASE = process.env.PAGE_BASE || 'http://localhost:5173'
const HEADED = process.argv.includes('--headed')
const today = new Date().toLocaleDateString('sv-SE')
const shotsDir = resolve(root, 'tests', 'results', 'screenshots', `font-lg-${today}`)
const outFile = resolve(root, 'tests', 'results', `font-lg-${today}.json`)

const chromium = loadChromium()
if (!chromium) {
  console.log('[skip] 未找到 playwright-core（在 tests/ 下安装后可用）——skip/unrun 不计通过')
  process.exit(0)
}
const executablePath = findChrome()
if (!executablePath) {
  console.log('[skip] 找不到本地 Chromium（设置 CHROME_PATH 或 npx playwright install chromium）——skip/unrun 不计通过')
  process.exit(0)
}

const report = { base: BASE, date: today, devices: DEVICES.length, pages: PAGES.length, rows: [], failures: [] }
const browser = await chromium.launch({ executablePath, headless: !HEADED })

try {
  for (const device of DEVICES) {
    const ctx = await browser.newContext({ viewport: { width: device.w, height: device.h } })
    const page = await ctx.newPage()
    const runtimeErrors = []
    const onErr = (e) => runtimeErrors.push(`pageerror: ${e.message}`)
    const onConsole = (msg) => {
      if (msg.type() === 'error') runtimeErrors.push(`console: ${msg.text()}`)
    }
    page.on('pageerror', onErr)
    page.on('console', onConsole)

    for (const target of PAGES) {
      runtimeErrors.length = 0
      await page.goto(`${BASE}/#${target.path}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
      await page.waitForTimeout(SETTLE_MS)
      /**
       * 2026-12-11 收尾修复：注入 `.font-lg` 时页面可能仍在导航，此时
       * `page.evaluate` 抛 "Execution context was destroyed"，而原来用
       * `.catch(() => {})` 静默吞掉——于是接下来的测量拿到未加 class 的 16px，
       * 误报「大字体正文 16px < 19px」（实测 5 处，同日 check-pages 也报同源异常）。
       *
       * 改为：等 `.app` 真正挂载 → 注入 → **验证 class 确实生效**，失败则重试一次。
       * 只影响「何时注入」，阈值一律不变。
       */
      await page.waitForFunction(() => !!document.querySelector('.app'), null, { timeout: 8000 }).catch(() => {})
      let injected = false
      for (let attempt = 0; attempt < 2 && !injected; attempt++) {
        injected = await page
          .evaluate(() => {
            document.body.classList.add('font-lg')
            return document.body.classList.contains('font-lg')
          })
          .catch(() => false)
        if (!injected) await page.waitForTimeout(400)
      }
      if (!injected) {
        runtimeErrors.push('无法注入 .font-lg（页面持续导航）')
      }
      await page.waitForTimeout(250)

      const m = await page.evaluate(measure).catch((e) => ({ error: String(e) }))
      await page
        .screenshot({ path: resolve(shotsDir, device.id, `${target.id}.png`) })
        .catch(() => {})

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

      const st = m.styles || {}
      if (st.bodyFont && st.bodyFont < 19) bad.push(`大字体正文 ${st.bodyFont}px < 19px`)
      if (st.primaryH != null && st.primaryH < 44) bad.push(`主按钮高度 ${st.primaryH}px < 44px`)
      if (st.optH != null && st.optH < 70) bad.push(`大字体选项 ${st.optH}px < 70px`)
      if (st.minTap != null && st.minTap < 44) bad.push(`最小触控 ${st.minTap}px < 44px`)
      if (st.tabbarH != null && Math.round(st.tabbarH) !== 64) bad.push(`底栏高度 ${st.tabbarH}px ≠ 64px`)
      if (st.truncated > 0) bad.push(`按钮文字被截断 ${st.truncated} 处`)

      if (bad.length) report.failures.push({ device: device.id, page: target.id, issues: bad })
    }
    await ctx.close()
  }
} finally {
  await browser.close()
}

mkdirSync(shotsDir, { recursive: true })
writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`)

console.log(`大字体档：${report.devices} 档 × ${report.pages} 页 = ${report.rows.length} 组合`)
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

if (report.failures.length > 0) process.exitCode = 1
