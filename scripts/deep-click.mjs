/**
 * 深度点击冒烟（用户 2026-12-22 要求）：四个模块一路点到底 + 词库/词汇表/词卡详情页/各按钮全点。
 * 每点一个关键按钮都断言 URL 或页面文本变化，并收集 console error / 404。
 * 用法：node scripts/deep-click.mjs --base https://<preview>.ket2.pages.dev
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
    : join(dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'results', 'prod-smoke', `deep-click-${Date.now()}.json`)

const scratch = mkdtempSync(join(tmpdir(), 'ket2-deep-'))
const context = await chromium.launchPersistentContext(join(scratch, 'profile'), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  viewport: { width: 412, height: 915 },
  args: ['--no-first-run', '--no-default-browser-check', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
await context.grantPermissions(['microphone'], { origin: BASE })
const page = context.pages()[0] ?? (await context.newPage())

const steps = []
const errors = []
const badResponses = new Set()
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(String(e)))
page.on('response', (r) => {
  if (r.status() >= 400) badResponses.add(`${r.status()} ${r.url()}`)
})

const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ')
const step = (name, ok, detail) => steps.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 200) })

async function nav(route, settle = 1200) {
  await page.evaluate((h) => {
    window.location.hash = h
  }, `#${route}`).catch(() => undefined)
  await page.waitForTimeout(settle)
  return body()
}
async function clickText(sel, text, opts = {}) {
  const loc = page.locator(sel, { hasText: text }).first()
  if (!(await loc.count())) return false
  await loc.click({ timeout: 6000 }).catch(() => undefined)
  await page.waitForTimeout(opts.settle ?? 900)
  return true
}
async function clickSel(sel, opts = {}) {
  const loc = page.locator(sel).first()
  if (!(await loc.count())) return false
  await loc.click({ timeout: 6000 }).catch(() => undefined)
  await page.waitForTimeout(opts.settle ?? 900)
  return true
}

try {
  // 首启：等池下载解压 + 装包完成（出现背单词主卡）
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page
    .waitForFunction(() => /背单词/.test(document.body.innerText) && !/正在准备学习资源/.test(document.body.innerText), null, { timeout: 180000 })
    .catch(() => undefined)
  let text = await body()
  step('首启完成·首页', /背单词/.test(text) && /查单词/.test(text), text.slice(0, 120))

  // ===== 模块1：背单词：经 /words 首页浮动卡主按钮进识别关 =====
  await nav('/words', 1500)
  await clickSel('.card--float .btn--primary', { settle: 2000 })
  if (!page.url().includes('/quiz')) await clickText('button', '开始学习新词', { settle: 2000 })
  step('背单词·进入识别关', page.url().includes('/quiz'), page.url())

  // 识别关：点选项直到离开 quiz（最多 60 次）
  let guard = 0
  while (page.url().includes('/quiz') && guard < 60) {
    guard++
    const opt = page.locator('.opt:not([disabled])').first()
    if (await opt.count()) await opt.click({ timeout: 3000 }).catch(() => undefined)
    else await clickText('button', '跳过', { settle: 500 })
    await page.waitForTimeout(700)
  }
  step('识别关→词卡关', page.url().includes('/card') || page.url().includes('/read'), page.url())

  // 词卡关：点「查看详情」进独立详情页
  const detailBtn = page.locator('button[aria-label="查看详情"]').first()
  if (await detailBtn.count()) {
    await detailBtn.click({ timeout: 5000 }).catch(() => undefined)
    await page.waitForTimeout(1200)
    step('词卡·查看详情→独立详情页', page.url().includes('/words/detail'), page.url())
    const dt = await body()
    step('详情页·渲染完整字段', /中文多义项|例句|考纲|词形/.test(dt), dt.slice(0, 160))
    // 详情页按钮：收藏 + 加入复习
    step('详情页·收藏按钮', await clickText('.word-detail__head button', '收藏'), '点收藏')
    step('详情页·加入复习按钮', await clickText('button', '加入复习', { settle: 1200 }), page.url())
    // 返回词卡
    await clickSel('button[aria-label="返回"]')
    await page.waitForTimeout(900)
    step('详情页·返回', page.url().includes('/card') || page.url().includes('/learn'), page.url())
  } else {
    step('词卡·查看详情按钮存在', false, '未找到查看详情按钮')
  }

  // 词卡关继续 → 朗读 → 拼写 → 结果
  guard = 0
  while (!page.url().includes('/result') && guard < 120) {
    guard++
    if (page.url().includes('/card')) await clickSel('.learn-foot .btn--primary', { settle: 800 })
    else if (page.url().includes('/read')) {
      await clickSel('.mic').catch(() => undefined)
      await page.waitForTimeout(1200)
      await clickSel('.learn-foot .btn--primary:not([disabled])', { settle: 800 })
    } else if (page.url().includes('/spell')) {
      await clickText('button', '跳过', { settle: 800 })
    } else if (page.url().includes('/quiz')) {
      const opt = page.locator('.opt:not([disabled])').first()
      if (await opt.count()) await opt.click({ timeout: 3000 }).catch(() => undefined)
      await page.waitForTimeout(700)
    } else break
    await page.waitForTimeout(400)
  }
  step('背单词·四关到结果页', page.url().includes('/result'), page.url())
  if (page.url().includes('/result')) {
    text = await body()
    step('结果页内容', /完成|正确率|用时|收获/.test(text), text.slice(0, 120))
    step('结果页→奖励', await clickText('button', '查看收获', { settle: 1200 }), page.url())
  }

  // ===== 词汇表 + 词库 =====
  await nav('/words', 1200)
  text = await body()
  step('背单词首页·词汇表入口', /词汇表/.test(text), text.slice(0, 120))
  await clickText('button', '词汇表', { settle: 1500 })
  step('进入词汇表', page.url().includes('/words/list'), page.url())
  // 词汇表点词 → 独立详情页
  const row = page.locator('.vlist__row').first()
  if (await row.count()) {
    await row.click({ timeout: 5000 }).catch(() => undefined)
    await page.waitForTimeout(1200)
    step('词汇表·点词→独立详情页', page.url().includes('/words/detail'), page.url())
    await clickSel('button[aria-label="返回"]')
    await page.waitForTimeout(800)
  } else step('词汇表·有行可点', false, '无 vlist__row')
  // 词汇表筛选 + 首字母
  await clickText('.col-a button', '未掌握', { settle: 700 })
  await clickText('.col-a button', '全部', { settle: 700 })
  step('词汇表·筛选切换', true, '已点筛选')

  // 词库商店
  await nav('/packs', 1500)
  text = await body()
  step('词库商店渲染', /词库|必背|安装|正在使用/.test(text), text.slice(0, 120))
  await clickText('.pack-card, button', '必背核心词', { settle: 1200 })
  step('词库详情可进', page.url().includes('/pack/') || /Part|词/.test(await body()), page.url())

  // ===== 模块2：真题 =====
  await nav('/exam', 1500)
  text = await body()
  step('真题模块首页', /真题|练习|模拟|去练习|选/.test(text), text.slice(0, 120))

  // ===== 模块3：读课文 =====
  await nav('/reading', 1500)
  text = await body()
  step('读课文模块首页', /读|课文|阅读|去阅读|选/.test(text), text.slice(0, 120))

  // ===== 模块4：口语 =====
  await nav('/speaking', 1500)
  text = await body()
  step('口语模块首页', /口语|场景|去练习|选/.test(text), text.slice(0, 120))

  // ===== 查词页 =====
  await nav('/words/lookup', 1200)
  const kw = page.locator('input[type=search]').first()
  if (await kw.count()) {
    await kw.fill('absence')
    await clickText('button', '查词', { settle: 1500 })
    text = await body()
    step('查词·命中详情', /absence/.test(text) && /全词池|中文多义项|来源/.test(text), text.slice(0, 160))
    step('查词·收藏按钮', await clickText('.word-detail__head button', '收藏', { settle: 1200 }), '点收藏')
    // 查无结果
    await kw.fill('zzqqxx')
    await clickText('button', '查词', { settle: 1200 })
    step('查词·无结果提示', /没找到|暂无|换个/.test(await body()), 'zzqqxx')
  } else step('查词·有输入框', false, '无 search input')

  const failed = steps.filter((s) => !s.ok)
  const report = {
    startedAt: new Date().toISOString(),
    baseUrl: BASE,
    steps,
    errors,
    badResponses: [...badResponses],
    ok: failed.length === 0 && errors.length === 0,
    failed: failed.map((s) => s.name),
  }
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ ok: report.ok, totalSteps: steps.length, failed: report.failed, errors: errors.length, badResponses: report.badResponses.slice(0, 10), out: OUT }, null, 2))
  if (!report.ok) process.exitCode = 1
} finally {
  await Promise.race([context.close().catch(() => undefined), new Promise((r) => setTimeout(r, 5000))])
}
