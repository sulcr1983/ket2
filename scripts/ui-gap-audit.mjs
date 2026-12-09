#!/usr/bin/env node
/**
 * UI 差距诊断脚本（delivery/ui-gap-20261210）
 *
 * 复用 `scripts/lib/page-audit.mjs` 的 Chromium/设备矩阵，不另写浏览器驱动。
 *
 * 做什么：
 *   1. 在应用自己的 IndexedDB 里注入真实夹具：安装 ket-core-parts、20 个首答、3 个跳过（错题）、2 个收藏。
 *   2. 逐页截图（默认态）与关键状态：词汇表详情/1 条/空/滚动中段/滚动底部、错题本详情、
 *      安装中/安装完成、首页 CTA 落点、底栏高度、字母条尺寸、识别关与词卡关音频次数。
 *   3. 输出到 `tests/results/ui-gap-20261210/`（可提交）与同结构的截图目录。
 *
 * 用法：
 *   node scripts/ui-gap-audit.mjs                 # 五档全跑
 *   node scripts/ui-gap-audit.mjs --device 412    # 只跑一档（调试用）
 *   node scripts/ui-gap-audit.mjs --headed        # 有头观察
 *
 * 前置：`npm run dev` 已在 localhost:5173 运行；tests/ 下有 playwright-core 与 Chromium。
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DEVICES, findChrome, loadChromium, root } from './lib/page-audit.mjs'

const args = process.argv.slice(2)
const HEADED = args.includes('--headed')
const deviceArg = args.indexOf('--device')
const ONLY_DEVICE = deviceArg >= 0 ? args[deviceArg + 1] : ''
const BASE = process.env.PAGE_BASE || 'http://localhost:5173'

const PACK = {
  packId: 'ket-core-parts',
  version: '2026.12.7.1',
  baseUrl: '/content/packs/ket-core-parts/2026.12.7.1',
}

const OUT_DIR = resolve(root, 'tests', 'results', 'ui-gap-20261210')
const SHOTS = resolve(OUT_DIR, 'screenshots')
const SETTLE = 1600

function pagePath(path) {
  return `${BASE}/#${path}`
}

async function shot(page, deviceId, name) {
  const file = resolve(SHOTS, deviceId, `${name}.png`)
  mkdirSync(resolve(SHOTS, deviceId), { recursive: true })
  await page.screenshot({ path: file })
  return file.replace(root + '/', '').replace(/\\/g, '/')
}

async function goto(page, path, wait = SETTLE, selector = '') {
  await page.goto(pagePath(path), { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
  // hash 路由切换不会重载文档，固定等待容易拍到上一页（实测 quiz 截到了 parts）。
  // 先等路由真正落到目标，再等关键元素渲染。
  await page
    .waitForFunction((p) => location.hash === `#${p}`, path, { timeout: 8000 })
    .catch(() => {})
  if (selector) await page.waitForSelector(selector, { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(wait)
}

/** 在页面内注入夹具（使用生产服务层，不直接伪造表结构） */
async function seed(page) {
  return page.evaluate(async ({ packId, version, baseUrl }) => {
    const idb = await import('/src/platform/idb.ts')
    const db = await idb.openDatabase()
    const { installPoolFromUrl } = await import('/src/services/content/install.ts')
    const { downloadPack } = await import('/src/services/content/download.ts')
    const { submitFirstAnswer } = await import('/src/services/learning/answer.ts')
    const { skipWord } = await import('/src/services/learning/skip.ts')
    const { setFavorite } = await import('/src/services/learning/library.ts')

    const pool = await idb.get(db, 'meta', 'pool')
    if (!pool) await installPoolFromUrl(db)

    let pack = await idb.get(db, 'packs', packId)
    if (!pack || pack.status !== 'installed') {
      const result = await downloadPack(db, {
        packId,
        version,
        baseUrl,
        allowCellular: true,
      })
      if (!result.installed) throw new Error(`fixture install failed: ${JSON.stringify(result)}`)
      pack = await idb.get(db, 'packs', packId)
    }

    const device = await idb.get(db, 'meta', 'device')
    const deviceId = device?.deviceId || 'fixture-device'
    const words = (pack?.words || []).map((w) => w.eid)
    const seeded = words.slice(0, 24)
    const now = Date.now()

    let answers = 0
    for (let i = 0; i < 20; i += 1) {
      await submitFirstAnswer(db, {
        packId,
        eid: seeded[i],
        correct: i % 5 !== 0,
        opId: `op_fixture_${i}`,
        deviceId,
        now: now - i * 60000,
        mode: 'new',
      })
      answers += 1
    }
    for (let i = 20; i < 23; i += 1) {
      await skipWord(db, {
        packId,
        eid: seeded[i],
        stage: 'recognition',
        opId: `op_fixture_skip_${i}`,
        deviceId,
        now: now - i * 60000,
      })
    }
    await setFavorite(db, { packId, eid: seeded[2], fav: true })
    await setFavorite(db, { packId, eid: seeded[3], fav: true })

    const learning = await idb.get(db, 'settings', 'learning')
    // 夹具会造 20 个新词；默认额度 20 会让识别关/词卡关直接进“今日额度用完”空态，
    // 拍不到真实内容，也测不到自动发音。这里把额度调高，只影响本诊断 profile。
    await idb.put(db, 'settings', {
      ...(learning ?? {}),
      k: 'learning',
      wordPerDay: 80,
    })
    return {
      answers,
      skipped: 3,
      favorites: 2,
      seeded: seeded.length,
      totalWords: words.length,
      deviceId,
      wordPerDay: 80,
      currentPackId: learning?.currentPackId,
    }
  }, PACK)
}

