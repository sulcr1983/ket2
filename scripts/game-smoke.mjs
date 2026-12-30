/**
 * 游戏中心冒烟（Game QA Round 1.3）：五款游戏「能进入、能开局、能玩、能退出」的契约测试。
 *
 * 只读游戏状态：小镇与打地鼠用页面内已暴露的只读钩子（window.__town / window.__whack），
 * 翻牌与听音连单词直接点 DOM（Vue 渲染，无需钩子）。
 * **不提供任何修改成绩的入口**，也不改变游戏玩法。
 *
 * 用法：
 *   node scripts/game-smoke.mjs --base http://127.0.0.1:4192 --pack ket-core-parts
 *   node scripts/game-smoke.mjs --base https://test-0182.ket2.pages.dev --pack ket-core-parts
 *
 * 可选：--only town,whack,memory,listen,word-connect  只跑指定游戏
 *      --out <path>                                    报告输出路径
 */
import { createRequire } from 'node:module'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')

const argv = process.argv.slice(2)
const argOf = (name, fallback) => {
  const i = argv.indexOf(name)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback
}

const BASE = argOf('--base', 'http://127.0.0.1:4192').replace(/\/$/, '')
const PACK = argOf('--pack', 'ket-core-parts')
const ONLY = argOf('--only', '')
const OUT = argOf(
  '--out',
  join(dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'results', 'game-smoke',
    `game-smoke-${Date.now()}.json`),
)

// 游戏页需要「已安装的词库」。默认新建空 profile 会停在首次安装，故支持 --profile 复用。
// 不传 --profile 时新建临时 profile，并在开跑前等游戏中心卡片出现（词库装好）。
const profileArg = (() => {
  const i = argv.indexOf('--profile')
  return i >= 0 && argv[i + 1] ? argv[i + 1] : ''
})()
const scratch = profileArg || mkdtempSync(join(tmpdir(), 'ket2-game-'))
const ctxOpts = {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  viewport: { width: 1024, height: 768 },
  deviceScaleFactor: 2,
  args: ['--no-first-run', '--no-default-browser-check', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
}

const results = []
const errors = []
const pageErrors = []

const record = (game, checks) => {
  const failed = checks.filter((c) => !c.ok)
  results.push({ game, ok: failed.length === 0, checks,
    failed: failed.map((c) => c.name) })
  console.log(`${failed.length === 0 ? 'PASS' : 'FAIL'} ${game}  ${checks.map((c) => `${c.ok ? '✓' : '✗'}${c.name}`).join(' ')}`)
}

/** 等待 iframe 内某个脚本就绪（游戏是异步启动的）。 */
async function waitFrame(page, urlPart, probe, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    for (const f of page.frames()) {
      if ((f.url() || '').includes(urlPart)) {
        try {
          const v = await f.evaluate(probe)
          if (v) return { frame: f, value: v }
        } catch {
          /* frame 可能正在导航，重试 */
        }
      }
    }
    await page.waitForTimeout(300)
  }
  return { frame: null, value: null }
}

/** 点「开始」并等 iframe 出现。 */
async function startGame(page, startSelector = 'button.wc-start') {
  await page.waitForSelector(startSelector, { timeout: 90000 })
  for (let i = 0; i < 40; i++) {
    const btn = page.locator(startSelector).first()
    if (await btn.isEnabled().catch(() => false)) {
      await btn.click()
      return true
    }
    await page.waitForTimeout(1000)
  }
  return false
}

async function openGame(page, slug) {
  await page.goto(`${BASE}/#/games/${PACK}/${slug}`, { waitUntil: 'domcontentloaded' })
}

async function hasPackSwitcher(page) {
  try {
    await page.waitForSelector('.gp-pack', { timeout: 30000 })
    return true
  } catch {
    return false
  }
}

