import { createRequire } from 'node:module'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const OUT = 'D:/test/ket2/tests/results/release-0.1.33-20261217-1833'
const BASE = 'https://ket2.pages.dev'
const scratch = mkdtempSync(join(tmpdir(), 'ket2-prod-lg-'))
const ctx = await chromium.launchPersistentContext(join(scratch, 'profile'), { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, viewport: { width: 412, height: 915 }, deviceScaleFactor: 1.5 })
const page = ctx.pages()[0] ?? await ctx.newPage()
const errs = []
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()) })
page.on('pageerror', (e) => errs.push(String(e)))
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {})
await page.waitForTimeout(8000)
const res = {}
res.version = await page.evaluate(() => (document.body.innerText.match(/v0\.1\.\d+/) || ['none'])[0])
res.probe = await page.evaluate(() => {
  const one = (s) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return { bg: c.backgroundImage.slice(0, 60), shadow: c.boxShadow.slice(0, 80), radius: c.borderRadius, backdrop: c.backdropFilter } }
  return { card: one('.card'), tabbar: one('.tabbar'), app: one('.app'), hero: one('.hero') }
})
await page.screenshot({ path: join(OUT, 'prod-412-home.png') })
await page.goto(`${BASE}/#/packs`, { waitUntil: 'domcontentloaded' }).catch(() => {})
await page.waitForSelector('.section-switch__item', { timeout: 20000 }).catch(() => {})
await page.waitForTimeout(1500)
res.sections = await page.evaluate(() => [...document.querySelectorAll('.section-switch__item')].map((e) => e.innerText.trim().split('\n')[0] + ':' + Math.round(e.getBoundingClientRect().height)).join(' | '))
res.switchHeight = await page.evaluate(() => { const e = document.querySelector('.section-switch'); return e ? Math.round(e.getBoundingClientRect().height) : null })
res.overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
await page.screenshot({ path: join(OUT, 'prod-412-packs.png') })
res.errors = errs.length
console.log(JSON.stringify(res, null, 1))
await ctx.close()
