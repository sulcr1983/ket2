/**
 * T-138 专项浏览器验证（D-170）
 *
 * 验证三个无法只靠单测覆盖的用户可见状态：
 *   1. 首次进入词库商店：推荐提示与 3 个「推荐」chip
 *   2. 「我的」备份提醒：未导出警告 → 导出后显示「今天已导出」
 *   3. 复习识别变体：reps=1 时首个词为 zh2en（中文 → 英文），而非永远 en2zh
 *
 * 前置：dev server 运行在 http://localhost:5173。
 * 用法：node scripts/verify-t138-browser.mjs
 */
import { createRequire } from 'node:module'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PACK, seed } from './lib/fixture-seed.mjs'

const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const BASE = process.env.PAGE_BASE || 'http://localhost:5173'
const scratch = mkdtempSync(join(tmpdir(), 'ket2-t138-'))
const context = await chromium.launchPersistentContext(join(scratch, 'profile'), {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  viewport: { width: 412, height: 915 },
  acceptDownloads: true,
  args: ['--no-first-run', '--no-default-browser-check'],
})
const page = context.pages()[0] ?? await context.newPage()
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(String(e)))

const checks = []
const add = (name, pass, detail) => checks.push({ name, pass: Boolean(pass), detail })
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ')

async function open(route) {
  await page.goto(`${BASE}/#${route}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForTimeout(1500)
  return body()
}

try {
  // 1. 首启商店推荐
  let text = await open('/packs')
  const recommended = await page.locator('.chip', { hasText: '推荐' }).count()
  add('首启显示推荐提示', text.includes('第一次使用？'), text.slice(0, 400))
  add('推荐 chip 至少 3 个', recommended >= 3, { recommended })
  add('推荐包含「KET 官方词库」', text.includes('KET 官方词库'), null)

  // 2. 备份提醒
  text = await open('/me')
  add(
    '未导出时显示备份警告',
    text.includes('还没有本机备份') || text.includes('还没有导出过备份'),
    text.slice(0, 400),
  )
  const downloadPromise = page.waitForEvent('download', { timeout: 15_000 }).catch(() => null)
  await page.locator('button', { hasText: '导出备份文件' }).click()
  const download = await downloadPromise
  await page.waitForTimeout(800)
  text = await body()
  add('导出后显示「今天已导出备份」', text.includes('今天已导出备份'), text.slice(0, 400))
  add('导出确实触发了下载', Boolean(download), download?.suggestedFilename() ?? null)

  // 3. 装包 + 复习变体
  const summary = await seed(page)
  await page.waitForTimeout(500)
  text = await open('/packs')
  add('装包后推荐提示消失', !text.includes('第一次使用？'), null)

  await page.evaluate(async () => {
    const idb = await import('/src/platform/idb.ts')
    const db = await idb.openDatabase()
    const cards = await idb.getAll(db, 'cards')
    await Promise.all(
      cards.map((card) =>
        idb.put(db, 'cards', {
          ...card,
          due: new Date(Date.now() - 3_600_000).toISOString(),
          reps: 1,
        }),
      ),
    )
    db.close()
  })

  text = await open(`/learn/${PACK.packId}/quiz?kind=review`)
  const variantLabel = await page.locator('.card--stem .chip').first().innerText().catch(() => '')
  const zhStem = await page.locator('.stem__zh').count()
  add(
    '复习首个词为中文 → 英文',
    variantLabel.includes('中文 → 英文') && zhStem > 0,
    { variantLabel, zhStem, text: text.slice(0, 300) },
  )
  add('复习页无运行时错误', errors.length === 0, errors.slice(0, 5))
  writeFileSync(
    'tests/results/t138-browser-verify.json',
    JSON.stringify(
      { generatedAt: new Date().toISOString(), base: BASE, scratch, summary, checks, errors },
      null,
      2,
    ),
  )
  console.log(JSON.stringify({ checks, errors }, null, 2))
} finally {
  await context.close()
}

const failed = checks.filter((c) => !c.pass)
if (failed.length) {
  console.error(`T-138 浏览器验证失败 ${failed.length} 项`)
  process.exitCode = 1
} else {
  console.log('T-138 浏览器验证通过')
}
