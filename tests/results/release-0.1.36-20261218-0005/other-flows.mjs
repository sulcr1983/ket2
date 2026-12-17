import { createRequire } from 'node:module'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const { seed } = await import('file:///D:/test/ket2/scripts/lib/fixture-seed.mjs')
const BASE = 'http://127.0.0.1:5173'
const OUT = 'D:/test/ket2/tests/results/followup2-20261217/shots'
const LOG = []; const log = (...a) => { LOG.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); writeFileSync('D:/tmp/other-flows.log', LOG.join('\n')) }
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ket2-of-')), { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, viewport: { width: 412, height: 915 } })
const page = ctx.pages()[0] ?? await ctx.newPage(); page.setDefaultTimeout(5000)
const errs = []; page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) }); page.on('pageerror', e => errs.push(String(e)))
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1000); await seed(page)
const snap = async (label) => {
  const s = await page.evaluate(() => ({ hash: location.hash, text: (document.querySelector('.content')?.innerText || document.body.innerText).replace(/\n/g, ' | ').slice(0, 260), btns: [...document.querySelectorAll('.screen button, .col-a button')].map(b => (b.innerText || b.getAttribute('aria-label') || '').replace(/\n/g, ' ').trim().slice(0, 26)).filter(Boolean).slice(0, 22) }))
  log(label, s); return s
}
// ===== 真题 =====
await page.goto(`${BASE}/#/exam`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(1800)
await snap('exam home')
await page.locator('button:has-text("练习")').first().click().catch(e => log('exam practice click err', String(e).slice(0, 80)))
await page.waitForTimeout(1800)
await snap('exam session')
// answer loop
for (let i = 0; i < 30; i++) {
  const s = await page.evaluate(() => ({ hash: location.hash, opts: document.querySelectorAll('.opts .opt, .opt, .exam-opt').length, input: !!document.querySelector('input:not([type=hidden]), textarea'), primary: [...document.querySelectorAll('.screen button')].map(b => b.innerText.replace(/\n/g, ' ').trim()).filter(t => /提交|下一题|继续|完成|交卷|下一/.test(t)).slice(0, 4) }))
  log('exam loop', i, s)
  if (!s.hash.includes('/exam/practice')) break
  const opt = page.locator('.opt, .opts .opt, .exam-opt').first()
  if (await opt.count()) { await opt.click().catch(() => {}); await page.waitForTimeout(250) }
  const inp = page.locator('input:not([type=hidden]), textarea').first()
  if (await inp.count()) { await inp.fill('test').catch(() => {}) }
  const next = page.locator('button:has-text("提交"), button:has-text("下一题"), button:has-text("继续"), button:has-text("完成")').last()
  if (await next.count() && !(await next.isDisabled().catch(() => true))) await next.click().catch(() => {})
  await page.waitForTimeout(500)
}
await snap('exam after')
await page.screenshot({ path: join(OUT, 'flow-exam.png') })
// ===== 口语 =====
await page.goto(`${BASE}/#/speaking`, { waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(1800)
await snap('speaking home')
const sp = page.locator('button:has-text("继续练习"), button:has-text("开始练习"), button:has-text("开始对话")').first()
log('sp btn', await sp.count(), await sp.allInnerTexts().catch(() => []))
if (await sp.count()) { await sp.click().catch(e => log('sp click err', String(e).slice(0, 80))); await page.waitForTimeout(2000) }
await snap('speaking after click')
await page.screenshot({ path: join(OUT, 'flow-speaking.png') })
log('errors', errs.length, errs.slice(0, 5).join(' | '))
await ctx.close()
