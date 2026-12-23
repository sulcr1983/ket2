/**
 * RECURRING: 生成更新记录服务器分发数据（D-258）
 *
 * 把 src/shell/changelog.ts 的 APP_CHANGELOG 输出为 public/content/changelog.json（最新在前），
 * 旧客户端无需升级应用也能读到最新更新记录。真源仍是 changelog.ts，本文件为生成物，不手改。
 * 接入 package.json 的 build，在 vite build 之前执行。
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadChangelogEntries } from './lib/changelog-source.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outPath = resolve(root, 'public/content/changelog.json')

let shaped
try {
  shaped = loadChangelogEntries(root)
} catch (error) {
  console.error(`[build-changelog-json] ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}

// 按日期倒序（同日期保持声明顺序：数组本身从新到旧）
const sorted = [...shaped].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))

mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, `${JSON.stringify(sorted, null, 2)}\n`)
console.log(
  `[build-changelog-json] public/content/changelog.json · ${sorted.length} 条 · 最新 v${sorted[0].version}`,
)
