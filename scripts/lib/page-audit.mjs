/**
 * 生产页面审计共享库（check-pages 与 ui-gap-audit 共用）
 *
 * 只包含设备矩阵、页面清单、量测函数和 Chromium 定位；
 * 不在这里写业务夹具或截图流程，避免把门禁与诊断混在一起。
 */
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { QUIZ_SESSIONS, READING, READING_PASSAGES, SPEAKING, SPEAKING_SCENES, SPEAKING_SESSIONS } from './fixture-seed.mjs'

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/**
 * 定向过滤 helper（D-232）：--page / --device 逗号分隔；缺省返回 null = 全量。
 * 未知 id 或过滤后为空必须退出 1，避免「0 项 0 失败」的假通过。
 */
export function readFilterArg(args, name) {
  const idx = args.indexOf(name)
  if (idx < 0) return null
  const value = args[idx + 1]
  if (!value || value.startsWith('--')) {
    console.error(`[fail] ${name} 需要一个值（逗号分隔 id）`)
    process.exit(1)
  }
  return value.split(',').map((s) => s.trim()).filter(Boolean)
}

export function filterTargets(all, wanted, label) {
  if (!wanted) return all
  const ids = all.map((item) => item.id ?? item[0])
  const missing = wanted.filter((id) => !ids.includes(id))
  if (missing.length) {
    console.error(`[fail] 未知${label}：${missing.join(', ')}（可选：${ids.join(', ')}）`)
    process.exit(1)
  }
  const selected = all.filter((item) => wanted.includes(item.id ?? item[0]))
  if (!selected.length) {
    console.error(`[fail] ${label}过滤后为空，拒绝空跑通过`)
    process.exit(1)
  }
  return selected
}

/** 五档必测视口（docs/spec/10 §3 / spec 14 §8.2 第 11 条） */
export const DEVICES = [
  { id: '375', w: 375, h: 667, label: '小屏手机' },
  { id: '412', w: 412, h: 915, label: '手机' },
  { id: '768', w: 768, h: 1024, label: '平板竖屏' },
  { id: '1024', w: 1024, h: 768, label: '平板横屏' },
  { id: '1280', w: 1280, h: 800, label: '大平板/桌面' },
]

/** 横向滚动容器：内部元素越界属正常，改为验证「滑到底可见可点」 */
export const SCROLLERS = '.alpha-bar, .row--scroll, .stats-cal__scroll'

/**
 * 逐页路由（与 src/shell/router.ts 对齐；学习页与结果页只可直达，故按 hash 访问）
 *
 * `fixture: 'quiz'` 的页面依赖真题题库与会话（会话 id 固定，见 fixture-seed.mjs）：
 * 消费方在访问这些页面前要调 `seedQuiz(page)`，否则量到的是「还没有题库」空态。
 * `fixture: 'reading'` 同理，访问前要调 `seedReading(page)`（课文包 + 固定进度）。
 * `fixture: 'speaking'` 同理，访问前要调 `seedSpeaking(page)`（口语包 + 进行中会话 + 已完成成绩）。
 */
