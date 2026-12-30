#!/usr/bin/env node
/**
 * 相似度门禁：生产 vs 原型基线（D-117 决策 1 / D-121）
 *
 * 这是唯一会因「不像原型」而失败的检查。`check:pages` 只锁下限与自洽性
 * （溢出、触控、字号、主按钮色），不比对原型；`check:classes` 只锁类已登记。
 *
 * 做法：读 `design/baseline-412.json`（原型 phone 档的 getComputedStyle），
 * 在生产 412×915 下注入夹具后逐页抓同名探针，逐属性比对。
 *
 * 用法：
 *   npm run dev                       # 必须先起 dev server（夹具依赖 /src 动态 import）
 *   node scripts/check-ui.mjs
 *   node scripts/check-ui.mjs --json
 *   node scripts/check-ui.mjs --page home     # 只跑指定页（--page 可逗号分隔；D-232）
 *
 * 退出码：任一属性不符即 1。skip/unrun 不计通过（缺 Chromium / dev server 时退出 1）。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { filterTargets, findChrome, loadChromium, readFilterArg, root, runPrepare } from './lib/page-audit.mjs'
import {
  QUIZ_SESSIONS,
  READING,
  READING_PASSAGES,
  SPEAKING,
  SPEAKING_SCENES,
  SPEAKING_SESSIONS,
  seed,
} from './lib/fixture-seed.mjs'

const BASELINE = resolve(root, 'design', 'baseline-412.json')
const EXEMPTIONS = resolve(root, 'design', 'ui-exemptions.json')
const args = process.argv.slice(2)
const JSON_OUT = args.includes('--json')
const REBASELINE = args.includes('--rebaseline')
const baseArg = args.indexOf('--base')
const BASE = baseArg >= 0 ? args[baseArg + 1] : process.env.PAGE_BASE || 'http://localhost:5173'

/**
 * 读取豁免登记（D-122 决策 5）。
 * 每条必须写全 page / probe / property / reason / decision 五项，缺一即报错退出——
 * 豁免不是「让它变绿」的手段，缺依据的豁免必须被拒绝。
 */
function loadExemptions() {
  let raw
  try {
    raw = JSON.parse(readFileSync(EXEMPTIONS, 'utf8'))
  } catch (e) {
    console.error(`[fail] 无法读取 ${EXEMPTIONS.replace(root + '/', '').replace(/\\/g, '/')}：${e.message}`)
    process.exit(1)
  }
  const list = Array.isArray(raw.exemptions) ? raw.exemptions : []
  const REQUIRED = ['page', 'probe', 'property', 'reason', 'decision']
  const bad = []
  const map = new Map()
  for (const [i, ex] of list.entries()) {
    const missingFields = REQUIRED.filter((f) => !ex?.[f] || String(ex[f]).trim() === '')
    if (missingFields.length) {
      bad.push(`第 ${i + 1} 条缺字段：${missingFields.join(' / ')}`)
      continue
    }
    map.set(`${ex.page}::${ex.probe}::${ex.property}`, ex)
  }
  if (bad.length) {
    console.error('[fail] design/ui-exemptions.json 有无效豁免（缺 reason/decision 等不得放行）：')
    bad.forEach((b) => console.error(`  - ${b}`))
    process.exit(1)
  }
  return map
}

const exemptionMap = loadExemptions()

const today = new Date().toLocaleDateString('sv-SE')
const outDir = resolve(root, 'tests', 'results', `ui-${today}`)

