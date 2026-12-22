#!/usr/bin/env node
/**
 * 平板竖屏视觉密度门禁（D-168 / spec14 §2.6.1）
 *
 * 不是「三端结构不同」就算完成：本门禁检查 768 内容态是否仍然大片空白。
 * 失败条件：
 * - 页面未就绪 / Vite 编译错误 / 仍有 skeleton；
 * - 页面不需要滚动时，主内容元素底部到 tabbar 的空白 > 160px；
 * - 隐藏的 `.col-b--detail` 被误计入竖屏布局，造成右侧空白 > 96px。
 *
 * 用法：npm run dev 后 `node scripts/check-portrait-density.mjs`
 *       定向：`node scripts/check-portrait-density.mjs --page home`（仅 --page；D-232）
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { filterTargets, findChrome, loadChromium, readFilterArg, root, SETTLE_MS, visibleSkeletonCount } from './lib/page-audit.mjs'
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
const BLANK_BELOW_LIMIT = 160
const BLANK_RIGHT_LIMIT = 96
/**
 * 可滚动页里「短到显然是辅助栏」的空洞阈值：约等于 768×1024 内容可视区（≈960px）
 * 的一半。超过它说明这一栏不是内容栏而是筛选/索引栏，必须 sticky 跟随，
 * 否则列表一滚筛选就离开视野。低于它属正常 master-detail 参差，不判失败。
 */
const AUX_STICKY_BAND = 480

/**
 * 豁免登记（T-165）：只豁免写明的那一条规则，其余判定照常。
 * 缺字段即报错退出——豁免不是「让它变绿」的手段。
 */
function loadExemptions() {
  const file = resolve(root, 'design', 'portrait-density-exemptions.json')
  const raw = JSON.parse(readFileSync(file, 'utf8'))
  const list = Array.isArray(raw.exemptions) ? raw.exemptions : []
  const REQUIRED = ['page', 'rule', 'reason', 'decision', 'measured']
  const bad = list.filter((ex) => REQUIRED.some((f) => !ex?.[f] || String(ex[f]).trim() === ''))
  if (bad.length) {
    console.error('[fail] design/portrait-density-exemptions.json 有无效豁免（缺 reason/decision/measured 等不得放行）：')
    bad.forEach((ex) => console.error(`  - ${ex?.page ?? '(无 page)'} / ${ex?.rule ?? '(无 rule)'}`))
    process.exit(1)
  }
  return new Set(list.map((ex) => `${ex.page}::${ex.rule}`))
}

const exemptionSet = loadExemptions()
const exempted = (pageId, rule) => exemptionSet.has(`${pageId}::${rule}`)

const PAGES = [
  { id: 'home', path: '/', selector: '.hero--home', title: '小S英语' },
  { id: 'words', path: '/words', selector: '.hero--words', title: '背单词' },
  { id: 'packs', path: '/packs', selector: '.content', title: '词库' },
  { id: 'stats', path: '/stats', selector: '.hero--stats', title: '统计' },
  { id: 'vocab', path: '/words/list', selector: '.content', title: '词汇表' },
  { id: 'me', path: '/me', selector: '.content', title: '我的' },
  // ---- 背词 Part 列表（D-205 重设计后登记）----
  { id: 'parts', path: '/pack/ket-core-parts/parts', selector: '.parts-grid', title: 'Part 列表' },
  // ---- 真题模块（T-153）；练习 / 模拟考走学习壳（无 .content），与既有 learn 页一样不在本门禁范围 ----
  { id: 'exam', path: '/exam', selector: '.hero--exam', title: '真题' },
  { id: 'exam-pack', path: '/exam/pack/ket-reading-2026', selector: '.parts-grid', title: 'Part 列表' },
  { id: 'exam-report', path: `/exam/report/${QUIZ_SESSIONS.report}`, selector: '.stats', title: '成绩报告' },
  // ---- 阅读模块（T-157 / T-165）：模块首页 + 阅读器（阅读器的栏轨空洞按 D-192 第 5 条登记豁免）----
  { id: 'reading', path: '/reading', selector: '.hero--reading', title: '读课文' },
  {
    id: 'reading-passage',
    path: `/reading/passage/${READING.packId}/${READING_PASSAGES.audio}`,
    selector: '.passage',
    title: '句子',
  },
  // ---- 口语模块（T-161）：模块首页 / 场景说明 / 统一反馈；对话轮次走学习壳（无 .content），与真题练习一样不在本门禁范围 ----
  { id: 'speaking', path: '/speaking', selector: '.hero--speaking', title: '口语' },
  {
    id: 'speaking-scene',
    path: `/speaking/scene/${SPEAKING.packId}/${SPEAKING_SCENES.part2}`,
    selector: '.scene-img',
    title: '场景说明',
  },
  {
    id: 'speaking-result',
    path: `/speaking/result/${SPEAKING_SESSIONS.done}`,
    selector: '.card--center',
    title: '对话完成',
  },
]

