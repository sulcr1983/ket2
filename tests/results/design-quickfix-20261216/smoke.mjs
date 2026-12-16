#!/usr/bin/env node
/**
 * T-176 / D-217 headed 本地冒烟：列表页 VocabPage + 设置页 MePage 快改样板。
 * 前置：npm run dev（http://localhost:5173）。输出 smoke.json 与两张页面的 412/768 截图。
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findChrome, loadChromium } from '../../../scripts/lib/page-audit.mjs'
import { seed } from '../../../scripts/lib/fixture-seed.mjs'

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)), '..')
const BASE = process.env.PAGE_BASE || 'http://localhost:5173'
const OUT = resolve(ROOT, 'tests/results/design-quickfix-20261216')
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

const MINIMAL_BACKUP = JSON.stringify({
  format: 'xiaos3-backup',
  version: 1,
  exportedAt: 0,
  meta: {},
  cards: [],
  reviews: [],
  events: [],
  pet: null,
  settings: [],
  wordDay: [],
  partProgress: [],
})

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

  /* ---------- 列表页 VocabPage ---------- */
  await goto(page, '/words/list', '.vlist__row')
  const vocabBefore = await page.evaluate(() => ({
    summary: document.querySelector('.list-summary .meta')?.textContent.trim() ?? null,
    clearButtons: document.querySelectorAll('.list-summary .link').length,
    rows: document.querySelectorAll('.vlist__row').length,
    ariaPressed: document.querySelectorAll('.col-a button.chip[aria-pressed]').length,
    rowLabel: document.querySelector('.vlist__row')?.getAttribute('aria-label') ?? null,
    primary: [...document.querySelectorAll('.btn--primary')].filter((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    }).length,
    overflow: document.documentElement.scrollWidth > window.innerWidth,
  }))
  await page.screenshot({ path: resolve(OUT, `${name}-vocab.png`) })

  await page.locator('.col-a .row[role="group"] button.chip').nth(1).click()
  await page.waitForTimeout(500)
  const vocabFiltered = await page.evaluate(() => {
    const clear = document.querySelector('.list-summary .link')
    const r = clear?.getBoundingClientRect()
    return {
      summary: document.querySelector('.list-summary .meta')?.textContent.trim() ?? null,
      clearText: clear?.textContent.trim() ?? null,
      clearSize: r ? { w: Math.round(r.width), h: Math.round(r.height) } : null,
      pressedStates: [...document.querySelectorAll('.col-a .row[role="group"] button.chip')].map(
        (b) => b.getAttribute('aria-pressed'),
      ),
    }
  })
  await page.screenshot({ path: resolve(OUT, `${name}-vocab-filtered.png`) })

  await page.locator('.list-summary .link').click()
  await page.waitForTimeout(500)
  const vocabReset = await page.evaluate(() => ({
    summary: document.querySelector('.list-summary .meta')?.textContent.trim() ?? null,
    clear: Boolean(document.querySelector('.list-summary .link')),
    pressedAll: document.querySelector('.col-a .row[role="group"] button.chip')?.getAttribute('aria-pressed'),
  }))

  assert(vocabBefore.summary?.startsWith('共 ') && vocabBefore.summary.endsWith(' 词'), `${name} vocab summary initial: ${vocabBefore.summary}`)
  assert(vocabBefore.clearButtons === 0, `${name} vocab clear button should be hidden without filters`)
  assert(vocabBefore.rows > 0, `${name} vocab rows missing`)
  assert(vocabBefore.ariaPressed >= 4, `${name} vocab filter chips missing aria-pressed: ${vocabBefore.ariaPressed}`)
  assert(Boolean(vocabBefore.rowLabel && vocabBefore.rowLabel.includes('，')), `${name} vocab row aria-label: ${vocabBefore.rowLabel}`)
  assert(vocabBefore.primary === 0, `${name} vocab should have 0 visible primary buttons, got ${vocabBefore.primary}`)
  assert(!vocabBefore.overflow, `${name} vocab horizontal overflow`)
  assert(vocabFiltered.summary?.startsWith('筛选后 ') && vocabFiltered.summary.includes(' / 共 '), `${name} vocab summary filtered: ${vocabFiltered.summary}`)
  assert(vocabFiltered.clearText === '清空筛选', `${name} vocab clear text: ${vocabFiltered.clearText}`)
  assert(vocabFiltered.clearSize && vocabFiltered.clearSize.w >= 44 && vocabFiltered.clearSize.h >= 44, `${name} vocab clear size: ${JSON.stringify(vocabFiltered.clearSize)}`)
  assert(
    vocabFiltered.pressedStates[0] === 'false' && vocabFiltered.pressedStates[1] === 'true',
    `${name} vocab filter aria-pressed: ${JSON.stringify(vocabFiltered.pressedStates)}`,
  )
  assert(vocabReset.summary === vocabBefore.summary && !vocabReset.clear && vocabReset.pressedAll === 'true', `${name} vocab reset failed: ${JSON.stringify(vocabReset)}`)

  /* ---------- 设置页 MePage ---------- */
  await goto(page, '/me', '.content .card')
  const meBase = await page.evaluate(() => ({
    primary: [...document.querySelectorAll('.btn--primary')].filter((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    }).length,
    banners: document.querySelectorAll('.banner').length,
    tintBanners: document.querySelectorAll('.card--tint .banner').length,
    quotaPressed: document.querySelectorAll('.card--tint button.chip[aria-pressed]').length,
    overflow: document.documentElement.scrollWidth > window.innerWidth,
    role: document.querySelector('.hero') ? 'hero' : 'none',
  }))
  await page.screenshot({ path: resolve(OUT, `${name}-me.png`) })

  await page.locator('.card--tint .row button.chip:not(.is-on)').first().click()
  await page.waitForTimeout(450)
  const meSaved = await page.evaluate(() => {
    const b = document.querySelector('.card--tint .banner')
    if (!b) return null
    const cs = getComputedStyle(b)
    return {
      cls: b.className,
      role: b.getAttribute('role'),
      text: b.textContent.trim(),
      icon: Boolean(b.querySelector('svg')),
      bg: cs.backgroundColor,
      border: cs.borderTopColor,
    }
  })
  await page.screenshot({ path: resolve(OUT, `${name}-me-saved.png`) })
  await page.waitForTimeout(1700)
  const meSavedGone = await page.evaluate(() => !document.querySelector('.card--tint .banner'))

  const quotaInput = page.locator('.card--tint input.input--num').first()
  await quotaInput.fill('0')
  await quotaInput.press('Enter')
  await page.waitForTimeout(450)
  const meError = await page.evaluate(() => {
    const b = document.querySelector('.card--tint .banner')
    if (!b) return null
    const cs = getComputedStyle(b)
    return {
      cls: b.className,
      role: b.getAttribute('role'),
      text: b.textContent.trim(),
      bg: cs.backgroundColor,
      inputVal: document.querySelector('.card--tint input.input--num')?.value ?? null,
    }
  })

  const fileInput = page.locator('input[type="file"]')
  await fileInput.setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{'),
  })
  await page.waitForTimeout(450)
  const importInvalid = await page.evaluate(() => {
    const banners = [...document.querySelectorAll('.banner--error')].map((b) => ({
      role: b.getAttribute('role'),
      text: b.textContent.trim(),
    }))
    return banners.find((b) => b.text.includes('JSON')) ?? null
  })

  await fileInput.setInputFiles({
    name: 'minimal-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(MINIMAL_BACKUP),
  })
  await page.waitForTimeout(500)
  const pendingMerge = await page.evaluate(() => {
    const confirmBtn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('确认合并导入'))
    const stack = document.querySelector('.banner--stack')
    const r = stack?.getBoundingClientRect()
    return {
      confirmCls: confirmBtn?.className ?? null,
      primary: [...document.querySelectorAll('.btn--primary')].filter((el) => {
        const r2 = el.getBoundingClientRect()
        return r2.width > 0 && r2.height > 0
      }).length,
      stackCls: stack?.className ?? null,
      stackFits: Boolean(stack && r && r.right <= window.innerWidth && stack.scrollWidth <= stack.clientWidth + 1),
    }
  })
  const pendingCard = page.locator('.card', { hasText: '已读取' })
  await pendingCard.locator('button.chip', { hasText: '完整替换' }).click()
  await page.waitForTimeout(250)
  const pendingReplace = await page.evaluate(() => {
    const confirmBtn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('确认完整替换'))
    return {
      confirmCls: confirmBtn?.className ?? null,
      primary: [...document.querySelectorAll('.btn--primary')].filter((el) => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.height > 0
      }).length,
    }
  })
  await page.screenshot({ path: resolve(OUT, `${name}-me-pending.png`) })
  await pendingCard.locator('button.btn', { hasText: '取消' }).click()
  await page.waitForTimeout(250)
  const pendingCanceled = await page.evaluate(
    () => ![...document.querySelectorAll('button')].some((b) => b.textContent.includes('确认完整替换')),
  )

  assert(meBase.primary === 1, `${name} me should have exactly 1 primary button, got ${meBase.primary}`)
  assert(meBase.tintBanners === 0, `${name} me should have no message banner at rest, got ${meBase.tintBanners}`)
  assert(meBase.quotaPressed >= 4, `${name} me quota chips missing aria-pressed: ${meBase.quotaPressed}`)
  assert(!meBase.overflow, `${name} me horizontal overflow`)
  assert(meSaved?.role === 'status' && meSaved.cls.includes('banner--ok') && meSaved.icon && meSaved.text.startsWith('已保存'), `${name} me saved banner: ${JSON.stringify(meSaved)}`)
  assert(meSaved?.bg !== 'rgb(234, 244, 238)', `${name} me ok banner blends into tint card: ${meSaved?.bg}`)
  assert(meSavedGone, `${name} me saved banner did not auto dismiss`)
  assert(meError?.role === 'alert' && meError.cls.includes('banner--error') && meError.inputVal !== '0', `${name} me error banner: ${JSON.stringify(meError)}`)
  assert(importInvalid?.role === 'alert' && importInvalid.text === '文件不是有效的 JSON', `${name} me import invalid alert: ${JSON.stringify(importInvalid)}`)
  assert(pendingMerge.confirmCls?.includes('btn--list') && pendingMerge.primary === 1, `${name} me pending merge: ${JSON.stringify(pendingMerge)}`)
  assert(pendingMerge.stackCls?.includes('banner--stack') && pendingMerge.stackFits, `${name} me pending import layout overflows: ${JSON.stringify(pendingMerge)}`)
  assert(pendingReplace.confirmCls?.includes('btn--danger') && pendingReplace.primary === 1, `${name} me pending replace: ${JSON.stringify(pendingReplace)}`)
  assert(pendingCanceled, `${name} me cancel import did not clear pending state`)

  report.viewports[name] = {
    vocab: { before: vocabBefore, filtered: vocabFiltered, reset: vocabReset },
    me: { base: meBase, saved: meSaved, savedGone: meSavedGone, error: meError, importInvalid, pendingMerge, pendingReplace, pendingCanceled },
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
