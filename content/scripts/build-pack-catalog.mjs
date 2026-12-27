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
 * Output shape (schemaVersion 3):
 *   {
 *     schemaVersion: 3,
 *     generatedAt: "<iso>",
 *     packs: [
 *       { packId, version, name, count, partCount, stage?, category?, intro?,
 *         group?, sub?, baseUrl, rawBytes, poolVer, schemaVersion, generatedAt, source? }
 *     ]
 *   }
 *
 * stage/category/intro come from content/source/pack-taxonomy.json (D-100).
 * They are optional in the catalog; a pack without a taxonomy entry is still
 * published, but reported as missingMeta instead of inventing a category.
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
const taxonomyPath = resolve(root, arg('taxonomy', 'content/source/pack-taxonomy.json'))

const PACK_ID = /^[a-z][a-z0-9-]{2,39}$/
const VERSION = /^\d+(?:\.\d+)*$/
const SHA256 = /^[a-f0-9]{64}$/

/** 商店元信息（D-100/D-101）：只允许受控值，避免页面出现自由文本分类。 */
const STAGES = ['小学', '初中', '高中', '大学', '出国', '剑桥', '成人', '基础']
const CATEGORIES = ['教材同步', '考试备考', '高频词', '综合词汇']
const GROUPS = ['cambridge', 'textbook', 'exam-cn', 'exam-abroad', 'basics']
const SUBS = [
  'yle', 'ket', 'pet',
  'pep-primary', 'pep-junior', 'pep-senior', 'waiyanshe-junior', 'beishi-senior',
  'zhongkao-gaokao', 'cet4', 'cet6', 'kaoyan', 'zhuan4-8',
  'ielts', 'toefl', 'gre', 'gmat', 'sat', 'bec',
  'sight', 'vocab',
]

function loadTaxonomy() {
  if (!existsSync(taxonomyPath)) {
    throw new Error(`taxonomy file not found: ${taxonomyPath}`)
  }
  const taxonomy = JSON.parse(readFileSync(taxonomyPath, 'utf8'))
  if (taxonomy?.schemaVersion !== 2) throw new Error('taxonomy schemaVersion must be 2')
  if (!taxonomy.packs || typeof taxonomy.packs !== 'object') {
    throw new Error('taxonomy.packs must be an object')
  }
  for (const [packId, meta] of Object.entries(taxonomy.packs)) {
    if (!PACK_ID.test(packId)) throw new Error(`invalid taxonomy packId: ${packId}`)
    if (!STAGES.includes(meta?.stage)) {
      throw new Error(`invalid stage for ${packId}: ${String(meta?.stage)}`)
    }
    if (!CATEGORIES.includes(meta?.category)) {
      throw new Error(`invalid category for ${packId}: ${String(meta?.category)}`)
    }
    if (!GROUPS.includes(meta?.group)) {
      throw new Error(`invalid group for ${packId}: ${String(meta?.group)}`)
    }
    if (!SUBS.includes(meta?.sub)) {
      throw new Error(`invalid sub for ${packId}: ${String(meta?.sub)}`)
    }
    if (meta.intro !== undefined && typeof meta.intro !== 'string') {
      throw new Error(`invalid intro for ${packId}`)
    }
    if (meta.hidden !== undefined && typeof meta.hidden !== 'boolean') {
      throw new Error(`invalid hidden for ${packId}`)
    }
  }
  return taxonomy
}

const taxonomy = loadTaxonomy()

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
const hiddenPacks = []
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
  const meta = taxonomy.packs[packId]
  if (meta?.hidden === true) {
    hiddenPacks.push(packId)
    continue
  }
  packs.push({
    packId,
    version,
    name: manifest.name,
    count: manifest.count,
    ...(partCount === undefined ? {} : { partCount }),
    ...(meta?.stage ? { stage: meta.stage } : {}),
    ...(meta?.category ? { category: meta.category } : {}),
    ...(meta?.intro ? { intro: meta.intro } : {}),
    ...(meta?.group ? { group: meta.group } : {}),
    ...(meta?.sub ? { sub: meta.sub } : {}),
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
  schemaVersion: 3,
  generatedAt: new Date().toISOString(),
  packs,
}
mkdirSync(dirname(resolve(root, outPath)), { recursive: true })
writeFileSync(resolve(root, outPath), JSON.stringify(catalog) + '\n')

const report = {
  generatedAt: catalog.generatedAt,
  path: `/${outPath.replace(/^public\//, '')}`,
  taxonomy: 'content/source/pack-taxonomy.json',
  scannedPacks: packIds.length,
  published: packs.length,
  hidden: hiddenPacks.length,
  hiddenDetail: hiddenPacks,
  skipped: skipped.length,
  skippedDetail: skipped,
  withPartCount: packs.filter((pack) => pack.partCount !== undefined).length,
  withStage: packs.filter((pack) => pack.stage).length,
  withCategory: packs.filter((pack) => pack.category).length,
  withIntro: packs.filter((pack) => pack.intro).length,
  withGroup: packs.filter((pack) => pack.group).length,
  withSub: packs.filter((pack) => pack.sub).length,
  missingMeta: packs.filter((pack) => !pack.stage || !pack.category || !pack.group || !pack.sub).map((pack) => pack.packId),
  totalWords: packs.reduce((sum, pack) => sum + pack.count, 0),
}
mkdirSync(dirname(resolve(root, reportPath)), { recursive: true })
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ ...report, skippedDetail: undefined }, null, 2))
if (skipped.length) console.log('skipped detail:', JSON.stringify(skipped, null, 2))