/** 定向过滤（D-232）：仅 --page（固定 768 竖屏，无档位参数） */
const TARGET_PAGES = filterTargets(PAGES, readFilterArg(process.argv.slice(2), '--page'), '页面')

const chromium = loadChromium()
const executablePath = findChrome()
if (!chromium || !executablePath) {
  console.error('[check:portrait-density] 未找到 Chromium，无法量测。')
  process.exit(1)
}

const browser = await chromium.launch({ executablePath, headless: true })
const ctx = await browser.newContext({ viewport: { width: 768, height: 1024 } })
const page = await ctx.newPage()

async function goto(path) {
  const url = `${BASE}/#${path}`
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => null)
  await page.waitForFunction(
    (expected) => location.href.startsWith(expected) && !!document.querySelector('.app'),
    url,
    { timeout: 15000 },
  ).catch(() => null)
}

await goto('/')
await page.waitForTimeout(SETTLE_MS)
try {
  await seed(page)
  await page.evaluate(async () => {
    const idb = await import('/src/platform/idb.ts')
    const catalog = await import('/src/services/content/catalog.ts')
    const db = await idb.openDatabase()
    await catalog.setCurrentPack(db, 'ket-core-parts')
  })
  // 必须 reload：useApp() 是 SPA 单例，current 在首次 boot 时缓存。
  // 只改 IndexedDB 不重载会让 words/home 仍停留在“还没有内容包”旧态。
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => null)
  await page.waitForFunction(
    () => location.origin === 'http://localhost:5173' && !!document.querySelector('.app'),
    null,
    { timeout: 15000 },
  ).catch(() => null)
  await page.waitForTimeout(SETTLE_MS)
} catch (error) {
  await browser.close()
  console.error(`[check:portrait-density] 夹具注入失败：${String(error)}`)
  process.exit(1)
}

