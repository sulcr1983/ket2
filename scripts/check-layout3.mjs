#!/usr/bin/env node
/**
 * 三端页面级结构门禁（D-167 / spec 14 §2.6.1）
 *
 * 目的：防止「平板竖屏和横屏只是同一套布局换宽度」再次发生。
 *
 * 判定口径：
 * - 只看页面主内容区（.content / .learn-main），**不看**全局 .rail / .tabbar；
 *   全局外壳是容器差异，所有页面都有，不算页面设计。
 * - 结构签名只看：主内容 display、网格轨道数量、页面内分区可见性、分区 display。
 *   不比较具体 px 宽度、字号、颜色、间距。
 * - 375 / 768 / 1024 三档两两不同；任一页 768 与 1024 同构即失败。
 *
 * 用法：
 *   npm run dev                         # 必须先起 dev server（夹具依赖 /src 动态 import）
 *   node scripts/check-layout3.mjs
 *   node scripts/check-layout3.mjs --page card   # 定向单页（三端仍齐全，不提供 --device；D-232）
 *
 * 失败：任一页三端结构同构，或页面未正常加载，退出码 1。
 */
import { filterTargets, findChrome, loadChromium, readFilterArg, root, runPrepare, SETTLE_MS, visibleSkeletonCount } from './lib/page-audit.mjs'
import {
  QUIZ_SESSIONS,
  READING,
  READING_PASSAGES,
  SPEAKING,
  SPEAKING_SCENES,
  SPEAKING_SESSIONS,
  seed,
} from './lib/fixture-seed.mjs'

const BASE = process.env.PAGE_BASE || 'http://localhost:5173'

/** 首批受铁律约束的页面。me 等未登记三端骨架的页面不在本门禁范围。
 *  sentinel 用来防止编译失败/路由未就绪时量到上一页残留 DOM。 */
const PAGES = [
  { id: 'home', path: '/', selector: '.hero--home', text: '小S英语' },
  { id: 'words', path: '/words', selector: '.hero--words', text: '背单词' },
  { id: 'packs', path: '/packs', selector: '.content', text: '词库' },
  { id: 'stats', path: '/stats', selector: '.hero--stats', text: '统计' },
  { id: 'vocab', path: '/words/list', selector: '.content', text: '词汇表' },
  // ---- 背词 Part 列表（D-205 重设计后登记）----
  { id: 'parts', path: '/pack/ket-core-parts/parts', selector: '.parts-grid', text: 'Part 列表' },
  { id: 'learn', path: '/learn/ket-core-parts/spell?kind=new', selector: '.learnbar', text: '拼写关' },
  // ---- 真题模块（T-153）----
  { id: 'exam', path: '/exam', selector: '.hero--exam', text: '真题' },
  { id: 'exam-pack', path: '/exam/pack/ket-reading-2026', selector: '.parts-grid', text: 'Part 列表' },
  { id: 'exam-practice', path: `/exam/practice/${QUIZ_SESSIONS.practice}`, selector: '.qcard', text: '练习' },
  { id: 'exam-mock', path: `/exam/mock/${QUIZ_SESSIONS.mock}`, selector: '.qcard', text: '题' },
  { id: 'exam-report', path: `/exam/report/${QUIZ_SESSIONS.report}`, selector: '.stats', text: '成绩报告' },
  // ---- 阅读模块（T-157；完成反馈是页内视图、无独立路由，不单列）----
  { id: 'reading', path: '/reading', selector: '.hero--reading', text: '读课文' },
  {
    id: 'reading-passage',
    path: `/reading/passage/${READING.packId}/${READING_PASSAGES.audio}`,
    selector: '.passage',
    text: '句子',
  },
  // 完成反馈是页内视图（T-165 登记）：先等阅读器就绪，再点「完成」进视图
  {
    id: 'reading-done',
    path: `/reading/passage/${READING.packId}/${READING_PASSAGES.fresh}`,
    selector: '.passage',
    text: '句子',
    prepare: {
      click: '.btn--secondary:has-text("读完了，完成这一篇")',
      waitFor: '.card--center',
      text: '这篇读完了',
    },
  },
  // ---- 口语模块（T-161）----
  { id: 'speaking', path: '/speaking', selector: '.hero--speaking', text: '口语' },
  {
    id: 'speaking-scene',
    path: `/speaking/scene/${SPEAKING.packId}/${SPEAKING_SCENES.part2}`,
    selector: '.scene-img',
    text: '场景说明',
  },
  {
    id: 'speaking-session',
    path: `/speaking/session/${SPEAKING_SESSIONS.active}`,
    selector: '.bubble--peer',
    text: '轮',
  },
  {
    id: 'speaking-result',
    path: `/speaking/result/${SPEAKING_SESSIONS.done}`,
    selector: '.card--center',
    text: '对话完成',
  },
]