/** 生产页 id → 路由 + 渲染完成判据（与 scripts/ui-gap-audit.mjs 一致） */
const PAGES = [
  ['home', '/', '.mod-main'],
  ['words', '/words', '.content--home'],
  ['packs', '/packs', '.pack-card'],
  ['pack', '/pack/ket-core-parts', '.card--row'],
  ['parts', '/pack/ket-core-parts/parts', '.parts-grid'],
  ['quiz', '/learn/ket-core-parts/quiz?kind=new', '.card--stem'],
  ['listen-match', '/games/ket-core-parts/listen-match', '.lm-screen'],
  ['word-connect-3d', '/games/ket-core-parts/word-connect-3d', '.wc-screen'],
  ['town-3d', '/games/ket-core-parts/town-3d', '.wc-screen'],
  ['memory-match', '/games/ket-core-parts/memory-match', '.wc-screen'],
  ['whack-a-mole', '/games/ket-core-parts/whack-a-mole', '.wc-screen'],
  ['games', '/games', '.wc-screen'],
  ['card', '/learn/ket-core-parts/card?kind=new', '.stem__word'],
  ['read', '/learn/ket-core-parts/read?kind=new', '.mic'],
  ['spell', '/learn/ket-core-parts/spell?kind=new', '.slot-row'],
  ['result', '/result', '.empty, .result-stats'],
  ['reward', '/reward', '.content'],
  ['stats', '/stats', '.stats-module'],
  ['me', '/me', '.content'],
  ['vocab', '/words/list', '.vlist__row'],
  ['wrongbook', '/words/wrong', '.wrong-row, .empty'],
  ['word-settings', '/words/settings', '.content'],
  ['xunfei', '/me/xunfei', '.content'],
  // ---- 真题模块（T-153；基线取自三模块原型，见 design/baseline-412.json 的 moduleSource）----
  ['exam', '/exam', '.hero--exam'],
  ['exam-pack', '/exam/pack/ket-reading-2026', '.parts-grid'],
  ['exam-practice', `/exam/practice/${QUIZ_SESSIONS.practice}`, '.qcard'],
  ['exam-mock', `/exam/mock/${QUIZ_SESSIONS.mock}`, '.qcard'],
  ['exam-report', `/exam/report/${QUIZ_SESSIONS.report}`, '.stats'],
  // ---- 阅读模块（T-157；基线取自三模块原型，见 design/baseline-412.json 的 moduleSource）----
  // 完成反馈是阅读器页内视图、无独立路由，与真题的答题卡 / 提交确认 Sheet 同口径，不单列。
  ['reading', '/reading', '.hero--reading'],
  ['reading-passage', `/reading/passage/${READING.packId}/${READING_PASSAGES.audio}`, '.passage'],
  ['reading-noaudio', `/reading/passage/${READING.packId}/${READING_PASSAGES.noaudio}`, '.passage'],
  // 完成反馈是页内视图（T-165 登记）：第 4 项是进入动作，量到的是首次完成态
  [
    'reading-done',
    `/reading/passage/${READING.packId}/${READING_PASSAGES.fresh}`,
    '.passage',
    {
      click: '.btn--secondary:has-text("读完了，完成这一篇")',
      waitFor: '.card--center',
      text: '这篇读完了',
    },
  ],
  // ---- 口语模块（T-161；基线取自三模块原型，见 design/baseline-412.json 的 moduleSource）----
  ['speaking', '/speaking', '.hero--speaking'],
  ['speaking-scene', `/speaking/scene/${SPEAKING.packId}/${SPEAKING_SCENES.part2}`, '.scene-img'],
  ['speaking-session', `/speaking/session/${SPEAKING_SESSIONS.active}`, '.bubble--peer'],
  ['speaking-result', `/speaking/result/${SPEAKING_SESSIONS.done}`, '.card--center'],
]

/** 定向过滤（D-232）：--page 逗号分隔，兼容原单值；缺省 = 全量；未知 id 或空选集退出 1 */
const TARGETS = filterTargets(PAGES, readFilterArg(args, '--page'), '页面')

/**
 * 允许 ±N px 容差的属性。
 * 原型 .device 有 10px padding，屏幕实为 392×895，生产视口 412×915，
 * 宽度差 20px 会让部分高度出现 1–2px 亚像素差。
 * 颜色 / 字号 / 字重 / 圆角 / 背景类型不走容差，精确比对。
 */
