/**
 * 全量对抗性 E2E：逐页、逐个按钮点击，检查输出是否合理、是否符合文档。
 *
 * 与 check-pages.mjs 的分工：
 *   - check-pages 只看布局（溢出/裁切/console），不点按钮。
 *   - 本脚本专门点按钮：死按钮、白屏、错误落点、不合规文案、该有/不该有的导航。
 *
 * 用法（需先 npm run dev）：
 *   node scripts/e2e-adversarial.mjs
 *   node scripts/e2e-adversarial.mjs --base http://localhost:5173 --max-buttons 60
 *   node scripts/e2e-adversarial.mjs --page parts,vocab
 *
 * 输出：tests/results/e2e-adversarial-<date>.json，并打印失败摘要。
 */
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const BASE = (() => {
  const i = args.indexOf('--base')
  return i >= 0 ? args[i + 1] : process.env.PAGE_BASE || 'http://localhost:5173'
})()
const MAX_BUTTONS = (() => {
  const i = args.indexOf('--max-buttons')
  return i >= 0 ? Number(args[i + 1]) : 120
})()
const ONLY = (() => {
  const i = args.indexOf('--page')
  return i >= 0 ? new Set(args[i + 1].split(',')) : null
})()

const PAGES = [
  { id: 'home', path: '/', kind: 'tab' },
  { id: 'words', path: '/words', kind: 'tab' },
  { id: 'stats', path: '/stats', kind: 'tab' },
  { id: 'packs', path: '/packs', kind: 'sub' },
  { id: 'pack', path: '/pack/ket-core-parts', kind: 'sub' },
  { id: 'parts', path: '/pack/ket-core-parts/parts', kind: 'sub' },
  { id: 'vocab', path: '/words/list', kind: 'sub' },
  { id: 'wrongbook', path: '/words/wrong', kind: 'sub' },
  { id: 'word-settings', path: '/words/settings', kind: 'sub' },
  { id: 'quiz', path: '/learn/ket-core-parts/quiz?kind=new', kind: 'learn' },
  { id: 'card', path: '/learn/ket-core-parts/card?kind=new', kind: 'learn' },
  { id: 'read', path: '/learn/ket-core-parts/read?kind=new', kind: 'learn' },
  { id: 'spell', path: '/learn/ket-core-parts/spell?kind=new', kind: 'learn' },
  { id: 'result', path: '/result', kind: 'learn' },
  { id: 'me', path: '/me', kind: 'sub' },
  { id: 'xunfei', path: '/me/xunfei', kind: 'sub' },
]

/** 文案黑名单：技术 ID、空值、错误对象泄漏到界面 */
const BAD_TEXT = [/undefined/i, /\bNaN\b/, /\[object Object\]/i, /\be_[a-z2-7]{8}\b/, /\bw:[a-z]/]

/** 只检查、不实际等待完成的危险/长任务按钮（点开确认层即可） */
const DANGER = /卸载|删除|清除|移除|重置|恢复|退出|安装|更新|下载/

const SETTLE_MS = 900
const AFTER_CLICK_MS = 700

const today = new Date().toISOString().slice(0, 10)
const outDir = resolve(root, 'tests', 'results')
if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true })

function loadChromium() {
  try {
    const require = createRequire(resolve(root, 'tests', 'package.json'))
    return require('playwright-core').chromium
  } catch {
    return null
  }
}

function findChrome() {
  return [
    process.env.CHROME_PATH,
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1228/chrome-win64/chrome.exe`,
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1227/chrome-win64/chrome.exe`,
  ].find((p) => p && existsSync(p))
}

/** 收集当前页所有可交互按钮（含 role=button），返回稳定索引与描述 */
function collectButtons() {
  const nodes = [...document.querySelectorAll('button, [role="button"], a[href]')]
  return nodes.map((el, index) => {
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return {
      index,
      text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
      aria: el.getAttribute('aria-label') || '',
      cls: String(el.className || '').slice(0, 60),
      disabled: 'disabled' in el ? Boolean(el.disabled) : el.getAttribute('aria-disabled') === 'true',
      visible: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none',
      expanded: el.getAttribute('aria-expanded'),
      pressed: el.getAttribute('aria-pressed'),
    }
  })
}

