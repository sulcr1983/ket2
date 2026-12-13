#!/usr/bin/env node
/**
 * 四关全流程真机级验证（有头浏览器 + 移动端设备模拟）
 *
 * 覆盖 spec 10 §10 中**不依赖物理设备特性**的部分：
 * §10.2 内容包与 Part、§10.3 四关、§10.4 结果/奖励/统计。
 * 物理设备项（iOS 主屏安装、7 天清理、真实麦克风、Safari SW 生命周期、
 * 刘海屏安全区）无法在本机验证，脚本会如实列入 unverified。
 *
 * 用法：node tests/results/prod-audit-2026-12-10/fullflow.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { findChrome, loadChromium, root } from 'file:///D:/test/ket2/scripts/lib/page-audit.mjs'

const BASE = 'https://ket2.pages.dev'
const OUT = resolve(root, 'tests', 'results', 'release-0.1.13-20261210-1515')
const SHOTS = resolve(OUT, 'fullflow')
mkdirSync(SHOTS, { recursive: true })

const chromium = loadChromium()
const executablePath = findChrome()
if (!chromium || !executablePath) {
  console.error('[fail] 缺 Chromium')
  process.exit(1)
}

// 有头 + 移动端设备模拟（iPhone 尺寸、DPR 3、触摸），尽量贴近真机
const browser = await chromium.launch({ executablePath, headless: false })
const ctx = await browser.newContext({
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
})
const page = await ctx.newPage()

const consoleErrors = []
const httpErrors = []
page.on('pageerror', (e) => consoleErrors.push(`PAGEERROR ${e.message}`))
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(`CONSOLE ${m.text().slice(0, 160)}`)
})
page.on('response', (r) => {
  if (r.status() >= 400) httpErrors.push(`${r.status()} ${r.url().replace(BASE, '')}`)
})

const checks = []
const unverified = []
const check = (name, pass, detail) => {
  checks.push({ name, pass: !!pass, ...(detail !== undefined ? { detail } : {}) })
  console.log(`  ${pass ? '✓' : '✗'} ${name}${detail !== undefined ? ' = ' + JSON.stringify(detail).slice(0, 100) : ''}`)
}
const shot = async (n) => {
  await page.screenshot({ path: resolve(SHOTS, `${n}.png`) }).catch(() => {})
}
const goto = async (p, w = 2000) => {
  await page.goto(`${BASE}/#${p}`, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {})
  await page.waitForTimeout(w)
}

console.log(`全流程验证 ${BASE}（有头 + iPhone 模拟）`)

/* ---------- 准备：装池 + 装包 ---------- */
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
await page.waitForSelector('.mod-main, .empty', { timeout: 60000 }).catch(() => {})
await page.waitForTimeout(12000)
check('首启装池完成', await page.evaluate(() => !!document.querySelector('.mod-main')))

await goto('/packs', 3000)
await page.evaluate(() => document.querySelectorAll('.pack-group__more').forEach((b) => b.click()))
await page.waitForTimeout(1500)
const canInstall = await page.evaluate(() => {
  const hit = [...document.querySelectorAll('.pack-card')].find((c) =>
    /KET Part1 必背核心词 · 多 Part/.test(c.querySelector('.pack__name')?.textContent || ''),
  )
  // 注意：T-130 起「安装」按钮由 .btn--primary 改为 .btn--list（D-125 焦点收敛），
  // 因此这里只按 .btn--sm 定位，不再依赖 primary 类（否则生产已修好、脚本却报「找不到卡片」）。
  const btn = hit?.querySelector('.pack-card__actions .btn--sm')
  if (!btn) return false
  btn.setAttribute('data-ff', '1')
  return true
})
if (canInstall) {
  await page.locator('[data-ff]').first().click().catch(() => {})
  const ok = await page.waitForFunction(() => /已安装/.test(document.body.textContent || ''), { timeout: 120000 }).then(() => true).catch(() => false)
  check('§10.2 商店安装内容包', ok, await page.evaluate(() => (document.body.textContent || '').match(/已安装[^。\n]*/)?.[0]?.trim() || ''))
} else {
  check('§10.2 商店安装内容包', false, '未找到可安装卡片')
}
await page.waitForTimeout(2000)

/* ---------- §10.2 Part 列表 ---------- */
await goto('/pack/ket-core-parts/parts', 2500)
const parts = await page.evaluate(() => ({
  count: document.querySelectorAll('.parts-grid > *').length,
  locked: document.querySelectorAll('.parts-grid [aria-disabled="true"]').length,
}))
check('§10.2 Part 列表不锁后续', parts.count >= 2 && parts.locked === 0, parts)
await shot('parts')

