import { createRequire } from 'node:module'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const { seed } = await import('file:///D:/test/ket2/scripts/lib/fixture-seed.mjs')
const OUT = 'D:/test/ket2/tests/results/followup2-20261217/shots'
const BASE = 'http://127.0.0.1:5173'
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ket2-cn2-')), { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, viewport: { width: 412, height: 915 } })
const page = ctx.pages()[0] ?? await ctx.newPage(); page.setDefaultTimeout(5000)
const errs = []; page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) }); page.on('pageerror', e => errs.push(String(e)))
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1000); await seed(page)
for (const [kind, url, prefix] of [
  ['multi', `${BASE}/#/learn/ket-core-parts/card?kind=new&part=p1`, 'm'],
  ['single', `${BASE}/#/learn/ket-core-parts/card?kind=drill&eids=e_pifhly6r`, 's'],
]) {
  await page.goto(url, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(2000)
  for (const [w, h, name] of [[375, 812, '375'], [412, 915, '412'], [768, 1024, '768'], [1024, 768, '1024']]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500)
    await page.screenshot({ path: join(OUT, `card-${prefix}-${name}.png`) })
    const g = await page.evaluate(() => {
      const q = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), x: Math.round(r.x) } }
      const c = document.querySelector('.learn-col'); const card = document.querySelector('.card--word'); const foot = document.querySelector('.learn-foot'); const main = document.querySelector('.learn-main')
      return { word: document.querySelector('.stem__word')?.textContent, card: q('.card--word'), footTop: foot ? Math.round(foot.getBoundingClientRect().top) : null, vh: innerHeight, scrollH: main?.scrollHeight, clientH: main?.clientHeight, colH: c ? Math.round(c.getBoundingClientRect().height) : null, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }
    })
    console.log(`${prefix}-${name}`, JSON.stringify(g))
  }
}
await ctx.close(); console.log('errors', errs.length, errs.slice(0, 3).join(' | '))
