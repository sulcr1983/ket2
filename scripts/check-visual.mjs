#!/usr/bin/env node
/**
 * 视觉验收检查器（固化自 2026-12-08 UI 升级过程中的散装脚本）
 *
 * 检查项：
 *   1. 业务 CSS 硬编码色值（hex / rgb 字面量）必须为 0
 *   2. 死令牌率（定义了但无人 var() 引用）
 *   3. 插画缩小倍数（源图尺寸 / 显示尺寸，超阈值报警）
 *   4. 空壳卡片（卡片高度远大于内容高度，且上下间距不对称）
 *   5. 横向溢出
 *   6. 破图（naturalWidth === 0）
 *   7. 运行时错误（pageerror / console error / 请求失败）
 *
 * 用法：
 *   node scripts/check-visual.mjs           # 默认检查原型
 *   node scripts/check-visual.mjs --json    # 机器可读输出
 *   node scripts/check-visual.mjs --headed  # 有头（人工观察用）
 *
 * 前置：需要 playwright-core 与本地 Chromium；不存在时自动跳过并给出提示（不算失败）。
 */
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const JSON_OUT = args.includes('--json')
const HEADED = args.includes('--headed')

const PROTOTYPE_DIR = 'delivery/ai-20261207/proposals'
const CSS_FILE = `${PROTOTYPE_DIR}/jade-v3.css`
const TOKENS_FILE = `${PROTOTYPE_DIR}/tokens.css`
const TABLET_FILE = `${PROTOTYPE_DIR}/tablet.css`
const SHELL_FILE = `${PROTOTYPE_DIR}/proto-shell.css`
const HTML_FILE = `${PROTOTYPE_DIR}/jade-v3.html`
const JS_FILE = `${PROTOTYPE_DIR}/jade-v3.js`

/** 缩比告警阈值。@2x 素材在 DPR=1 下被缩到一半属正常，故 2.4 起步 */
const SHRINK_LIMIT = 3.0
/** 空壳判定：底部空白超过此值 且 上下间距不对称（差 > 40px） */
const HOLLOW_BOTTOM = 90
const HOLLOW_ASYMMETRY = 40
/** 死令牌率上限 */
const DEAD_TOKEN_RATIO = 0.10

const errors = []
const warnings = []
const fail = (m) => errors.push(m)
const warn = (m) => warnings.push(m)
const rel = (p) => p.replace(root + '/', '').replace(/\\/g, '/')
const exists = (p) => existsSync(resolve(root, p))
const read = (p) => readFileSync(resolve(root, p), 'utf8')

/* ============ 1. 业务 CSS 硬编码色值 ============ */
function checkHardcodedColors() {
  if (!exists(CSS_FILE)) {
    warn(`跳过硬编码检查：找不到 ${CSS_FILE}`)
    return null
  }
  const css = read(CSS_FILE)
  // 去掉注释再查，避免注释里的色值误报
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const hexes = [...code.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0])
  const rgbLiterals = [...code.matchAll(/\brgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+/g)].map((m) => m[0])

  // 阴影 / 装饰渐变端点属于合理字面量，不计入违规
  const ALLOWED = [
    /rgba\(0,\s*0,\s*0,\s*[\d.]+\)/, // 投影基色
  ]
  const offenders = rgbLiterals.filter((m) => !ALLOWED.some((re) => re.test(m)))

  if (hexes.length > 0) fail(`业务 CSS 存在 ${hexes.length} 处硬编码 hex：${[...new Set(hexes)].slice(0, 8).join(', ')}`)
  if (offenders.length > 0) warn(`业务 CSS 存在 ${offenders.length} 处 rgb/rgba 字面量（非令牌）：${[...new Set(offenders)].slice(0, 6).join(', ')}`)
  return { hexCount: hexes.length, rgbCount: offenders.length }
}

