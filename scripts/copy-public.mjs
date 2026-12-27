/**
 * D-322：构建期把 public/ 复制到 dist/（vite build 已设 copyPublicDir: false）。
 *
 * 为什么不直接用 Vite 默认的整目录复制：
 * - public/content/audio 606MB / 33,484 文件：D-257 后音频在 R2，它只是上传源，不进 Pages。
 *   Vite 默认会整个复制进 dist，随后 prune-audio-core 再删掉——白复制白删除，
 *   是 vite:prepare-out-dir 104s（占 build 93%）的主因。
 * - public/content/pool 222MB / 11 个历史版本：只有被引用的版本会以 .json.gz 进 dist，
 *   交给 prepare-pool-gz 从 public 源直接按引用压缩输出。
 *
 * 其余 public 文件（content/packs、images、quiz、assets、icons、_headers、404.html…）照常复制。
 * 用法：`npm run build` 里在 `vite build` 之后执行。
 */
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { relative, resolve, sep } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const src = resolve(root, 'public')
const dest = resolve(root, 'dist')

/** 不复制进 dist 的 public 子目录（相对 public/） */
const EXCLUDE = ['content/audio', 'content/pool']

if (!existsSync(src)) {
  console.log('[copy-public] public 不存在，跳过')
  process.exit(0)
}

function excluded(file) {
  const rel = relative(src, file).split(sep).join('/')
  return EXCLUDE.some((prefix) => rel === prefix || rel.startsWith(prefix + '/'))
}

mkdirSync(dest, { recursive: true })
cpSync(src, dest, { recursive: true, filter: (file) => !excluded(file) })
console.log(`[copy-public] public → dist（跳过 ${EXCLUDE.join('、')}）`)