const PX_TOLERANCE = 2
const PX_PROPS = new Set(['minHeight', 'paddingTop', 'paddingBottom', 'height', 'padding', 'rowGap'])

/**
 * 页面内可能存在多个同类元素的探针。
 * 只有这些探针在「类名集合不同」时判定为「取到不同元素」并跳过；
 * 页面唯一的元素（app/hero/content/tabbar/lightbar/learnbar）不跳过——
 * 它们类名不同即真实样式差异（例如 stats 的 .stats-page 改 gap），必须照常比对。
 */
const MULTI_INSTANCE_PROBES = new Set(['card', 'cardPrimary', 'btnPrimary', 'opt', 'chip', 'modLocked'])

/** 只在这些属性上比对；其余（maxWidth 等依赖视口宽度的）仅记录不判定 */
const COMPARE_PROPS = new Set([
  'backgroundColor',
  'backgroundImage',
  'backgroundSize',
  'backgroundPosition',
  'borderRadius',
  'fontSize',
  'fontWeight',
  'color',
  'borderTopColor',
  'borderTopStyle',
  'borderBottomColor',
  'boxShadow',
  'padding',
  'paddingTop',
  'paddingBottom',
  'minHeight',
  'height',
  'rowGap',
  '_hasImage',
])

function isPx(v) {
  return typeof v === 'string' && /^-?[\d.]+px$/.test(v)
}

/** 比较单属性；返回 null 表示一致，否则返回差异描述 */
function diffProp(prop, expected, actual) {
  if (prop === '_hasImage') {
    return expected === actual ? null : `背景图 ${expected ? '有' : '无'} → ${actual ? '有' : '无'}`
  }
  if (PX_PROPS.has(prop) && isPx(expected) && isPx(actual)) {
    const e = parseFloat(expected)
    const a = parseFloat(actual)
    return Math.abs(e - a) <= PX_TOLERANCE ? null : `${expected} → ${actual}（差 ${(a - e).toFixed(1)}px）`
  }
  // 背景图 url 含绝对路径前缀，只比「是否含 url()」与渐变结构
  if (prop === 'backgroundImage') {
    const norm = (s) => String(s).replace(/url\([^)]*\)/g, 'url()').replace(/\s+/g, ' ').trim()
    return norm(expected) === norm(actual) ? null : `${norm(expected)} → ${norm(actual)}`
  }
  return String(expected) === String(actual) ? null : `${expected} → ${actual}`
}

