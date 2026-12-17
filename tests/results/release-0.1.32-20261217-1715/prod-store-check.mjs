/**
 * 生产商店四分区核验（0.1.32 发布后，2026-12-17）。
 * 真实浏览器打开 https://ket2.pages.dev/#/packs：确认四个模块入口、逐个切换可见对应内容、0 console error，并截图。
 */
import { createRequire } from 'node:module'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')

const OUT_DIR = dirname(fileURLToPath(import.meta.url))
const BASE = 'https://ket2.pages.dev'
const EXPECT = ['背单词', '真题', '读课文', '口语']

const scratch = mkdtempSync(join(tmpdir(), 'ket2-store-check-'))
const context = await chromium.launchPersistentContext(join(scratch, 'profile'), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  viewport: { width: 1024, height: 768 },
  args: ['--no-first-run', '--no-default-browser-check'],
})
const page = context.pages()[0] ?? (await context.newPage())
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(String(e)))

const checks = []
const add = (name, ok, detail = '') => {
  checks.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`)
}

await page.goto(`${BASE}/#/packs`, { waitUntil: 'networkidle', timeout: 60000 })
await page.waitForSelector('.section-switch__item', { timeout: 30000 })
await page.waitForSelector('.pack-group', { timeout: 60000 })
await page.waitForTimeout(500)

const tabs = await page.locator('.section-switch__item').allInnerTexts()
add('四个分区入口', tabs.length === 4, tabs.map((t) => t.replace(/\s+/g, ' ').trim()).join(' / '))
for (const label of EXPECT) {
  add(`分区 ${label}`, tabs.some((t) => t.includes(label)))
}

await page.screenshot({ path: join(OUT_DIR, 'prod-store-1024.png'), fullPage: false })

for (let i = 0; i < 4; i += 1) {
  const tab = page.locator('.section-switch__item').nth(i)
  await tab.click()
  await page.waitForSelector('.pack-group', { timeout: 30000 })
  await page.waitForTimeout(500)
  const selected = await tab.getAttribute('aria-selected')
  const groups = await page.locator('.pack-group').count()
  const cards = await page.locator('.pack-card, .packs-grid > *').count().catch(() => 0)
  const label = EXPECT[i]
  const bodyText = await page.locator('.content').innerText()
  add(`切到「${label}」`, selected === 'true' && groups > 0 && bodyText.includes(label), `groups=${groups} cards=${cards}`)
  if (label === '真题') await page.screenshot({ path: join(OUT_DIR, 'prod-store-exam-1024.png'), fullPage: false })
}

// 手机宽度看四分区是否 2 列且无横向溢出
await page.setViewportSize({ width: 375, height: 812 })
await page.locator('.section-switch__item').first().click()
await page.waitForTimeout(400)
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
add('375 无横向溢出', overflow <= 0, `overflow=${overflow}`)
await page.screenshot({ path: join(OUT_DIR, 'prod-store-375.png'), fullPage: false })
add('全程 0 console error', errors.length === 0, errors.slice(0, 3).join(' | '))

const failed = checks.filter((c) => !c.ok)
writeFileSync(join(OUT_DIR, 'prod-store-check.json'), JSON.stringify({ base: BASE, at: new Date().toISOString(), checks, errors }, null, 2))
console.log(`\n${checks.length - failed.length}/${checks.length} 通过`)
await context.close()
process.exit(failed.length ? 1 : 0)
