import { createRequire } from 'node:module'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const OUT = 'D:/test/ket2/tests/results/release-0.1.36-20261218-0005'
const BASE = 'https://ket2.pages.dev'
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ket2-pr2-')), { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, viewport: { width: 1024, height: 768 } })
const page = ctx.pages()[0] ?? await ctx.newPage(); page.setDefaultTimeout(15000)
const errs = []; page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) }); page.on('pageerror', e => errs.push(String(e)))
const out = {}
await page.goto(`${BASE}/#/reading`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(6000)
const inst = page.locator('button:has-text("安装课文包"), button:has-text("更新课文包")').first()
if (await inst.count()) { await inst.click(); await page.waitForTimeout(9000) }
out.home1024 = await page.evaluate(() => {
  const q = s => { const e=document.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)} }
  const c = document.querySelector('.content')
  return { disp: getComputedStyle(c).display, cols: getComputedStyle(c).gridTemplateColumns, colA: q('.content > .col-a'), colB: q('.content > .col-b'), listCols: document.querySelector('.col-a > .parts-grid') ? getComputedStyle(document.querySelector('.col-a > .parts-grid')).gridTemplateColumns : null, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }
})
await page.screenshot({ path: join(OUT, 'prod-reading-1024.png') })
// mobile flow
await page.setViewportSize({ width: 412, height: 915 })
await page.locator('button:has-text("开始阅读"), button:has-text("继续阅读")').first().click().catch(() => {}); await page.waitForTimeout(3000)
out.reader = await page.evaluate(() => ({ hash: location.hash, status: document.querySelector('.reader-bar__status')?.textContent?.trim() ?? null, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }))
// go to last sentence
for (let i = 0; i < 20; i++) {
  const nx = page.locator('button[aria-label="下一句"]')
  if (!(await nx.count()) || await nx.isDisabled().catch(() => true)) break
  await nx.click().catch(() => {}); await page.waitForTimeout(200)
}
out.last = await page.evaluate(() => ({ status: document.querySelector('.reader-bar__status')?.textContent?.trim() ?? null, barBtn: document.querySelector('.reader-bar .btn--secondary')?.textContent?.trim() ?? null }))
const barBtn = page.locator('.reader-bar .btn--secondary')
if (await barBtn.count()) { await barBtn.click().catch(() => {}); await page.waitForTimeout(2500) }
out.done = await page.evaluate(() => {
  const q=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {y:Math.round(r.y),x:Math.round(r.x),w:Math.round(r.width)}}
  return { title: document.querySelector('.topbar__title')?.innerText.replace(/\n/g,' '), next: q('.col-a .btn--primary'), list: q('.col-a .btn--secondary') }
})
await page.screenshot({ path: join(OUT, 'prod-reading-done-412.png') })
// reopen same passage -> should start at sentence 1
const hash = await page.evaluate(() => location.hash)
await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(3000)
out.reopen = await page.evaluate(() => ({ hash: location.hash, status: document.querySelector('.reader-bar__status')?.textContent?.trim() ?? null }))
// module homes at 1024
await page.setViewportSize({ width: 1024, height: 768 })
for (const [path, name] of [['/exam','exam'],['/speaking','speaking']]) {
  await page.goto(`${BASE}/#${path}`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(3500)
  out[name+'1024'] = await page.evaluate(() => {
    const c=document.querySelector('.content'); const a=document.querySelector('.content > .col-a'); const b=document.querySelector('.content > .col-b')
    return { disp: getComputedStyle(c).display, tracks: getComputedStyle(c).gridTemplateColumns.split(' ').length, aW: a?Math.round(a.getBoundingClientRect().width):null, bW: b?Math.round(b.getBoundingClientRect().width):null, bY: b?Math.round(b.getBoundingClientRect().y):null, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }
  })
}
out.errors = errs.length
console.log(JSON.stringify(out, null, 1))
await ctx.close()