const rows = []
const failures = []
/** 命中已登记豁免的项：不计失败，但仍列出供人工复核。 */
const exemptedRows = []
for (const target of TARGET_PAGES) {
  // 每个页面都从 about:blank 完整加载，避免 hash-only 导航继承上一页状态或残留 skeleton
  await page.goto('about:blank').catch(() => null)
  await goto(target.path)
  await page.waitForFunction(
    (cfg) => {
      const text = document.body?.innerText || ''
      const compileError = !!document.querySelector('vite-error-overlay') || text.includes('[plugin:vite:vue]')
      if (compileError) return true
      return !!document.querySelector(cfg.selector) && text.includes(cfg.title)
    },
    { selector: target.selector, title: target.title },
    { timeout: 12000 },
  ).catch(() => null)

  // 等真实内容态：可见 skeleton 连续 3 次为 0 才算稳定；这是等待真实加载，不是放宽阈值
  let stable = 0
  for (let i = 0; i < 100 && stable < 3; i += 1) {
    await page.waitForTimeout(300)
    const count = await page.evaluate(visibleSkeletonCount)
    stable = count === 0 ? stable + 1 : 0
  }
  await page.waitForTimeout(600)

  const measured = await page.evaluate(() => {
    const text = document.body?.innerText || ''
    const compileError = !!document.querySelector('vite-error-overlay') || text.includes('[plugin:vite:vue]')
    const visible = (el) => {
      if (!el) return false
      const cs = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 2 && r.height > 2
    }
    const content = document.querySelector('.content')
    const tabbar = [...document.querySelectorAll('.tabbar')].find(visible)
    const cr = content?.getBoundingClientRect()
    const tabTop = tabbar ? tabbar.getBoundingClientRect().top : innerHeight

    /**
     * D-168 修正：只统计**真正画了东西的叶子元素**（有自身文本 / 图片 / 控件 /
     * 自带背景或阴影的色块），再按行扫描求「最大空白带」。
     *
     * 为什么必须这样：上一版按「可见块并集底部」算留白，而 `.card` 本身也是块——
     * 把卡片用 flex 拉长后，卡片底边贴到 tabbar，量出来只有 8px，
     * 但卡片内部是一大片空白。数字过、画面不过。空白带扫描不会被拉长的容器骗过去。
     */
    const leaves = [...(content?.querySelectorAll('*') || [])].filter((el) => {
      if (!visible(el)) return false
      const cs = getComputedStyle(el)
      if (cs.position === 'absolute' || cs.position === 'fixed') return false
      if (el.children.length > 0) {
        // 容器只在「自带可见背景/渐变/阴影」时才算内容（色块、进度条、chip 底）
        const painted =
          (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') ||
          cs.backgroundImage !== 'none' ||
          cs.boxShadow !== 'none'
        if (!painted) return false
      }
      const r = el.getBoundingClientRect()
      if (r.height < 12 || r.width < 20) return false
      const tag = el.tagName.toLowerCase()
      const hasOwnText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0)
      const isMedia = tag === 'img' || tag === 'svg' || tag === 'canvas' || tag === 'video'
      const isControl = tag === 'button' || tag === 'input' || tag === 'select' || tag === 'textarea'
      const painted =
        (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') ||
        cs.backgroundImage !== 'none'
      return hasOwnText || isMedia || isControl || painted
    })

    const STEP = 6
    const rectsOf = (root) =>
      [...(root?.querySelectorAll('*') || [])]
        .filter((el) => leaves.includes(el))
        .map((el) => el.getBoundingClientRect())

    /**
     * 按栏轨扫描，而不是把整个内容区当一条竖带。
     *
     * D-168 修订二（用户复核截图后）：上一版按内容区整体扫描，只要有一列压住某一行，
     * 另一列的空洞就测不出来。实测按列分别扫描后：vocab 左筛选栏空洞 606px、
     * words 右列 378px、me 右列 330px、home 右列 288px，而旧度量全部报「通过」。
     * 用户看到的「空荡荡」正是这些短列，数字必须能抓到它。
     *
     * 注意：rects 不按 tabTop 过滤——长列表会滚出视口，它那一列本就没有空洞。
     */
    const bandIn = (root) => {
      const rects = rectsOf(root)
      if (!rects.length) return null
      const top = root.getBoundingClientRect().top
      let run = 0
      let max = 0
      for (let y = top; y < tabTop; y += STEP) {
        const hit = rects.some((r) => y >= r.top - 2 && y <= r.bottom + 2)
        run = hit ? 0 : run + STEP
        if (run > max) max = run
      }
      return Math.round(max)
    }

    // 栏轨 = 分栏页的列容器；单列页则整块内容区算一轨。
    const trackSel = ':scope > .col-a, :scope > .col-b:not(.col-b--detail), :scope > .stats-main, :scope > .stats-side'
    const trackEls = [...(content?.querySelectorAll(trackSel) || [])].filter(visible)
    const tracks = (trackEls.length ? trackEls : content ? [content] : []).map((el) => ({
      cls: String(el.className).replace(/\s+is-in/g, '').slice(0, 24),
      band: bandIn(el),
      sticky: getComputedStyle(el).position === 'sticky',
    }))

    const maxBand = tracks.reduce((m, t) => Math.max(m, t.band ?? 0), 0)

    const allRects = rectsOf(content)
    let hRun = 0
    let maxRightBand = 0
    const rightEdge = cr?.right ?? 0
    for (let x = rightEdge; x > (cr?.left ?? 0); x -= STEP) {
      const hit = allRects.some((r) => x >= r.left - 2 && x <= r.right + 2)
      hRun = hit ? 0 : hRun + STEP
      if (hRun > maxRightBand) maxRightBand = hRun
    }

    const scrollable = content ? content.scrollHeight > content.clientHeight + 2 : false
    const detailVisible = visible(document.querySelector('.col-b--detail'))
    // 只数真正画出来的骨架屏：状态稿骨架常驻 DOM 但 display:none（spec 14 §3.14）
    const skeletonShown = [...document.querySelectorAll('.skeleton')].some((el) => {
      const cs = getComputedStyle(el)
      return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().height > 0
    })

    return {
      compileError,
      skeleton: skeletonShown,
      hasContent: !!content,
      scrollable,
      maxBand,
      maxRightBand: Math.round(maxRightBand),
      tracks,
      detailVisible,
      contentDisplay: content ? getComputedStyle(content).display : null,
      contentCols: content ? getComputedStyle(content).gridTemplateColumns : null,
      visibleBlocks: leaves.length,
    }
  })

  rows.push({ id: target.id, ...measured })

  if (measured.compileError || measured.skeleton) {
    failures.push(`${target.id}: 页面未就绪（compileError=${measured.compileError}, skeleton=${measured.skeleton}）`)
    continue
  }
  /**
   * 防假通过（T-165）：缺 `.content` 或一个可见块都没量到时，maxBand / maxRightBand 都是 0，
   * 旧判定会直接「通过」——那不是通过，是没量到。登记的页面都必须有 `.content`。
   */
  if (!measured.hasContent || measured.visibleBlocks === 0) {
    failures.push(
      `${target.id}: 没量到内容（hasContent=${measured.hasContent}, blocks=${measured.visibleBlocks}）——` +
        '页面缺 .content 或内容未渲染，不能算通过',
    )
    continue
  }
  if (measured.detailVisible) {
    failures.push(`${target.id}: 768 竖屏仍显示横屏辅助栏 .col-b--detail`)
  }
  /**
   * 判定原则（D-168 修订二）——按栏轨扫描，且区分两类页面：
   *
   * - 不可滚动页：任一栏轨空洞 > 160px 即失败。这类页面下半屏的死白就是用户
   *   抱怨的「空荡荡」，必须用真实信息填充（不得拉伸卡片、不得复制数字）。
   * - 可滚动页：长列表把某一栏撑出屏幕是正常的 master-detail，不要求填满；
   *   但空洞超过半屏（AUX_STICKY_BAND）的短栏显然是辅助栏（筛选/索引），
   *   它必须 sticky，否则列表一滚筛选就离开视野——那是可用性缺陷。
   *
   * 为什么不用统一阈值：词汇表左筛选栏空洞 606px 属正常结构（右列是 5000px 长列表），
   * 硬塞内容凑绿只会编造信息；而首页/背单词/我的三页 scroll=0，右列 288–378px
   * 空洞是真实缺陷。
   */
  const tracks = measured.tracks || []
  if (measured.scrollable) {
    const unstickyAux = tracks.filter((t) => t.band !== null && t.band > AUX_STICKY_BAND && !t.sticky)
    if (unstickyAux.length) {
      failures.push(
        `${target.id}: 辅助栏空洞超过半屏且未 sticky（滚动时筛选/索引离开视野）：` +
          unstickyAux.map((t) => `${t.cls}=${t.band}px`).join(', '),
      )
    }
  } else {
    const holes = tracks.filter((t) => t.band !== null && t.band > BLANK_BELOW_LIMIT)
    if (holes.length) {
      const detail = holes.map((t) => `${t.cls}=${t.band}px`).join(', ')
      if (exempted(target.id, 'column-hole')) {
        exemptedRows.push(`${target.id}: 栏轨空洞 ${detail}（已登记豁免：design/portrait-density-exemptions.json）`)
      } else {
        failures.push(`${target.id}: 栏轨空洞超过 ${BLANK_BELOW_LIMIT}px：${detail}`)
      }
    }
  }
  if (measured.maxRightBand > BLANK_RIGHT_LIMIT) {
    failures.push(`${target.id}: 右侧空白带 ${measured.maxRightBand}px > ${BLANK_RIGHT_LIMIT}px`)
  }
}

await browser.close()

console.log('=== 平板竖屏视觉密度门禁（D-168）===')
console.log(`768×1024 · 内容态 · 最大空白带 ≤${BLANK_BELOW_LIMIT}px · 右侧空白带 ≤${BLANK_RIGHT_LIMIT}px · 横屏辅助栏必须隐藏\n`)
for (const row of rows) {
  console.log(
    `${row.id.padEnd(6)} maxBand=${String(row.maxBand).padStart(3)}px ` +
    `maxRightBand=${String(row.maxRightBand).padStart(3)}px ` +
    `scroll=${row.scrollable ? 1 : 0} detail=${row.detailVisible ? 1 : 0} ` +
    `display=${row.contentDisplay} blocks=${row.visibleBlocks}`,
  )
}

if (exemptedRows.length) {
  console.log('\n已登记豁免（design/portrait-density-exemptions.json，不计失败但需人工复核）：')
  for (const line of exemptedRows) console.log(`  - ${line}`)
}

if (failures.length) {
  console.error('\n失败项：')
  for (const f of failures) console.error(`  - ${f}`)
  console.error('\n修法：主区吸收高度、隐藏列不参与栅格、提高信息密度；不要用垂直居中或放宽阈值。')
  process.exit(1)
}

console.log('\n通过 ✅ 平板竖屏内容态无明显大片空白，横屏辅助栏已隐藏。')
