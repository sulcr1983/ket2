/**
 * 生产浏览器冒烟（docs/spec/11 §4.7 B）
 *
 * 覆盖：首页渲染 / 0 console error / 三 tab / 关键路由 / 首启下载池 /
 * 四关串联到结果与奖励 / 三档无横向溢出 / 静态资源 MIME / PWA manifest+SW。
 *
 * 用法：node scripts/prod-smoke.mjs [--base https://ket2.pages.dev] [--out <json>]
 * 前置：本地装有 playwright-core 与系统 Chrome；全新 profile，测试后自动删除。
 */
import { createRequire } from 'node:module'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')

const args = process.argv.slice(2)
const baseArg = args.indexOf('--base')
const outArg = args.indexOf('--out')
const BASE = baseArg >= 0 ? args[baseArg + 1] : 'https://ket2.pages.dev'
const OUT =
  outArg >= 0
    ? args[outArg + 1]
    : join(dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'results', 'prod-smoke', `smoke-${Date.now()}.json`)
const PACK_ID = 'ket-core-parts'

const scratch = mkdtempSync(join(tmpdir(), 'ket2-prod-smoke-'))
const context = await chromium.launchPersistentContext(join(scratch, 'profile'), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  viewport: { width: 412, height: 915 },
  args: [
    '--no-first-run',
    '--no-default-browser-check',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
  ],
})
await context.grantPermissions(['microphone'], { origin: BASE })
const page = context.pages()[0] ?? await context.newPage()

const checks = []
const errors = []
let routeErrors = 0
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(String(e)))

