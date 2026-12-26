/**
 * 生产冒烟（D-135）
 *
 * 每次部署后必须运行。校验的是「线上真实状态」，不是本地构建结果：
 *   1. 首页 200，且 HTML 引用的入口 JS 在线上可访问（200）
 *   2. 线上 HTML 引用的入口与本地 dist 一致（避免部署到一半/传播未完成）
 *   3. 线上页面实际显示的版本号 === package.json 版本
 *   4. 关键静态资源：catalog / pool manifest / 一个 pack / 词音 / 词图 / 例句音
 *   5. 缺失资源必须 404（不能 200 + HTML 兜底）
 *   6. registerSW.js / sw.js 可访问
 *
 * 用法：
 *   node scripts/check-prod.mjs                       # 默认 https://ket2.pages.dev
 *   node scripts/check-prod.mjs --base https://xxx
 *   node scripts/check-prod.mjs --skip-version        # 部署传播期允许跳过版本比对
 *
 * 退出码：0 全通过；1 有失败项。
 */
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const baseArg = args.indexOf('--base')
const BASE = (baseArg >= 0 ? args[baseArg + 1] : process.env.PROD_BASE || 'https://ket2.pages.dev').replace(/\/$/, '')
const SKIP_VERSION = args.includes('--skip-version')

/**
 * 音频根地址（0.1.54 / D-257 起音频迁到 R2）：优先环境变量，其次 .env.local 的 VITE_AUDIO_BASE，
 * 都没有时回退到站内 `/content/audio`（旧部署形态）。
 */
function readAudioBase() {
  const fromEnv = (process.env.VITE_AUDIO_BASE || '').trim()
  if (fromEnv) return fromEnv.replace(/\/+$/, '')
  const envFile = resolve(root, '.env.local')
  if (existsSync(envFile)) {
    const m = readFileSync(envFile, 'utf8').match(/^\s*VITE_AUDIO_BASE\s*=\s*(.+?)\s*$/m)
    if (m && m[1]) return m[1].trim().replace(/\/+$/, '')
  }
  return `${BASE}/content/audio`
}
const AUDIO_BASE = readAudioBase()

const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
const localHtml = readFileSync(resolve(root, 'dist/index.html'), 'utf8')
const localEntry = localHtml.match(/assets\/index-[A-Za-z0-9_-]+\.js/)?.[0] ?? ''

const fails = []
const rows = []

function ok(name, detail = '') {
  rows.push({ name, ok: true, detail })
}

function bad(name, detail) {
  rows.push({ name, ok: false, detail })
  fails.push(`${name}：${detail}`)
}

async function head(url) {
  try {
    const res = await fetch(url, { redirect: 'manual' })
    return { status: res.status, type: res.headers.get('content-type') ?? '' }
  } catch (e) {
    return { status: 0, type: '', error: e instanceof Error ? e.message : String(e) }
  }
}

async function getText(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' })
    return { status: res.status, text: await res.text() }
  } catch (e) {
    return { status: 0, text: '', error: e instanceof Error ? e.message : String(e) }
  }
}

