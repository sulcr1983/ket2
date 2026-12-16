#!/usr/bin/env node
/**
 * T-177 / D-218 headed 本地冒烟：错题本 / 背词设置 / 词库商店 / 讯飞服务。
 * 前置：npm run dev（http://localhost:5173）。输出 smoke.json 与 412/768 截图。
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findChrome, loadChromium } from '../../../scripts/lib/page-audit.mjs'
import { seed } from '../../../scripts/lib/fixture-seed.mjs'

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)), '..')
const BASE = process.env.PAGE_BASE || 'http://localhost:5173'
const OUT = resolve(ROOT, 'tests/results/design-quickfix-pages-20261216')
mkdirSync(OUT, { recursive: true })

const chromium = loadChromium()
const executablePath = findChrome()
if (!chromium || !executablePath) {
  console.error('缺少 playwright-core 或 Chromium，无法执行冒烟')
  process.exit(1)
}

const browser = await chromium.launch({ executablePath, headless: false })
const report = { date: '2026-12-16', base: BASE, viewports: {}, failures: [] }

async function goto(page, path, selector) {
  await page.goto(`${BASE}/#${path}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
  await page
    .waitForFunction((p) => location.hash === `#${p}`, path, { timeout: 8000 })
    .catch(() => {})
  if (selector) await page.waitForSelector(selector, { timeout: 12000 })
  await page.waitForTimeout(900)
}

function assert(cond, msg) {
  if (!cond) report.failures.push(msg)
}

for (const [name, viewport] of Object.entries({
  '412': { width: 412, height: 915 },
  '768': { width: 768, height: 1024 },
})) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`CONSOLE ${m.text().slice(0, 160)}`)
  })

  await goto(page, '/', '.app')
  await seed(page)
  await page.reload({ waitUntil: 'networkidle' }).catch(() => {})
  await page.waitForTimeout(1600)

  /* ---------- 错题本 ---------- */
  await goto(page, '/words/wrong', '.wrong-row')
  const wrongBase = await page.evaluate(() => {
    const chips = [...document.querySelectorAll('.wrong-summary button.chip')]
    return {
      sortChips: chips.length,
      pressed: chips.map((b) => b.getAttribute('aria-pressed')),
      rows: document.querySelectorAll('.wrong-row').length,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    }
  })
  await page.screenshot({ path: resolve(OUT, `${name}-wrongbook.png`) })
  await page.locator('.wrong-summary button.chip').nth(1).click()
  await page.waitForTimeout(300)
  const wrongSorted = await page.evaluate(() =>
    [...document.querySelectorAll('.wrong-summary button.chip')].map((b) => b.getAttribute('aria-pressed')),
  )

  assert(wrongBase.sortChips === 2, `${name} wrongbook sort chips: ${wrongBase.sortChips}`)
  assert(wrongBase.pressed[0] === 'true' && wrongBase.pressed[1] === 'false', `${name} wrongbook initial pressed: ${JSON.stringify(wrongBase.pressed)}`)
  assert(wrongSorted[0] === 'false' && wrongSorted[1] === 'true', `${name} wrongbook toggled pressed: ${JSON.stringify(wrongSorted)}`)
  assert(wrongBase.rows > 0 && !wrongBase.overflow, `${name} wrongbook rows/overflow: ${JSON.stringify(wrongBase)}`)

  /* ---------- 背词设置 ---------- */
  await goto(page, '/words/settings', '.content .card')
  const wsBase = await page.evaluate(() => ({
    pressedCount: document.querySelectorAll('button[aria-pressed]').length,
    scopePressed: [...document.querySelectorAll('.segmented button')].slice(0, 2).map((b) => b.getAttribute('aria-pressed')),
    overflow: document.documentElement.scrollWidth > window.innerWidth,
  }))
  await page.screenshot({ path: resolve(OUT, `${name}-word-settings.png`) })

  await page.locator('.card', { hasText: '每日额度' }).locator('button.chip', { hasText: '30' }).click()
  await page.waitForTimeout(450)
  const wsSaved = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.banner')].find((el) => el.textContent.includes('已保存'))
    if (!b) return null
    return {
      cls: b.className,
      role: b.getAttribute('role'),
      icon: Boolean(b.querySelector('svg')),
      text: b.textContent.trim(),
    }
  })
  await page.screenshot({ path: resolve(OUT, `${name}-word-settings-saved.png`) })

  const wsQuota = page.locator('.card', { hasText: '每日额度' }).locator('input.input--num').first()
  await wsQuota.fill('0')
  await wsQuota.press('Enter')
  await page.waitForTimeout(450)
  const wsError = await page.evaluate(() => {
    const b = [...document.querySelectorAll('.banner--error')].find((el) => el.textContent.includes('正整数'))
    if (!b) return null
    return {
      cls: b.className,
      role: b.getAttribute('role'),
      icon: Boolean(b.querySelector('svg')),
      text: b.textContent.trim(),
    }
  })
  await page.screenshot({ path: resolve(OUT, `${name}-word-settings-error.png`) })

  assert(wsBase.pressedCount >= 15, `${name} word-settings aria-pressed count: ${wsBase.pressedCount}`)
  assert(wsBase.scopePressed[0] === 'true' && wsBase.scopePressed[1] === 'false', `${name} word-settings scope pressed: ${JSON.stringify(wsBase.scopePressed)}`)
  assert(!wsBase.overflow, `${name} word-settings overflow`)
  assert(wsSaved?.cls.includes('banner--ok') && wsSaved.role === 'status' && wsSaved.icon, `${name} word-settings saved: ${JSON.stringify(wsSaved)}`)
  assert(wsError?.cls.includes('banner--error') && wsError.role === 'alert' && wsError.icon, `${name} word-settings error: ${JSON.stringify(wsError)}`)

  /* ---------- 词库商店 ---------- */
  await goto(page, '/packs', '.pack-card')
  const packsBase = await page.evaluate(() => {
    const sort = [...document.querySelectorAll('.col-a .row[role="group"] button.chip')]
    return {
      sortChips: sort.length,
      pressed: sort.map((b) => b.getAttribute('aria-pressed')),
      cards: document.querySelectorAll('.pack-card').length,
      firstUseRole: document.querySelector('.banner--ok')?.getAttribute('role') ?? 'absent',
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    }
  })
  await page.screenshot({ path: resolve(OUT, `${name}-packs.png`) })
  await page.locator('.col-a .row[role="group"] button.chip').nth(1).click()
  await page.waitForTimeout(350)
  const packsSorted = await page.evaluate(() =>
    [...document.querySelectorAll('.col-a .row[role="group"] button.chip')].map((b) => b.getAttribute('aria-pressed')),
  )

  assert(packsBase.sortChips === 3, `${name} packs sort chips: ${packsBase.sortChips}`)
  assert(packsBase.pressed[0] === 'true' && packsBase.pressed[1] === 'false', `${name} packs initial pressed: ${JSON.stringify(packsBase.pressed)}`)
  assert(packsSorted[0] === 'false' && packsSorted[1] === 'true', `${name} packs toggled pressed: ${JSON.stringify(packsSorted)}`)
  assert(['status', 'absent'].includes(packsBase.firstUseRole), `${name} packs first-use banner role: ${packsBase.firstUseRole}`)
  assert(packsBase.cards > 0 && !packsBase.overflow, `${name} packs cards/overflow: ${JSON.stringify(packsBase)}`)

  /* ---------- 讯飞服务 ---------- */
  await goto(page, '/me/xunfei', '.content .card')
  const xfBase = await page.evaluate(() => {
    const status = document.querySelector('.content > .banner')
    return {
      statusRole: status?.getAttribute('role') ?? null,
      statusCls: status?.className ?? null,
      manualExpanded: document.querySelector('.content .link')?.getAttribute('aria-expanded') ?? null,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    }
  })
  await page.locator('.content textarea').fill('APPID: 12345678')
  await page.waitForTimeout(300)
  const xfPartial = await page.evaluate(() => {
    const hint = [...document.querySelectorAll('.content p')].find((p) => p.textContent.includes('没有识别完整'))
    return { role: hint?.getAttribute('role') ?? null, text: hint?.textContent.trim() ?? null }
  })
  await page.locator('.content .link', { hasText: '手动填写' }).click()
  await page.waitForTimeout(300)
  const xfExpanded = await page.evaluate(() => {
    const toggle = document.querySelector('.content .link')
    const inputs = document.querySelectorAll('.content input[type="password"]')
    return {
      ariaExpanded: toggle?.getAttribute('aria-expanded') ?? null,
      inputs: inputs.length,
      saveDisabled: document.querySelector('.content .btn--primary')?.disabled ?? null,
    }
  })
  const pwInputs = page.locator('.content input[type="password"]')
  await pwInputs.nth(0).fill('11111111')
  await pwInputs.nth(1).fill('2222222222222222')
  await pwInputs.nth(2).fill('3333333333333333')
  await page.waitForTimeout(300)
  const xfReady = await page.evaluate(() => ({
    saveDisabled: document.querySelector('.content .btn--primary')?.disabled ?? null,
  }))
  await page.screenshot({ path: resolve(OUT, `${name}-xunfei.png`) })

  assert(xfBase.statusRole === 'status' && xfBase.statusCls.includes('banner'), `${name} xunfei top status: ${JSON.stringify(xfBase)}`)
  assert(xfBase.manualExpanded === 'false', `${name} xunfei manual aria-expanded initial: ${xfBase.manualExpanded}`)
  assert(!xfBase.overflow, `${name} xunfei overflow`)
  assert(xfPartial.role === 'status', `${name} xunfei partial parse hint role: ${JSON.stringify(xfPartial)}`)
  assert(xfExpanded.ariaExpanded === 'true' && xfExpanded.inputs === 3 && xfExpanded.saveDisabled === true, `${name} xunfei expanded: ${JSON.stringify(xfExpanded)}`)
  assert(xfReady.saveDisabled === false, `${name} xunfei save should enable after manual fill: ${JSON.stringify(xfReady)}`)

  report.viewports[name] = {
    wrongbook: { base: wrongBase, sorted: wrongSorted },
    wordSettings: { base: wsBase, saved: wsSaved, error: wsError },
    packs: { base: packsBase, sorted: packsSorted },
    xunfei: { base: xfBase, partial: xfPartial, expanded: xfExpanded, ready: xfReady },
    errors,
  }
  if (errors.length) report.failures.push(`${name} console/page errors: ${errors.join(' | ')}`)
  await ctx.close()
}

await browser.close()
writeFileSync(resolve(OUT, 'smoke.json'), `${JSON.stringify(report, null, 2)}\n`)
const failed = report.failures.length > 0
console.log(JSON.stringify({ ok: !failed, failures: report.failures, viewports: Object.keys(report.viewports) }, null, 2))
process.exit(failed ? 1 : 0)
