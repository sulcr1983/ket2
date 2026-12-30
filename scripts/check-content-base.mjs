#!/usr/bin/env node
/**
 * 生产发布内容根检查：防止生产构建遗漏 VITE_CONTENT_BASE / VITE_AUDIO_BASE，
 * 导致静默回退到 Pages 站内 `/content`（那样“更新内容免部署前端”就失效了）。
 *
 * 读写只涉及这两个**公开**变量（不读取/不打印任何密钥）。
 * 来源：环境变量优先，其次 .env.local。
 *
 * 用法：
 *   node scripts/check-content-base.mjs             # 本地/CI 提示模式：缺失只告警，不失败（不影响本地开发与测试）
 *   node scripts/check-content-base.mjs --prod       # 生产门禁：两者必须是绝对 http(s)，否则失败
 *   （也可用环境变量 KET2_REQUIRE_PROD_CONTENT=1 等同 --prod）
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const args = process.argv.slice(2)
const prod = args.includes('--prod') || process.env.KET2_REQUIRE_PROD_CONTENT === '1'

function readDotEnvLocal() {
  const out = {}
  const f = path.join(root, '.env.local')
  if (!fs.existsSync(f)) return out
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#') || !t.includes('=')) continue
    const i = t.indexOf('=')
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^["']|["']$/g, '')
  }
  return out
}
const dot = readDotEnvLocal()
const pick = (name) => (process.env[name] ?? dot[name] ?? '').trim()
const isAbs = (v) => /^https?:\/\/[^\s/]+/i.test(v)

const checks = [
  { name: 'VITE_CONTENT_BASE', value: pick('VITE_CONTENT_BASE') },
  { name: 'VITE_AUDIO_BASE', value: pick('VITE_AUDIO_BASE') },
]
const problems = []
for (const c of checks) {
  if (!c.value) problems.push(`${c.name} 未配置（缺省会静默回退站内 /content，内容更新需重新部署前端）`)
  else if (!isAbs(c.value)) problems.push(`${c.name} 不是绝对 http(s) 地址：${c.value}`)
}

const result = {
  mode: prod ? 'prod' : 'local',
  ok: problems.length === 0,
  configured: checks.map((c) => ({ name: c.name, set: Boolean(c.value), absolute: c.value ? isAbs(c.value) : false })),
  problems,
}
console.log(JSON.stringify(result, null, 2))

if (prod && problems.length) {
  console.error('[check-content-base] 生产发布内容根检查失败：')
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}
if (!prod && problems.length) {
  console.warn('[check-content-base] 提示（本地模式不阻断）：')
  for (const p of problems) console.warn(`  - ${p}`)
}
console.log(prod ? '[check-content-base] 生产内容根检查通过。' : '[check-content-base] 本地检查完成（不阻断）。')
