/**
 * RECURRING: build the downloadable pack catalog used by the pack store.
 * Scans public/content/packs/<packId>/<version>/manifest.json and emits one
 * static index the app can fetch. Keeps the app from sweeping the bucket at runtime.
 *
 * Usage:
 *   node content/scripts/build-pack-catalog.mjs
 *     [--packs=public/content/packs]
 *     [--out=public/content/pack-catalog.json]
 *     [--report=content/reports/pack-catalog-2026.12.8.json]
 *
 * Output shape (schemaVersion 1):
 *   {
 *     schemaVersion: 1,
 *     generatedAt: "<iso>",
 *     packs: [
 *       { packId, version, name, count, partCount, baseUrl, rawBytes, poolVer,
 *         schemaVersion, generatedAt, source? }
 *     ]
 *   }
 *
 * Rules:
 * - One entry per packId; if several version dirs exist, pick the highest by
 *   numeric segment comparison (same rule as core/pack compareVersions).
 * - baseUrl is a deployment URL: /content/packs/<packId>/<version>
 * - Packs whose manifest fails basic checks are skipped and reported, never
 *   silently dropped.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback

const packsDir = resolve(root, arg('packs', 'public/content/packs'))
const outPath = arg('out', 'public/content/pack-catalog.json')
const reportPath = arg('report', 'content/reports/pack-catalog-2026.12.8.json')

const PACK_ID = /^[a-z][a-z0-9-]{2,39}$/
const VERSION = /^\d+(?:\.\d+)*$/
const SHA256 = /^[a-f0-9]{64}$/

function compareVersions(a, b) {
  const left = a.split('.').map((part) => Number(part))
  const right = b.split('.').map((part) => Number(part))
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    const l = left[index] ?? 0
    const r = right[index] ?? 0
    if (l !== r) return l - r
  }
  return 0
}

function checkManifest(manifest, packId, version) {
  const problems = []
  if (!manifest || typeof manifest !== 'object') return ['manifest is not an object']
  if (manifest.packId !== packId) problems.push(`packId mismatch: ${manifest.packId}`)
  if (manifest.version !== version) problems.push(`version mismatch: ${manifest.version}`)
  if (typeof manifest.name !== 'string' || !manifest.name) problems.push('missing name')
  if (!Number.isInteger(manifest.count) || manifest.count <= 0) problems.push('invalid count')
  if (!Number.isInteger(manifest.rawBytes) || manifest.rawBytes < 0) problems.push('invalid rawBytes')
  if (typeof manifest.sha256 !== 'string' || !SHA256.test(manifest.sha256)) problems.push('invalid sha256')
  if (!manifest.poolRef || !VERSION.test(String(manifest.poolRef?.ver ?? ''))) {
    problems.push('invalid poolRef.ver')
  }
  return problems
}

/** partCount is not in the manifest; read pack.json when present (2 KB-ish, cheap). */
function readPartCount(versionDir) {
  const packPath = join(versionDir, 'pack.json')
  if (!existsSync(packPath)) return undefined
  try {
    const pack = JSON.parse(readFileSync(packPath, 'utf8'))
    if (Array.isArray(pack.parts)) return pack.parts.length
  } catch {
    return undefined
  }
  return undefined
}

const skipped = []
const packs = []

if (!existsSync(packsDir)) {
  console.error(`packs directory not found: ${packsDir}`)
  process.exit(1)
}

const packIds = readdirSync(packsDir).filter((name) => {
  if (!PACK_ID.test(name)) return false
  return statSync(join(packsDir, name)).isDirectory()
})

for (const packId of packIds.sort()) {
  const packDir = join(packsDir, packId)
  const versions = readdirSync(packDir).filter((name) => {
    if (!VERSION.test(name)) return false
    return statSync(join(packDir, name)).isDirectory()
  })
  if (!versions.length) {
    skipped.push({ packId, reason: 'no version directory' })
    continue
  }
  const version = versions.sort(compareVersions).at(-1)
  const versionDir = join(packDir, version)
  const manifestPath = join(versionDir, 'manifest.json')
  if (!existsSync(manifestPath)) {
    skipped.push({ packId, version, reason: 'manifest.json missing' })
    continue
  }

  let manifest
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  } catch (error) {
    skipped.push({ packId, version, reason: `manifest unreadable: ${error.message}` })
    continue
  }

  const problems = checkManifest(manifest, packId, version)
  if (problems.length) {
    skipped.push({ packId, version, reason: problems.join('; ') })
    continue
  }

  const partCount = readPartCount(versionDir)
  packs.push({
    packId,
    version,
    name: manifest.name,
    count: manifest.count,
    ...(partCount === undefined ? {} : { partCount }),
    baseUrl: `/content/packs/${packId}/${version}`,
    rawBytes: manifest.rawBytes,
    poolVer: manifest.poolRef.ver,
    schemaVersion: Number.isInteger(manifest.schemaVersion) ? manifest.schemaVersion : 1,
    generatedAt: typeof manifest.generatedAt === 'string' ? manifest.generatedAt : undefined,
    ...(typeof manifest.source === 'string' ? { source: manifest.source } : {}),
  })
}

packs.sort((a, b) => a.packId.localeCompare(b.packId))

const catalog = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  packs,
}
mkdirSync(dirname(resolve(root, outPath)), { recursive: true })
writeFileSync(resolve(root, outPath), JSON.stringify(catalog) + '\n')

const report = {
  generatedAt: catalog.generatedAt,
  path: `/${outPath.replace(/^public\//, '')}`,
  scannedPacks: packIds.length,
  published: packs.length,
  skipped: skipped.length,
  skippedDetail: skipped,
  withPartCount: packs.filter((pack) => pack.partCount !== undefined).length,
  totalWords: packs.reduce((sum, pack) => sum + pack.count, 0),
}
mkdirSync(dirname(resolve(root, reportPath)), { recursive: true })
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ ...report, skippedDetail: undefined }, null, 2))
if (skipped.length) console.log('skipped detail:', JSON.stringify(skipped, null, 2))