const DEVICES = [
  { id: '375', w: 375, h: 812 },
  { id: '768', w: 768, h: 1024 },
  { id: '1024', w: 1024, h: 768 },
]

/** 定向过滤（D-232）：只允许按页；三端 375/768/1024 必须齐全，不提供 --device */
const TARGET_PAGES = filterTargets(PAGES, readFilterArg(process.argv.slice(2), '--page'), '页面')

const chromium = loadChromium()
const executablePath = findChrome()
if (!chromium || !executablePath) {
  console.error('[check:layout3] 未找到 Chromium，无法做真实三端量测。')
  process.exit(1)
}

const browser = await chromium.launch({ executablePath, headless: true })
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } })
const page = await ctx.newPage()

/** 注入真实数据，并显式设置当前词库，避免 words/stats/home 落空态造成误判 */
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => null)
await page.waitForTimeout(SETTLE_MS)
await seed(page)
await page.evaluate(async () => {
  const idb = await import('/src/platform/idb.ts')
  const catalog = await import('/src/services/content/catalog.ts')
  const db = await idb.openDatabase()
  await catalog.setCurrentPack(db, 'ket-core-parts')
})
await page.reload({ waitUntil: 'networkidle', timeout: 30000 }).catch(() => null)
await page.waitForTimeout(SETTLE_MS)

const rows = []
let fatal = ''

