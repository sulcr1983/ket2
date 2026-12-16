#!/usr/bin/env node
/** T-179 / D-221 本地 headed 冒烟：识别关答对不显示正确提示，立即进入下一关。 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findChrome, loadChromium } from '../../../scripts/lib/page-audit.mjs'
import { seed } from '../../../scripts/lib/fixture-seed.mjs'

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)), '..')
const BASE = process.env.PAGE_BASE || 'http://localhost:5173'
const OUT = resolve(ROOT, 'tests/results/release-0.1.30-20261217-0009')
mkdirSync(OUT, { recursive: true })

const chromium = loadChromium()
const executablePath = findChrome()
if (!chromium || !executablePath) {
  console.error('缺少 playwright-core 或 Chromium')
  process.exit(1)
}

const browser = await chromium.launch({ executablePath, headless: false })
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(`PAGEERROR ${e.message}`))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`CONSOLE ${m.text().slice(0, 160)}`)
})

await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
await page.waitForSelector('.app', { timeout: 12000 })
await seed(page)
await page.reload({ waitUntil: 'networkidle' }).catch(() => {})
await page.waitForTimeout(1600)

await page.goto(`${BASE}/#/learn/ket-core-parts/quiz?kind=new&part=p1`, {
  waitUntil: 'networkidle',
  timeout: 30000,
}).catch(() => {})
await page.waitForSelector('.opt', { timeout: 15000 })
await page.waitForTimeout(700)

const target = await page.evaluate(async () => {
  const stem = document.querySelector('.stem__word')?.textContent?.trim() ?? ''
  const idb = await import('/src/platform/idb.ts')
  const db = await idb.openDatabase()
  const rows = await idb.getAll(db, 'entries', stem, 'w')
  const zh = rows?.[0]?.zh ?? ''
  const options = [...document.querySelectorAll('.opt')].map((el) => el.textContent.trim())
  return { stem, zh, options }
})
const correctIndex = target.options.findIndex((text) => target.zh && text.includes(target.zh))
if (correctIndex < 0) {
  writeFileSync(resolve(OUT, 'smoke-recognition.json'), JSON.stringify({ ok: false, target, errors }, null, 2))
  await browser.close()
  console.error('未找到正确选项', target)
  process.exit(1)
}

await page.screenshot({ path: resolve(OUT, 'recognition-before.png') })
await page.evaluate(() => {
  window.__sawCorrect = false
  window.__t0 = performance.now()
  const obs = new MutationObserver(() => {
    if ((document.body.innerText || '').includes('答对了')) window.__sawCorrect = true
  })
  obs.observe(document.body, { childList: true, subtree: true, characterData: true })
  window.__obs = obs
})
const beforeHash = await page.evaluate(() => location.hash)
await page.locator('.opt').nth(correctIndex).click()
await page.waitForFunction((h) => location.hash !== h, beforeHash, { timeout: 2500 })
const after = await page.evaluate(() => ({
  hash: location.hash,
  sawCorrect: window.__sawCorrect,
  elapsedMs: Math.round(performance.now() - window.__t0),
  bodyHasCorrect: (document.body.innerText || '').includes('答对了'),
  bodyHasWrong: (document.body.innerText || '').includes('答错了'),
}))
await page.screenshot({ path: resolve(OUT, 'recognition-after.png') })

const ok =
  !after.sawCorrect &&
  !after.bodyHasCorrect &&
  after.elapsedMs < 900 &&
  after.hash !== beforeHash &&
  errors.length === 0
const report = {
  ok,
  target,
  beforeHash,
  after,
  errors,
  checkedAt: new Date().toISOString(),
}
writeFileSync(resolve(OUT, 'smoke-recognition.json'), `${JSON.stringify(report, null, 2)}\n`)
await browser.close()
console.log(JSON.stringify(report, null, 2))
process.exit(ok ? 0 : 1)