// ── 小镇听音送货：跑完一局（送达 10 单）并进入结算 ───────────────────────────
async function runTown(page) {
  const checks = []
  await openGame(page, 'town-3d')
  checks.push({ name: '词库入口', ok: await hasPackSwitcher(page) })
  const started = await startGame(page)
  checks.push({ name: '开始送货', ok: started })

  const { frame, value } = await waitFrame(page, '/game/town-3d', () => (window.__town?.getState?.() ?? null))
  checks.push({ name: '游戏就绪', ok: Boolean(value) })

  if (value) {
    checks.push({ name: '单局目标=10', ok: value.roundTarget === 10 })
    let played = 0
    const trucks = []
    for (let i = 0; i < 26; i++) {
      const st = await frame.evaluate(() => window.__town?.getState?.() ?? null).catch(() => null)
      if (!st) break
      if (st.roundDone) break
      const en = st.current?.en
      if (!en) { await page.waitForTimeout(400); continue }
      await frame.evaluate((w) => window.__town.clickChoice(w), en).catch(() => undefined)
      played += 1
      // 采一次卡车姿态，验证「答对后卡车朝目标居民开」
      await page.waitForTimeout(250)
      const after = await frame.evaluate(() => window.__town?.getState?.() ?? null).catch(() => null)
      if (after?.truck) trucks.push({ t: after.truck.t, target: after.truck.target })
      await page.waitForTimeout(900)
    }
    checks.push({ name: '完成一局', ok: played >= 10 })
    const moved = trucks.some((x) => x.target !== null)
    checks.push({ name: '卡车有目标位', ok: moved })

    // 等宿主切到结算页（iframe 会被卸载）
    let settled = false
    for (let i = 0; i < 24; i++) {
      await page.waitForTimeout(500)
      if ((await page.locator('.wc-card').count()) > 0) { settled = true; break }
    }
    checks.push({ name: '进入结算页', ok: settled })
    if (settled) {
      const title = await page.locator('.wc-title').first().innerText().catch(() => '')
      checks.push({ name: '结算有分数', ok: (await page.locator('.wc-score').count()) > 0 })
      // 2026-12-30 起小镇结算页主按钮是「下一关」（另有「再玩本关」），不再是「再来一局」
      checks.push({ name: '有下一关', ok: (await page.locator('button:has-text("下一关")').count()) > 0 })
      checks.push({ name: '有再玩本关', ok: (await page.locator('button:has-text("再玩本关")').count()) > 0 })
      checks.push({ name: '有返回中心', ok: (await page.locator('button:has-text("返回游戏中心")').count()) > 0 })
      checks.push({ name: `标题(${title})`, ok: /送完|完成/.test(title) })
    }
  }
  record('town-3d', checks)
}

// ── 打地鼠：开局 + 校验 Canvas 分辨率（DPR）─────────────────────────────────
async function runWhack(page) {
  const checks = []
  await openGame(page, 'whack-a-mole')
  checks.push({ name: '词库入口', ok: await hasPackSwitcher(page) })
  const started = await startGame(page)
  checks.push({ name: '开始游戏', ok: started })

  const { frame } = await waitFrame(page, '/game/whack-a-mole',
    () => (window.__whack?.getState?.() ? true : null))
  checks.push({ name: '游戏就绪', ok: Boolean(frame) })

  if (frame) {
    await page.waitForTimeout(1200)
    const m = await frame.evaluate(() => {
      const c = document.querySelector('canvas')
      if (!c) return null
      const r = c.getBoundingClientRect()
      return {
        dpr: window.devicePixelRatio,
        cssW: Math.round(r.width), cssH: Math.round(r.height),
        bufW: c.width, bufH: c.height,
        ratio: r.width > 0 ? Number((c.width / r.width).toFixed(2)) : 0,
      }
    }).catch(() => null)
    checks.push({ name: 'Canvas 存在', ok: Boolean(m) })
    if (m) {
      // 高 DPI：缓冲必须 ≥ CSS 宽 × min(dpr, 2)，最多允许 1px 取整误差
      const need = m.cssW * Math.min(m.dpr, 2)
      checks.push({ name: `缓冲×DPR(${m.ratio})`, ok: m.bufW >= need - 2 })
    }
  }
  record('whack-a-mole', checks)
}