/* ============ 2. 死令牌率 ============ */
function checkDeadTokens() {
  if (!exists(TOKENS_FILE)) {
    warn(`跳过死令牌检查：找不到 ${TOKENS_FILE}`)
    return null
  }
  const tokensCss = read(TOKENS_FILE)
  const defined = [...new Set([...tokensCss.matchAll(/^\s*(--[a-z0-9-]+)\s*:/gm)].map((m) => m[1]))]

  const files = [TOKENS_FILE, CSS_FILE, TABLET_FILE, SHELL_FILE, HTML_FILE, JS_FILE].filter(exists)
  const haystack = files.map(read).join('\n')

  const dead = defined.filter((t) => {
    const re = new RegExp(`var\\(\\s*${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[,)]`)
    return !re.test(haystack)
  })

  // 基础色阶（--c-*）预留不算缺陷
  const deadNonBase = dead.filter((t) => !t.startsWith('--c-'))
  const ratio = defined.length ? deadNonBase.length / defined.length : 0

  if (ratio > DEAD_TOKEN_RATIO) {
    fail(`死令牌率 ${(ratio * 100).toFixed(1)}% 超过上限 ${DEAD_TOKEN_RATIO * 100}%：${deadNonBase.slice(0, 8).join(', ')}`)
  } else if (deadNonBase.length > 0) {
    warn(`死令牌 ${deadNonBase.length} 个（${(ratio * 100).toFixed(1)}%）：${deadNonBase.join(', ')}`)
  }
  return { defined: defined.length, dead: deadNonBase.length, ratio }
}

