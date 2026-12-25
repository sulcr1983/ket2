/**
 * RECURRING: build the global media index used by the word media service.
 * Paths are deployment URLs; media files stay out of Git.
 *
 * Usage:
 *   node content/scripts/build-media-index.mjs [--pool=...]
 *     [--audio=content/source/audio] [--images=public/content/images/w]
 *     [--out=public/content/media-index.json]
 *     [--report=content/reports/media-index-2026.12.7.json]
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
const audioBase = (arg('audio-base', process.env.VITE_AUDIO_BASE || '/content/audio')).replace(/\/$/, '')
const imageBase = (arg('image-base', '')).replace(/\/+$/, '')
const waImagesPath = arg('wa-images', '')
let waImages = {}
if (waImagesPath && existsSync(resolve(root, waImagesPath))) {
  const parsed = readJson(waImagesPath)
  waImages = parsed.entries || {}
}

const pool = readJson(arg('pool', 'content/pool/2026.12.5.1.json'))
const audioDir = resolve(root, arg('audio', existsSync(resolve(root, 'public/content/audio')) ? 'public/content/audio' : 'content/source/audio'))
const imagesDir = resolve(root, arg('images', 'public/content/images/w'))
const outPath = arg('out', 'public/content/media-index.json')
const reportPath = arg('report', 'content/reports/media-index-2026.12.7.json')

const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'webp', 'svg']
const hasFile = (...parts) => existsSync(join(...parts))

function imageFor(slug) {
  // D-280：word-atlas 优先覆盖（外链 R2），其次本地 images/w
  const wa = waImages[slug]
  if (wa?.image) return wa.image
  for (const ext of IMAGE_EXT) {
    if (hasFile(imagesDir, `${slug}.${ext}`)) return `/content/images/w/${slug}.${ext}`
  }
  return undefined
}

function exampleFor(slug) {
  const candidates = [
    ['w', `${slug}_0.mp3`],
    ['e2', `${slug}_0.mp3`],
    ['e', `${slug}.mp3`],
  ]
  for (const [dir, file] of candidates) {
    if (hasFile(audioDir, dir, file)) return `${audioBase}/${dir}/${file}`
  }
  return undefined
}

/**
 * 例句音频是否可信（D-162）
 *
 * `e2/<slug>_0.mp3` 由 `content/scripts/gen-example-audio.py` 按**当前** `kidEx` 文本重录
 * （edge-tts · en-GB-SoniaNeural · rate -10%）。因此只要该词条有例句文本且音频文件存在，
 * 音频与显示文本就是同一句，可以输出。
 *
 * 历史：D-161 曾因「音频按 V1 模板句录制、文本已改」而整体过滤；D-162 重录后该过滤撤销。
 */
function exampleAudioTrusted(entry) {
  return Boolean(String(entry?.kidEx?.en ?? '').trim())
}

const entries = {}
let withImage = 0
let withWordAudio = 0
let withExample = 0
let skippedStaleExample = 0
for (const entry of pool.entries) {
  const slug = entry.slug
  if (!slug) continue
  const image = imageFor(slug)
  const wordAudio = hasFile(audioDir, 'w', `${slug}.mp3`)
    ? `${audioBase}/w/${slug}.mp3`
    : undefined
  const foundExample = exampleFor(slug)
  const exampleAudio = foundExample && exampleAudioTrusted(entry) ? foundExample : undefined
  if (foundExample && !exampleAudio) skippedStaleExample += 1
  if (!image && !wordAudio && !exampleAudio) continue
  entries[slug] = { image, wordAudio, exampleAudio }
  if (image) withImage += 1
  if (wordAudio) withWordAudio += 1
  if (exampleAudio) withExample += 1
}

const index = {
  schemaVersion: 1,
  poolVer: pool.ver,
  generatedAt: new Date().toISOString(),
  entries,
}
mkdirSync(dirname(resolve(root, outPath)), { recursive: true })
writeFileSync(resolve(root, outPath), JSON.stringify(index) + '\n')
const report = {
  generatedAt: index.generatedAt,
  poolVer: pool.ver,
  words: Object.keys(entries).length,
  withImage,
  withWordAudio,
  withExample,
  path: `/${outPath.replace(/^public\//, '')}`,
}
mkdirSync(dirname(resolve(root, reportPath)), { recursive: true })
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
