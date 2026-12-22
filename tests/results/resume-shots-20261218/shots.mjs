import { createRequire } from 'node:module'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const { seed } = await import('file:///D:/test/ket2/scripts/lib/fixture-seed.mjs')
const BASE = 'http://127.0.0.1:5173'
const OUT = 'D:/test/ket2/tests/results/resume-shots-20261218/out'
mkdirSync(OUT, { recursive: true })

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ket2-rs3-')), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, viewport: { width: 1600, height: 1200 }
})
const page = ctx.pages()[0] ?? await ctx.newPage()
page.setDefaultTimeout(6000)
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {})
await page.waitForTimeout(1200)
await seed(page)

const errors = []
page.on('pageerror', e => errors.push(String(e)))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })

async function go(hash, wait = 1500) {
  await page.goto(`${BASE}/${hash}`, { waitUntil: 'domcontentloaded' }).catch(() => {})
  await page.waitForTimeout(wait)
}
async function shot(name) {
  await page.screenshot({ path: join(OUT, name + '.png') })
  const info = await page.evaluate(() => ({ hash: location.hash, text: (document.querySelector('main')?.innerText || document.body.innerText).replace(/\n+/g, ' | ').slice(0, 90) }))
  console.log('SHOT', name, JSON.stringify(info))
}

await go('#/', 2200); await shot('01-平板首页')
await go('#/words'); await shot('02-背单词首页')
await go('#/learn/ket-core-parts/quiz', 2000); await shot('03-识别关')
await go('#/learn/ket-core-parts/spell'); await shot('04-拼写关')
await go('#/exam'); await shot('05-真题首页')
await go('#/exam/practice/qs_fixture_quiz_p1'); await shot('06-真题练习')
await go('#/exam/report/qs_fixture_quiz_report'); await shot('07-成绩报告')
await go('#/reading/passage/ket-passages-2026/cefr-a2-1-s2', 2000); await shot('08-阅读器')
// 读完结算：在阅读器上点“完成/读完”类按钮（若存在）
const finish = page.locator('button:has-text("完成"), button:has-text("读完"), button:has-text("结束阅读")').last()
if (await finish.count()) {
  await finish.click().catch(() => {})
  await page.waitForTimeout(1600)
  console.log('读完结算 hash:', await page.evaluate(() => location.hash))
}
await shot('09-读完结算')
await go('#/speaking/session/sp_fixture_speaking_active'); await shot('10-口语对话')
await go('#/packs'); await shot('11-词库商店')
await go('#/me'); await shot('12-我的')

// 手机首页：新 context 用手机视口
const mctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'ket2-rsm-')), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true
})
const mp = mctx.pages()[0] ?? await mctx.newPage()
await mp.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {})
await mp.waitForTimeout(1200)
await seed(mp)
await mp.waitForTimeout(1500)
await mp.screenshot({ path: join(OUT, '13-手机首页.png') })
console.log('SHOT 13-手机首页', await mp.evaluate(() => location.hash))
await mctx.close()

writeFileSync(join(OUT, 'errors.txt'), errors.join('\n'))
console.log('ERRORS', errors.length, errors.slice(0, 3).join(' | '))
await ctx.close()
