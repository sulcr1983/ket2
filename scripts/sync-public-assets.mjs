/**
 * 把 UI 插画从 `assets/generated` 同步到 `public/assets/generated`。
 *
 * 为什么需要：
 * 页面里大量用字符串路径（如 `/assets/generated/exam-44@2x.webp`），
 * Vite 只处理 `import` 进来的资源；字符串路径在 build 时不会被复制到 dist，
 * 导致线上 404。dev 能访问是因为 dev server 直接服务项目根目录，掩盖了这个问题。
 *
 * 用法：`npm run build` 前自动执行（见 package.json）。
 */
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const src = resolve(root, 'assets/generated')
const dest = resolve(root, 'public/assets/generated')

if (!existsSync(src)) {
  console.warn('[sync-public-assets] assets/generated 不存在，跳过')
  process.exit(0)
}

mkdirSync(dest, { recursive: true })
cpSync(src, dest, { recursive: true })
console.log('[sync-public-assets] 已同步 UI 插画到 public/assets/generated')