/** 点击第 index 个按钮；返回点击前状态，便于判断是否真有效果 */
function clickAt(index) {
  const el = [...document.querySelectorAll('button, [role="button"], a[href]')][index]
  if (!el) return { ok: false, reason: 'not-found' }
  const before = {
    url: location.href,
    textHash: document.getElementById('app')?.innerText.length ?? 0,
    expanded: el.getAttribute('aria-expanded'),
    pressed: el.getAttribute('aria-pressed'),
    hasDialog: Boolean(document.querySelector('[role="dialog"]')),
  }
  el.scrollIntoView({ block: 'center' })
  el.click()
  return { ok: true, before }
}

/** 点击后页面状态与合规检查 */
function inspectPage(before) {
  const app = document.getElementById('app')
  const text = (app?.innerText || '').replace(/\s+/g, ' ').trim()
  const dialog = document.querySelector('[role="dialog"]')
  const tabbar = document.querySelector('.tabbar')
  const tabbarVisible = Boolean(tabbar && tabbar.getBoundingClientRect().height > 0)
  const route = location.hash || location.pathname
  return {
    url: location.href,
    route,
    textLength: text.length,
    textHead: text.slice(0, 120),
    tabbarVisible,
    hasDialog: Boolean(dialog),
    dialogTitle: dialog?.getAttribute('aria-label') || '',
    changed:
      location.href !== before.url ||
      (app?.innerText.length ?? 0) !== before.textHash ||
      Boolean(dialog) !== before.hasDialog,
  }
}

/** 文档规则：按页面类型检查“该有/不该有”的结构与文案 */
function rulesFor(pageId, kind, s) {
  const fails = []
  const text = s.textHead

  if (s.textLength < 30 && !s.hasDialog) fails.push('疑似白屏（#app 文本过少）')
  for (const re of BAD_TEXT) if (re.test(text)) fails.push(`文案泄漏技术值：${re}`)

  if (kind === 'learn' && s.tabbarVisible) fails.push('学习页不应显示底部导航')
  if (kind === 'sub' && !s.tabbarVisible) fails.push('子页面应显示底部导航')

  if (pageId === 'parts') {
    if (!/个 Part/.test(text)) fails.push('Part 页缺少“共 N 个 Part”')
    if (/\d+\s*词/.test(text)) fails.push('Part 页不应显示词数（PRODUCT §2.3 / spec 12 §4.5）')
  }
  if (pageId === 'stats') {
    for (const label of ['今日', '近 7 天', '近 30 天']) {
      if (!text.includes(label)) fails.push(`统计页缺少范围“${label}”`)
    }
  }
  if (pageId === 'home' && !text.includes('背单词')) fails.push('首页缺少“背单词”主入口')
  return fails
}

