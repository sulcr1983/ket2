#!/usr/bin/env node
/**
 * 生产 vs 原型并排对比（delivery/ui-gap-20261210）
 *
 * 复用现有原型截图 `delivery/ai-20261207/shots/phone-*.png`（2026-12-08 生成，原型文件未再变），
 * 与 `tests/results/ui-gap-20261210/screenshots/412/*.png` 逐页并排，生成一张可直接查看的长图。
 *
 * 用法：node scripts/ui-gap-compare.mjs
 * 输出：tests/results/ui-gap-20261210/compare.html 与 compare-412.png
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { findChrome, loadChromium, root } from './lib/page-audit.mjs'

const OUT = resolve(root, 'tests', 'results', 'ui-gap-20261210')
const PROD = 'screenshots/412'
const PROTOTYPE = '../../../delivery/ai-20261207/shots'

/** 生产页面 id ↔ 原型 data-screen 名 */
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
  ['stats', 'stats'],
  ['me', 'me'],
  ['vocab', 'vocab'],
  ['wrongbook', 'wrong'],
  ['word-settings', 'word-settings'],
  ['xunfei', 'xunfei'],
]

const rows = PAIRS.map(
  ([prod, proto], i) => `
  <section class="row">
    <div class="label">${i + 1}. ${prod}</div>
    <div class="pair">
      <figure>
        <figcaption>生产 412×915</figcaption>
        <img src="${PROD}/${prod}.png" alt="${prod} 生产" />
      </figure>
      <figure>
        <figcaption>原型 phone</figcaption>
        <img src="${PROTOTYPE}/phone-${proto}.png" alt="${proto} 原型" />
      </figure>
    </div>
  </section>`,
).join('\n')

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>生产 vs 原型（412）</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; padding: 24px; background: #f3f6f4; font: 14px/1.5 system-ui, sans-serif; color: #14251f; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .meta { margin: 0 0 20px; color: #5b6f66; }
  .row { margin: 0 0 28px; }
  .label { font-weight: 700; margin: 0 0 8px; }
  .pair { display: flex; gap: 20px; align-items: flex-start; }
  figure { margin: 0; background: #fff; border: 1px solid #d8e2dc; border-radius: 12px; overflow: hidden; }
  figcaption { padding: 8px 12px; font-size: 12px; color: #5b6f66; border-bottom: 1px solid #e6ece8; }
  img { display: block; width: 412px; height: auto; }
</style>
</head>
<body>
  <h1>生产 vs 原型（412）</h1>
  <p class="meta">左：0.1.5 生产页面（真实夹具）；右：delivery/ai-20261207 原型 phone 档。差异以并排图为准。</p>
  ${rows}
</body>
</html>
`

mkdirSync(OUT, { recursive: true })
const htmlFile = resolve(OUT, 'compare.html')
writeFileSync(htmlFile, html)

const chromium = loadChromium()
const executablePath = findChrome()
if (!chromium || !executablePath) {
  console.log('[skip] 缺少 playwright-core 或 Chromium，已生成 HTML，未生成截图')
  process.exit(0)
}

const browser = await chromium.launch({ executablePath, headless: true })
const page = await browser.newPage({ viewport: { width: 900, height: 1000 } })
await page.goto(`file:///${htmlFile.replace(/\\/g, '/')}`, { waitUntil: 'load' })
await page.waitForTimeout(800)
await page.screenshot({ path: resolve(OUT, 'compare-412.png'), fullPage: true })
await browser.close()

console.log(`[compare] HTML ${htmlFile}`)
console.log(`[compare] 长图 ${resolve(OUT, 'compare-412.png')}`)
