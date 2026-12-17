import { createRequire } from 'node:module'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const { seed } = await import('file:///D:/test/ket2/scripts/lib/fixture-seed.mjs')
const BASE = 'http://127.0.0.1:5173'
const OUT = 'D:/test/ket2/tests/results/followup2-20261217/shots'
const LOG = []; const log = (...a) => { LOG.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); writeFileSync('D:/tmp/flows2.log', LOG.join('\n')) }
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ket2-f2-')), { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, viewport: { width: 412, height: 915 } })
const page = ctx.pages()[0] ?? await ctx.newPage(); page.setDefaultTimeout(4000)
const errs = []; page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) }); page.on('pageerror', e => errs.push(String(e)))
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1000); await seed(page)
const grab = async (label) => { const s = await page.evaluate(() => ({ hash: location.hash, text: document.body.innerText.replace(/\n/g, ' | ').slice(0, 240), btns: [...document.querySelectorAll('button')].map(b => (b.innerText || b.getAttribute('aria-label') || '').replace(/\n/g, ' ').trim().slice(0, 22)).filter(Boolean).slice(0, 24) })); log(label, s); return s }
// ---- speaking ----
await page.goto(`${BASE}/#/speaking`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(1800)
const cont = page.locator('button:has-text("继续对话")').first()
log('speaking cont', await cont.count())
if (await cont.count()) { await cont.click(); await page.waitForTimeout(1800) }
await grab('sp session')
for (let i = 0; i < 10; i++) {
  const h = await page.evaluate(() => location.hash)
  if (!h.startsWith('#/speaking/session')) break
  const useText = page.locator('button:has-text("用文字回答")').first()
  if (await useText.count()) { await useText.click().catch(() => {}); await page.waitForTimeout(300) }
  const ta = page.locator('textarea').first()
  if (await ta.count()) { await ta.fill('I like reading books at home.').catch(e => log('fill err', String(e).slice(0, 60))) }
  const prim = page.locator('.learn-foot .btn--primary').first()
  if (await prim.count() && !(await prim.isDisabled().catch(() => true))) { await prim.click().catch(e => log('sp prim err', String(e).slice(0, 60))) }
  await page.waitForTimeout(900)
  const st = await page.evaluate(() => ({ hash: location.hash, prim: document.querySelector('.learn-foot .btn--primary')?.textContent?.trim(), mic: !!document.querySelector('.mic'), textarea: !!document.querySelector('textarea'), phase: document.querySelector('.mic__state')?.textContent?.trim() }))
  log('sp loop', i, st)
}
await grab('sp after loop')
await page.screenshot({ path: join(OUT, 'flow-speaking-end.png') })
// ---- exam practice ----
await page.goto(`${BASE}/#/exam`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(1800)
await page.locator('button:has-text("KET 阅读 Part 1–5")').first().click().catch(e => log('exam pack click err', String(e).slice(0, 60))); await page.waitForTimeout(1500)
await grab('exam pack')
const part = page.locator('button:has-text("Part 3 · 长文阅读")').first()
log('part3', await part.count())
if (await part.count()) { await part.click().catch(e => log('part click err', String(e).slice(0, 60))); await page.waitForTimeout(1800) }
await grab('exam session start')
for (let i = 0; i < 12; i++) {
  const h = await page.evaluate(() => location.hash)
  if (!h.includes('/exam/practice')) break
  const st0 = await page.evaluate(() => ({ opts: document.querySelectorAll('.opt, .opts .opt').length, inputs: document.querySelectorAll('input:not([type=hidden]), textarea').length, btns: [...document.querySelectorAll('.learn-foot button, .qcard button, .surface-footer button')].map(b => b.textContent.replace(/\n/g, ' ').trim().slice(0, 18)).slice(0, 10) }))
  log('exam st', i, st0)
  const opt = page.locator('.opt, .opts .opt').first()
  if (await opt.count()) { await opt.click().catch(() => {}); await page.waitForTimeout(250) }
  const inp = page.locator('.qcard input:not([type=hidden]), .qcard textarea, .learn-main input[type=text]').first()
  if (await inp.count()) { await inp.fill('test').catch(() => {}) }
  // next/continue buttons
  for (const label of ['下一题', '继续', '提交答案', '提交本题', '确认']) {
    const b = page.locator(`button:has-text("${label}")`).first()
    if (await b.count() && !(await b.isDisabled().catch(() => true))) { await b.click().catch(() => {}); break }
  }
  await page.waitForTimeout(700)
}
await grab('exam after loop')
await page.screenshot({ path: join(OUT, 'flow-exam-end.png') })
log('errors', errs.length, errs.slice(0, 5).join(' | '))
await ctx.close()
