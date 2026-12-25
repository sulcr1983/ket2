/**
 * RECURRING: 校验已发布的口语包（与 build-speaking-pack.mjs 同口径，独立复核）。
 *
 * Usage:
 *   node content/scripts/check-speaking-pack.mjs --dir=public/content/packs/ket-speaking-2026/2026.12.15.1
 *     [--audio-root=public/content/audio] [--report=content/reports/speaking-pack-check-<version>.json]
 *
 * 检查项：清单与包字节一致（sha256 / rawBytes）、包结构与轮次编号、场景覆盖 108 条源题、
 * Part 2 图片在包内、音频文件在音频根下齐全（缺失只告警，按无音频降级）。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

const dir = resolve(root, arg('dir', 'public/content/packs/ket-speaking-2026/2026.12.15.1'))
const audioRoot = resolve(root, arg('audio-root', 'public/content/audio'))
const reportPath = resolve(root, arg('report', 'content/reports/speaking-pack-check.json'))

const errors = []
const warnings = []
const checks = []
const check = (name, ok, detail = '') => {
  checks.push({ name, ok, detail })
  if (!ok) errors.push(`${name}${detail ? `: ${detail}` : ''}`)
}

const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
const bytes = readFileSync(join(dir, manifest.path))
const pack = JSON.parse(bytes.toString('utf8'))

check('清单 sha256 与包字节一致', createHash('sha256').update(bytes).digest('hex') === manifest.sha256)
check('清单 rawBytes 与包字节一致', bytes.byteLength === manifest.rawBytes)
check('包 id / 版本与清单一致', pack.packageId === manifest.packId && pack.version === manifest.version, `${pack.packageId}@${pack.version}`)
check('包声明 speaking 模块', Array.isArray(pack.modules) && pack.modules.includes('speaking'))
check('场景数与清单 count 一致', pack.scenes.length === manifest.count, `${pack.scenes.length} / ${manifest.count}`)

const sceneIds = new Set()
const itemIds = new Set()
let turns = 0
let missingAudio = 0
let missingSampleAudio = 0
let images = 0

for (const scene of pack.scenes) {
  if (sceneIds.has(scene.sceneId)) check(`场景 id 不重复（${scene.sceneId}）`, false)
  sceneIds.add(scene.sceneId)
  if (scene.mode === 'part2') {
    images += 1
    if (!existsSync(join(dir, scene.img))) check(`Part 2 场景图在包内（${scene.sceneId}）`, false, scene.img)
  } else if (scene.img !== '') {
    check(`Part 1 场景不带图（${scene.sceneId}）`, false, scene.img)
  }
  scene.turns.forEach((turn, index) => {
    turns += 1
    itemIds.add(turn.itemId)
    if (turn.turnId !== `${scene.sceneId}-t${index + 1}`) {
      check(`轮次编号连续（${scene.sceneId}）`, false, turn.turnId)
    }
    if (turn.audio && !existsSync(join(audioRoot, turn.audio))) {
      missingAudio += 1
      warnings.push(`${turn.turnId}: 音频缺失 ${turn.audio}（按无音频降级）`)
    }
    if (turn.sampleAudio && !existsSync(join(audioRoot, turn.sampleAudio))) {
      missingSampleAudio += 1
      warnings.push(`${turn.turnId}: 示范音频缺失 ${turn.sampleAudio}（按无音频降级）`)
    }
  })
}

const ketLike = /ket-speaking/.test(pack.packageId)
if (ketLike) {
  check('场景覆盖 108 条源题（KET）', itemIds.size === 108, `${itemIds.size}`)
  check('轮次共 120（KET：96 Part 1 + 12×2 Part 2）', turns === 120, `${turns}`)
  check('Part 2 场景 12 个（KET）', images === 12, `${images}`)
} else {
  check('至少一个场景', pack.scenes.length >= 1, `${pack.scenes.length}`)
  check('至少一个轮次', turns >= 1, `${turns}`)
}
check('音频齐全（缺失只降级告警）', missingAudio === 0 && missingSampleAudio === 0, `缺 ${missingAudio} / ${missingSampleAudio}`)

const report = {
  generatedAt: new Date().toISOString(),
  dir: relative(root, dir).replace(/\\/g, '/'),
  counts: { scenes: pack.scenes.length, turns, items: itemIds.size, images },
  checks: checks.length,
  passed: checks.filter((item) => item.ok).length,
  warnings,
  errors,
}
mkdirSync(dirname(reportPath), { recursive: true })
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`)

console.log(JSON.stringify({ dir: report.dir, scenes: pack.scenes.length, turns, checks: checks.length, warnings: warnings.length, report: relative(root, reportPath).replace(/\\/g, '/') }, null, 2))
if (errors.length) {
  for (const message of errors) console.error(`FAIL ${message}`)
  process.exit(1)
}
