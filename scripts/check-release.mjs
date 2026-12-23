#!/usr/bin/env node
/**
 * RECURRING: Pages 部署前发布门禁（D-259）
 *
 * 强制每次部署都写更新记录：读取线上 `/content/changelog.json` 顶部版本，
 * 要求本地 `package.json` 版本严格高于线上版本，且 `src/shell/changelog.ts`
 * 顶部已经有该版本的完整更新记录（标题 + 至少一条内容 + 合法日期）。
 *
 * 线上不可达时 fail-closed（退出码 1），避免跳过门禁直接部署旧版本。
 *
 * 用法：
 *   node scripts/check-release.mjs                       # 默认 https://ket2.pages.dev
 *   node scripts/check-release.mjs --base https://xxx    # 指定基准（验证用）
 * 退出码：0 通过；1 拦截（打印原因与修复提示）。
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadChangelogEntries } from './lib/changelog-source.mjs'
import { validateRelease } from './lib/release-gate.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const baseArg = args.indexOf('--base')
const BASE = (
  baseArg >= 0 ? args[baseArg + 1] : process.env.PROD_BASE || 'https://ket2.pages.dev'
).replace(/\/$/, '')

async function fetchRemoteLatest() {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(`${BASE}/content/changelog.json`, {
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const list = await res.json()
    const top = Array.isArray(list) && list[0] ? list[0] : null
    if (!top || typeof top.version !== 'string') throw new Error('更新记录格式不对')
    return { version: top.version, date: String(top.date ?? '') }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  } finally {
    clearTimeout(timer)
  }
}

const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))

let entries = []
try {
  entries = loadChangelogEntries(root)
} catch (error) {
  console.error(`[check-release] 读取 APP_CHANGELOG 失败：${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}

const remote = await fetchRemoteLatest()
if (remote.error) {
  console.error(
    `[check-release] 无法确认线上版本（${BASE}/content/changelog.json）：${remote.error}\n` +
      '发布门禁 fail-closed：请联网后重试，不得绕过门禁直接部署。',
  )
  process.exit(1)
}

const { ok, errors } = validateRelease({
  localVersion: String(pkg.version ?? ''),
  entries,
  remoteVersion: remote.version,
  remoteDate: remote.date,
})

if (!ok) {
  console.error('发布门禁未通过：')
  for (const message of errors) console.error(`  ✗ ${message}`)
  console.error(
    `\n每次部署前必须：\n  1) 把 package.json 版本升级到高于线上 v${remote.version}；\n` +
      '  2) 在 src/shell/changelog.ts 的 APP_CHANGELOG 顶部追加同版本条目（title + 至少一条 items + date）；\n' +
      '  3) 运行 npm run build 重新生成 public/content/changelog.json。',
  )
  process.exit(1)
}

console.log(
  `发布门禁通过：本地 v${pkg.version} 高于线上 v${remote.version}；` +
    `更新记录「${entries[0].title}」（${entries[0].items.length} 条，${entries[0].date}）`,
)