async function goto(page, path, selector) {
  await page.goto(`${BASE}/#${path}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
  // hash 路由切换不重载文档，固定等待会拍到上一页
  await page.waitForFunction((p) => location.hash === `#${p}`, path, { timeout: 8000 }).catch(() => {})
  if (selector) {
    await page.waitForSelector(selector, { timeout: 8000 }).catch(() => {})
    /**
     * 2026-12-11 补：还要等该元素**真正渲染出高度**。
     *
     * 实测 packs 页时序（150ms 采样）：
     *   t=154ms → .pack-card 0 个、分组 0 个、骨架屏 0 个、内容高 640px（空壳）
     *   t=304ms → 20 个卡片、5 个分组、内容高 4958px（就绪）
     *
     * 也就是说「骨架屏数量为 0」根本不能代表加载完成——页面组件还没挂载时
     * 骨架屏同样是 0。旧逻辑在此刻就判定就绪，取到空内容，于是
     * 「短内容页未居中」反复误报（内容 0.43 屏，真实是 7 屏）。
     */
    await page
      .waitForFunction(
        (sel) => {
          const el = document.querySelector(sel)
          return !!el && el.getBoundingClientRect().height > 40
        },
        selector,
        { timeout: 8000 },
      )
      .catch(() => {})
  }
  /**
   * 再等数据落地后的高度稳定。
   *
   * 三道判断，都只影响「何时取数」，不放宽任何阈值：
   *   1) 骨架屏消失
   *   2) **目标元素自身**高度稳定（不是 .content —— SPA 切路由时 .content 会短暂
   *      保留上一页的高度，用它判断会被旧值骗过，实测导致 packs 反复误报 0.43 屏）
   *   3) 内容高度连续 3 次一致（1 次/2 次会在分批渲染的中间态误判）
   */
  await page
    .waitForFunction(
      () => {
        // 只数真正画出来的骨架屏：状态稿骨架常驻 DOM 但 display:none（spec 14 §3.14）
        for (const el of document.querySelectorAll('.skeleton')) {
          const cs = getComputedStyle(el)
          if (cs.display === 'none' || cs.visibility === 'hidden') continue
          if (el.getBoundingClientRect().height > 0) return false
        }
        return true
      },
      null,
      { timeout: 8000 },
    )
    .catch(() => {})
  await page.evaluate(() => {
    delete window.__hStable
    delete window.__elStable
  })
  // 优先等目标元素自身的高度稳定：它才是本页真正的内容锚点
  if (selector) {
    await page
      .waitForFunction(
        (sel) => {
          const el = document.querySelector(sel)
          if (!el) return false
          const h = el.getBoundingClientRect().height
          if (h < 40) return false
          const s = window.__elStable
          if (s && s.h === h) {
            s.n += 1
            return s.n >= 3
          }
          window.__elStable = { h, n: 1 }
          return false
        },
        selector,
        { timeout: 8000, polling: 300 },
      )
      .catch(() => {})
  }
  await page
    .waitForFunction(
      () => {
        const c = document.querySelector('.content')
        if (!c) return true
        const h = c.scrollHeight
        const s = window.__hStable
        // 连续 3 次采样一致才算稳定：packs 页分批渲染，2 次会在中间态误判
        // （实测中间态 316px，真实值 4812px）。
        if (s && s.h === h) {
          s.n += 1
          return s.n >= 3
        }
        window.__hStable = { h, n: 1 }
        return false
      },
      null,
      { timeout: 8000, polling: 300 },
    )
    .catch(() => {})
  // 让高度稳定后的过渡动画/字体落定
  await page.waitForTimeout(300)
}

/** 抓与 baseline 同名的探针 */
function probePage(page, probes) {
  return page.evaluate((list) => {
    const out = {}
    for (const p of list) {
      // 与 snapshot-prototype 同口径：global 探针全文档取值，其余限定当前屏
      const root = p.global ? document : document.querySelector('.app')
      // 优先取**真正画出来**的元素：状态稿里常驻 DOM 的隐藏按钮（如 error 态的「重试」）
      // 会顶掉真实控件，导致「主按钮没被比对」。都不可见时退回第一个，交给 _visible 判定。
      const found = root ? [...root.querySelectorAll(p.selector)] : []
      const el =
        found.find((item) => {
          const r = item.getBoundingClientRect()
          return r.width > 0 && r.height > 0
        }) ?? found[0] ?? null
      if (!el) {
        out[p.key] = null
        continue
      }
      const cs = getComputedStyle(el)
      const rec = {}
      for (const prop of p.props) rec[prop] = cs[prop]
      rec._hasImage = /url\(/.test(cs.backgroundImage || '')
      const r = el.getBoundingClientRect()
      rec._boxHeight = Math.round(r.height)
      rec._visible = r.width > 0 && r.height > 0
      rec._disabled = el.disabled === true || el.getAttribute('aria-disabled') === 'true'
      // 与 baseline 同口径记录类名，用于识别「探针取到不同变体」
      rec._className = String(el.className || '')
      out[p.key] = rec
    }
    return out
  }, probes)
}

/**
 * D-127：页面级**不变量**断言（不属于「生产 vs 原型」比对，而是规范硬约束）
 *
 * 1. 主焦点 ≤1：同屏可见 `.btn--primary` 不得多于 1 个（D-125 / spec 14 §3.1）
 * 2. 可点 chip 命中区 ≥44×44（D-126 / spec 14 §3.4）
 *    **只测真正可点的** `button.chip` / `a.chip` / `[role=button].chip`。
 *    绝不按 `.chip` 类名一刀切：`span.chip` 是状态标签、30px 合规，
 *    按类名统计曾在词汇表虚报 82 处「触控不足」。
 * 3. 短内容页贴顶：内容总高 < 容器高 70% 时，首块距内容区顶部 ≤24px（D-159）
 *    （2026-12-11 反转：原为「上下留白差 ≤24」即垂直居中，与贴顶要求直接冲突）
 * 4. 数值卡内 font-size 最大者必须是 `.stat__value`（D-125 / spec 14 §3.3）
 */
function checkInvariants(page) {
  return page.evaluate(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return false
      const cs = getComputedStyle(el)
      return cs.visibility !== 'hidden' && cs.display !== 'none'
    }
    const size = (el) => {
      const r = el.getBoundingClientRect()
      return { w: Math.round(r.width), h: Math.round(r.height) }
    }

    const primaries = [...document.querySelectorAll('.btn--primary')].filter(vis)

    const tappableChips = [...document.querySelectorAll('button.chip, a.chip, [role="button"].chip')]
      .filter(vis)
      .filter((el) => !(el.disabled === true || el.getAttribute('aria-disabled') === 'true'))
      .map((el) => ({ ...size(el), text: (el.textContent || '').trim().slice(0, 8) }))
    const smallChips = tappableChips.filter((c) => c.w < 44 || c.h < 44)

    let centering = null
    const content = document.querySelector('.content')
    if (content) {
      const cr = content.getBoundingClientRect()
      const kids = [...content.children].filter(vis)
      if (kids.length && cr.height > 0) {
        const first = kids[0].getBoundingClientRect()
        const last = kids[kids.length - 1].getBoundingClientRect()
        const contentH = last.bottom - first.top
        centering = {
          ratio: +(contentH / cr.height).toFixed(2),
          topGap: Math.round(first.top - cr.top),
          bottomGap: Math.round(cr.bottom - last.bottom),
        }
      }
    }

    const statCards = [...document.querySelectorAll('.card--stat')].filter(vis)
    const badStatCards = []
    for (const card of statCards) {
      const nodes = [card, ...card.querySelectorAll('*')].filter(vis)
      if (!nodes.length) continue
      let max = nodes[0]
      for (const n of nodes) {
        if (parseFloat(getComputedStyle(n).fontSize) > parseFloat(getComputedStyle(max).fontSize)) max = n
      }
      if (!(max.classList && max.classList.contains('stat__value'))) {
        badStatCards.push(String(max.className || max.tagName).split(' ')[0])
      }
    }

    return {
      primary: { count: primaries.length, texts: primaries.map((b) => (b.textContent || '').trim().slice(0, 8)) },
      tappableChip: {
        total: tappableChips.length,
        small: smallChips.length,
        sizes: [...new Set(smallChips.map((c) => `${c.w}x${c.h}`))].slice(0, 4),
      },
      centering,
      statCard: { total: statCards.length, bad: badStatCards.length, maxCls: [...new Set(badStatCards)] },
    }
  })
}