/** 读取页面关键量测：底栏、字母条、滚动裁切、未入场元素 */
async function metrics(page) {
  return page.evaluate(() => {
    const rect = (el) => (el ? el.getBoundingClientRect() : null)
    const tabbar = document.querySelector('.tabbar')
    const alpha = document.querySelector('.alpha-bar')
    const content = document.querySelector('.content, .learn-main')
    const hidden = [...document.querySelectorAll('[data-reveal]')].filter(
      (el) => !el.classList.contains('is-in'),
    )
    const contentRect = rect(content)
    const clippedEls = content
      ? [...content.children]
          .filter((el) => {
            const r = rect(el)
            return r && contentRect && (r.top < contentRect.top - 0.5 || r.bottom > contentRect.bottom + 0.5)
          })
          .map((el) => `${el.tagName}.${String(el.className).split(' ').slice(0, 2).join('.')}`)
      : []
    return {
      route: location.hash,
      viewport: { w: innerWidth, h: innerHeight },
      tabbar: tabbar
        ? {
            h: Math.round(rect(tabbar).height),
            cssVar: getComputedStyle(document.documentElement).getPropertyValue('--tabbar-h').trim(),
          }
        : null,
      alphaBar: alpha
        ? {
            h: Math.round(rect(alpha).height),
            scrollW: alpha.scrollWidth,
            clientW: alpha.clientWidth,
            scrollable: alpha.scrollWidth > alpha.clientWidth,
            buttons: [...alpha.querySelectorAll('button')].map((b) => ({
              text: b.textContent.trim(),
              w: Math.round(rect(b).width),
              h: Math.round(rect(b).height),
              visible: rect(b).width > 0 && rect(b).height > 0,
            })),
          }
        : null,
      revealHidden: hidden.length,
      clippedRows: clippedEls.length,
      clippedEls,
      contentScroll: content
        ? { scrollTop: content.scrollTop, scrollH: content.scrollHeight, clientH: content.clientHeight }
        : null,
      currentPackId: (() => {
        const raw = localStorage.getItem('__none__')
        return raw
      })(),
    }
  })
}

async function installAudioProbe(page) {
  await page.addInitScript(() => {
    // 覆写原型上的 play 而不是 window.Audio：
    // `new Audio(url)` 返回的是 HTMLAudioElement，play 来自 HTMLMediaElement.prototype，
    // 覆写构造函数在模块化打包后并不可靠（实测捕获为 0）。
    window.__audioPlays = []
    const originalPlay = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function (...args) {
      try {
        window.__audioPlays.push({
          src: String(this.src || this.currentSrc || ''),
          at: Date.now(),
        })
      } catch {
        // 忽略记录失败，绝不能影响真实播放
      }
      return originalPlay.apply(this, args)
    }
  })
}

