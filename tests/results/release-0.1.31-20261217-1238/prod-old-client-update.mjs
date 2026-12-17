import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const DIR = 'D:/test/ux-interaction-audit/profile-0130b'
const ctx = await chromium.launchPersistentContext(DIR, { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, viewport: { width: 412, height: 915 } })
const p = ctx.pages()[0] ?? await ctx.newPage()
const errors = []; let loads = 0; const toasts = []
p.on('load', () => { loads += 1 })
p.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)) })
p.on('pageerror', e => errors.push('pageerror:' + e.message.slice(0, 160)))
const t0 = Date.now()
const state = () => p.evaluate(async () => {
  const r = await navigator.serviceWorker.getRegistration().catch(() => null)
  const toast = document.querySelector('.update-toast')?.innerText.replace(/\s+/g, ' ').trim() || ''
  const script = document.querySelector('script[type="module"]')?.getAttribute('src') || ''
  let cached = 0; for (const k of await caches.keys()) if (k.includes('workbox-precache')) cached = (await (await caches.open(k)).keys()).length
  return { entry: script, versionText: (document.body.innerText.match(/v\d+\.\d+\.\d+/) || [''])[0], swActive: r?.active?.state ?? null, installing: r?.installing?.state ?? null, controller: !!navigator.serviceWorker.controller, cached, toast, hash: location.hash }
})
await p.goto('https://ket2.pages.dev/', { waitUntil: 'domcontentloaded', timeout: 45000 })
await p.waitForFunction(() => !!document.querySelector('.app'), null, { timeout: 20000 })
await p.waitForTimeout(1200)
const first = await state()
let updated = null; let lastToast = ''
for (let i = 0; i < 60; i++) {
  await p.waitForTimeout(1000)
  let s
  try { s = await state() } catch { continue }
  if (s.toast && s.toast !== lastToast) { lastToast = s.toast; toasts.push(s.toast) }
  const entryChanged = first.entry.includes('BNzTa5Ba') && s.entry.includes('GdGfsjhQ')
  if (entryChanged && loads > 1) { updated = { ...s, elapsedMs: Date.now() - t0, loads }; break }
}
// navigate to Me & verify
await p.evaluate(() => { location.hash = '#/me' }).catch(() => {})
await p.waitForFunction(() => /v0\.1\.31/.test(document.body.innerText), null, { timeout: 15000 }).catch(() => {})
await p.waitForTimeout(1000)
const me = await p.evaluate(() => ({ version: (document.body.innerText.match(/v\d+\.\d+\.\d+/) || [''])[0], hasNewEntry: document.body.innerText.includes('更新更快更无感'), hash: location.hash }))
// open update log sheet via real click on visible button
const logBtn = p.locator('button:visible:has-text("更新记录")')
let logText = ''
if (await logBtn.count()) {
  await logBtn.first().click()
  await p.waitForTimeout(700)
  logText = await p.evaluate(() => { const ds = [...document.querySelectorAll('[role="dialog"]')].filter(d => d.getBoundingClientRect().height > 0); return ds.map(d => d.innerText.replace(/\n+/g, ' | ').slice(0, 220)).join(' || ') })
}
const result = { initial: first, updated, finalLoads: loads, me, logText, toasts, errors }
writeFileSync('D:/test/ux-interaction-audit/prod-old-client-update.json', JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await ctx.close()
