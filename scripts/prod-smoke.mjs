/**
 * 生产浏览器冒烟（docs/spec/11 §4.7 B）
 *
 * 覆盖：首页渲染 / 首启自动准备（D-204）/ 七项导航（D-179、D-337 新增游戏）/ 0 console error / 关键路由（含三模块首页）/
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
const badResponses = []
let routeErrors = 0
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(String(e)))
page.on('response', (r) => {
  if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`)
})

const add = (name, ok, detail) => checks.push({ name, ok: Boolean(ok), detail })
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ')
async function open(route, settle = 1200) {
  console.log('ROUTE', route)
  if (page.url().startsWith(BASE)) {
    // SPA 同文档 hash 导航：page.goto 会等不会再次触发的 load 事件，改为直接改 hash
    await page
      .evaluate((h) => {
        window.location.hash = h
      }, `#${route}`)
      .catch(() => undefined)
  } else {
    await page
      .goto(`${BASE}/#${route}`, { waitUntil: 'domcontentloaded', timeout: 30_000 })
      .catch((e) => console.log('ROUTE_NAV_ERR', route, e.message.slice(0, 120)))
  }
  await page.waitForTimeout(settle)
  return body()
}
async function waitUrl(part, timeout = 30_000) {
  await page.waitForURL((u) => u.hash.includes(part), { timeout })
}

try {
  // 1. 首页渲染（D-204：首启自动准备学习资源，先显示真实进度，完成才出主行动卡）
  let text = await open('/', 1800)
  const preparing = /正在准备学习资源/.test(text)
  if (preparing) {
    // 准备屏也有 .mod-main 与底部导航文字；要等「正在准备学习资源」消失（成功出主卡或失败出重试）
    await page
      .waitForFunction(
        () => {
          const t = document.body.innerText || ''
          return /背单词/.test(t) && !/正在准备学习资源/.test(t)
        },
        null,
        { timeout: 180_000 },
      )
      .catch(() => undefined)
    text = await body()
  }
  add(
    '首页渲染',
    /背单词/.test(text) && /词库/.test(text) && /真题/.test(text) && /读课文/.test(text) && /口语/.test(text),
    text.slice(0, 600),
  )
  add('首启自动准备', !/正在准备学习资源/.test(text) && !/学习资源没准备好/.test(text), { preparing })
  add('七项导航', (await page.locator('.tabbar button').count()) === 7, {
    count: await page.locator('.tabbar button').count(),
  })

  // 默认包（D-204 首启会自动装入门包 ket-core-parts）；商店按分组折叠，先搜索再判断
  await open('/packs', 1800)
  const searchInput = page.locator('.search input').first()
  if (await searchInput.count()) {
    await searchInput.fill('必背核心词')
    await page.waitForTimeout(900)
  }
  const card = page.locator('.pack-card', { hasText: '必背核心词' }).first()
  await card.waitFor({ state: 'visible', timeout: 5000 }).catch(() => undefined)
  const installBtn = card.locator('.pack-card__actions button', { hasText: '安装' }).first()
  if (await installBtn.count()) {
    await installBtn.click()
    await page.waitForFunction(
      () => /已安装|正在使用|学习/.test(document.body.innerText || ''),
      null,
      { timeout: 240_000 },
    )
    add('安装默认词库', true, '手动安装')
  } else {
    const found = (await card.count()) > 0
    add('安装默认词库', found, found ? '首启已自动安装（搜索结果确认）' : '未找到默认词库')
  }

  // 4. 四关串联：新词 → 结果 → 奖励（先走真实首启路径，避免提前创建续练点）
  text = await open('/words', 1500)
  await page.locator('.card--float .btn--primary').first().click()
  await waitUrl('/quiz')
  await page.locator('.opt').first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => undefined)
  let rounds = 0
  while (rounds < 80) {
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
          await page.waitForURL((u) => !u.hash.includes('/quiz'), { timeout: 3000 })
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
    } else if (page.url().includes('/card')) {
      await page.locator('.learn-foot .btn--primary').first().waitFor({ state: 'visible', timeout: 10000 }).catch(() => undefined)
      await page.locator('.learn-foot .btn--primary').first().click()
      await page.waitForURL((u) => !u.hash.includes('/card'), { timeout: 5000 }).catch(() => undefined)
      await page.waitForTimeout(600)
    } else if (page.url().includes('/spell')) {
      await page.locator('.spell-input, .learn-foot .btn--primary').first().waitFor({ state: 'visible', timeout: 10000 }).catch(() => undefined)
      const skip = page.locator('button[aria-label*="跳过"]').first()
      if (await skip.count()) {
        await skip.click().catch(() => undefined)
        await page.waitForURL((u) => !u.hash.includes('/spell'), { timeout: 5000 }).catch(() => undefined)
      } else {
        console.log('SPELL_NO_SKIP', (await body()).slice(0, 200))
      }
      await page.waitForTimeout(600)
    } else if (page.url().includes('/read')) {
      await page.locator('.mic').waitFor({ state: 'visible', timeout: 10000 }).catch(() => undefined)
      await page.locator('.mic').click().catch(() => undefined)
      await page.waitForTimeout(1600)
      const primary = page.locator('.learn-foot .btn--primary:not([disabled])').first()
      if (await primary.count()) {
        await primary.click().catch(() => undefined)
        await page.waitForURL((u) => !u.hash.includes('/read'), { timeout: 5000 }).catch(() => undefined)
      }
      await page.waitForTimeout(600)
    } else {
      await page.waitForTimeout(800)
    }
  }
  add('四关串联到结果', page.url().includes('/result'), page.url())
  if (page.url().includes('/result')) {
    text = await body()
    add('结果页内容', /完成|正确率|用时/.test(text), text.slice(0, 500))
    const reward = page.locator('button', { hasText: '查看收获' }).first()
    if (await reward.count()) {
      await reward.click({ timeout: 4000 }).catch((e) => console.log('REWARD_CLICK_ERR', e.message.slice(0, 120)))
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
    '/exam',
    '/reading',
    '/speaking',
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
    // 音频已迁到 R2（构建会剪掉本地 /content/audio），按实际来源校验；图片仍走本地
    const urls = ['https://ket2-audio.supersu.ccwu.cc/w/available.mp3', '/content/images/w/ball.svg']
    const out = []
    for (const u of urls) {
      const target = /^https?:\/\//.test(u) ? u : base + u
      const r = await fetch(target)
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
    badResponses: [...new Set(badResponses)],
    ok: failed.length === 0,
    failed: failed.map((c) => c.name),
  }
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ ok: report.ok, failed: report.failed, out: OUT, checks: checks.length }, null, 2))
  if (!report.ok) process.exitCode = 1
} finally {
  await Promise.race([
    context.close().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 5000)),
  ])
}
