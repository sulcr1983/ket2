import { createRequire } from 'node:module'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const { seed } = await import('file:///D:/test/ket2/scripts/lib/fixture-seed.mjs')
const OUT = 'D:/test/ket2/tests/results/followup2-20261217/shots'
const BASE = 'http://127.0.0.1:5173'
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ket2-vrm-')), { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, viewport: { width: 375, height: 812 } })
const page = ctx.pages()[0] ?? await ctx.newPage(); page.setDefaultTimeout(6000)
const errs = []; page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) }); page.on('pageerror', e => errs.push(String(e)))
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1000); await seed(page)
await page.goto(`${BASE}/#/reading/passage/ket-passages-2026/cefr-a2-1-s2`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(1800)
for (let i = 0; i < 8; i++) {
  const nx = page.locator('button[aria-label="下一句"]')
  if (await nx.isDisabled().catch(() => true)) break
  await nx.click().catch(() => {}); await page.waitForTimeout(250)
}
console.log('bar 375', await page.evaluate(() => {
  const b = document.querySelector('.reader-bar'); const r = b.getBoundingClientRect()
  const kids = [...b.children].map(e => { const x=e.getBoundingClientRect(); return { t: (e.innerText||e.getAttribute('aria-label')||'').replace(/\n/g,' ').trim().slice(0,10), x: Math.round(x.x), w: Math.round(x.width), r: Math.round(x.right) } })
  return { w: Math.round(r.width), h: Math.round(r.height), kids, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, barOverflow: b.scrollWidth - b.clientWidth }
}))
await page.screenshot({ path: join(OUT, 'reader-375-last.png') })
await page.locator('.reader-bar .btn--secondary').click().catch(e => console.log('err', String(e).slice(0,60)))
await page.waitForTimeout(1600)
await page.screenshot({ path: join(OUT, 'done-375-v2.png') })
console.log('done 375', await page.evaluate(() => {
  const q=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {y:Math.round(r.y),b:Math.round(r.bottom),x:Math.round(r.x),w:Math.round(r.width)}}
  return { next: q('.col-a .btn--primary'), list: q('.col-a .btn--secondary'), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, vh: innerHeight }
}))
console.log('errors', errs.length, errs.slice(0,3).join(' | '))
await ctx.close()
