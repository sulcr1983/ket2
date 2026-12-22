// D-242：只预存「核心高频词」的音频，绕开 Cloudflare Pages Free 单部署 20,000 文件上限。
//
// 核心口径（可复现）：词池条目满足任一即为核心——
//   有 collins 星级（柯林斯常用标注）∪ 有 frq（COCA 词频）∪ cefr ∈ {A1,A2,B1}（基础级）。
// 词音 w/ 与例句音 e2/ 只保留核心词；课文 passage/、口语 s/、e/ 全留（内容包功能必需）。
// 同步更新 dist/content/media-index.json：裁掉非核心词的 wordAudio/exampleAudio，避免线上 404。
//
// 用法：
//   node scripts/prune-audio-core.mjs            # dry-run，只统计不删
//   node scripts/prune-audio-core.mjs --apply    # 实际裁剪 dist
import fs from 'node:fs'
import path from 'node:path'
import { isCoreAudioEntry } from './lib/audio-core-policy.mjs'

const root = process.cwd()
const apply = process.argv.includes('--apply')
const poolVer = '2026.12.22.6'

const pool = JSON.parse(fs.readFileSync(path.join(root, 'content/pool', `${poolVer}.json`), 'utf8'))
const core = new Set()
let nCollins = 0
let nFrq = 0
let nCefr = 0
for (const e of pool.entries) {
  // 核心口径见 lib/audio-core-policy.mjs（CEFR A1–B2），已单测覆盖
  const he = isCoreAudioEntry(e)
  if (he) nCefr++
  if (he) core.add(e.slug)
}

const audioDir = path.join(root, 'dist/content/audio')
const listDir = (d) => {
  try {
    return fs.readdirSync(d)
  } catch {
    return []
  }
}
const slugOf = (f) => f.replace(/\.mp3$/, '').replace(/_\d+$/, '')

const wFiles = listDir(path.join(audioDir, 'w'))
const e2Files = listDir(path.join(audioDir, 'e2'))
const keep = (files) => files.filter((f) => core.has(slugOf(f)))
const drop = (files) => files.filter((f) => !core.has(slugOf(f)))

const wDrop = drop(wFiles)
const e2Drop = drop(e2Files)
const otherKept =
  listDir(path.join(audioDir, 'passage')).length +
  listDir(path.join(audioDir, 's')).length +
  listDir(path.join(audioDir, 'e')).length

const stat = {
  apply,
  coreSize: core.size,
  nCollins,
  nFrq,
  nCefr,
  w: { total: wFiles.length, keep: wFiles.length - wDrop.length, drop: wDrop.length },
  e2: { total: e2Files.length, keep: e2Files.length - e2Drop.length, drop: e2Drop.length },
  otherAudioKept: otherKept,
}

if (!apply) {
  console.log(JSON.stringify(stat, null, 2))
  process.exit(0)
}

for (const f of wDrop) fs.rmSync(path.join(audioDir, 'w', f))
for (const f of e2Drop) fs.rmSync(path.join(audioDir, 'e2', f))

// 更新 media-index：裁掉非核心词的音频 URL（图片与核心词音频保留）
const miPath = path.join(root, 'dist/content/media-index.json')
if (fs.existsSync(miPath)) {
  const mi = JSON.parse(fs.readFileSync(miPath, 'utf8'))
  const entries = mi.entries || {}
  let pruned = 0
  for (const [slug, m] of Object.entries(entries)) {
    if (core.has(slug)) continue
    if (m.wordAudio) {
      delete m.wordAudio
      pruned++
    }
    if (m.exampleAudio) {
      delete m.exampleAudio
      pruned++
    }
    if (Object.keys(m).length === 0) delete entries[slug]
  }
  fs.writeFileSync(miPath, JSON.stringify(mi))
  stat.mediaIndexPrunedRefs = pruned
}

console.log(JSON.stringify(stat, null, 2))
