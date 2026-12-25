/**
 * RECURRING: fetch word-atlas images for matched pool words into a local staging dir
 * and emit an R2 mapping (D-277 / D-280). Does NOT commit images to the repo.
 *
 * Usage:
 *   node content/scripts/fetch-word-atlas-images.mjs \
 *     [--pool=content/pool/2026.12.22.6.json] \
 *     [--atlas=D:/test/_refs/word-atlas/word-atlas.json] \
 *     [--media=public/content/media-index.json] \
 *     [--outDir=D:/test/_refs/word-atlas-img] \
 *     [--map=content/source/media/word-atlas-images.json] \
 *     [--imageBase=https://ket2-audio.supersu.ccwu.cc] \
 *     [--only=all|replace|fill] [--limit=0] [--concurrency=8] [--dry-run]
 *
 * 生成成功后写 map：{ entries: { <slug>: { id, image: "<imageBase>/img/<slug>.webp" } }, ... }
 * build-media-index 用 --wa-images 读取该 map，覆盖 image（word-atlas 优先）。
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const args = process.argv.slice(2)
const arg = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=') ?? d
const has = (f) => args.includes(`--${f}`)

const norm = (s) =>
  String(s ?? '').toLowerCase().replace(/[-_]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()

const poolPath = arg('pool', 'content/pool/2026.12.22.6.json')
const atlasPath = arg('atlas', 'D:/test/_refs/word-atlas/word-atlas.json')
const mediaPath = arg('media', 'public/content/media-index.json')
const outDir = arg('outDir', 'D:/test/_refs/word-atlas-img')
const mapPath = arg('map', 'content/source/media/word-atlas-images.json')
const imageBase = arg('imageBase', 'https://ket2-audio.supersu.ccwu.cc').replace(/\/+$/, '')
const only = arg('only', 'all')
const limit = Number(arg('limit', '0'))
const concurrency = Number(arg('concurrency', '8'))
const dryRun = has('dry-run')

const pool = JSON.parse(fs.readFileSync(path.resolve(root, poolPath), 'utf8'))
const media = JSON.parse(fs.readFileSync(path.resolve(root, mediaPath), 'utf8'))
const mediaEntries = media.entries || {}
const atlas = JSON.parse(fs.readFileSync(atlasPath, 'utf8'))
const list = Array.isArray(atlas) ? atlas : Object.values(atlas)
const waByNorm = new Map()
for (const item of list) {
  const key = norm(item.w || item.id)
  if (key && !waByNorm.has(key)) waByNorm.set(key, String(item.id))
}

const plan = []
for (const e of pool.entries || []) {
  const hasImage = Boolean(mediaEntries[e.slug]?.image)
  const waId = waByNorm.get(norm(e.w))
  let action
  if (waId && hasImage) action = 'replace'
  else if (waId && !hasImage) action = 'fill'
  else action = 'skip'
  if (action === 'skip') continue
  if (only !== 'all' && action !== only) continue
  plan.push({ slug: e.slug, id: waId, action })
}
const targets = limit > 0 ? plan.slice(0, limit) : plan

const summary = { outDir, targets: targets.length, replace: plan.filter((p) => p.action === 'replace').length, fill: plan.filter((p) => p.action === 'fill').length }
if (dryRun) {
  console.log(JSON.stringify({ dryRun: true, ...summary, sample: targets.slice(0, 8) }, null, 2))
  process.exit(0)
}

fs.mkdirSync(outDir, { recursive: true })
fs.mkdirSync(path.dirname(path.resolve(root, mapPath)), { recursive: true })

const urlFor = (id) => `https://raw.githubusercontent.com/designfuchen/word-atlas/HEAD/public/atlas/img/${id}.webp`
const existed = {}
try {
  const prev = JSON.parse(fs.readFileSync(path.resolve(root, mapPath), 'utf8'))
  Object.assign(existed, prev.entries || {})
} catch {
  /* no previous map */
}

let ok = 0
let failed = 0
let idx = 0
const entries = { ...existed }
async function one(t) {
  const dest = path.join(outDir, `${t.slug}.webp`)
  try {
    if (fs.existsSync(dest) && fs.statSync(dest).size > 0) {
      // already staged
    } else {
      let lastErr
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const res = await fetch(urlFor(t.id))
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer())
          if (buf.length < 100) throw new Error('too small')
          fs.writeFileSync(dest, buf)
          lastErr = null
          break
        }
        lastErr = new Error(`HTTP ${res.status}`)
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)))
      }
      if (lastErr) throw lastErr
    }
    entries[t.slug] = { id: t.id, image: `${imageBase}/img/${t.slug}.webp` }
    ok += 1
  } catch (e) {
    failed += 1
    console.error('FAIL', t.slug, e.message)
  }
}
async function run() {
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < targets.length) await one(targets[idx++])
  })
  await Promise.all(workers)
  const map = {
    generatedAt: new Date().toISOString(),
    source: 'word-atlas',
    license: 'CC BY 4.0',
    attribution: 'Word Atlas contributors — CC BY 4.0',
    modified: 'renamed to <slug>.webp, re-hosted on R2',
    aiGenerated: true,
    imageBase,
    entries,
  }
  fs.writeFileSync(path.resolve(root, mapPath), JSON.stringify(map, null, 2), 'utf8')
  console.log(JSON.stringify({ ...summary, ok, failed, map: mapPath, mapEntries: Object.keys(entries).length }, null, 2))
  if (failed) process.exitCode = 1
}
run()