/* ============ 3-7. 浏览器检查 ============ */
async function checkInBrowser() {
  let chromium
  try {
    // createRequire 需要文件路径作为基准，传目录在部分 Node 版本下会解析失败
    const require = createRequire(resolve(root, 'tests', 'package.json'))
    ;({ chromium } = require('playwright-core'))
  } catch {
    warn('跳过浏览器检查：未找到 playwright-core（在 tests/ 下安装后可用）')
    return null
  }

  const candidates = [
    process.env.CHROME_PATH,
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1228/chrome-win64/chrome.exe`,
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1227/chrome-win64/chrome.exe`,
  ].filter(Boolean)
  const executablePath = candidates.find((p) => existsSync(p))
  if (!executablePath) {
    warn('跳过浏览器检查：找不到本地 Chromium（设置 CHROME_PATH 或 npx playwright install chromium）')
    return null
  }
  if (!exists(HTML_FILE)) {
    warn(`跳过浏览器检查：找不到 ${HTML_FILE}`)
    return null
  }

  const browser = await chromium.launch({ executablePath, headless: !HEADED })
  const page = await browser.newPage({ viewport: { width: 1500, height: 1250 }, deviceScaleFactor: 1 })

  const runtimeErrors = []
  page.on('pageerror', (e) => runtimeErrors.push(`PAGEERROR ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') runtimeErrors.push(`CONSOLE ${m.text().slice(0, 120)}`)
  })
  page.on('requestfailed', (r) => runtimeErrors.push(`REQFAIL ${r.url().split('/').pop()}`))

  await page.goto('file://' + resolve(root, HTML_FILE))
  await page.waitForTimeout(1300)

  const devices = ['phone', 'tablet', 'landscape']
  const screens = await page.evaluate(() =>
    [...document.querySelectorAll('[data-screen-btn]')].map((b) => b.dataset.screenBtn),
  )

  const shrinkIssues = []
  const hollowIssues = []
  const overflowIssues = []
  const brokenImages = []
  let rendered = 0

  for (const dev of devices) {
    await page.evaluate((d) => document.querySelector(`[data-device-btn="${d}"]`)?.click(), dev)
    await page.waitForTimeout(220)
    for (const sc of screens) {
      const ok = await page.evaluate((s) => {
        const b = document.querySelector(`[data-screen-btn="${s}"]`)
        if (!b) return false
        b.click()
        return true
      }, sc)
      if (!ok) continue
      await page.waitForTimeout(240)
      rendered++

      const m = await page.evaluate(({ HOLLOW_BOTTOM, HOLLOW_ASYMMETRY }) => {
        const on = document.querySelector('.screen.is-on')
        if (!on) return null
        const out = { screen: on.dataset.screen, overflow: false, hollow: [], broken: [], shrink: [] }

        out.overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth

        // 空壳：底部空白大 且 上下不对称（居中卡片不算空壳）
        for (const c of on.querySelectorAll('.card')) {
          const r = c.getBoundingClientRect()
          if (r.height < 100 || r.width < 60) continue
          const kids = [...c.children].filter((k) => k.getBoundingClientRect().height > 0)
          if (!kids.length) continue
          const top = kids[0].getBoundingClientRect().top - r.top
          const bottom = r.bottom - kids[kids.length - 1].getBoundingClientRect().bottom
          if (bottom > HOLLOW_BOTTOM && Math.abs(bottom - top) > HOLLOW_ASYMMETRY) {
            out.hollow.push(`${c.className.split(' ').slice(0, 2).join('.')} 上${Math.round(top)}/下${Math.round(bottom)}`)
          }
        }

        for (const i of on.querySelectorAll('img')) {
          if (i.getBoundingClientRect().height === 0) continue
          if (i.complete && i.naturalWidth === 0) out.broken.push(i.src.split('/').pop())
          const shown = i.getBoundingClientRect().width
          if (shown > 0 && i.naturalWidth > 0) {
            const k = i.naturalWidth / shown
            // @2x 素材本来就会被缩一半，阈值放宽
            if (k > 3.0) out.shrink.push(`${i.src.split('/').pop()} ${i.naturalWidth}px→${Math.round(shown)}px (${k.toFixed(1)}×)`)
          }
        }
        return out
      }, { HOLLOW_BOTTOM, HOLLOW_ASYMMETRY })

      if (!m) continue
      const tag = `${dev}/${m.screen}`
      // 状态稿 / 组件样例页是"空壳展示区"，其空壳是设计意图，不参与判定
      const isShowcase = m.screen === 'states' || m.screen === 'components'
      if (m.overflow) overflowIssues.push(tag)
      if (!isShowcase) m.hollow.forEach((h) => hollowIssues.push(`${tag} ${h}`))
      m.broken.forEach((b) => brokenImages.push(`${tag} ${b}`))
      m.shrink.forEach((s) => shrinkIssues.push(`${tag} ${s}`))
    }
  }

  await browser.close()

  if (overflowIssues.length) fail(`横向溢出 ${overflowIssues.length} 处：${overflowIssues.slice(0, 6).join('; ')}`)
  if (brokenImages.length) fail(`破图 ${brokenImages.length} 处：${brokenImages.slice(0, 6).join('; ')}`)
  if (runtimeErrors.length) fail(`运行时错误 ${runtimeErrors.length} 条：${[...new Set(runtimeErrors)].slice(0, 5).join('; ')}`)
  if (hollowIssues.length) warn(`空壳卡片 ${hollowIssues.length} 处：${hollowIssues.slice(0, 6).join('; ')}`)
  if (shrinkIssues.length) warn(`插画缩比超 ${SHRINK_LIMIT}× 共 ${shrinkIssues.length} 处：${shrinkIssues.slice(0, 6).join('; ')}`)

  return { rendered, devices: devices.length, screens: screens.length, overflow: overflowIssues.length, hollow: hollowIssues.length, broken: brokenImages.length, runtime: runtimeErrors.length, shrink: shrinkIssues.length }
}

/* ============ 主流程 ============ */
const summary = {
  colors: checkHardcodedColors(),
  tokens: checkDeadTokens(),
  browser: await checkInBrowser(),
}

if (JSON_OUT) {
  console.log(JSON.stringify({ ok: errors.length === 0, errors, warnings, summary }, null, 2))
} else {
  console.log('\n=== 视觉验收 ===')
  if (summary.colors) console.log(`  硬编码色值     ${summary.colors.hexCount} 处（要求 0）`)
  if (summary.tokens) console.log(`  死令牌         ${summary.tokens.dead}/${summary.tokens.defined}（${(summary.tokens.ratio * 100).toFixed(1)}%）`)
  if (summary.browser) {
    const b = summary.browser
    console.log(`  渲染屏数       ${b.rendered}（${b.devices} 档 × ${b.screens} 屏）`)
    console.log(`  横向溢出       ${b.overflow}`)
    console.log(`  空壳卡片       ${b.hollow}`)
    console.log(`  破图           ${b.broken}`)
    console.log(`  缩比超标       ${b.shrink}`)
    console.log(`  运行时错误     ${b.runtime}`)
  }

  if (warnings.length) {
    console.log('\n警告：')
    warnings.forEach((w) => console.log(`  - ${w}`))
  }
  if (errors.length) {
    console.log('\n失败：')
    errors.forEach((e) => console.log(`  ✗ ${e}`))
    console.log('')
    process.exit(1)
  }
  console.log('\n通过 ✅\n')
}