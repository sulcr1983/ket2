import { appendFileSync } from 'node:fs'
import { loadChromium, findChrome } from 'file:///D:/test/ket2/scripts/lib/page-audit.mjs'
const BASE = 'http://127.0.0.1:4173'
const SW = 'D:/test/ux-interaction-audit/dist-test3/sw.js'
const out = {}
const browser = await loadChromium().launch({ executablePath: findChrome(), headless: true })

async function waitControlled(p) {
  await p.waitForFunction(async () => {
    if (!('serviceWorker' in navigator)) return false
    const reg = await navigator.serviceWorker.getRegistration()
    return Boolean(reg && reg.active && navigator.serviceWorker.controller)
  }, null, { timeout: 15000 }).catch(() => {})
}
function watchToast(p, state) {
  p.exposeFunction('__toastSeen', (t) => { state.toasts.push(t) }).catch(() => {})
  return p.evaluate(() => {
    const mo = new MutationObserver(() => {
      const el = document.querySelector('.update-toast')
      if (el) window.__toastSeen((el.innerText || '').replace(/\s+/g, ' ').trim())
    })
    mo.observe(document.body, { childList: true, subtree: true, characterData: true })
  }).catch(() => {})
}
async function waitReload(p, loadsRef, ms) {
  const start = loadsRef.n
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    if (loadsRef.n > start) return Date.now() - t0
    await p.waitForTimeout(80)
  }
  return -1
}

// A: safe page (#/me) auto silent update on focus
{
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } })
  const p = await ctx.newPage()
  const loads = { n: 0 }; const errors = []; const toast = { toasts: [] }
  p.on('load', () => { loads.n += 1 })
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 140)) })
  p.on('pageerror', e => errors.push('pageerror:' + e.message.slice(0, 140)))
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => /v0\.1\.31/.test(document.body.innerText), null, { timeout: 20000 }).catch(() => {})
  await waitControlled(p)
  await watchToast(p, toast)
  await p.waitForTimeout(6500) // 越过 5s 节流
  const baseLoads = loads.n
  appendFileSync(SW, `\n// rev-A-${Date.now()}\n`)
  const t0 = Date.now()
  await p.evaluate(() => window.dispatchEvent(new Event('focus')))
  const reloadMs = await waitReload(p, loads, 9000)
  await p.waitForTimeout(1200)
  const after = await p.evaluate(() => ({ hash: location.hash, text: (document.body.innerText.match(/v\d+\.\d+\.\d+/) || [''])[0] }))
  out.meAutoFocus = { baseLoads, loads: loads.n, reloadMs: reloadMs < 0 ? -1 : Date.now() - (Date.now() - reloadMs), reloaded: reloadMs >= 0, reloadElapsedMs: reloadMs, after, toasts: [...new Set(toast.toasts)], errors }
  await ctx.close()
}

// B: excluded page (#/packs) defers; navigating to safe page applies silently
{
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } })
  const p = await ctx.newPage()
  const loads = { n: 0 }; const errors = []; const toast = { toasts: [] }
  p.on('load', () => { loads.n += 1 })
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 140)) })
  await p.goto(`${BASE}/#/packs`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2500)
  await waitControlled(p)
  await watchToast(p, toast)
  await p.waitForTimeout(6500)
  const before = loads.n
  appendFileSync(SW, `\n// rev-B-${Date.now()}\n`)
  await p.evaluate(() => window.dispatchEvent(new Event('focus')))
  await p.waitForTimeout(2500)
  const afterFlip = loads.n
  await p.evaluate(() => { location.hash = '#/' })
  const reloadMs = await waitReload(p, loads, 6000)
  await p.waitForTimeout(1000)
  const final = await p.evaluate(() => ({ hash: location.hash, controller: !!navigator.serviceWorker.controller }))
  out.packsDeferred = { before, afterFlip, loadsAfterHome: loads.n, deferred: afterFlip === before, reloadedOnHome: reloadMs >= 0, reloadElapsedMs: reloadMs, final, toasts: [...new Set(toast.toasts)], errors }
  await ctx.close()
}

// C: manual check on Me page with new version available → reload
{
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } })
  const p = await ctx.newPage()
  const loads = { n: 0 }; const errors = []; const toast = { toasts: [] }
  p.on('load', () => { loads.n += 1 })
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 140)) })
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => /v0\.1\.31/.test(document.body.innerText), null, { timeout: 20000 }).catch(() => {})
  await waitControlled(p)
  await watchToast(p, toast)
  await p.waitForTimeout(6500)
  const before = loads.n
  appendFileSync(SW, `\n// rev-C-${Date.now()}\n`)
  const t0 = Date.now()
  await p.locator('button:has-text("检查更新")').first().click()
  const reloadMs = await waitReload(p, loads, 8000)
  const elapsed = Date.now() - t0
  await p.waitForTimeout(800)
  const after = await p.evaluate(() => ({ hash: location.hash, text: (document.body.innerText.match(/v\d+\.\d+\.\d+/) || [''])[0] }))
  out.manualCheckUpdate = { before, loads: loads.n, reloaded: reloadMs >= 0, elapsedMs: elapsed, after, toasts: [...new Set(toast.toasts)], errors }
  await ctx.close()
}

// D: fresh install never reloads itself (D-173 via workbox isUpdate)
{
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } })
  const p = await ctx.newPage()
  const loads = { n: 0 }; const errors = []
  p.on('load', () => { loads.n += 1 })
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 140)) })
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(6000)
  const state = await p.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); return { controller: !!navigator.serviceWorker.controller, active: reg?.active?.state } })
  out.freshInstall = { loads: loads.n, state, errors }
  await ctx.close()
}

await browser.close()
console.log(JSON.stringify(out, null, 2))
