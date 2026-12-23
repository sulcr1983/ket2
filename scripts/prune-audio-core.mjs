// D-257：音频改由 Cloudflare R2 提供后，构建产物 dist 不再打包任何音频文件
// （`public/content/audio/**` 只作上传源，不进 Pages，避免 20,000 文件上限）。
//
// 用法：
//   node scripts/prune-audio-core.mjs            # dry-run，只统计
//   node scripts/prune-audio-core.mjs --apply    # 实际删除 dist/content/audio
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const apply = process.argv.includes('--apply')
const audioDir = path.join(root, 'dist/content/audio')
const notFoundSrc = path.join(root, 'public/404.html')
const notFoundDest = path.join(root, 'dist/404.html')

function walk(dir) {
  let files = 0
  let bytes = 0
  let entries = []
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return { files: 0, bytes: 0 }
  }
  for (const e of entries) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      const s = walk(p)
      files += s.files
      bytes += s.bytes
    } else {
      files += 1
      try {
        bytes += fs.statSync(p).size
      } catch {
        // ignore
      }
    }
  }
  return { files, bytes }
}

const stat = { apply, audioDir, exists: fs.existsSync(audioDir), ...walk(audioDir) }
if (!apply) {
  console.log(JSON.stringify(stat, null, 2))
  process.exit(0)
}
if (stat.exists) fs.rmSync(audioDir, { recursive: true, force: true })
// Pages 需要 404.html 才能让缺失资源返回 404（D-257 回归修复）
if (fs.existsSync(notFoundSrc)) fs.copyFileSync(notFoundSrc, notFoundDest)
console.log(JSON.stringify({ ...stat, removed: stat.exists, copied404: fs.existsSync(notFoundDest) }, null, 2))