async function main() {
  // 1) 首页 + 入口 JS
  const home = await getText(`${BASE}/`)
  if (home.status !== 200) bad('首页', `HTTP ${home.status}`)
  else ok('首页', '200')

  const remoteEntry = home.text.match(/assets\/index-[A-Za-z0-9_-]+\.js/)?.[0] ?? ''
  if (!remoteEntry) bad('首页入口', 'HTML 里找不到 assets/index-*.js')
  else {
    const entryHead = await head(`${BASE}/${remoteEntry}`)
    if (entryHead.status === 200) ok('入口 JS', `${remoteEntry} 200`)
    else bad('入口 JS', `${remoteEntry} HTTP ${entryHead.status}`)

    if (localEntry && remoteEntry !== localEntry) {
      bad('入口一致', `线上 ${remoteEntry} ≠ 本地 ${localEntry}（部署未完成或传播延迟）`)
    } else if (localEntry) {
      ok('入口一致', remoteEntry)
    }
  }

  // 2) 关键静态资源（池与词包版本从本地目录动态读取，避免写死旧版本）
  const catalog = JSON.parse(readFileSync(resolve(root, 'public/content/pack-catalog.json'), 'utf8'))
  const catalogPacks = Array.isArray(catalog.packs) ? catalog.packs : []
  const readPack = catalogPacks.find((p) => p.packId === 'px-ket-read') ?? catalogPacks[0]
  const poolVer = readPack?.poolVer ?? ''
  const assets = [
    'content/pack-catalog.json',
    ...(poolVer ? [`content/pool/${poolVer}.manifest.json`] : []),
    ...(readPack ? [`${String(readPack.baseUrl).replace(/^\//, '')}/pack.json`] : []),
    `${AUDIO_BASE}/w/available.mp3`,
    'content/images/w/ball.svg',
    // D-244：build 会裁剪非核心词音频，样例改用核心词 about（与 prune 后的 dist 一致）。
    `${AUDIO_BASE}/e2/about_0.mp3`,
    // D-162：注册改为 shell/pwa.ts 原生注册（injectRegister: false），不再生成 registerSW.js
    'sw.js',
    // D-258：更新记录由服务器分发
    'content/changelog.json',
  ]
  if (!poolVer) bad('目录池版本', 'pack-catalog.json 里读不到 poolVer')
  if (!readPack) bad('目录词包', 'pack-catalog.json 里没有可用的 pack')
  for (const path of assets) {
    const url = path.startsWith('http') ? path : `${BASE}/${path}`
    const label = path.startsWith('http') ? path.replace(/^https?:\/\//, '') : path
    const r = await head(url)
    if (r.status === 200) ok(label, r.type || '200')
    else bad(label, `HTTP ${r.status}`)
  }

  // 2.5) 更新记录服务器分发数据（D-258）：必须 200 且内容版本与 package.json 一致
  const remoteChangelog = await getText(`${BASE}/content/changelog.json`)
  if (remoteChangelog.status !== 200) {
    bad('更新记录', `HTTP ${remoteChangelog.status}`)
  } else {
    try {
      const list = JSON.parse(remoteChangelog.text)
      const latestVer = Array.isArray(list) && list[0] ? String(list[0].version ?? '') : ''
      if (latestVer === pkg.version) ok('更新记录', `v${latestVer} · ${list.length} 条`)
      else bad('更新记录', `线上最新 v${latestVer || '未找到'}，package.json 为 v${pkg.version}`)
    } catch (error) {
      bad('更新记录', `解析失败：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  // 3) 缺失资源必须 404
  const missing = await head(`${AUDIO_BASE}/w/zzzz-not-a-word.mp3`)
  if (missing.status === 404) ok('缺失资源 404', '正确')
  else bad('缺失资源 404', `期望 404，实际 ${missing.status}`)

  // 4) 线上实际显示的版本（需要浏览器渲染）
  if (!SKIP_VERSION) {
    const chromium = loadChromium()
    const executablePath = findChrome()
    if (!chromium || !executablePath) {
      bad('版本显示', '缺少 playwright-core / Chromium，无法校验线上版本')
    } else {
      const browser = await chromium.launch({ executablePath, headless: true })
      try {
        const page = await browser.newPage()
        await page.goto(`${BASE}/?smoke=${Date.now()}#/me`, { waitUntil: 'domcontentloaded', timeout: 30000 })
        // D-204：首启自动准备资源期间先显示进度屏，版本号要等准备完成后的「我的」页才出现
        await page
          .waitForFunction(() => /v\d+\.\d+\.\d+/.test(document.body.innerText || ''), null, { timeout: 90_000 })
          .catch(() => undefined)
        await page.waitForTimeout(500)
        const shown = await page.evaluate(() => {
          const m = document.body.innerText.match(/v(\d+\.\d+\.\d+)/)
          return m ? m[1] : ''
        })
        if (shown === pkg.version) ok('版本显示', `v${shown}`)
        else bad('版本显示', `线上显示 v${shown || '未找到'}，package.json 为 v${pkg.version}`)
      } finally {
        await browser.close()
      }
    }
  }

  // 输出
  for (const r of rows) console.log(`  ${r.ok ? '✓' : '✗'} ${r.name}${r.detail ? ` · ${r.detail}` : ''}`)

  const outDir = resolve(root, 'tests', 'results', 'prod-smoke')
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true })
  const file = resolve(outDir, `${new Date().toISOString().slice(0, 10)}-${Date.now()}.json`)
  writeFileSync(
    file,
    JSON.stringify({ base: BASE, version: pkg.version, localEntry, rows, fails, at: new Date().toISOString() }, null, 2),
  )
  console.log(`\n生产冒烟：${rows.length} 项 · 失败 ${fails.length} · ${BASE}`)
  console.log(`结果 ${file}`)
  if (fails.length) process.exit(1)
}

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

main().catch((e) => {
  console.error('冒烟脚本异常：', e)
  process.exit(2)
})
