#!/usr/bin/env node
/**
 * 原型视觉基线快照（D-117 决策 1 / D-121）
 *
 * 以 Playwright 打开只读原型 `delivery/ai-20261207/proposals/jade-v3.html`，
 * 切到手机档（phone），逐屏点击 `[data-screen-btn]`，抓取关键元素的
 * `getComputedStyle`，写入 `design/baseline-412.json`。
 *
 * 真题五屏与阅读四屏另从三模块原型 `design/preview/2026-12-14-modules/index.html` 的
 * 手机画框取值（T-153 / T-157 / T-165；jade-v3 没有真题与阅读屏）。
 *
 * 为什么取原型而不是生产：baseline 的用途是回答「生产像不像原型」。
 * 取生产自己的值只能防回归（自己跟自己比），无法发现与原型的差异。
 *
 * 用法：
 *   node scripts/snapshot-prototype.mjs
 *   node scripts/snapshot-prototype.mjs --json   # 同时把 JSON 打到 stdout
 *
 * 前置：`tests/` 下有 playwright-core 且本地有 Chromium；缺失时退出码 1（不写文件）。
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { findChrome, loadChromium, root } from './lib/page-audit.mjs'

const PROTOTYPE = resolve(root, 'delivery', 'ai-20261207', 'proposals', 'jade-v3.html')
const OUT = resolve(root, 'design', 'baseline-412.json')

/** 生产页 id ↔ 原型 data-screen（与 scripts/ui-gap-compare.mjs 的 PAIRS 一致） */
const PAIRS = [
  ['home', 'home'],
  ['words', 'words'],
  ['packs', 'packs'],
  ['pack', 'pack'],
  ['parts', 'parts'],
  ['quiz', 'quiz'],
  ['card', 'card'],
  ['read', 'speak'],
  ['spell', 'spell'],
  ['result', 'result'],
  ['reward', 'reward'],
  ['stats', 'stats'],
  ['me', 'me'],
  ['vocab', 'vocab'],
  ['wrongbook', 'wrong'],
  ['word-settings', 'word-settings'],
  ['xunfei', 'xunfei'],
]

/**
 * 关键元素与要抓的属性。
 * 只取与视口宽度无关或同档位下稳定的属性（颜色/字号/圆角/高度/背景类型），
 * 因为原型 `.device` 有 10px padding，屏幕实为 392×895，与生产 412×915 有 20px 差。
 */
const PROBES = [
  // .app 是 .screen 的父级（device__screen > .app > app__body > .screen），屏内查不到，需全文档取值
  { key: 'app', selector: '.app', global: true, props: ['backgroundColor', 'fontSize', 'lineHeight'] },
  {
    key: 'hero',
    selector: '.hero',
    props: ['backgroundImage', 'backgroundSize', 'backgroundPosition', 'minHeight', 'paddingTop', 'paddingBottom'],
  },
  {
    key: 'cardPrimary',
    selector: '.card--primary',
    props: ['backgroundImage', 'backgroundColor', 'borderRadius', 'padding', 'boxShadow', 'color'],
  },
  {
    key: 'btnPrimary',
    selector: '.btn--primary',
    props: ['backgroundColor', 'color', 'minHeight', 'borderRadius', 'fontSize', 'fontWeight'],
  },
  {
    key: 'card',
    selector: '.card',
    props: ['backgroundColor', 'borderRadius', 'padding', 'borderTopColor', 'boxShadow'],
  },
  { key: 'tabbar', selector: '.tabbar', props: ['minHeight', 'backgroundColor', 'borderTopColor'] },
  {
    key: 'opt',
    selector: '.opt',
    props: ['minHeight', 'borderRadius', 'fontSize', 'fontWeight', 'backgroundColor', 'borderTopColor'],
  },
  { key: 'content', selector: '.content', props: ['maxWidth', 'paddingLeft', 'paddingRight', 'rowGap'] },
  { key: 'lightbar', selector: '.lightbar', props: ['minHeight', 'backgroundColor', 'borderBottomColor'] },
  { key: 'learnbar', selector: '.learnbar', props: ['minHeight', 'backgroundColor'] },
  { key: 'chip', selector: '.chip', props: ['fontSize', 'fontWeight', 'borderRadius', 'padding'] },
  {
    key: 'modLocked',
    selector: '.mod--locked',
    props: ['borderTopStyle', 'borderTopColor', 'backgroundColor', 'borderRadius'],
  },
]

const chromium = loadChromium()
const executablePath = findChrome()
if (!chromium || !executablePath) {
  console.error('[fail] 缺少 playwright-core 或 Chromium；未写 baseline（skip/unrun 不计通过）')
  process.exit(1)
}

