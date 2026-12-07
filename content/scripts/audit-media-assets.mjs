/**
 * RECURRING: map V1 media assets (word audio, example audio, word images) to V3
 * pool entries and shipped packs; optionally copy matched images locally.
 *
 * Usage:
 *   node content/scripts/audit-media-assets.mjs [--pool=...]
 *     [--audio=content/source/audio] [--images=assets/legacy/img]
 *     [--packs=public/content/packs] [--copy-images=public/content/images]
 *     [--report=content/reports/media-assets-audit-2026.12.7.json]
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))

const pool = readJson(arg('pool', 'content/pool/2026.12.5.1.json'))
const audioDir = resolve(root, arg('audio', 'content/source/audio'))
const imageDirs = arg('images', 'assets/legacy/img')
  .split(',')
  .map((item) => resolve(root, item.trim()))
const packsRoot = resolve(root, arg('packs', 'public/content/packs'))
const copyImages = arg('copy-images') ? resolve(root, arg('copy-images')) : undefined
const reportPath = arg('report', 'content/reports/media-assets-audit-2026.12.7.json')

const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'webp', 'svg']
const byEid = new Map((pool.entries ?? []).map((entry) => [entry.eid, entry]))
const mapReportPath = arg('map-report', 'content/reports/word-media-map-2026.12.7.json')
const blacklistPath = resolve(root, 'content/source/image-blacklist.json')
const blacklist = existsSync(blacklistPath) ? readJson(blacklistPath) : { native: [] }
const legacyDir = resolve(root, 'assets/legacy/img')
const blacklistPath = resolve(root, 'content/source/image-blacklist.json')
const blacklist = existsSync(blacklistPath) ? readJson(blacklistPath) : { native: [] }
const nativeImageDir = resolve(root, 'assets/legacy/img')
const mediaMap = []

function countFiles(dir, recursive = false) {
  if (!existsSync(dir)) return 0
  let count = 0
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    if (item.isFile()) count += 1
    else if (recursive && item.isDirectory()) count += countFiles(join(dir, item.name), true)
  }
  return count
}

function countImages(dir) {
  if (!existsSync(dir)) return 0
  return readdirSync(dir).filter((file) => IMAGE_EXT.includes(file.split('.').pop()?.toLowerCase())).length
}

const legacy = resolve(root, 'assets/legacy')
const inventory = {
  audio: {
    w: countFiles(join(audioDir, 'w')),
    e: countFiles(join(audioDir, 'e')),
    e2: countFiles(join(audioDir, 'e2')),
    q: countFiles(join(audioDir, 'q')),
    s: countFiles(join(audioDir, 's')),
    passage: countFiles(join(audioDir, 'passage'), true),
  },
  images: {
    wordImagesByDir: Object.fromEntries(
      imageDirs.map((dir) => [dir.replace(root, '').replace(/\\/g, '/'), countImages(dir)]),
    ),
    speaking: countFiles(join(imageDirs[0], 'speaking')),
    writing: countFiles(join(imageDirs[0], 'writing')),
    art: countFiles(join(legacy, 'art')),
    pet: countFiles(join(legacy, 'pet'), true),
    brand: countFiles(join(legacy, 'brand'), true),
    icons: countFiles(join(legacy, 'icons'), true),
    fonts: countFiles(join(legacy, 'fonts'), true),
  },
}

function findImage(slug) {
  if (!slug) return undefined
  for (const dir of imageDirs) {
    if (dir === nativeImageDir && blacklist.native?.includes(slug)) continue
    for (const ext of IMAGE_EXT) {
      const path = join(dir, `${slug}.${ext}`)
      if (existsSync(path)) return { path, ext }
    }
  }
  return undefined
}

function exampleAudioPath(slug) {
  if (!existsSync(audioDir)) return undefined
  const candidates = [
    ['w', `${slug}_0.mp3`],
    ['e2', `${slug}_0.mp3`],
    ['e', `${slug}.mp3`],
  ]
  for (const [dir, file] of candidates) {
    if (existsSync(join(audioDir, dir, file))) return `/content/audio/${dir}/${file}`
  }
  return undefined
}

function hasExampleAudio(slug) {
  return Boolean(exampleAudioPath(slug))
}

const totals = { entries: pool.entries.length, wordAudio: 0, exampleAudio: 0, image: 0 }
const missingSamples = { wordAudio: [], exampleAudio: [], image: [] }
const copiedImages = []

for (const entry of pool.entries ?? []) {
  const slug = entry.slug
  if (!slug) continue
  const wordAudio = existsSync(join(audioDir, 'w', `${slug}.mp3`))
  const exampleAudio = exampleAudioPath(slug)
  const image = findImage(slug)
  if (wordAudio || exampleAudio || image) {
    mediaMap.push({
      eid: entry.eid,
      slug,
      w: entry.w,
      wordAudio: wordAudio ? `/content/audio/w/${slug}.mp3` : undefined,
      exampleAudio,
      image: image ? `/content/images/w/${slug}.${image.ext}` : undefined,
    })
  }
  if (wordAudio) totals.wordAudio += 1
  else if (missingSamples.wordAudio.length < 20) missingSamples.wordAudio.push(slug)

  if (exampleAudio) totals.exampleAudio += 1
  else if (missingSamples.exampleAudio.length < 20) missingSamples.exampleAudio.push(slug)

  if (image) {
    totals.image += 1
    const nativeSource = image.path.startsWith(nativeImageDir)
    if (copyImages && !(nativeSource && blacklist.native?.includes(slug))) {
      mkdirSync(join(copyImages, 'w'), { recursive: true })
      const target = join(copyImages, 'w', `${slug}.${image.ext}`)
      if (!existsSync(target)) copyFileSync(image.path, target)
      copiedImages.push(`w/${slug}.${image.ext}`)
    }
  } else if (missingSamples.image.length < 20) {
    missingSamples.image.push(slug)
  }
}

const packs = []
if (existsSync(packsRoot)) {
  for (const packId of readdirSync(packsRoot)) {
    const versionDir = join(packsRoot, packId)
    let versions = []
    try {
      versions = readdirSync(versionDir)
    } catch {
      continue
    }
    for (const version of versions) {
      const dir = join(versionDir, version)
      if (!existsSync(join(dir, 'manifest.json'))) continue
      const manifest = readJson(join(dir, 'manifest.json'))
      const pack = readJson(join(dir, manifest.path))
      let wordAudio = 0
      let exampleAudio = 0
      let image = 0
      for (const word of pack.words ?? []) {
        const entry = byEid.get(word.eid)
        const slug = entry?.slug
        if (!slug) continue
        if (existsSync(join(audioDir, 'w', `${slug}.mp3`))) wordAudio += 1
        if (hasExampleAudio(slug)) exampleAudio += 1
        if (findImage(slug)) image += 1
      }
      const words = (pack.words ?? []).length
      packs.push({
        packId: manifest.packId,
        version: manifest.version,
        words,
        wordAudio,
        exampleAudio,
        image,
        wordAudioCoverage: words ? wordAudio / words : 0,
        exampleAudioCoverage: words ? exampleAudio / words : 0,
        imageCoverage: words ? image / words : 0,
      })
    }
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  poolVer: pool.ver,
  sources: {
    audioDir: arg('audio', 'content/source/audio'),
    imageDirs: imageDirs.map((dir) => dir.replace(root, '').replace(/\\/g, '/')),
  },
  inventory,
  totals: {
    ...totals,
    wordAudioCoverage: totals.wordAudio / totals.entries,
    exampleAudioCoverage: totals.exampleAudio / totals.entries,
    imageCoverage: totals.image / totals.entries,
  },
  missingSamples,
  copiedImages: copyImages ? copiedImages.length : undefined,
  packs,
}
mkdirSync(dirname(resolve(root, reportPath)), { recursive: true })
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
mkdirSync(dirname(resolve(root, mapReportPath)), { recursive: true })
writeFileSync(
  resolve(root, mapReportPath),
  JSON.stringify({ generatedAt: report.generatedAt, poolVer: pool.ver, entries: mediaMap }, null, 2) +
    '\n',
)
console.log(
  JSON.stringify(
    {
      totals: report.totals,
      copiedImages: report.copiedImages,
      packs: packs.length,
      lowestAudioPacks: [...packs].sort((a, b) => a.wordAudioCoverage - b.wordAudioCoverage).slice(0, 5),
    },
    null,
    2,
  ),
)