const add = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail })
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ')
async function open(route, settle = 1200) {
  await page.goto(`${BASE}/#${route}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForTimeout(settle)
  return body()
}
async function waitUrl(part, timeout = 30_000) {
  await page.waitForURL((u) => u.hash.includes(part), { timeout })
}

try {
  // 1. 首页渲染
  let text = await open('/', 1800)
  add(
    '首页渲染',
    /背单词/.test(text) && /词库/.test(text) && (/即将开放/.test(text) || /下载基础词池/.test(text)),
    text.slice(0, 600),
  )
  add('三 tab', (await page.locator('.tabbar button').count()) >= 3, {
    count: await page.locator('.tabbar button').count(),
  })

  // 6. 首启资源：下载基础词池
  const download = page.locator('button', { hasText: '下载基础词池' })
  if (await download.count()) {
    await download.first().click()
    await page.waitForFunction(
      () => /词池已就绪|去词库商店/.test(document.body.innerText || ''),
      null,
      { timeout: 180_000 },
    )
    add('首启下载基础词池', true, null)
  } else {
    add('首启下载基础词池', true, '本 profile 已有词池，跳过下载')
  }

  // 装一个带 Part 的默认包
  await open('/packs', 1800)
  const card = page.locator('.pack-card', { hasText: '必背核心词 · 多 Part' }).first()
  const installBtn = card.locator('.pack-card__actions button', { hasText: '安装' }).first()
  if (await installBtn.count()) {
    await installBtn.click()
    await page.waitForFunction(
      () => /已安装|正在使用/.test(document.body.innerText || ''),
      null,
      { timeout: 240_000 },
    )
    add('安装默认词库', true, null)
  } else {
    add('安装默认词库', false, '未找到安装按钮')
  }

  // 4. 四关串联：新词 → 结果 → 奖励（先走真实首启路径，避免提前创建续练点）
  text = await open('/words', 1500)
  await page.locator('.card--float .btn--primary').first().click()
  await waitUrl('/quiz')
  let rounds = 0
  while (rounds < 20) {
    rounds += 1
    console.log('ROUND', rounds, page.url())
    if (page.url().includes('/result')) break
    if (page.url().includes('/quiz')) {
      console.log('OPTS', await page.locator('.opt').count(), JSON.stringify(await page.locator('.opt').allInnerTexts()))
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const opt = page.locator('.opt:not([disabled]):not(.is-wrong)').first()
        if (!(await opt.count())) break
        await opt.click()
        try {
          await page.waitForURL((u) => !u.hash.includes('/quiz'), { timeout: 2500 })
          console.log('ADVANCED', page.url())
          break
        } catch {
          console.log('RETRY', attempt, (await body()).slice(0, 200))
        }
      }
      if (page.url().includes('/quiz')) {
        await page.waitForTimeout(1600)
        console.log('STILL_QUIZ', (await body()).slice(0, 300))
      }
    }
    if (page.url().includes('/card')) {
      await page.locator('.learn-foot .btn--primary').click()
      await page.waitForTimeout(500)
    }
    if (page.url().includes('/read')) {
      await page.locator('.mic').click().catch(() => undefined)
      await page.waitForTimeout(1400)
      await page.locator('.learn-foot .btn--primary').click()
      await page.waitForTimeout(500)
    }
    if (page.url().includes('/spell')) {
      const skip = page.locator('button[aria-label*="跳过"]').first()
      if (await skip.count()) await skip.click()
      await page.waitForTimeout(700)
    }
  }
  add('四关串联到结果', page.url().includes('/result'), page.url())
  if (page.url().includes('/result')) {
    text = await body()
    add('结果页内容', /完成|正确率|用时/.test(text), text.slice(0, 500))
    const reward = page.locator('button', { hasText: '查看收获' }).first()
    if (await reward.count()) {
      await reward.click()
      await page.waitForTimeout(1200)
      const rewardText = await body()
      add('奖励页', /能量|星星|连签/.test(rewardText), rewardText.slice(0, 400))
    } else {
      add('奖励页', false, '未找到「查看收获」按钮')
    }
  }

  // 5. 关键路由可达（放在四关之后，避免提前创建续练会话）
  const routes = [
    '/words',
    '/packs',
    `/pack/${PACK_ID}`,
    `/pack/${PACK_ID}/parts`,
    '/words/settings',
    '/stats',
    '/me',
    '/words/list',
    '/words/wrong',
    '/me/xunfei',
    `/learn/${PACK_ID}/quiz`,
  ]
  for (const route of routes) {
    const before = errors.length
    const pageText = await open(route, 900)
    const added = errors.length - before
    routeErrors += added
    add(`路由 ${route}`, pageText.length > 20 && added === 0, {
      length: pageText.length,
      newErrors: added,
    })
  }

  // 7. 三档无横向溢出
  for (const [w, h] of [
    [412, 915],
    [768, 1024],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    await open('/', 900)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    add(`无横向溢出 ${w}`, overflow <= 0, { overflow })
  }

  // 8. 静态资源
  const assets = await page.evaluate(async (base) => {
    const urls = ['/content/audio/w/available.mp3', '/content/images/w/ball.svg']
    const out = []
    for (const u of urls) {
      const r = await fetch(base + u)
      out.push({ url: u, status: r.status, type: r.headers.get('content-type') })
    }
    return out
  }, BASE)
  add(
    '静态资源 MIME',
    assets.every((a) => a.status === 200 && /audio\/mpeg|image\/svg\+xml/.test(a.type || '')),
    assets,
  )

  // 9. PWA
  const pwa = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]')?.href || null
    const manifest = link ? await fetch(link).then((r) => ({ ok: r.ok, type: r.headers.get('content-type') })) : null
    let sw = null
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready
      sw = { active: Boolean(reg.active), scope: reg.scope }
    }
    return { link, manifest, sw }
  })
  add('PWA manifest', Boolean(pwa.link) && pwa.manifest?.ok, pwa)
  add('Service Worker', Boolean(pwa.sw?.active), pwa.sw)

  add('全程 console error', errors.length === 0, errors.slice(0, 10))

  const failed = checks.filter((c) => !c.ok)
  const report = {
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    baseUrl: BASE,
    scratch,
    checks,
    errors,
    ok: failed.length === 0,
    failed: failed.map((c) => c.name),
  }
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ ok: report.ok, failed: report.failed, out: OUT, checks: checks.length }, null, 2))
  if (!report.ok) process.exitCode = 1
} finally {
  await context.close()
}
