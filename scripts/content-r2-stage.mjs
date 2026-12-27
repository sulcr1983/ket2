/**
 * Phase 2：本地整理待发布内容（无网络、不读写 R2、不改写任何受保护文件）。
 *
 * 用法（在仓库根目录运行）：
 *   node scripts/content-r2-stage.mjs                 # 校验并生成 delivery/r2-content/
 *   node scripts/content-r2-stage.mjs --check         # 只校验，不写文件
 *   node scripts/content-r2-stage.mjs --out=delivery/r2-content
 *
 * 产物：
 *   delivery/r2-content/manifest.json                # 待上传对象清单（key / 源文件 / sha256 / 大小 / 缓存策略）
 *   delivery/r2-content/pool/<ver>.json.gz           # 派生：gzip(level 9)，与 scripts/prepare-pool-gz.mjs 同规则
 *   delivery/r2-content/pool/<ver>.manifest.json     # 派生：源 manifest + encoding:"gzip" + gzipBytes
 *
 * 其余对象不复制：manifest 记录仓库内源文件路径，上传器上传前会重新读取并核对 sha256/大小。
 */
import fs from 'node:fs'
import path from 'node:path'
import { buildContentPlan } from './lib/content-plan.mjs'

const root = process.cwd()
const args = process.argv.slice(2)
const flag = (name) => args.includes(`--${name}`)
const arg = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : undefined
}
const die = (message) => {
  console.error(`[content-r2-stage] ${message}`)
  process.exit(1)
}

const allowedFlags = new Set(['--check'])
const allowedValueArgs = new Set(['--out'])
for (const a of args) {
  if (a.startsWith('--')) {
    const eq = a.indexOf('=')
    const name = eq >= 0 ? a.slice(0, eq) : a
    if (allowedFlags.has(name) && eq >= 0) die(`参数 ${name} 不接受值: ${a}`)
    if (allowedValueArgs.has(name)) {
      if (eq < 0) die(`参数 ${name} 需要写成 ${name}=<值>`)
    } else if (!allowedFlags.has(name)) {
      die(`未知参数: ${a}`)
    }
  } else {
    die(`未知参数: ${a}`)
  }
}
if (flag('check') && arg('out') !== undefined) die('--check 与 --out 不能同时使用')

const outArg = arg('out') ?? 'delivery/r2-content'
const outRelPosix = String(outArg).replace(/\\/g, '/')
if (path.isAbsolute(outArg) || outRelPosix.startsWith('/') || outRelPosix.split('/').includes('..')) {
  die(`--out 必须是仓库内相对路径且不能包含 ..: ${outArg}`)
}
const outAbs = path.resolve(root, outRelPosix)
const outRel = path.relative(root, outAbs).split(path.sep).join('/')
if (outRel !== 'delivery' && !outRel.startsWith('delivery/')) {
  die(`--out 必须在仓库 delivery/ 目录下（当前解析为 ${outRel || '<repo root>'}）`)
}

const { plan, derivedFiles, errors, summary } = buildContentPlan({ root, outDir: outRel })

if (errors.length > 0) {
  console.error(`[content-r2-stage] 校验失败（${errors.length} 项），未写入任何文件：`)
  for (const line of errors.slice(0, 80)) console.error(`  - ${line}`)
  if (errors.length > 80) console.error(`  ... 其余 ${errors.length - 80} 项省略`)
  process.exit(1)
}

if (flag('check')) {
  console.log(JSON.stringify({ mode: 'check', root, outDir: outRel, summary }, null, 2))
  console.log('[content-r2-stage] 校验通过（--check：未写入文件）')
  process.exit(0)
}

fs.mkdirSync(path.join(outAbs, 'pool'), { recursive: true })

// 提示：outDir/pool 下可能存在上一次 staging 残留的旧文件（不删除，仅提示）
const expectedDerived = new Set(derivedFiles.map((f) => path.resolve(f.absPath)))
try {
  for (const name of fs.readdirSync(path.join(outAbs, 'pool'))) {
    const abs = path.join(outAbs, 'pool', name)
    if (!expectedDerived.has(path.resolve(abs))) {
      console.warn(`[content-r2-stage] 注意：${outRel}/pool/${name} 不在本次派生清单中（保留未删除）`)
    }
  }
} catch {
  // pool 目录首次创建可忽略
}

for (const file of derivedFiles) {
  fs.mkdirSync(path.dirname(file.absPath), { recursive: true })
  fs.writeFileSync(file.absPath, file.bytes)
}

const manifestAbs = path.join(outAbs, 'manifest.json')
fs.writeFileSync(manifestAbs, `${JSON.stringify(plan, null, 2)}\n`)

console.log(JSON.stringify({ mode: 'stage', root, outDir: outRel, manifest: path.relative(root, manifestAbs).split(path.sep).join('/'), derivedFiles: derivedFiles.length, summary }, null, 2))