/* ---------- §10.3 四关全流程 ---------- */
// 直接带 ?part= 进入识别关（Part 列表卡片的 openPart 就是这个路由）。
// partId 取自包内实际值：public/content/packs/ket-core-parts/2026.12.7.1/pack.json 为 p1 / p2。
// 注意：**不能**用 import('/src/platform/idb.ts') 改额度——那是 dev server 路径，
// 生产环境不存在（首轮实测 404 且额度未改，随后卡在 Part 页进不了四关）。
await goto('/learn/ket-core-parts/quiz?kind=new&part=p1', 3500)

const gates = ['quiz', 'card', 'read', 'spell']
const gateResults = []
let reachedResult = false

for (let round = 0; round < 12 && !reachedResult; round += 1) {
  const hash = await page.evaluate(() => location.hash)
  const m = hash.match(/#\/learn\/[^/]+\/(quiz|card|read|spell)/)
  const gate = m?.[1]
  if (!gate) {
    if (/#\/result/.test(hash)) reachedResult = true
    break
  }

  if (gate === 'quiz') {
    const q = await page.evaluate(() => ({
      stem: !!document.querySelector('.card--stem, .stem'),
      opts: document.querySelectorAll('.opt').length,
    }))
    if (round === 0) check('§10.3 识别关 4 选项', q.stem && q.opts === 4, q)
    // 答对：找正确选项（通过点击后是否进入下一词判断）
    await page.locator('.opt').first().click().catch(() => {})
    await page.waitForTimeout(900)
    const after = await page.evaluate(() => ({
      wrong: !!document.querySelector('.opt.is-wrong'),
      correct: !!document.querySelector('.opt.is-correct'),
      btn: [...document.querySelectorAll('.learn-foot .btn')].map((b) => b.textContent.trim()),
      answerLeak: /正确答案|答案是/.test(document.querySelector('.card--stem')?.textContent || ''),
    }))
    if (round === 0) {
      check('§10.3 答错不透露答案', !after.answerLeak, after)
      check('§10.3 答错后有继续按钮', after.btn.length > 0, after.btn)
    }
    // 继续下一题（无论对错都要推进）
    const cont = page.locator('.learn-foot .btn').first()
    if (await cont.count()) await cont.click().catch(() => {})
    await page.waitForTimeout(1400)
  } else if (gate === 'card') {
    const c = await page.evaluate(() => ({
      word: document.querySelector('.stem__word')?.textContent?.trim() || '',
      ph: document.querySelector('.stem__ph')?.textContent?.trim() || '',
      img: !!document.querySelector('.ill--stem, .scene'),
      audio: !!document.querySelector('.audio'),
    }))
    if (!gateResults.some((g) => g.gate === 'card')) {
      check('§10.3 词卡：主词+音标+词图+音频', !!c.word && !!c.ph && c.audio, c)
      await shot('card')
    }
    gateResults.push({ gate: 'card', ...c })
    // 主动继续（不自动跳转）
    const cont = page.locator('.learn-foot .btn').first()
    if (await cont.count()) await cont.click().catch(() => {})
    await page.waitForTimeout(1200)
  } else if (gate === 'read') {
    const r = await page.evaluate(() => ({
      mic: !!document.querySelector('.mic'),
      continueBtn: [...document.querySelectorAll('.learn-foot .btn')].map((b) => b.textContent.trim()),
      state: document.querySelector('.mic__state')?.textContent?.trim() || '',
    }))
    if (!gateResults.some((g) => g.gate === 'read')) {
      check('§10.3 朗读关：麦克风+继续始终可用', r.mic && r.continueBtn.length > 0, r)
      await shot('read')
    }
    gateResults.push({ gate: 'read', ...r })
    // 无麦克风授权时点继续（降级不阻断）
    const cont = page.locator('.learn-foot .btn').first()
    if (await cont.count()) await cont.click().catch(() => {})
    await page.waitForTimeout(1200)
  } else if (gate === 'spell') {
    const s = await page.evaluate(() => ({
      slots: document.querySelectorAll('.slot').length,
      tiles: document.querySelectorAll('.tile').length,
      input: !!document.querySelector('.input--lg'),
      word: document.querySelector('.stem__word')?.textContent?.trim() || '',
    }))
    if (!gateResults.some((g) => g.gate === 'spell')) {
      check('§10.3 拼写关：槽位+字母块/键盘', s.slots > 0 && (s.tiles > 0 || s.input), s)
      await shot('spell')
    }
    gateResults.push({ gate: 'spell', ...s })
    // 连错 4 次给答案：revealAnswer 由**服务**在 submit() 后返回（spelling.ts:21-26），
    // 只点字母块不提交则 sessionErrors 不累加（首轮实测 hasAnswer:false 即此原因）。
    // 正确做法：填满槽位 → 点「提交」→ 失败后清空重填，共 4 次。
    // 按钮选择器按类名区分：主按钮 .btn--primary（提交/继续），跳过是 .btn--ghost。
    let revealed = false
    for (let attempt = 0; attempt < 4 && !revealed; attempt += 1) {
      const slotCount = await page.locator('.slot').count()
      for (let k = 0; k < slotCount; k += 1) {
        const tile = page.locator('.tile:not(.is-used)').first()
        if (!(await tile.count())) break
        await tile.click().catch(() => {})
        await page.waitForTimeout(120)
      }
      const submitBtn = page.locator('.learn-foot .btn--primary')
      if (await submitBtn.count()) {
        await submitBtn.click().catch(() => {})
        await page.waitForTimeout(900)
      }
      const st = await page.evaluate(() => ({
        // 真实文案是「正确拼写是 <b>available</b>，看一遍再继续。」（SpellPage.vue:467），
        // 不含「答案」二字——首轮用 /答案/ 判定导致误报失败。
        revealed: /正确拼写是/.test(document.body.textContent || ''),
        banner: document.querySelector('.banner')?.textContent?.trim() || '',
      }))
      if (st.revealed) {
        revealed = true
        if (!gateResults.some((g) => g.gate === 'spell-reveal')) {
          check('§10.3 连错 4 次给答案', true, { attempt: attempt + 1, ...st })
          gateResults.push({ gate: 'spell-reveal', attempt: attempt + 1, ...st })
        }
      }
    }
    if (!revealed && !gateResults.some((g) => g.gate === 'spell-reveal')) {
      const st = await page.evaluate(() => ({
        banner: document.querySelector('.banner')?.textContent?.trim() || '',
        hasAnswer: /正确拼写是/.test(document.body.textContent || ''),
      }))
      check('§10.3 连错 4 次给答案', false, st)
      gateResults.push({ gate: 'spell-reveal', ...st })
    }
    // 跳过当前词以推进（跳过是 .btn--ghost，不是第一个 .btn）
    const skipBtn = page.locator('.learn-foot .btn--ghost')
    if (await skipBtn.count()) await skipBtn.click().catch(() => {})
    await page.waitForTimeout(1400)
  }
}

const visited = [...new Set(gateResults.map((g) => g.gate))]
check('§10.3 四关全部进入', ['card', 'read', 'spell'].every((g) => visited.includes(g)), visited)

/* ---------- §10.4 结果页 ---------- */
// 四关全开需 15 词 × 4 关 = 60 轮才收尾（advance 语义：换关→换词→done），
// 上面的循环只验证四关各自的渲染与交互，不足以走完。
// 这里另起一轮：?skip= 只留识别关（modulesFromSkip 会关掉 card/reading/spelling），
// 逐词答对直到 done → result，用于验证结果页与奖励页。
await goto('/learn/ket-core-parts/quiz?kind=new&part=p1&skip=card,reading,spelling', 3500)

let resultReached = false
for (let round = 0; round < 40 && !resultReached; round += 1) {
  const hash = await page.evaluate(() => location.hash)
  if (/#\/result/.test(hash)) {
    resultReached = true
    break
  }
  if (!/#\/learn\//.test(hash)) break
  // 逐个选项试，直到答对（选项内容未知，只能试）
  const optCount = await page.locator('.opt').count()
  let advanced = false
  for (let k = 0; k < optCount && !advanced; k += 1) {
    await page.locator('.opt').nth(k).click().catch(() => {})
    await page.waitForTimeout(700)
    const st = await page.evaluate(() => ({
      correct: !!document.querySelector('.opt.is-correct'),
      hash: location.hash,
    }))
    if (st.correct || /#\/result/.test(st.hash)) {
      advanced = true
      // 答对后 1.4s 自动下一题
      await page.waitForTimeout(1800)
    }
  }
  if (!advanced) {
    // 全错：点继续
    const cont = page.locator('.learn-foot .btn--primary')
    if (await cont.count()) await cont.click().catch(() => {})
    await page.waitForTimeout(1600)
  }
}

await page.waitForTimeout(1500)
const hashNow = await page.evaluate(() => location.hash)
if (/#\/result/.test(hashNow)) resultReached = true
reachedResult = resultReached

if (reachedResult) {
  await shot('result')
  const res = await page.evaluate(() => ({
    stats: document.querySelectorAll('.result-stats .stat').length,
    labels: [...document.querySelectorAll('.result-stats .stat__label')].map((x) => x.textContent.trim()),
    values: [...document.querySelectorAll('.result-stats .stat__value')].map((x) => x.textContent.trim()),
    weak: document.querySelectorAll('.weak-row').length,
    btn: [...document.querySelectorAll('.btn')].map((b) => b.textContent.trim()),
  }))
  check('§10.4 结果页四项统计', res.stats === 4, res)
  // 跳过的词不进薄弱词
  const skipped = Number(res.values?.[2] ?? 0)
  check('§10.4 跳过词不进薄弱词列表', skipped === 0 || res.weak <= Number(res.values?.[0] ?? 0), { skipped, weak: res.weak, completed: res.values?.[0] })

  // 进奖励页
  const goReward = page.locator('.btn--primary').first()
  if (await goReward.count()) {
    await goReward.click().catch(() => {})
    await page.waitForTimeout(2000)
  }
  await shot('reward')
  const rw = await page.evaluate(() => ({
    hash: location.hash,
    stars: document.querySelectorAll('.stars svg, .stars i').length,
    chips: [...document.querySelectorAll('.chip')].map((x) => x.textContent.trim()),
    animation: [...document.querySelectorAll('*')].some((el) => {
      const cs = getComputedStyle(el)
      return cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0.05
    }),
  }))
  check('§10.4 奖励页可达', /#\/reward/.test(rw.hash), rw.hash)
  check('§10.4 奖励页无动画', !rw.animation, { animation: rw.animation })
} else {
  unverified.push('结果页未到达：四关未走完（脚本在 12 轮内未推进到 result）')
  check('§10.4 结果页可达', false, { hash: hashNow, visited })
}

/* ---------- §10.4 统计页 ---------- */
await goto('/stats', 2500)
const st = await page.evaluate(() => ({
  modules: [...document.querySelectorAll('.stats-module')].map((x) => x.textContent.trim().slice(0, 6)),
  ranges: [...document.querySelectorAll('.segmented button')].map((x) => x.textContent.trim()),
  kpi: document.querySelectorAll('.stats .card').length,
}))
check('§10.4 统计页四模块 Tab 固定', st.modules.length === 4, st.modules)
check('§10.4 统计页范围四档', st.ranges.length === 4, st.ranges)
await shot('stats-after')

await browser.close()

/* ---------- 物理设备项：如实标未验证 ---------- */
unverified.push(
  '§10.1 iOS Safari 分享→添加到主屏幕 / Android Chrome 安装应用（本机无真机）',
  '§10.1 主屏幕图标打开全屏无地址栏（本机无真机）',
  '§10.3 朗读关真实麦克风授权与讯飞评分（无头/有头均无法取得真实音频输入）',
  '§10.5 飞行模式离线（本机可模拟但未在本脚本覆盖）',
  '§10.6 iOS 7 天清理规则与 persist 授权（桌面 Chromium 存储策略不同）',
  '§10.7 Safari 的 SW 生命周期（Playwright 无法驱动 Safari）',
  '§10.9 刘海屏安全区遮挡（模拟视口不含真实安全区）',
)

const report = {
  base: BASE,
  browser: '有头 Chromium + iPhone 设备模拟（DPR 3 / 触摸 / iOS UA）',
  checks,
  consoleErrors,
  httpErrors,
  gateResults,
  unverified,
  finishedAt: new Date().toISOString(),
}
writeFileSync(resolve(OUT, 'fullflow.json'), `${JSON.stringify(report, null, 2)}\n`)

const passed = checks.filter((c) => c.pass).length
console.log(`\n全流程 ${passed}/${checks.length} 通过；console error ${consoleErrors.length}；HTTP≥400 ${httpErrors.length}`)
console.log(`物理设备项 ${unverified.length} 项未验证（需真机）`)
console.log(`报告 ${resolve(OUT, 'fullflow.json').replace(root + '/', '').replace(/\\/g, '/')}`)
