import { createRequire } from 'node:module'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const { seed } = await import('file:///D:/test/ket2/scripts/lib/fixture-seed.mjs')
const BASE = 'http://127.0.0.1:5173'
const OUT = 'D:/test/ket2/tests/results/resume-shots-20261218/out2'
mkdirSync(OUT, { recursive: true })

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ket2-rs5-')), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2
})
const page = ctx.pages()[0] ?? await ctx.newPage()
page.setDefaultTimeout(6000)
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {})
await page.waitForTimeout(1000)
await seed(page)
// 等资源准备完成（首屏从"正在准备"变成"开始学习"）
await page.waitForFunction(() => !document.body.innerText.includes('正在准备学习资源'), null, { timeout: 15000 }).catch(() => {})
await page.waitForTimeout(800)

const errors = []
page.on('pageerror', e => errors.push(String(e)))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
async function go(hash, wait = 1500) {
  await page.goto(`${BASE}/${hash}`, { waitUntil: 'domcontentloaded' }).catch(() => {})
  await page.waitForTimeout(wait)
}
async function snap(name, waitText) {
  if (waitText) await page.waitForFunction(t => !document.body.innerText.includes(t), waitText, { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(OUT, name + '.png') })
  const info = await page.evaluate(() => (document.querySelector('main')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 100))
  console.log('SHOT', name, info)
}

await go('#/', 2000); await snap('01-平板首页', '正在准备学习资源')
await go('#/words'); await snap('02-背单词首页', '正在更新词库')
await go('#/learn/ket-core-parts/quiz', 2200); await snap('03-识别关', '正在准备本轮单词')
await go('#/learn/ket-core-parts/spell'); await snap('04-拼写关')
await go('#/exam'); await snap('05-真题首页')
await go('#/exam/practice/qs_fixture_quiz_p1'); await snap('06-真题练习')
await go('#/exam/report/qs_fixture_quiz_report'); await snap('07-成绩报告')
await go('#/reading/passage/ket-passages-2026/cefr-a2-1-s2', 2000); await snap('08-阅读器')
const finish = page.locator('button:has-text("完成"), button:has-text("读完"), button:has-text("结束阅读")').last()
if (await finish.count()) { await finish.click().catch(() => {}); await page.waitForTimeout(1500) }
await snap('09-读完结算')
await go('#/speaking/session/sp_fixture_speaking_active'); await snap('10-口语对话')
await go('#/packs'); await snap('11-词库商店')
await go('#/me'); await snap('12-我的')
await ctx.close()

// 手机首页 412x915 DPR2 -> 824x1830
const mctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ket2-rsm2-')), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true
})
const mp = mctx.pages()[0] ?? await mctx.newPage()
await mp.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {})
await mp.waitForTimeout(1000)
await seed(mp)
await mp.waitForFunction(() => !document.body.innerText.includes('正在准备学习资源'), null, { timeout: 15000 }).catch(() => {})
await mp.waitForTimeout(1000)
await mp.screenshot({ path: join(OUT, '13-手机首页.png') })
console.log('SHOT 13-手机首页')
await mctx.close()

writeFileSync(join(OUT, 'errors.txt'), errors.join('\n'))
console.log('ERRORS', errors.length, errors.slice(0, 3).join(' | '))