const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'))
const probes = baseline.probes

/**
 * D-227：材质改版专用「重新定基线」白名单。
 * 只允许更新与视觉材质直接相关的属性（背景/阴影/描边色/圆角），
 * 布局与尺寸属性（padding/minHeight/fontSize/fontWeight/颜色文字…）仍严格以原型为准。
 * 用法：node scripts/check-ui.mjs --rebaseline --base http://127.0.0.1:5173
 */
const REBASELINE_PROPS = new Set([
  'boxShadow',
  'backgroundColor',
  'backgroundImage',
  'borderTopColor',
  'borderBottomColor',
  'borderRadius',
])
const rebaselineLog = []

const chromium = loadChromium()
const executablePath = findChrome()
if (!chromium || !executablePath) {
  console.error('[fail] 缺少 playwright-core 或 Chromium —— skip/unrun 不计通过')
  process.exit(1)
}

const browser = await chromium.launch({ executablePath, headless: true })
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 })
const page = await ctx.newPage()

const runtimeErrors = []
page.on('pageerror', (e) => runtimeErrors.push(`PAGEERROR ${e.message}`))
page.on('console', (m) => {
  if (m.type() === 'error') runtimeErrors.push(`CONSOLE ${m.text().slice(0, 120)}`)
})

// 先打开应用让 DB 初始化，再注入夹具
await goto(page, '/', '.app')
let fixture
try {
  fixture = await seed(page)
  await page.reload({ waitUntil: 'networkidle' }).catch(() => {})
  await page.waitForTimeout(1600)
} catch (e) {
  console.error(`[fail] 夹具注入失败：${e.message}`)
  console.error('       需先 `npm run dev`（夹具依赖 /src 模块动态 import）')
  await browser.close()
  process.exit(1)
}