export const PAGES = [
  { id: 'home', path: '/' },
  { id: 'words', path: '/words' },
  { id: 'packs', path: '/packs' },
  { id: 'pack', path: '/pack/ket-core-parts' },
  { id: 'parts', path: '/pack/ket-core-parts/parts' },
  { id: 'quiz', path: '/learn/ket-core-parts/quiz?kind=new' },
  { id: 'card', path: '/learn/ket-core-parts/card?kind=new' },
  { id: 'read', path: '/learn/ket-core-parts/read?kind=new' },
  { id: 'spell', path: '/learn/ket-core-parts/spell?kind=new' },
  { id: 'listen-match', path: '/learn/ket-core-parts/listen-match' },
  { id: 'word-connect-3d', path: '/games/ket-core-parts/word-connect-3d', ready: '.wc-screen' },
  { id: 'town-3d', path: '/games/ket-core-parts/town-3d', ready: '.wc-screen' },
  { id: 'memory-match', path: '/games/ket-core-parts/memory-match', ready: '.wc-screen' },
  { id: 'image-choice', path: '/games/ket-core-parts/image-choice', ready: '.wc-screen' },
  { id: 'games', path: '/games', ready: '.wc-screen' },
  { id: 'stats', path: '/stats' },
  { id: 'me', path: '/me' },
  // D-258：更新记录独立页（服务器分发数据）
  { id: 'changelog', path: '/me/changelog', ready: '.changelog-latest' },
  { id: 'vocab', path: '/words/list' },
  { id: 'wrongbook', path: '/words/wrong' },
  { id: 'word-settings', path: '/words/settings' },
  { id: 'xunfei', path: '/me/xunfei' },
  { id: 'result', path: '/result' },
  { id: 'reward', path: '/reward' },
  // ---- 真题模块（T-153；三种题型各登记一页，答题卡 / 提交确认走 Sheet 不单列）----
  // `ready` 是该页渲染完成的哨兵元素：首档（冷启动）编译慢时，hash 到了但页面还没换，
  // 不等它就会量到上一页并截到上一页（T-165 实测 375 档阅读两页截到成绩报告）。
  { id: 'exam', path: '/exam', fixture: 'quiz', ready: '.hero--exam' },
  { id: 'exam-pack', path: '/exam/pack/ket-reading-2026', fixture: 'quiz', ready: '.parts-grid' },
  {
    id: 'exam-practice',
    path: `/exam/practice/${QUIZ_SESSIONS.practice}`,
    fixture: 'quiz',
    ready: '.qcard',
  },
  {
    id: 'exam-practice-matching',
    path: `/exam/practice/${QUIZ_SESSIONS.matching}`,
    fixture: 'quiz',
    ready: '.qcard',
  },
  {
    id: 'exam-practice-cloze',
    path: `/exam/practice/${QUIZ_SESSIONS.cloze}`,
    fixture: 'quiz',
    ready: '.qcard',
  },
  { id: 'exam-mock', path: `/exam/mock/${QUIZ_SESSIONS.mock}`, fixture: 'quiz', ready: '.qcard' },
  { id: 'exam-report', path: `/exam/report/${QUIZ_SESSIONS.report}`, fixture: 'quiz', ready: '.stats' },
  // ---- 阅读模块（T-157；完成反馈于 T-165 以页内视图登记）----
  { id: 'reading', path: '/reading', fixture: 'reading', ready: '.hero--reading' },
  {
    id: 'reading-passage',
    path: `/reading/passage/${READING.packId}/${READING_PASSAGES.audio}`,
    fixture: 'reading',
    ready: '.passage',
  },
  {
    id: 'reading-noaudio',
    path: `/reading/passage/${READING.packId}/${READING_PASSAGES.noaudio}`,
    fixture: 'reading',
    ready: '.passage',
  },
  // 完成反馈是阅读器页内视图（T-165 登记）：同路由点「完成」后进入，用 prepare 描述这个动作。
  {
    id: 'reading-done',
    path: `/reading/passage/${READING.packId}/${READING_PASSAGES.fresh}`,
    fixture: 'reading',
    ready: '.passage',
    prepare: {
      click: '.btn--secondary:has-text("读完了，完成这一篇")',
      waitFor: '.card--center',
      text: '这篇读完了',
    },
  },
  // ---- 口语模块（T-161）：模块首页 / 场景说明（Part 2 带场景图）/ 对话轮次 / 统一反馈 ----
  { id: 'speaking', path: '/speaking', fixture: 'speaking', ready: '.hero--speaking' },
  {
    id: 'speaking-scene',
    path: `/speaking/scene/${SPEAKING.packId}/${SPEAKING_SCENES.part2}`,
    fixture: 'speaking',
    ready: '.scene-img',
  },
  {
    id: 'speaking-session',
    path: `/speaking/session/${SPEAKING_SESSIONS.active}`,
    fixture: 'speaking',
    ready: '.bubble--peer',
  },
  {
    id: 'speaking-result',
    path: `/speaking/result/${SPEAKING_SESSIONS.done}`,
    fixture: 'speaking',
    ready: '.card--center',
  },
]

/**
 * 进入页内视图（T-165）：点一下按钮、等目标元素出现。
 * 返回是否真的进到了目标视图——没进到就不能当通过。
 *
 * @param {import('playwright-core').Page} page
 * @param {{ click: string; waitFor: string; text?: string } | undefined} prepare
 */
export async function runPrepare(page, prepare) {
  if (!prepare) return true
  await page.click(prepare.click, { timeout: 10000 }).catch(() => {})
  await page.waitForSelector(prepare.waitFor, { timeout: 10000 }).catch(() => {})
  await page.waitForTimeout(600)
  return page
    .evaluate(
      ({ waitFor, text }) =>
        !!document.querySelector(waitFor) && (!text || (document.body?.innerText ?? '').includes(text)),
      prepare,
    )
    .catch(() => false)
}

/** 每页等多久再量测：学习页要等队列装配完，商店要等目录拉完 */
export const SETTLE_MS = 1800

/**
 * 页面内**可见**骨架屏数量（函数会被序列化到 page.evaluate / waitForFunction）。
 *
 * 状态稿的骨架屏常驻 DOM、靠 `.app[data-state]` 切换显示（spec 14 §3.14），
 * 按 DOM 数量判断「还在加载」会把隐藏的状态块误判成加载中；只数真正画出来的。
 */
export function visibleSkeletonCount() {
  let count = 0
  for (const el of document.querySelectorAll('.skeleton')) {
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') continue
    if (el.getBoundingClientRect().height <= 0) continue
    count += 1
  }
  return count
}

export function loadChromium() {
  try {
    const require = createRequire(resolve(root, 'tests', 'package.json'))
    return require('playwright-core').chromium
  } catch {
    return null
  }
}

