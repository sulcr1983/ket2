/**
 * 前端「立体感 / 层次」只读诊断（2026-12-17）。
 * 打开生产页面，统计实际生效的阴影 / 渐变 / 内高光与平涂卡片数量，输出 JSON。
 * 不改任何源码；截图与结果写在本目录。
 */
import { createRequire } from 'node:module'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')

const OUT = dirname(fileURLToPath(import.meta.url))
const BASE = 'https://ket2.pages.dev'
const PAGES = ['/', '/words', '/packs', '/stats', '/me']

const scratch = mkdtempSync(join(tmpdir(), 'ket2-depth-audit-'))
const context = await chromium.launchPersistentContext(join(scratch, 'profile'), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  viewport: { width: 1024, height: 768 },
  args: ['--no-first-run', '--no-default-browser-check'],
})
const page = context.pages()[0] ?? (await context.newPage())

const result = {}
for (const vp of [1024, 412]) {
  await page.setViewportSize({ width: vp, height: vp === 1024 ? 768 : 915 })
  result[vp] = {}
  for (const path of PAGES) {
    await page.goto(`${BASE}/#${path === '/' ? '/' : path}`, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {})
    await page.waitForTimeout(1800)
    const data = await page.evaluate(() => {
      const out = { cards: [], symbols: {} }
      const describe = (el) => {
        const cs = getComputedStyle(el)
        return {
          cls: el.className?.toString().slice(0, 80),
          bg: cs.backgroundColor,
          bgImg: cs.backgroundImage === 'none' ? 'none' : cs.backgroundImage.slice(0, 90),
          shadow: cs.boxShadow === 'none' ? 'none' : cs.boxShadow.slice(0, 120),
          border: `${cs.borderTopWidth} ${cs.borderTopColor}`,
          radius: cs.borderRadius,
        }
      }
      for (const el of document.querySelectorAll('.card')) {
        const r = el.getBoundingClientRect()
        if (r.width > 40 && r.height > 30) out.cards.push({ ...describe(el), w: Math.round(r.width), h: Math.round(r.height) })
      }
      const one = (sel) => {
        const el = document.querySelector(sel)
        return el ? describe(el) : null
      }
      out.symbols = {
        card: one('.card'),
        tint: one('.card--tint, .card--sky, .card--violet, .card--amber, .card--coral'),
        tileicon: one('.tileicon'),
        listItem: one('.list__item'),
        hero: one('.hero'),
        sectionSwitch: one('.section-switch__item'),
        btnPrimary: one('.btn--primary'),
        segmented: one('.segmented button, .segmented'),
        chip: one('.chip'),
      }
      const counts = { card: 0, cardNoShadow: 0, cardTint: 0, cardTintNoShadow: 0, gradientTiles: 0, tiles: 0 }
      for (const el of document.querySelectorAll('.card')) {
        const cs = getComputedStyle(el)
        counts.card += 1
        const isTint = /card--(tint|sky|violet|amber|coral)/.test(el.className)
        if (isTint) counts.cardTint += 1
        if (cs.boxShadow === 'none') {
          counts.cardNoShadow += 1
          if (isTint) counts.cardTintNoShadow += 1
        }
      }
      for (const el of document.querySelectorAll('.tileicon')) {
        counts.tiles += 1
        if (getComputedStyle(el).backgroundImage !== 'none') counts.gradientTiles += 1
      }
      out.counts = counts
      return out
    })
    result[vp][path] = data
    if (path === '/packs') {
      await page.screenshot({ path: join(OUT, `stores-${vp}.png`) }).catch(() => {})
    }
  }
}

writeFileSync(join(OUT, 'audit.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2).slice(0, 6000))
await context.close()
