/**
 * ONE-OFF build for S3-2: turn the real V1 ket-core 82-word pack into a V3
 * pack that references stable eids from the validated V3 pool.
 *
 * Inputs:
 *   content/source/data/wordpacks/ket-core.json
 *   content/pool/2026.12.5.1.json + manifest
 * Output:
 *   public/content/packs/ket-core/2026.12.6.1/pack.json + manifest.json
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback

const sourcePath = resolve(root, arg('source', 'content/source/data/wordpacks/ket-core.json'))
const poolPath = resolve(root, arg('pool', 'content/pool/2026.12.5.1.json'))
const manifestPath = resolve(root, arg('manifest', 'content/pool/2026.12.5.1.manifest.json'))
const version = arg('version', '2026.12.6.1')
const packId = 'ket-core'
const outDir = resolve(root, 'public/content/packs', packId, version)

const source = JSON.parse(readFileSync(sourcePath, 'utf8'))
const pool = JSON.parse(readFileSync(poolPath, 'utf8'))
const poolManifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
if (!Array.isArray(source.words) || source.words.length !== 82) {
  throw new Error(`ket-core source count is not 82: ${source.words?.length}`)
}
if (!Array.isArray(pool.entries) || pool.entries.length !== 24079) {
  throw new Error(`V3 pool count is not 24,079: ${pool.entries?.length}`)
}

const bySlug = new Map()
for (const entry of pool.entries) {
  bySlug.set(entry.slug, entry)
  for (const alias of entry.aliases ?? []) bySlug.set(alias, entry)
}

const words = []
const seen = new Set()
for (const [index, sourceWord] of source.words.entries()) {
  const entry = bySlug.get(sourceWord.slug) ?? bySlug.get(sourceWord.w)
  if (!entry) throw new Error(`no V3 entry for ket-core word: ${sourceWord.slug}`)
  if (!entry.eid || !/^e_[a-z2-7]{8}$/.test(entry.eid)) {
    throw new Error(`invalid eid for ${sourceWord.slug}: ${entry.eid}`)
  }
  if (seen.has(entry.eid)) throw new Error(`duplicate eid for ket-core word: ${sourceWord.slug}`)
  seen.add(entry.eid)
  if (!entry.senses?.length || entry.senses.some((sense) => !/^s_[a-z2-7]{4}$/.test(sense.sid))) {
    throw new Error(`missing/invalid sid for ${sourceWord.slug}`)
  }
  words.push({ eid: entry.eid, order: index + 1 })
}
if (words.length !== 82) throw new Error(`mapped count is not 82: ${words.length}`)

const pack = {
  packId,
  version,
  name: source.name ?? '强化词 · KET Part1 必背核心词',
  modules: ['words'],
  poolRef: { ver: pool.ver, sha256: poolManifest.sha256 },
  words,
}
const packBytes = Buffer.from(JSON.stringify(pack), 'utf8')
const packSha = createHash('sha256').update(packBytes).digest('hex')
const manifest = {
  packId,
  version,
  name: pack.name,
  count: words.length,
  sha256: packSha,
  rawBytes: packBytes.length,
  path: 'pack.json',
  poolRef: pack.poolRef,
  pool: {
    manifestPath: `/content/pool/${pool.ver}.manifest.json`,
    path: `/content/pool/${pool.ver}.json`,
  },
  source: 'content/source/data/wordpacks/ket-core.json',
  generatedAt: new Date().toISOString(),
}

mkdirSync(outDir, { recursive: true })
writeFileSync(resolve(outDir, 'pack.json'), packBytes)
writeFileSync(resolve(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log(JSON.stringify({ packId, version, count: words.length, sha256: packSha, rawBytes: packBytes.length, outDir }, null, 2))
