import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const scratch = mkdtempSync(join(tmpdir(), 'ket2-newsw-'))
const ctx = await chromium.launchPersistentContext(join(scratch, 'profile'), { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, viewport: { width: 412, height: 915 } })
const p = ctx.pages()[0] ?? await ctx.newPage()
const errors = []
p.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 140)) })
p.on('pageerror', e => errors.push('pageerror:' + e.message.slice(0, 140)))
const t0 = Date.now()
await p.goto('https://ket2.pages.dev/', { waitUntil: 'domcontentloaded', timeout: 45000 })
let activated = null
for (let i = 0; i < 24; i++) {
  await p.waitForTimeout(1000)
  const s = await p.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration().catch(() => null)
    let cached = 0; for (const k of await caches.keys()) if (k.includes('workbox-precache')) cached = (await (await caches.open(k)).keys()).length
    return { active: r?.active?.state ?? null, installing: r?.installing?.state ?? null, controller: !!navigator.serviceWorker.controller, cached }
  }).catch(() => ({}))
  if (s.active === 'activated' && s.controller) { activated = { ...s, elapsedMs: Date.now() - t0 }; break }
  if (i === 23) activated = { ...s, elapsedMs: Date.now() - t0, timeout: true }
}
await p.evaluate(() => { location.hash = '#/me' })
await p.waitForFunction(() => /v0\.1\.31/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {})
await p.waitForTimeout(800)
const tClick = Date.now()
await p.locator('button:visible:has-text("检查更新")').first().click()
await p.waitForFunction(() => document.body.innerText.includes('已是最新版本'), null, { timeout: 8000 }).catch(() => {})
const checkMs = Date.now() - tClick
const checkText = await p.evaluate(() => [...new Set((document.body.innerText.match(/已是最新版本[^\n]*|当前 v[\d.]+/g) || []))].slice(0, 3))
const logBtn = p.locator('button:visible:has-text("更新记录")')
await logBtn.first().click(); await p.waitForTimeout(600)
const logText = await p.evaluate(() => { const ds = [...document.querySelectorAll('[role="dialog"]')].filter(d => d.getBoundingClientRect().height > 0); return ds.map(d => d.innerText.replace(/\n+/g, ' | ').slice(0, 260)).join(' || ') })
const result = { activated, checkMs, checkText, logText, errors }
writeFileSync('D:/test/ux-interaction-audit/prod-new-sw-check.json', JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await ctx.close()
