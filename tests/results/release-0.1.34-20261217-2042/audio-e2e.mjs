import { createRequire } from 'node:module'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const { seed } = await import('file:///D:/test/ket2/scripts/lib/fixture-seed.mjs')
const OUT = 'D:/test/ket2/tests/results/audio-sim-20261217'
const BASE = 'http://127.0.0.1:5173'
const wav = 'D:/test/ket2/tests/results/audio-sim-20261217/tone.wav%noloop'
const scratch = mkdtempSync(join(tmpdir(), 'ket2-audio-'))
const ctx = await chromium.launchPersistentContext(join(scratch, 'profile'), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  viewport: { width: 412, height: 915 }, deviceScaleFactor: 1,
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${wav}`,
    '--autoplay-policy=no-user-gesture-required',
  ],
})
const page = ctx.pages()[0] ?? await ctx.newPage()
const errs = []
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
page.on('pageerror', e => errs.push(String(e)))
const xml = `<read_word total_score="88" accuracy_score="90" fluency_score="86" integrity_score="92" standard_score="87"><word content="headteacher" total_score="88" global_index="1" dp_message="0"/></read_word>`
const payload = Buffer.from(xml, 'utf8').toString('base64')
let iseFrames = 0
await page.routeWebSocket(/ise-api\.xfyun\.cn/, (ws) => {
  ws.onMessage((msg) => {
    iseFrames++
    ws.send(JSON.stringify({ code: 0, message: 'success', data: { status: 2, data: payload } }))
  })
})
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {})
await page.waitForTimeout(2500)
await seed(page)
console.log('seeded')

// 配置假密钥（WebSocket 已被本地模拟，不会外发）
await page.goto(`${BASE}/#/me/xunfei`, { waitUntil: 'domcontentloaded' }).catch(() => {})
await page.waitForSelector('button.link:has-text("手动填写")', { timeout: 15000 })
await page.click('button.link:has-text("手动填写")')
await page.waitForSelector('#ise-appid', { state: 'attached', timeout: 5000 })
await page.fill('#ise-appid', 'fake-appid')
await page.fill('#ise-apikey', 'fake-apikey')
await page.fill('#ise-apisecret', 'fake-secret')
await page.click('button:has-text("保存并测试")')
await page.waitForTimeout(1200)
console.log('xunfei configured, page text:', (await page.locator('.content').innerText()).slice(0, 160).replace(/\n/g,' | '))

// 朗读关：直接进 read 关
await page.goto(`${BASE}/#/learn/ket-core-parts/read?kind=new&part=p1`, { waitUntil: 'domcontentloaded' }).catch(() => {})
await page.waitForTimeout(2000)
console.log('read route', await page.evaluate(() => location.hash))
const mic = page.locator('button:has-text("开始录音"), button[aria-label*="录音"], .mic').first()
console.log('mic count', await mic.count())
if (await mic.count()) {
  await mic.click()
  await page.waitForTimeout(5200)
  const text = (await page.locator('body').innerText()).replace(/\n/g, ' | ')
  console.log('after record:', text.slice(0, 400))
  await page.screenshot({ path: join(OUT, 'read-after-record.png') })
}
console.log('ISE frames', iseFrames, 'errors', errs.length, errs.slice(0, 4).join(' | '))
await ctx.close()