export function findChrome() {
  return [
    process.env.CHROME_PATH,
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1228/chrome-win64/chrome.exe`,
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1227/chrome-win64/chrome.exe`,
  ].find((p) => p && existsSync(p))
}

/** 在页面内量测：返回该页的五个观测项（函数会被序列化到 page.evaluate） */
export function measure() {
  const doc = document.documentElement
  const scrollers = [...document.querySelectorAll('.alpha-bar, .row--scroll, .stats-cal__scroll')]
  const inScroller = (el) => scrollers.some((s) => s.contains(el))

  const overflowEls = []
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect()
    if (r.width <= 0) continue
    if (r.right <= window.innerWidth + 1 && r.left >= -1) continue
    if (inScroller(el)) continue
    overflowEls.push(`${el.tagName}.${String(el.className).slice(0, 50)}@${Math.round(r.right)}`)
  }

  let clipped = false
  const content = document.querySelector('.content, .learn-main')
  if (content) {
    const cb = content.getBoundingClientRect()
    const first = content.firstElementChild?.getBoundingClientRect()
    if (first && first.height > 0) clipped = first.top < cb.top - 0.5
  }

  const scrollerChecks = scrollers.map((s) => {
    const before = s.scrollLeft
    s.scrollLeft = s.scrollWidth
    const last = s.lastElementChild?.getBoundingClientRect()
    const sb = s.getBoundingClientRect()
    // 末端元素本身宽于滚动容器（如学习日历 7 列网格）时，滑到底只能保证其右端可见
    const wide = !!last && last.width > sb.width + 1
    const ok = !last || (last.right <= sb.right + 1 && (wide ? last.right > sb.left + 1 : last.left >= sb.left - 1))
    s.scrollLeft = before
    return { cls: String(s.className).slice(0, 40), scrollable: s.scrollWidth > s.clientWidth, lastVisibleAtEnd: ok }
  })

  const visible = (el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }

  // 主色令牌的实际计算值：放一个隐藏探针，避免解析 var() 链
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;background:var(--color-primary)'
  document.body.appendChild(probe)
  const primaryToken = getComputedStyle(probe).backgroundColor
  probe.remove()

  // D-253：学习页底栏主按钮（.learn-foot > .btn）在窄手机有意收到 44px（仍达 --tap-min 触控下限，
  // 由 primaryH ≥44 与 minTap ≥44 覆盖）。primaryLarge 只测「非底栏的大 CTA」（应 ≥52px），
  // 故排除 .learn-foot 内的按钮，避免把 D-253 的有意收窄误判为违规。
  const primaryLarge = [...document.querySelectorAll('.btn--primary:not(.btn--sm)')].find(
    (el) => visible(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true' && !el.closest('.learn-foot'),
  )
  const primary =
    primaryLarge ||
    [...document.querySelectorAll('.btn--primary')].find(
      (el) => visible(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true',
    )
  const tabbar = [...document.querySelectorAll('.tabbar')].find(visible)
  const opt = [...document.querySelectorAll('.opt')].find(visible)
  const tapSelector =
    '.btn, .iconbtn, .tab, .list__item, .opt, .segmented button, .stepper button, .switch, .audio, .mic'
  const tapHeights = [...document.querySelectorAll(tapSelector)]
    .filter(visible)
    .map((el) => el.getBoundingClientRect().height)
  const truncSelector = '.btn, .segmented button, .tab'
  const truncated = [...document.querySelectorAll(truncSelector)]
    .filter(visible)
    .filter((el) => el.scrollWidth > el.clientWidth + 1).length

  const app = document.querySelector('.app') || document.body
  const styles = {
    bodyFont: parseFloat(getComputedStyle(app).fontSize),
    primaryBg: primary ? getComputedStyle(primary).backgroundColor : null,
    primaryToken,
    primaryH: primary ? primary.getBoundingClientRect().height : null,
    primaryLargeH: primaryLarge ? primaryLarge.getBoundingClientRect().height : null,
    tabbarH: tabbar ? tabbar.getBoundingClientRect().height : null,
    contentMax: content ? getComputedStyle(content).maxWidth : null,
    optH: opt ? opt.getBoundingClientRect().height : null,
    /**
     * 触控高度按两位小数取整：`getBoundingClientRect()` 带浮点噪声，
     * 实测出现过 43.99993896484375（视觉上就是 44px），直接比 `< 44` 会假失败。
     * 阈值本身不变。
     */
    minTap: tapHeights.length ? Math.round(Math.min(...tapHeights) * 100) / 100 : null,
    truncated,
  }

  return {
    scrollWidth: doc.scrollWidth,
    viewportWidth: window.innerWidth,
    overflowCount: overflowEls.length,
    overflowEls: overflowEls.slice(0, 6),
    clipped,
    scrollerChecks,
    styles,
  }
}