async function readPlays(page) {
  return page.evaluate(() => (window.__audioPlays || []).map((p) => p.src))
}
async function runDevice(browser, device) {
  const ctx = await browser.newContext({
    viewport: { width: device.w, height: device.h },
    deviceScaleFactor: 1,
  })
  const page = await ctx.newPage()
  await installAudioProbe(page)

  const report = { device: device.id, screenshots: [], pages: {}, states: {}, probe: {} }

  // 1) 注入夹具：先打开应用让 DB 初始化，再调用生产服务
  await goto(page, '/', 1200)
  report.fixture = await seed(page)
  await page.reload({ waitUntil: 'networkidle' }).catch(() => {})
  await page.waitForTimeout(SETTLE)

  // 2) 逐页默认态（第三列为该页渲染完成的关键元素；避免 hash 切换拍到上一页）
  const pages = [
    ['home', '/', '.mod-main'],
    ['words', '/words', '.content--home'],
    ['packs', '/packs', '.pack-group'],
    ['pack', '/pack/ket-core-parts', '.card--row'],
    ['parts', '/pack/ket-core-parts/parts', '.parts-grid'],
    ['quiz', '/learn/ket-core-parts/quiz?kind=new', '.card--stem'],
    ['card', '/learn/ket-core-parts/card?kind=new', '.stem__word'],
    ['read', '/learn/ket-core-parts/read?kind=new', '.mic'],
    ['spell', '/learn/ket-core-parts/spell?kind=new', '.slot-row'],
    ['result', '/result', '.empty, .result-stats'],
    ['stats', '/stats', '.stats-module'],
    ['me', '/me', '.content'],
    ['vocab', '/words/list', '.vlist__row'],
    ['wrongbook', '/words/wrong', '.wrong-row, .empty'],
    ['word-settings', '/words/settings', '.content'],
    ['xunfei', '/me/xunfei', '.content'],
  ]

  for (const [id, path, selector] of pages) {
    await goto(page, path, SETTLE, selector)
    report.pages[id] = await metrics(page)
    report.screenshots.push(await shot(page, device.id, id))
  }

  // 3) 专项：首页 CTA 落点（截图后做，避免改掉首页截图）
  await goto(page, '/')
  const cta = page.locator('.mod-main__cta').first()
  if (await cta.count()) {
    await cta.click()
    await page.waitForTimeout(900)
    report.probe.homeCta = await page.evaluate(() => location.hash)
    await goto(page, '/')
  } else {
    report.probe.homeCta = 'no-cta'
  }

  // 4) 音频：识别关与词卡关各进入一次，读取播放次数
  await goto(page, '/learn/ket-core-parts/quiz?kind=new', 2200, '.card--stem')
  report.probe.quizPlays = await readPlays(page)
  report.pages.quizAudio = await metrics(page)
  await goto(page, '/learn/ket-core-parts/card?kind=new', 2200, '.stem__word')
  report.probe.cardPlays = await readPlays(page)

  // 5) 词汇表：详情展开 / 1 条 / 空 / 滚动中段 / 滚动底部
  await goto(page, '/words/list')
  const vocab = page.locator('.vlist__row')
  if (await vocab.count()) {
    const first = (await vocab.first().locator('b').textContent())?.trim() || ''
    await vocab.first().click()
    await page.waitForTimeout(400)
    report.screenshots.push(await shot(page, device.id, 'vocab-detail'))
    report.states.vocabDetail = await metrics(page)
    report.states.vocabDetailOpenHeight = await page.evaluate(() => {
      const el = document.querySelector('.card--tint')
      return el ? Math.round(el.getBoundingClientRect().height) : 0
    })

    const search = page.locator('.search input')
    if (first) {
      await search.fill(first)
      await page.waitForTimeout(500)
      report.states.vocabOne = await page.locator('.vlist__row').count()
      report.screenshots.push(await shot(page, device.id, 'vocab-one'))
    }
    await search.fill('zzzz-not-a-word')
    await page.waitForTimeout(500)
    report.states.vocabEmpty = await page.locator('.vlist__row').count()
    report.screenshots.push(await shot(page, device.id, 'vocab-empty'))
    await search.fill('')
    await page.waitForTimeout(400)
  }

  await page.evaluate(() => {
    const c = document.querySelector('.content')
    if (c) c.scrollTop = Math.round(c.scrollHeight / 2)
  })
  await page.waitForTimeout(600)
  report.states.vocabMid = await metrics(page)
  report.screenshots.push(await shot(page, device.id, 'vocab-mid'))
  await page.evaluate(() => {
    const c = document.querySelector('.content')
    if (c) c.scrollTop = c.scrollHeight
  })
  await page.waitForTimeout(600)
  report.states.vocabBottom = await metrics(page)
  report.screenshots.push(await shot(page, device.id, 'vocab-bottom'))

  // 6) 错题本详情
  await goto(page, '/words/wrong')
  const wrong = page.locator('.wrong-row')
  if (await wrong.count()) {
    await wrong.first().click()
    await page.waitForTimeout(400)
    report.screenshots.push(await shot(page, device.id, 'wrongbook-detail'))
    report.states.wrongbookDetail = await metrics(page)
  }

  // 7) 安装中 / 安装完成 + 当前词库是否被悄悄切换（放最后，避免影响前面页面）
  await goto(page, '/packs')
  const before = await page.evaluate(async () => {
    const idb = await import('/src/platform/idb.ts')
    const db = await idb.openDatabase()
    const s = await idb.get(db, 'settings', 'learning')
    return s?.currentPackId
  })
  const installBtn = page.getByRole('button', { name: '安装', exact: true }).first()
  if (await installBtn.count()) {
    await page.route('**/content/packs/**', async (route) => {
      await new Promise((r) => setTimeout(r, 900))
      await route.continue()
    })
    await installBtn.click()
    await page.waitForTimeout(300)
    report.screenshots.push(await shot(page, device.id, 'packs-installing'))
    report.states.installPct = await page.evaluate(() => {
      const t = document.body.innerText
      const m = t.match(/(\d+)%/)
      return m ? Number(m[1]) : null
    })
    await page.waitForTimeout(5000)
    report.screenshots.push(await shot(page, device.id, 'packs-installed'))
    await page.unroute('**/content/packs/**')
    const after = await page.evaluate(async () => {
      const idb = await import('/src/platform/idb.ts')
      const db = await idb.openDatabase()
      const s = await idb.get(db, 'settings', 'learning')
      const packs = await idb.count(db, 'packs')
      return { currentPackId: s?.currentPackId, packs }
    })
    report.probe.currentPackBeforeInstall = before
    report.probe.currentPackAfterInstall = after?.currentPackId
    report.probe.packCount = after?.packs
    // 恢复到默认包，方便下一次运行
    await page.evaluate(async () => {
      const idb = await import('/src/platform/idb.ts')
      const db = await idb.openDatabase()
      const { setCurrentPack } = await import('/src/services/content/catalog.ts')
      await setCurrentPack(db, 'ket-core-parts')
    })
  } else {
    report.probe.install = 'no-available-pack'
  }

  await ctx.close()
  return report
}

