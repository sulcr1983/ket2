import { createRequire } from 'node:module'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const { seed } = await import('file:///D:/test/ket2/scripts/lib/fixture-seed.mjs')
const OUT = 'D:/test/ket2/tests/results/followup2-20261217/shots'
const BASE = 'http://127.0.0.1:5173'
const LOG=[];const log=(...a)=>{LOG.push(a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' '));writeFileSync('D:/tmp/verify-r2.log',LOG.join('\n'))}
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ket2-vr2-')), { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, viewport: { width: 1024, height: 768 } })
const page = ctx.pages()[0] ?? await ctx.newPage(); page.setDefaultTimeout(6000)
const errs = []; page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) }); page.on('pageerror', e => errs.push(String(e)))
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1000); await seed(page)
// module homes at 1024
for (const [path, name] of [['/reading','reading'],['/exam','exam'],['/speaking','speaking']]) {
  await page.goto(`${BASE}/#${path}`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(1800)
  await page.screenshot({ path: join(OUT, `home-${name}-1024-v2.png`) })
  log('home-'+name, await page.evaluate(() => {
    const q = s => { const e=document.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),b:Math.round(r.bottom)} }
    const c = document.querySelector('.content')
    return { disp: getComputedStyle(c).display, cols: getComputedStyle(c).gridTemplateColumns, colA: q('.content > .col-a'), colB: q('.content > .col-b'), grid: document.querySelector('.col-a > .parts-grid') ? getComputedStyle(document.querySelector('.col-a > .parts-grid')).gridTemplateColumns : null, overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth, scrollH: c.scrollHeight, clientH: c.clientHeight }
  }))
}
await page.goto(`${BASE}/#/reading`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(1600)
await page.locator('.content').evaluate(e => { e.scrollTop = 0 }); await page.waitForTimeout(300)
await page.screenshot({ path: join(OUT, 'home-reading-1024-v2-top.png') })
// reader with audio enabled passage at 1024: check bar at last sentence
await page.goto(`${BASE}/#/reading/passage/ket-passages-2026/cefr-a2-1-s2`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(1800)
log('reader-1024', await page.evaluate(() => {
  const q=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),b:Math.round(r.bottom)}}
  return { status: document.querySelector('.reader-bar__status')?.textContent?.trim(), barBtn: document.querySelector('.reader-bar .btn--secondary')?.textContent?.trim(), bar: q('.reader-bar'), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }
}))
// jump to last sentence via next button clicks
for (let i = 0; i < 8; i++) {
  const nx = page.locator('button[aria-label="下一句"]')
  if (await nx.isDisabled().catch(() => true)) break
  await nx.click().catch(() => {}); await page.waitForTimeout(250)
}
log('reader last', await page.evaluate(() => ({ statusEl: document.querySelector('.reader-bar__status')?.textContent?.trim() ?? null, barBtn: document.querySelector('.reader-bar .btn--secondary')?.textContent?.trim() ?? null })))
await page.screenshot({ path: join(OUT, 'reader-1024-last.png') })
// click bar 完成本篇
await page.locator('.reader-bar .btn--secondary').click().catch(e => log('fin err', String(e).slice(0,80)))
await page.waitForTimeout(1600)
log('done', await page.evaluate(() => ({ hash: location.hash, title: document.querySelector('.topbar__title')?.innerText.replace(/\n/g,' '), actionsInA: !!document.querySelector('.col-a .btn--primary'), nextY: document.querySelector('.col-a .btn--primary')?.getBoundingClientRect().y, text: document.body.innerText.replace(/\n/g,' | ').slice(0,160) })))
await page.screenshot({ path: join(OUT, 'done-1024-v2.png') })
// completed passage reopen should start at sentence 1
await page.goto(`${BASE}/#/reading/passage/ket-passages-2026/cefr-a2-1-s2`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(1500)
await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(1800)
log('reopen completed', await page.evaluate(() => ({ title: document.querySelector('.topbar__title')?.innerText.replace(/\n/g,' '), status: document.querySelector('.reader-bar__status')?.textContent?.trim(), barBtn: document.querySelector('.reader-bar .btn--secondary')?.textContent?.trim() ?? null })))
log('errors', errs.length, errs.slice(0,4).join(' | '))
await ctx.close()
