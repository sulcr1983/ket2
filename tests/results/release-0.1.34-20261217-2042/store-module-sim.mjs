import { createRequire } from 'node:module'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const OUT = 'D:/test/ket2/tests/results/module-pack-sim-20261217'
const scratch = mkdtempSync(join(tmpdir(), 'ket2-mod-'))
const ctx = await chromium.launchPersistentContext(join(scratch, 'profile'), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  viewport: { width: 412, height: 915 }, deviceScaleFactor: 1,
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
})
const page = ctx.pages()[0] ?? await ctx.newPage()
const errs = []
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
page.on('pageerror', e => errs.push(String(e)))
const BASE = 'http://127.0.0.1:5173'
await page.goto(`${BASE}/#/packs`, { waitUntil: 'networkidle' }).catch(() => {})
await page.waitForSelector('.pack-card', { timeout: 20000 })
for (const name of ['真题','读课文','口语']) {
  await page.click(`.section-switch__item:has-text("${name}")`)
  await page.waitForTimeout(500)
  const btn = page.locator('.pack-card button:has-text("安装")').first()
  const count = await btn.count()
  console.log(name, 'install buttons', count)
  if (count) { await btn.click(); await page.waitForTimeout(3000) }
  const open = page.locator('.pack-card button:has-text("打开")').first()
  console.log(name, 'open buttons', await open.count())
  if (await open.count()) {
    await open.click()
    await page.waitForTimeout(2500)
    console.log(name, 'route', await page.evaluate(() => location.hash))
    console.log(name, 'text', (await page.locator('.content').innerText()).slice(0, 180).replace(/\n/g,' | '))
    await page.screenshot({ path: join(OUT, `after-${name}.png`) })
    await page.goto(`${BASE}/#/packs`, { waitUntil: 'domcontentloaded' }).catch(() => {})
    await page.waitForSelector('.pack-card', { timeout: 15000 })
  }
}
console.log('errors', errs.length, errs.slice(0, 4).join(' | '))
await ctx.close()