// ── 翻牌记忆：自动配完全部对子 ───────────────────────────────────────────────
async function runMemory(page) {
  const checks = []
  await openGame(page, 'memory-match')
  checks.push({ name: '词库入口', ok: await hasPackSwitcher(page) })
  const started = await startGame(page)
  checks.push({ name: '开始翻牌', ok: started })
  await page.waitForSelector('.mm-card', { timeout: 30000 })

  // 翻牌是记忆游戏：卡片打乱后 DOM 不暴露 eid，只能「翻开看 + 记住位置」。
  // 策略：遍历所有未配对位置的两两组合（去重），配上就重开一轮，直到全部配对。
  const doneIdx = () =>
    page.evaluate(() => {
      const out = []
      document.querySelectorAll('.mm-card').forEach((el, i) => {
        if (el.classList.contains('mm-card--done')) out.push(i)
      })
      return out
    })
  const readProgress = () =>
    page.evaluate(() => {
      const txt = (document.querySelector('.chip--mint')?.textContent || '').trim()
      const m = txt.match(/(\d+)\s*\/\s*(\d+)/)
      return m ? { done: Number(m[1]), total: Number(m[2]) } : null
    })

  const cards = page.locator('.mm-card')
  const totalCards = await cards.count()

  // 每张牌的状态：done（已配对）/ up（翻开中）/ idle（可点）
  const cardState = () =>
    page.evaluate(() => {
      const out = []
      document.querySelectorAll('.mm-card').forEach((el) => {
        out.push(el.classList.contains('mm-card--done') ? 'done'
          : el.classList.contains('mm-card--up') ? 'up' : 'idle')
      })
      return out
    })
  // 等所有牌回到稳定态（没有 up，说明翻回动画结束）
  const settle = async (max = 40) => {
    for (let k = 0; k < max; k++) {
      const st = await cardState()
      if (!st.includes('up')) return st
      await page.waitForTimeout(150)
    }
    return cardState()
  }

  const tried = new Set()
  let state = await settle()
  let doneCount = state.filter((x) => x === 'done').length
  let lastProgress = await readProgress()

  for (let guard = 0; guard < 200; guard++) {
    const p = await readProgress()
    if (p) lastProgress = p
    // 结算页出现（游戏已结束时棋盘被替换）就直接收尾
    if ((await page.locator('.wc-card').count()) > 0) break
    if (p && p.done >= p.total) break
    // doneCount 是「已配对的卡片张数」（一对两张），全配完应为 totalCards。
    // 原写成 >= totalCards/2 会在配到一半时提前退出（3 对=6 张，正好等于 12/2）。
    if (doneCount >= totalCards) break
    state = await settle()

    let paired = false
    for (let i = 0; i < totalCards && !paired; i++) {
      if (state[i] !== 'idle') continue
      for (let j = i + 1; j < totalCards; j++) {
        if (state[j] !== 'idle') continue
        const key = `${i}-${j}`
        if (tried.has(key)) continue
        tried.add(key)
        await cards.nth(i).click({ timeout: 3000 }).catch(() => undefined)
        await page.waitForTimeout(300)
        await cards.nth(j).click({ timeout: 3000 }).catch(() => undefined)
        // 不配对时卡片 760ms 后翻回；等它彻底回位，再判结果
        const after = await settle()
        const nowDone = after.filter((x) => x === 'done').length
        if (nowDone > doneCount) {
          doneCount = nowDone
          state = after
          paired = true
          break
        }
      }
    }
    if (!paired) await page.waitForTimeout(300)
  }
  const finalP = await readProgress() || lastProgress
  // 判定：配对数达标，或棋盘已被结算页替换（说明游戏正常结束）
  const settledEarly = (await page.locator('.wc-card').count()) > 0
  const allPaired = Boolean(finalP) && finalP.done >= finalP.total
  checks.push({ name: `配完全部(${finalP?.done ?? 0}/${finalP?.total ?? '?'})`,
    ok: allPaired || settledEarly })

  // 结算
  let settled = false
  for (let i = 0; i < 20; i++) {
    if ((await page.locator('.wc-card').count()) > 0) { settled = true; break }
    await page.waitForTimeout(400)
  }
  checks.push({ name: '进入结算页', ok: settled })
  if (settled) {
    checks.push({ name: '有再来一局', ok: (await page.locator('button:has-text("再来一局")').count()) > 0 })
    checks.push({ name: '有返回中心', ok: (await page.locator('button:has-text("返回游戏中心")').count()) > 0 })
  }
  record('memory-match', checks)
}

// ── 听音连单词：按 data-eid 配对完成一轮 ────────────────────────────────────
async function runListen(page) {
  const checks = []
  await openGame(page, 'listen-match')
  checks.push({ name: '词库入口', ok: await hasPackSwitcher(page) })

  // 该页加载成功后直接进入答题（无「开始」按钮）
  let ready = false
  for (let i = 0; i < 40; i++) {
    if ((await page.locator('.lm-audio').count()) > 0) { ready = true; break }
    await page.waitForTimeout(800)
  }
  checks.push({ name: '自动开局', ok: ready })

  if (ready) {
    const pairs = await page.evaluate(() => {
      const left = [...document.querySelectorAll('.lm-audio')].map((e) => e.dataset.eid)
      const right = [...document.querySelectorAll('.lm-word')].map((e) => e.dataset.eid)
      return { left, right, common: left.filter((id) => right.includes(id)) }
    })
    checks.push({ name: `可配对(${pairs.common.length})`, ok: pairs.common.length > 0 })

    let matched = 0
    for (const eid of pairs.common) {
      const L = page.locator(`.lm-audio[data-eid="${eid}"]`)
      const R = page.locator(`.lm-word[data-eid="${eid}"]`)
      if ((await L.count()) && (await R.count())) {
        await L.first().click().catch(() => undefined)
        await page.waitForTimeout(260)
        await R.first().click().catch(() => undefined)
        await page.waitForTimeout(420)
        matched += 1
      }
    }
    checks.push({ name: `完成配对(${matched})`, ok: matched > 0 })
    const done = await page.locator('.lm-done').count()
    checks.push({ name: '本轮完成', ok: done > 0 })
    if (done > 0) {
      checks.push({ name: '有下一轮', ok: (await page.locator('button:has-text("下一轮")').count()) > 0 })
    }
  }
  record('listen-match', checks)
}