for (const device of DEVICES) {
  await page.setViewportSize({ width: device.w, height: device.h })
  for (const target of TARGET_PAGES) {
    const expectedHash = `#${target.path.split('?')[0]}`
    await page.goto(`${BASE}/#${target.path}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => null)

    /**
     * 防假通过：Vite 编译失败时页面停在上一路由，DOM 里仍是上一页。
     * 这里必须同时等到：hash 正确 + 页面哨兵元素存在 + 页面标题文本出现，
     * 或编译错误出现后立即停止等待，交给下面判失败。
     */
    await page
      .waitForFunction(
        (cfg) => {
          const bodyText = document.body?.innerText || ''
          const compileError =
            !!document.querySelector('vite-error-overlay') ||
            bodyText.includes('[plugin:vite:vue]') ||
            bodyText.includes('Element is missing end tag')
          if (compileError) return true
          return (
            location.hash.startsWith(cfg.expectedHash) &&
            !!document.querySelector(cfg.selector) &&
            bodyText.includes(cfg.text)
          )
        },
        { selector: target.selector, text: target.text, expectedHash },
        { timeout: 12000 },
      )
      .catch(() => null)

    await page.waitForTimeout(SETTLE_MS)

    // 等真实内容态：与 check:portrait-density 一致，必须连续确认可见 skeleton 消失，
    // 否则会把空态/加载态当成三端骨架，做出“结构相同”的误判。
    let stable = 0
    for (let i = 0; i < 100 && stable < 3; i += 1) {
      await page.waitForTimeout(300)
      const count = await page.evaluate(visibleSkeletonCount)
      stable = count === 0 ? stable + 1 : 0
    }

    // 页内视图（完成反馈，T-165）：点一下再等目标元素，之后的哨兵换成视图自己的
    const readyCfg = { selector: target.selector, text: target.text, expectedHash }
    if (target.prepare) {
      await runPrepare(page, target.prepare)
      readyCfg.selector = target.prepare.waitFor
      readyCfg.text = target.prepare.text ?? ''
      await page
        .waitForFunction(
          (cfg) =>
            location.hash.startsWith(cfg.expectedHash) &&
            !!document.querySelector(cfg.selector) &&
            (cfg.text === '' || (document.body?.innerText || '').includes(cfg.text)),
          readyCfg,
          { timeout: 12000 },
        )
        .catch(() => null)
      await page.waitForTimeout(600)
    }

    const measured = await page.evaluate((cfg) => {
      const bodyText = document.body?.innerText || ''
      const compileError =
        !!document.querySelector('vite-error-overlay') ||
        bodyText.includes('[plugin:vite:vue]') ||
        bodyText.includes('Element is missing end tag')
      const ready =
        !compileError &&
        location.hash.startsWith(cfg.expectedHash) &&
        !!document.querySelector(cfg.selector) &&
        bodyText.includes(cfg.text)

      const main = document.querySelector('.content') || document.querySelector('.learn-main')
      if (!main) return { compileError, ready, errorSnippet: bodyText.slice(0, 160), main: null }

      const cs = getComputedStyle(main)
      const visible = (el) => {
        if (!el) return false
        const s = getComputedStyle(el)
        const r = el.getBoundingClientRect()
        return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 1 && r.height > 1
      }
      const displayOf = (selector) => {
        const el = document.querySelector(selector)
        return el ? getComputedStyle(el).display : 'absent'
      }
      const trackCount = () => {
        if (!cs.display.includes('grid') || !cs.gridTemplateColumns || cs.gridTemplateColumns === 'none') return 0
        return cs.gridTemplateColumns.split(/\s+/).filter(Boolean).length
      }

      const zones = {
        colA: visible(document.querySelector('.content > .col-a')) ? 1 : 0,
        colB: visible(document.querySelector('.content > .col-b')) ? 1 : 0,
        detail: visible(document.querySelector('.content > .col-b--detail, .learn-wrap > .col-b--detail')) ? 1 : 0,
        learnRail: visible(document.querySelector('.learn-rail')) ? 1 : 0,
        learnCol: visible(document.querySelector('.learn-col')) ? 1 : 0,
        statsControl: visible(document.querySelector('.stats-control')) ? 1 : 0,
      }

      // D-256：学习页主区内部轨道数——真题横屏「主卡横向化」是横屏独有的结构差异。
      const learnColEl = document.querySelector('.learn-col')
      let learnColTracks = 0
      if (learnColEl) {
        const lcs = getComputedStyle(learnColEl)
        if (lcs.display.includes('grid') && lcs.gridTemplateColumns && lcs.gridTemplateColumns !== 'none') {
          learnColTracks = lcs.gridTemplateColumns.split(/\s+/).filter(Boolean).length
        }
      }

      return {
        compileError,
        ready,
        mainDisplay: cs.display,
        tracks: trackCount(),
        zones,
        learnColTracks,
        zoneDisplay: {
          statsMain: displayOf('.stats-main'),
          statsSide: displayOf('.stats-side'),
          learnWrap: displayOf('.learn-wrap'),
        },
      }
    }, readyCfg)

    if (!measured || measured.compileError || !measured.ready) {
      const snippet = measured?.errorSnippet ? `：${measured.errorSnippet.replace(/\s+/g, ' ').slice(0, 120)}` : ''
      fatal = `${target.id} @ ${device.id} 页面未就绪或编译失败${snippet}`
      continue
    }
    rows.push({ device: device.id, page: target.id, ...measured })
  }
}

await browser.close()
await ctx.close().catch(() => undefined)

if (fatal) {
  console.error(`[check:layout3] ${fatal}`)
  process.exit(1)
}

const signature = (row) => JSON.stringify({
  mainDisplay: row.mainDisplay,
  tracks: row.tracks,
  zones: row.zones,
  learnColTracks: row.learnColTracks,
  zoneDisplay: row.zoneDisplay,
})

console.log('=== 三端页面级结构门禁（D-167）===')
console.log('只看页面主内容区，排除全局 rail/tabbar；比较结构签名，不比较具体 px。\n')

const failures = []
for (const target of TARGET_PAGES) {
  const byDevice = Object.fromEntries(
    DEVICES.map((d) => [d.id, rows.find((r) => r.page === target.id && r.device === d.id)]),
  )
  const sig = Object.fromEntries(Object.entries(byDevice).map(([id, r]) => [id, signature(r)]))
  const samePortraitLandscape = sig['768'] === sig['1024']
  const sameMobilePortrait = sig['375'] === sig['768']

  const mark = samePortraitLandscape || sameMobilePortrait ? '✗' : '✓'
  console.log(`${mark} ${target.id.padEnd(6)} 375=${sig['375']}`)
  console.log(`        768=${sig['768']}`)
  console.log(`       1024=${sig['1024']}`)

  if (samePortraitLandscape) failures.push(`${target.id}: 768 与 1024 结构同构（只是换宽度）`)
  if (sameMobilePortrait) failures.push(`${target.id}: 375 与 768 结构同构（只是换宽度）`)
}

if (failures.length) {
  console.error('\n失败项：')
  for (const f of failures) console.error(`  - ${f}`)
  console.error('\n修法：按 spec14 §2.6.1 的页面骨架登记表增加/调整页面级分区，不要只改列宽或字号。')
  process.exit(1)
}

console.log('\n通过 ✅ 所有受约束页面三端结构均不同，不存在「竖屏/横屏平铺」。')
