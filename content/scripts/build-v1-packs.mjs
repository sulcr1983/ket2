/**
 * RECURRING: convert V1 word packs (legacy embedded content) into V3
 * reference-only packs. Teaching fields stay in the immutable pool.
 *
 * Usage:
 *   node content/scripts/build-v1-packs.mjs [--catalog=...] [--pool=...]
 *     [--pool-manifest=...] [--version=2026.12.7.1] [--out=public/content/packs]
 *     [--report=content/reports/v1-packs-build-2026.12.7.json]
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
const normalize = (value) => String(value ?? '').trim().toLowerCase()

const catalog = readJson(arg('catalog', 'content/source/packs-v1/catalog.json'))
const pool = readJson(arg('pool', 'content/pool/2026.12.5.1.json'))
const poolManifest = readJson(arg('pool-manifest', 'content/pool/2026.12.5.1.manifest.json'))
const version = arg('version', '2026.12.7.1')
const outRoot = resolve(root, arg('out', 'public/content/packs'))
const reportPath = arg('report', 'content/reports/v1-packs-build-2026.12.7.json')

const TEACH_IDS = new Set([
  'ket-1500',
  'ket-core',
  'ket-topic-all',
  'pet-b1',
  'px-ket-listen',
  'px-ket-read',
  'sight-dolch',
  'sight-fry',
  'sight-preschool',
  'vocab',
  'yle-flyers',
  'yle-movers',
  'yle-starters',
])
const PACK_ID = /^[a-z][a-z0-9-]{2,39}$/

const byKey = new Map()
for (const entry of pool.entries ?? []) {
  for (const key of [entry.slug, entry.w, ...(entry.aliases ?? [])]) {
    const normalized = normalize(key)
    if (normalized && !byKey.has(normalized)) byKey.set(normalized, entry)
  }
}

const results = []
for (const meta of catalog.packs ?? []) {
  if (TEACH_IDS.has(meta.id)) {
    results.push({ id: meta.id, skipped: true, reason: 'teaching-layer-canonical' })
    continue
  }
  const body = readJson(join('content/source/packs-v1', meta.path))
  const words = Array.isArray(body.words) ? body.words : []
  if (body.type && body.type !== 'words') {
    results.push({ id: meta.id, skipped: true, reason: `type:${body.type}` })
    continue
  }
  if (!words.length) {
    results.push({ id: meta.id, skipped: true, reason: 'no-words' })
    continue
  }
  if (!PACK_ID.test(meta.id)) {
    results.push({ id: meta.id, skipped: true, reason: 'invalid-pack-id' })
    continue
  }

  const refs = []
  const seen = new Set()
  const missing = []
  const duplicateEids = []
  for (const word of words) {
    const entry =
      byKey.get(normalize(word.slug)) || byKey.get(normalize(word.w)) || undefined
    if (!entry) {
      missing.push(word.slug ?? word.w ?? '')
      continue
    }
    if (seen.has(entry.eid)) {
      duplicateEids.push(word.slug ?? word.w ?? entry.eid)
      continue
    }
    seen.add(entry.eid)
    refs.push({ eid: entry.eid, order: refs.length + 1 })
  }
  if (missing.length || duplicateEids.length || !refs.length) {
    results.push({
      id: meta.id,
      skipped: true,
      reason: 'mapping-issues',
      missing: missing.slice(0, 20),
      duplicateEids: duplicateEids.slice(0, 20),
    })
    continue
  }

  const pack = {
    packId: meta.id,
    version,
    schemaVersion: 1,
    name: meta.name,
    modules: ['words'],
    poolRef: { ver: pool.ver, sha256: poolManifest.sha256 },
    words: refs,
  }
  const packBytes = Buffer.from(JSON.stringify(pack), 'utf8')
  const sha = createHash('sha256').update(packBytes).digest('hex')
  const manifest = {
    packId: meta.id,
    version,
    schemaVersion: 1,
    name: meta.name,
    count: refs.length,
    sha256: sha,
    rawBytes: packBytes.length,
    path: 'pack.json',
    poolRef: pack.poolRef,
    pool: {
      manifestPath: `/content/pool/${pool.ver}.manifest.json`,
      path: `/content/pool/${pool.ver}.json`,
    },
    source: `content/source/packs-v1/${meta.path}`,
    generatedAt: new Date().toISOString(),
  }
  const outDir = join(outRoot, meta.id, version)
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'pack.json'), packBytes)
  writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  results.push({ id: meta.id, name: meta.name, words: refs.length, sha256: sha, outDir })
}

const built = results.filter((item) => !item.skipped)
const report = {
  generatedAt: new Date().toISOString(),
  version,
  built: built.length,
  skipped: results.filter((item) => item.skipped),
  packs: built,
}
mkdirSync(dirname(resolve(root, reportPath)), { recursive: true })
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(
  JSON.stringify({ built: report.built, skipped: report.skipped.length, skippedSample: report.skipped.slice(0, 8) }, null, 2),
)