// ── 连连看：进得去、能开局、能退出（全局自动化需只读钩子，见报告）────────────
async function runWordConnect(page) {
  const checks = []
  await openGame(page, 'word-connect-3d')
  checks.push({ name: '词库入口', ok: await hasPackSwitcher(page) })
  const started = await startGame(page, 'button:has-text("开始游戏")')
  checks.push({ name: '开始游戏', ok: started })

  const { frame } = await waitFrame(page, '/game/word-connect-3d',
    () => (document.querySelector('#game-hud') ? true : null))
  checks.push({ name: 'HUD 出现', ok: Boolean(frame) })
  if (frame) {
    await page.waitForTimeout(1500)
    const canvas = await frame.evaluate(() => {
      const c = document.querySelector('canvas')
      return c ? { w: c.width, h: c.height } : null
    }).catch(() => null)
    checks.push({ name: '3D 画布存在', ok: Boolean(canvas?.w > 0) })
  }

  // 退出：宿主返回按钮应立即回游戏中心（不依赖 iframe 上报）
  const back = page.locator('button[aria-label="返回游戏中心"]').first()
  const t0 = Date.now()
  await back.click().catch(() => undefined)
  let backOk = false
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(200)
    if (/#\/games(\/|$)/.test(page.url()) && !/#\/games\/[^/]+\//.test(page.url())) { backOk = true; break }
  }
  checks.push({ name: `退出回中心(${Date.now() - t0}ms)`, ok: backOk })
  checks.push({ name: 'iframe 已卸载', ok: (await page.locator('iframe.wc-frame').count()) === 0 })
  record('word-connect-3d', checks)
}

const RUNNERS = {
  town: runTown,
  whack: runWhack,
  memory: runMemory,
  listen: runListen,
  'word-connect': runWordConnect,
}

async function main() {
  const picked = ONLY ? ONLY.split(',').map((s) => s.trim()).filter(Boolean) : Object.keys(RUNNERS)
  const context = await chromium.launchPersistentContext(join(scratch, 'profile'), ctxOpts)
  const page = context.pages()[0] ?? (await context.newPage())
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)))

  try {
    // 先确保词库已就绪：游戏中心出现卡片才说明 starter/已安装包可用
    await page.goto(`${BASE}/#/games`, { waitUntil: 'domcontentloaded' })
    let readyPacks = false
    for (let i = 0; i < 120; i++) {
      if ((await page.locator('.gh-card').count()) > 0) { readyPacks = true; break }
      await page.waitForTimeout(1000)
    }
    if (!readyPacks) {
      record('setup', [{ name: '游戏中心词库就绪', ok: false,
        detail: '120s 内未出现游戏卡片：请用 --profile 指向已装词库的 Chrome profile' }])
      throw new Error('packs not ready')
    }
    for (const key of picked) {
      const fn = RUNNERS[key]
      if (!fn) continue
      try {
        await fn(page)
      } catch (e) {
        record(key, [{ name: '运行异常', ok: false, detail: String(e).slice(0, 200) }])
      }
    }
  } finally {
    const failed = results.filter((r) => !r.ok)
    const report = {
      startedAt: new Date().toISOString(),
      baseUrl: BASE,
      pack: PACK,
      results,
      ok: failed.length === 0 && pageErrors.length === 0,
      failedGames: failed.map((r) => r.game),
      consoleErrors: errors.slice(0, 20),
      pageErrors: pageErrors.slice(0, 20),
    }
    mkdirSync(dirname(OUT), { recursive: true })
    writeFileSync(OUT, JSON.stringify(report, null, 2))
    console.log(JSON.stringify({
      ok: report.ok,
      games: results.map((r) => `${r.game}:${r.ok ? 'PASS' : 'FAIL'}`),
      failedGames: report.failedGames,
      pageErrors: pageErrors.length,
      out: OUT,
    }, null, 2))
    if (!report.ok) process.exitCode = 1
    await Promise.race([context.close().catch(() => undefined), new Promise((r) => setTimeout(r, 5000))])
  }
}

await main()