async function main() {
  const chromium = loadChromium()
  if (!chromium) {
    console.error('缺少 playwright-core（tests/node_modules），跳过')
    process.exit(2)
  }
  const executablePath = findChrome()
  if (!executablePath) {
    console.error('找不到本地 Chromium/Chrome（CHROME_PATH）')
    process.exit(2)
  }

  const browser = await chromium.launch({ executablePath, headless: true })
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 } })
  const page = await ctx.newPage()

  const report = { base: BASE, date: new Date().toISOString(), pages: [], summary: {} }
  const allFails = []

  for (const target of PAGES) {
    if (ONLY && !ONLY.has(target.id)) continue
    const pageErrors = []
    const onErr = (e) => pageErrors.push(`PAGEERROR ${e.message}`)
    const onConsole = (m) => {
      if (m.type() === 'error') pageErrors.push(`CONSOLE ${m.text().slice(0, 160)}`)
    }
    page.on('pageerror', onErr)
    page.on('console', onConsole)

    await page.goto(`${BASE}/#${target.path}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(SETTLE_MS + 600)

    const buttons = await page.evaluate(collectButtons)
    const visible = buttons.filter((b) => b.visible)
    const tested = visible.slice(0, MAX_BUTTONS)
    const rows = []

    for (const btn of tested) {
      pageErrors.length = 0
      // 每个按钮都在干净页面上点，避免前一次点击改变页面导致索引漂移
      await page.goto(`${BASE}/#${target.path}`, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {})
      await page.waitForTimeout(SETTLE_MS)

      const click = await page.evaluate(clickAt, btn.index).catch((e) => ({ ok: false, reason: String(e) }))
      if (!click.ok) {
        rows.push({ ...btn, fail: [`按钮不可点击：${click.reason}`] })
        continue
      }
      await page.waitForTimeout(AFTER_CLICK_MS)

      const state = await page.evaluate(inspectPage, click.before)
      const fails = rulesFor(target.id, target.kind, state)
      if (state.textLength < 30 && !state.hasDialog) fails.push('点击后白屏')

      // 死按钮：可见、非 disabled，但 URL/DOM/弹窗/展开态/选中态都没变
      const interactiveState =
        state.changed ||
        state.hasDialog ||
        state.tabbarVisible !== undefined && state.url !== click.before.url
      if (!btn.disabled && !interactiveState) {
        const isToggle = btn.expanded !== null || btn.pressed !== null
        if (!isToggle) fails.push('死按钮：点击后无任何可见变化')
      }

      // 返回类按钮落点：Part 页返回必须是背单词首页（D-119）
      if (target.id === 'parts' && /返回/.test(btn.aria || btn.text)) {
        if (!state.route.includes('#/words')) fails.push(`Part 返回落点错误：${state.route}`)
      }
      if ((target.id === 'vocab' || target.id === 'wrongbook') && /返回/.test(btn.aria || btn.text)) {
        if (!/^#\/(words|vocab|wrongbook|pack|packs|me|home|stats)/.test(state.route)) {
          fails.push(`返回落点可疑：${state.route}`)
        }
      }

      // 危险按钮：应出现确认层，不应直接执行（卸载/重置）
      if (!btn.disabled && /卸载|清除|重置/.test(btn.text) && !state.hasDialog) {
        fails.push('危险操作未出现二次确认')
      }

      if (pageErrors.length > 0) fails.push(`运行时错误：${pageErrors[0]}`)

      rows.push({
        index: btn.index,
        text: btn.text,
        aria: btn.aria,
        disabled: btn.disabled,
        after: { route: state.route, dialog: state.dialogTitle, changed: state.changed },
        fail: fails,
      })
      for (const f of fails) allFails.push(`[${target.id}] ${btn.text || btn.aria || `#${btn.index}`} → ${f}`)
    }

    page.off('pageerror', onErr)
    page.off('console', onConsole)

    report.pages.push({
      page: target.id,
      path: target.path,
      buttonsTotal: buttons.length,
      buttonsVisible: visible.length,
      buttonsTested: tested.length,
      fails: rows.filter((r) => r.fail.length).length,
      rows,
    })
    console.log(`  ${target.id.padEnd(14)} 按钮 ${tested.length}/${visible.length} · 失败 ${rows.filter((r) => r.fail.length).length}`)
  }

  report.summary = {
    pages: report.pages.length,
    buttonsTested: report.pages.reduce((sum, p) => sum + p.buttonsTested, 0),
    fails: allFails.length,
    failList: allFails.slice(0, 120),
  }

  const file = resolve(outDir, `e2e-adversarial-${today}.json`)
  writeFileSync(file, JSON.stringify(report, null, 2))
  console.log(`\n对抗性 E2E：${report.summary.buttonsTested} 个按钮 · 失败 ${report.summary.fails}`)
  if (allFails.length) for (const f of allFails.slice(0, 40)) console.log(`  ✗ ${f}`)
  console.log(`结果 ${file}`)

  await browser.close()
  process.exit(allFails.length ? 1 : 0)
}

main().catch((e) => {
  console.error('E2E 失败：', e)
  process.exit(2)
})