const rows = []
const failures = []
const skipped = []
/** 因不可见 / disabled 态而未参与比对的探针（正常跳过，不计失败） */
const notCompared = []
/** 命中 design/ui-exemptions.json 已登记豁免的项（不计失败，但仍列出供人工复核） */
const exempted = []
/** D-127 页面级不变量失败（主焦点 / 可点 chip / 短内容页贴顶 / 数值卡字号），与比对失败分开统计 */
const invariantFailures = []

for (const [id, path, selector, prepare] of TARGETS) {
  const base = baseline.screens[id]
  if (!base) {
    skipped.push(`${id}：baseline 无此屏`)
    continue
  }

  await goto(page, path, selector)
  if (prepare) {
    const entered = await runPrepare(page, prepare)
    if (!entered) {
      failures.push({ page: id, issues: [`页内视图未进入（${prepare.waitFor}）`] })
      continue
    }
  }
  const actual = await probePage(page, probes)

  // D-227：显式重新定基线（仅材质属性；默认不启用，普通运行仍严格比对）
  if (REBASELINE) {
    for (const p of probes) {
      const exp = base.probes[p.key]
      const act = actual[p.key]
      if (!exp || !act || !exp._visible || !act._visible) continue
      if (exp._disabled || act._disabled) continue
      for (const prop of p.props) {
        if (!REBASELINE_PROPS.has(prop)) continue
        if (exp[prop] === undefined || act[prop] === undefined) continue
        const normalized =
          prop === 'backgroundImage' ? String(act[prop]).replace(/url\([^)]*\)/g, 'url()') : act[prop]
        if (String(exp[prop]) !== String(normalized)) {
          rebaselineLog.push(`${id}.${p.key}.${prop}：${String(exp[prop]).slice(0, 70)} → ${String(normalized).slice(0, 70)}`)
          exp[prop] = normalized
        }
      }
    }
  }

  const issues = []
  const compared = []

  for (const p of probes) {
    const exp = base.probes[p.key]
    const act = actual[p.key]
    if (!exp) continue // 原型该屏无此元素，生产也不比
    if (!act) {
      // D-122 决策 6：生产代码确有该元素但条件渲染未命中时（result 薄弱词列表为空、
      // reward 奖励态未触发），属夹具态差异而非「不像」，记入 notCompared 供人工核查，不计失败。
      // 注意：这不能掩盖「生产根本没有该元素」——notCompared 会逐项列出，须人工确认。
      notCompared.push(`${id}.${p.key}：原型有 ${p.selector}，生产当前态未渲染（条件渲染未命中或生产缺失），需人工确认`)
      continue
    }
    // 不可见元素（display:none / 零尺寸）的 computedStyle 是默认值，隐藏屏上抓到的不是真实样式
    if (!exp._visible || !act._visible) {
      notCompared.push(`${id}.${p.key}：${!exp._visible ? '原型' : '生产'}不可见，跳过`)
      continue
    }
    // disabled 态两边样式本就不同（原型 opacity:.45，生产 surface-muted 底），属状态差异非「不像」
    if (exp._disabled || act._disabled) {
      notCompared.push(`${id}.${p.key}：${exp._disabled ? '原型' : '生产'}为 disabled 态，跳过`)
      continue
    }
    // querySelector 取首个匹配元素；只在**页面内可能存在多个同类元素**时才有「取到不同元素」的风险
    // （原型 stats 首个 .card 是 card--sky，生产是 card--float stats-control；
    //  原型 wrong 首个 .card 是 card list list--grid，生产是 wrong-summary 功能卡）。
    // 页面唯一的元素（content/hero/tabbar/lightbar/learnbar/app）不启用跳过——
    // 它们类名不同即真实样式差异（如 stats 的 stats-page 改 gap），必须照常比对。
    if (MULTI_INSTANCE_PROBES.has(p.key)) {
      const expCls = new Set(String(exp._className || '').split(/\s+/).filter(Boolean))
      const actCls = new Set(String(act._className || '').split(/\s+/).filter(Boolean))
      if (expCls.size && actCls.size) {
        const diffCls = [...expCls].filter((c) => !actCls.has(c)).concat([...actCls].filter((c) => !expCls.has(c)))
        if (diffCls.length) {
          notCompared.push(
            `${id}.${p.key}：探针取到不同元素（原型 \`${exp._className}\` / 生产 \`${act._className}\`），跳过`,
          )
          continue
        }
      }
    }
    for (const prop of p.props) {
      if (!COMPARE_PROPS.has(prop)) continue
      const e = exp[prop]
      const a = act[prop]
      if (e === undefined || a === undefined) continue
      const d = diffProp(prop, e, a)
      compared.push(1)
      if (!d) continue
      // D-122 决策 5：命中已登记豁免的项不计失败，但仍列出供人工复核。
      const ex = exemptionMap.get(`${id}::${p.key}::${prop}`)
      if (ex) {
        exempted.push(`${id}.${p.key}.${prop}：${d}（豁免：${ex.decision}）`)
        continue
      }
      issues.push(`${p.key}.${prop}：${d}`)
    }
  }

  // D-127：页面级不变量断言（与「生产 vs 原型」比对互补）
  const inv = await checkInvariants(page)
  const invIssues = []
  if (inv.primary.count > 1) {
    invIssues.push(
      `主焦点超限：可见 .btn--primary ${inv.primary.count} 个（${inv.primary.texts.join(' / ')}），应 ≤1（D-125）`,
    )
  }
  if (inv.tappableChip.small > 0) {
    invIssues.push(
      `可点 chip 命中区不足 44：${inv.tappableChip.small}/${inv.tappableChip.total} 个，尺寸 ${inv.tappableChip.sizes.join(', ')}（D-126）`,
    )
  }
  if (inv.centering && inv.centering.ratio < 0.7) {
    /* 2026-12-11 变更：短内容页的要求从「垂直居中」改为「贴顶」。
       原因：用户明确反馈「打开首页和背单词页面等内容出现在中间，不是在最上面」，
       实测 Parts 首块距顶 394px、Result 334px、Reward 367px，读起来像页面没加载完。
       原判据 |上留白 - 下留白| ≤ 24 与新意图直接冲突（贴顶必然下留白远大于上留白），
       故改为检查「首块距内容区顶部 ≤ 24px」。
       注：这条不是放宽——它锁的是另一个方向（不许居中、不许悬空）。 */
    if (inv.centering.topGap > 24) {
      invIssues.push(
        `短内容页未贴顶：首块距顶 ${inv.centering.topGap}px，应 ≤24px（内容占 ${inv.centering.ratio}，下留白 ${inv.centering.bottomGap}px）`,
      )
    }
  }
  if (inv.statCard.bad > 0) {
    invIssues.push(
      `数值卡内最大字号不是数值：${inv.statCard.bad}/${inv.statCard.total} 张（最大者 ${inv.statCard.maxCls.join(', ')}）（D-125）`,
    )
  }

  rows.push({
    page: id,
    protoScreen: base.protoScreen,
    compared: compared.length,
    issues,
    invariants: inv,
  })
  if (issues.length) failures.push({ page: id, issues })
  if (invIssues.length) invariantFailures.push({ page: id, issues: invIssues })
}