async function run() {
  const chromium = loadChromium()
  if (!chromium) {
    console.log('[skip] 未找到 playwright-core')
    return null
  }
  const executablePath = findChrome()
  if (!executablePath) {
    console.log('[skip] 找不到本地 Chromium')
    return null
  }

  const browser = await chromium.launch({
    executablePath,
    headless: !HEADED,
    // 本项目多处会自动播放词音；headless 默认策略会拒绝 play()，
    // 不加这个参数就测不出“一个词被播两次”，会把真实缺陷误判成 0 次。
    args: ['--autoplay-policy=no-user-gesture-required'],
  })
  const devices = ONLY_DEVICE ? DEVICES.filter((d) => d.id === ONLY_DEVICE) : DEVICES
  const report = { base: BASE, date: new Date().toISOString(), fixture: PACK, devices: [] }

  // 顶层 fixture 记录真实注入结果（devices[].fixture 由 runDevice 写入）

  try {
    for (const device of devices) {
      console.log(`[audit] ${device.id} ${device.label}`)
      report.devices.push(await runDevice(browser, device))
    }
  } finally {
    await browser.close()
  }

  mkdirSync(OUT_DIR, { recursive: true })
  const file = resolve(OUT_DIR, 'report.json')
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`[audit] 截图 ${SHOTS}`)
  console.log(`[audit] 报告 ${file}`)
  for (const d of report.devices) {
    console.log(
      `  ${d.device}: 页面 ${Object.keys(d.pages).length} · 截图 ${d.screenshots.length} · ` +
        `CTA ${d.probe.homeCta} · quiz音频 ${d.probe.quizPlays?.length ?? '?'} · card音频 ${d.probe.cardPlays?.length ?? '?'}`,
    )
  }
  return report
}

const report = await run()
if (!report) process.exitCode = 0
