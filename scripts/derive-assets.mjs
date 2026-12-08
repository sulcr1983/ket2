/**
 * 从 assets/generated 的原图派生指定尺寸的小图（原图不动）
 *
 * 用途：页面按显示尺寸引用小图，避免 1024px 原图缩到 44px（缩比 23x）。
 * 方式：浏览器 canvas 缩放 + 导出 WebP，保证视觉质量。
 *
 * 用法：node scripts/derive-assets.mjs
 */
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const require = createRequire(process.cwd() + '/tests/package.json')
const { chromium } = require('playwright-core')

/**
 * 需要派生的小图：[源图, 显示尺寸]
 * 只派生页面真正用到的，不做全量转换。
 */
const TARGETS = [
  ['logo', 48],           // 品牌栏 44px / 我的页 48px
  ['lumi-idle', 64],      // 宠物 64px
  ['lumi-win', 120],      // 奖励页 120px
  ['flashcards', 52],     // 首页主卡 52px
  ['pack', 64],           // 商店卡片 / 词库入口 64px
  ['pack', 96],           // 内容包详情 96px
  ['emptyshelf', 96],     // 空态 / 启动引导 96px
  ['vocab', 64],          // 词汇表入口 64px
  ['wrongbook', 64],      // 错题本入口 64px
  ['exam', 44],           // 锁定模块 44px
  ['reading', 44],        // 锁定模块 44px
  ['speaking', 44],       // 锁定模块 44px
]

const DPR = [1, 2]

const b = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1228/chrome-win64/chrome.exe',
  headless: true,
})
const page = await b.newPage()

let made = 0
let skipped = 0

for (const [name, size] of TARGETS) {
  for (const dpr of DPR) {
    const srcPath = `assets/generated/${name}@2x.webp`
    if (!existsSync(srcPath)) {
      // 源图缺失时回退到 @1x
      const alt = `assets/generated/${name}@1x.webp`
      if (!existsSync(alt)) {
        console.log(`  ⚠️  源图缺失，跳过 ${name}`)
        continue
      }
    }
    const src = existsSync(srcPath) ? srcPath : `assets/generated/${name}@1x.webp`
    const srcB64 = readFileSync(src).toString('base64')
    const target = size * dpr
    const out = `assets/generated/${name}-${size}@${dpr}x.webp`

    const dataUrl = await page.evaluate(
      async ({ b64, target }) => {
        const img = new Image()
        img.src = 'data:image/webp;base64,' + b64
        await img.decode()
        const canvas = document.createElement('canvas')
        canvas.width = target
        canvas.height = target
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, 0, 0, target, target)
        return canvas.toDataURL('image/webp', 0.92)
      },
      { b64: srcB64, target },
    )

    const buf = Buffer.from(dataUrl.split(',')[1], 'base64')
    writeFileSync(out, buf)
    console.log(`  ✅ ${out}  (${target}px, ${(buf.length / 1024).toFixed(1)}KB)`)
    made++
  }
}

await b.close()
console.log('')
console.log(`生成 ${made} 个文件，跳过 ${skipped} 个。原图未改动。`)