await browser.close()

if (REBASELINE) {
  baseline.note = [
    ...(baseline.note || []),
    '2026-12-17 D-227 Liquid Glass：材质属性（boxShadow/backgroundColor/backgroundImage/borderTopColor/borderBottomColor/borderRadius）由 --rebaseline 按新材质重定基线；布局/尺寸/字号/字重仍以原型为准。',
  ]
  writeFileSync(BASELINE, `${JSON.stringify(baseline, null, 2)}\n`)
  console.log(`\n重新定基线完成（D-227 材质属性）：更新 ${rebaselineLog.length} 项`)
  rebaselineLog.forEach((l) => console.log(`  - ${l}`))
  process.exit(0)
}

const report = {
  base: BASE,
  date: today,
  baseline: 'design/baseline-412.json',
  viewport: '412×915（原型基线为 phone 档，屏幕 392×895）',
  fixture,
  tolerance: `高度/间距类 ±${PX_TOLERANCE}px；颜色/字号/字重/圆角/背景类型精确`,
  rows,
  failures,
  invariantFailures,
  skipped,
  notCompared,
  exempted,
  runtimeErrors,
}

mkdirSync(outDir, { recursive: true })
const outFile = resolve(outDir, 'report.json')
writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`)

if (JSON_OUT) {
  console.log(JSON.stringify(report, null, 2))
} else {
  console.log(`\n=== 相似度门禁：生产 vs 原型基线 ===`)
  console.log(`  夹具     ${fixture.answers} 首答 / ${fixture.skipped} 跳过 / 额度 ${fixture.wordPerDay}`)
  console.log(`  比对     ${rows.length} 页 · ${rows.reduce((s, r) => s + r.compared, 0)} 项属性`)
  console.log(`  容差     ${report.tolerance}`)
  for (const r of rows) {
    console.log(`  ${r.page.padEnd(14)} ${r.compared} 项 · ${r.issues.length ? `不符 ${r.issues.length}` : 'OK'}`)
  }
  if (skipped.length) {
    console.log('\n跳过：')
    skipped.forEach((s) => console.log(`  - ${s}`))
  }
  if (notCompared.length) {
    console.log(`\n未参与比对（不可见 / disabled 态，不计失败）：${notCompared.length} 项`)
    notCompared.forEach((s) => console.log(`  - ${s}`))
  }
  if (exempted.length) {
    console.log(`\n已登记豁免（design/ui-exemptions.json，不计失败但需人工复核）：${exempted.length} 项`)
    exempted.forEach((s) => console.log(`  - ${s}`))
  }
  if (failures.length) {
    console.log('\n不符明细：')
    for (const f of failures) {
      console.log(`  [${f.page}]`)
      f.issues.forEach((i) => console.log(`      ${i}`))
    }
  }
  if (invariantFailures.length) {
    console.log('\n页面级不变量失败（D-127：主焦点 ≤1 / 可点 chip ≥44 / 短内容页贴顶 / 数值卡字号）：')
    for (const f of invariantFailures) {
      console.log(`  [${f.page}]`)
      f.issues.forEach((i) => console.log(`      ${i}`))
    }
  } else {
    console.log('\n页面级不变量：全部通过（主焦点 ≤1 · 可点 chip ≥44 · 短内容页贴顶 · 数值卡字号）')
  }
  if (runtimeErrors.length) {
    console.log('\n运行时错误：')
    runtimeErrors.slice(0, 5).forEach((e) => console.log(`  - ${e}`))
  }
  console.log(`\n  报告 ${outFile.replace(root + '/', '').replace(/\\/g, '/')}\n`)
}

if (failures.length || invariantFailures.length || runtimeErrors.length || skipped.length) {
  process.exitCode = 1
}