const browser = await chromium.launch({ executablePath, headless: true })
const page = await browser.newPage({ viewport: { width: 1500, height: 1250 }, deviceScaleFactor: 1 })

const runtimeErrors = []
page.on('pageerror', (e) => runtimeErrors.push(`PAGEERROR ${e.message}`))
page.on('console', (m) => {
  if (m.type() === 'error') runtimeErrors.push(`CONSOLE ${m.text().slice(0, 120)}`)
})

await page.goto(`file:///${PROTOTYPE.replace(/\\/g, '/')}`, { waitUntil: 'load' })
await page.waitForTimeout(1500)

// 切到手机档
await page.evaluate(() => document.querySelector('[data-device-btn="phone"]')?.click())
await page.waitForTimeout(500)

const device = await page.evaluate(() => {
  const d = document.querySelector('.device')
  const s = document.querySelector('.device__screen')
  return {
    kind: d?.getAttribute('data-device') ?? null,
    deviceWidth: d ? Math.round(d.getBoundingClientRect().width) : null,
    screenWidth: s ? Math.round(s.getBoundingClientRect().width) : null,
    screenHeight: s ? Math.round(s.getBoundingClientRect().height) : null,
  }
})

const screens = {}
const missing = []

for (const [prod, proto] of PAIRS) {
  const ok = await page.evaluate((id) => {
    const b = document.querySelector(`[data-screen-btn="${id}"]`)
    if (!b) return false
    b.click()
    return true
  }, proto)

  if (!ok) {
    missing.push(`${prod} → 原型屏 ${proto} 不存在`)
    continue
  }

  // 等背景图与字体落定
  await page.waitForTimeout(700)

  const data = await page.evaluate((probes) => {
    const on = document.querySelector('.screen.is-on')
    if (!on) return { error: 'no .screen.is-on' }
    const out = {}
    for (const p of probes) {
      // global 探针（如 .app）在 .screen 之外，需全文档取值；其余限定在当前屏内
      // 优先取真正画出来的元素（与 check-ui 同口径）：状态稿常驻 DOM 的隐藏块会顶掉真实控件
      const scope = p.global ? document : on
      const found = scope ? [...scope.querySelectorAll(p.selector)] : []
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
      // 背景是否含图片（判断整图铺底 vs 纯渐变）
      rec._hasImage = /url\(/.test(cs.backgroundImage || '')
      const r = el.getBoundingClientRect()
      rec._boxHeight = Math.round(r.height)
      // 不可见元素（display:none / 零尺寸）的 computedStyle 是默认值，不可参与比对
      rec._visible = r.width > 0 && r.height > 0
      // disabled 态两边样式本就不同（原型 opacity:.45，生产 surface-muted 底），不参与比对
      rec._disabled = el.disabled === true || el.getAttribute('aria-disabled') === 'true'
      // 记录实际类名：querySelector 取首个匹配元素，原型与生产的首个元素可能是不同变体
      // （如原型 stats 首个 .card 是 card--sky，生产是 card--float stats-control），
      // 变体不同说明探针取到不同元素，不属「不像」。
      rec._className = String(el.className || '')
      out[p.key] = rec
    }
    return out
  }, PROBES)

  if (data.error) {
    missing.push(`${prod} → ${data.error}`)
    continue
  }
  screens[prod] = { protoScreen: proto, probes: data }
}

/**
 * 第二来源：三模块原型（design/preview/2026-12-14-modules）。
 *
 * 真题页面按这份原型落地（T-152），jade-v3 里没有对应屏。画框取手机 375 档：
 * 与生产 412 同属 `<768` 移动端字号档，基线只承诺与宽度无关的属性。
 * 探针在**该画框的 `.app` 内**取值（global 的 `.app` 取画框自身）。
 */
const MODULES = resolve(root, 'design', 'preview', '2026-12-14-modules', 'index.html')
/** [生产页 id, 画框选择器] */
const MODULE_PAIRS = [
  ['exam', '.app[data-template="exam-home"]'],
  ['exam-pack', '.app[data-template="exam-pack"]'],
  ['exam-practice', '.app[data-template="exam-practice"][data-variant="mc3"]'],
  ['exam-mock', '.app[data-template="exam-mock"]'],
  ['exam-report', '.app[data-template="exam-report"]'],
  // 阅读三屏（T-157）+ 完成反馈（T-165）：模块首页 / 阅读器（有音频）/ 阅读器（音频缺失）/ 完成反馈
  ['reading', '.app[data-template="reading-home"]'],
  ['reading-passage', '.app[data-template="reader"][data-variant="plain"]'],
  ['reading-noaudio', '.app[data-template="reader"][data-variant="noaudio"]'],
  ['reading-done', '.app[data-template="reading-done"]'],
  // 口语四屏（T-161）：模块首页 / 场景说明 / 对话轮次（空闲态）/ 统一反馈
  ['speaking', '.app[data-template="speaking-home"]'],
  ['speaking-scene', '.app[data-template="speaking-brief"]'],
  ['speaking-session', '.app[data-template="speaking-turn"][data-variant="idle"]'],
  ['speaking-result', '.app[data-template="speaking-result"]'],
]

const modulePage = await browser.newPage({ viewport: { width: 1500, height: 1250 }, deviceScaleFactor: 1 })
await modulePage.goto(`file:///${MODULES.replace(/\\/g, '/')}`, { waitUntil: 'load' })
await modulePage.waitForFunction(() => !!document.querySelector('.app[data-template="exam-home"] .hero'), null, {
  timeout: 10000,
}).catch(() => {})
await modulePage.evaluate(() => document.querySelector('.pv-btn[data-device="phone"]')?.click())
await modulePage.waitForTimeout(800)

for (const [prod, frameSelector] of MODULE_PAIRS) {
  const data = await modulePage.evaluate(
    ({ probes, selector }) => {
      const frame = document.querySelector(selector)
      if (!frame) return { error: `no frame ${selector}` }
      const out = {}
      for (const p of probes) {
        // global 探针（.app）取画框自身，其余在画框内找；优先取真正画出来的元素（与 check-ui 同口径）
        const found = p.global ? [frame] : [...frame.querySelectorAll(p.selector)]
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
        rec._className = String(el.className || '')
        out[p.key] = rec
      }
      return out
    },
    { probes: PROBES, selector: frameSelector },
  )

  if (data.error) {
    missing.push(`${prod} → ${data.error}`)
    continue
  }
  screens[prod] = { protoScreen: `modules:${frameSelector}`, probes: data }
}

await browser.close()

const baseline = {
  $schema: 'design/baseline-412.json · 生产 vs 原型视觉基线',
  generatedBy: 'scripts/snapshot-prototype.mjs',
  source: 'delivery/ai-20261207/proposals/jade-v3.html（只读原型，未进生产构建）',
  moduleSource: 'design/preview/2026-12-14-modules/index.html（真题 / 阅读 / 口语原型；真题五屏、阅读四屏与口语四屏在此取值）',
  device,
  note: [
    '原型 .device 有 10px padding，手机档屏幕实为 392×895，与生产 412×915 视口差 20px。',
    '因此本基线只承诺「颜色/字号/圆角/高度/背景类型」可比；依赖视口宽度的属性（maxWidth 等）仅供参考。',
    '_hasImage 表示 backgroundImage 是否含 url()，用于区分「整图铺底」与「纯渐变」。',
    '真题五屏、阅读四屏与口语四屏取自三模块原型的手机 375 画框（`moduleSource`），protoScreen 记为 `modules:<画框选择器>`。',
    '探针取值口径与 check-ui 一致：优先取**真正画出来**的元素，都不可见时退回第一个（状态稿常驻 DOM 的隐藏块不会顶掉真实控件）。',
  ],
  // global 必须随探针一起导出：check-ui 靠它决定「全文档取值」还是「当前屏内取值」。
  // 漏掉会让 .app 走错分支（document.querySelector('.app') 之后再在 .app 内找 .app，必然找不到）。
  probes: PROBES.map((p) => ({
    key: p.key,
    selector: p.selector,
    props: p.props,
    ...(p.global ? { global: true } : {}),
  })),
  screens,
  missing,
  runtimeErrors,
}

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, `${JSON.stringify(baseline, null, 2)}\n`)

console.log(`[snapshot] 原型 ${PROTOTYPE.replace(root + '/', '').replace(/\\/g, '/')}`)
console.log(`[snapshot] 模块原型 ${MODULES.replace(root + '/', '').replace(/\\/g, '/')}`)
console.log(`[snapshot] 设备 ${device.kind} · 屏幕 ${device.screenWidth}×${device.screenHeight}`)
console.log(`[snapshot] 屏数 ${Object.keys(screens).length}/${PAIRS.length + MODULE_PAIRS.length}`)
if (missing.length) {
  console.log('\n缺失：')
  missing.forEach((m) => console.log(`  - ${m}`))
}
if (runtimeErrors.length) {
  console.log('\n运行时错误：')
  runtimeErrors.slice(0, 5).forEach((e) => console.log(`  - ${e}`))
}
console.log(`\n[snapshot] 写入 ${OUT.replace(root + '/', '').replace(/\\/g, '/')}`)

if (process.argv.includes('--json')) console.log(JSON.stringify(baseline, null, 2))
if (missing.length || runtimeErrors.length) process.exitCode = 1
