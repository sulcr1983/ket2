import { createRequire } from 'node:module'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const scratch = mkdtempSync(join(tmpdir(), 'ket2-t063-verify-'))
const context = await chromium.launchPersistentContext(join(scratch, 'profile'), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: false,
  viewport: { width: 412, height: 915 },
  args: ['--no-first-run', '--no-default-browser-check'],
})
const page = context.pages()[0] ?? await context.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))

const report = { step: 't063_05', startedAt: new Date().toISOString(), scratch, checks: [], errors }
const add = (name, pass, detail) => report.checks.push({ name, pass: Boolean(pass), detail })
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ')
async function open(route) {
  await page.goto(`http://localhost:4173/#${route}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForTimeout(1200)
  return body()
}

let text = await open('/')
add('首页词库主入口', (await page.locator('button.card.card--row.card--current').count()) > 0, text.slice(0, 800))
add('首页词汇表彩色卡', (await page.locator('button.card.card--tile.card--sky').count()) > 0, null)
add('首页错题本彩色卡', (await page.locator('button.card.card--tile.card--violet').count()) > 0, null)

// 建立最小数据：下载池 + 安装目标包；随后把本地版本改成旧版，稳定进入 needsUpdate UI 状态。
if ((await page.locator('button', { hasText: '下载基础词池' }).count()) > 0) {
  await page.locator('button', { hasText: '下载基础词池' }).click()
  await page.waitForFunction(() => (document.body.innerText || '').includes('词池已就绪'), null, { timeout: 120000 })
}
text = await open('/packs')
await page.locator('input[aria-label="搜索词库名称"]').fill('培训机构 KET 听力讲义')
await page.waitForTimeout(500)
const install = page.locator('button', { hasText: /^安装$/ }).first()
if (await install.count()) {
  await install.click()
  await page.waitForFunction(() => (document.body.innerText || '').includes('已安装「') || (document.body.innerText || '').includes('正在使用'), null, { timeout: 120000 })
}
await page.evaluate(async () => {
  const req = indexedDB.open('xiaos3')
  const db = await new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  await new Promise((resolve, reject) => {
    const tx = db.transaction('packs', 'readwrite')
    const store = tx.objectStore('packs')
    const getReq = store.get('px-ket-listen')
    getReq.onsuccess = () => {
      const pack = getReq.result
      if (pack) store.put({ ...pack, version: '2026.12.7.0' })
    }
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
  })
  db.close()
})
// 目录服务有模块级 fetch 缓存，需整页刷新才能让页面重新读取 IndexedDB 状态。
await page.reload({ waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
text = await open('/packs')
const storeCheck = await page.evaluate(async () => {
  const req = indexedDB.open('xiaos3')
  const db = await new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  const pack = await new Promise((resolve, reject) => {
    const getReq = db.transaction('packs', 'readonly').objectStore('packs').get('px-ket-listen')
    getReq.onsuccess = () => resolve(getReq.result)
    getReq.onerror = () => reject(getReq.error)
  })
  db.close()
  return { packVersion: pack?.version ?? null, status: pack?.status ?? null }
})
const updateButtons = page.locator('button', { hasText: /^更新$/ })
add('词库商店显示更新按钮', (await updateButtons.count()) > 0, JSON.stringify({ storeCheck, text: text.slice(0, 1600) }))

if (await updateButtons.count()) {
  await updateButtons.first().click()
  await page.waitForTimeout(1200)
  text = await body()
  add('点更新后显示立即更新/稍后', /立即更新/.test(text) && /稍后/.test(text), text.slice(0, 1200))
} else {
  add('点更新后显示立即更新/稍后', false, '更新按钮不存在，无法点击')
}

const packId = 'px-ket-listen'
text = await open(`/pack/${packId}`)
add('详情页显示更新入口', /有新版本|下载更新|立即更新/.test(text), text.slice(0, 1400))

report.finishedAt = new Date().toISOString()
report.summary = {
  checks: report.checks.length,
  pass: report.checks.filter((c) => c.pass).length,
  fail: report.checks.filter((c) => !c.pass).length,
  consoleErrors: errors.length,
}
writeFileSync('tests/results/t063-browser-verify.json', JSON.stringify(report, null, 2) + '\n', 'utf8')
console.log(JSON.stringify({ summary: report.summary, checks: report.checks.map((c) => [c.name, c.pass]) }, null, 2))
await context.close()
process.exit(report.summary.fail === 0 && errors.length === 0 ? 0 : 1)
