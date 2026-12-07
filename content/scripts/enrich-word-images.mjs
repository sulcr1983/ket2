/**
 * RECURRING: fill word images from Mulberry (exact slug) and OpenMoji
 * (exact annotation then head-noun annotation). Local-only output.
 *
 * Usage:
 *   node content/scripts/enrich-word-images.mjs [--pool=...]
 *     [--openmoji=D:/test/_refs/openmoji]
 *     [--mulberry=D:/test/_refs/mulberry-symbols/EN]
 *     [--out=public/content/images/w]
 *     [--report=content/reports/openmoji-images-2026.12.7.json]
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
const openmojiDir = resolve(arg('openmoji', 'D:/test/_refs/openmoji'))
const mulberryDir = resolve(arg('mulberry', 'D:/test/_refs/mulberry-symbols/EN'))
const outDir = resolve(root, arg('out', 'public/content/images/w'))
const reportPath = arg('report', 'content/reports/openmoji-images-2026.12.7.json')
const blacklistPath = resolve(root, 'content/source/image-blacklist.json')
const blacklist = existsSync(blacklistPath) ? readJson(blacklistPath) : { mulberryPrefix: [] }

const EXT = ['png', 'jpg', 'jpeg', 'webp', 'svg']
const normalize = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')

function hasImage(slug) {
  return EXT.some((ext) => existsSync(join(outDir, `${slug}.${ext}`)))
}

const emojis = readJson(join(openmojiDir, 'data/openmoji.json'))
const mulberryFiles = (() => {
  try {
    return readdirSync(mulberryDir).filter((file) => file.endsWith('.svg'))
  } catch {
    return []
  }
})()
const mulberryByPrefix = new Map()
for (const file of mulberryFiles) {
  const base = file.replace(/\.svg$/, '')
  const prefix = base.split('_')[0]
  const current = mulberryByPrefix.get(prefix)
  if (!current || base.length < current.length) mulberryByPrefix.set(prefix, base)
}
const exact = new Map()
const headNoun = new Map()
for (const emoji of emojis) {
  const annotation = normalize(emoji.annotation)
  if (!annotation || !/^[a-z][a-z '-]*$/.test(annotation)) continue
  if (!exact.has(annotation)) exact.set(annotation, emoji)
  const last = annotation.split(' ').pop()
  if (!last) continue
  if (!headNoun.has(last)) headNoun.set(last, emoji)
  if (last.endsWith('s') && !headNoun.has(last.slice(0, -1))) {
    headNoun.set(last.slice(0, -1), emoji)
  }
}

mkdirSync(outDir, { recursive: true })
const report = {
  generatedAt: new Date().toISOString(),
  sources: {
    mulberry: { path: mulberryDir, license: 'CC BY-SA 4.0' },
    openmoji: { path: openmojiDir, license: 'CC BY-SA 4.0' },
  },
  pool: { ver: pool.ver, entries: pool.entries.length },
  before: pool.entries.filter((entry) => hasImage(entry.slug)).length,
  mulberryAdded: 0,
  mulberryPrefixAdded: 0,
  openmojiExactAdded: 0,
  openmojiHeadAdded: 0,
  addedSample: [],
}

for (const entry of pool.entries) {
  if (hasImage(entry.slug)) continue
  const slug = String(entry.slug ?? '')
  const keys = new Set([
    normalize(entry.w),
    normalize(slug.replace(/_/g, ' ')),
    ...(entry.aliases ?? []).map(normalize),
  ])

  const mulberryFile = join(mulberryDir, `${slug}.svg`)
  if (existsSync(mulberryFile)) {
    copyFileSync(mulberryFile, join(outDir, `${slug}.svg`))
    report.mulberryAdded += 1
    if (report.addedSample.length < 40) {
      report.addedSample.push({ slug, source: 'mulberry' })
    }
    continue
  }

  const prefixFile = blacklist.mulberryPrefix?.includes(slug)
    ? undefined
    : mulberryByPrefix.get(String(slug).toLowerCase())
  if (prefixFile) {
    const source = join(mulberryDir, `${prefixFile}.svg`)
    if (existsSync(source)) {
      copyFileSync(source, join(outDir, `${slug}.svg`))
      report.mulberryPrefixAdded += 1
      if (report.addedSample.length < 40) {
        report.addedSample.push({ slug, source: 'mulberry-prefix', file: prefixFile })
      }
      continue
    }
  }

  let emoji = null
  let source = ''
  for (const key of keys) {
    if (exact.has(key)) {
      emoji = exact.get(key)
      source = 'openmoji-exact'
      break
    }
  }
  if (!emoji) {
    for (const key of keys) {
      if (headNoun.has(key)) {
        emoji = headNoun.get(key)
        source = 'openmoji-head'
        break
      }
    }
  }
  if (!emoji) continue

  const emojiFile = join(openmojiDir, 'color/72x72', `${emoji.hexcode}.png`)
  if (!existsSync(emojiFile)) continue
  copyFileSync(emojiFile, join(outDir, `${slug}.png`))
  if (source === 'openmoji-exact') report.openmojiExactAdded += 1
  else report.openmojiHeadAdded += 1
  if (report.addedSample.length < 40) {
    report.addedSample.push({ slug, source, emoji: emoji.annotation })
  }
}

report.after = pool.entries.filter((entry) => hasImage(entry.slug)).length
report.totalImages = readdirSafe(outDir).length
function readdirSafe(dir) {
  try {
    return readdirSync(dir)
  } catch {
    return []
  }
}

writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(
  JSON.stringify(
    {
      before: report.before,
      after: report.after,
      mulberryAdded: report.mulberryAdded,
      openmojiExactAdded: report.openmojiExactAdded,
      openmojiHeadAdded: report.openmojiHeadAdded,
      sample: report.addedSample.slice(0, 12),
    },
    null,
    2,
  ),
)
