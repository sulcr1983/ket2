/**
 * RECURRING: derive a multi-Part V3 pack from an existing flat V3 pack.
 * Words are split into contiguous parts in their original order; every word
 * receives a partId and part order stays 1..n.
 *
 * Usage:
 *   node content/scripts/build-multipart-pack.mjs [--source=...] [--pack-id=...]
 *     [--version=...] [--parts=2] [--pool-manifest=/content/pool/....manifest.json]
 *     [--pool=/content/pool/....json]
 *
 * Output: public/content/packs/<packId>/<version>/pack.json + manifest.json
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback

const sourcePath = resolve(root, arg('source', 'public/content/packs/ket-core/2026.12.6.1/pack.json'))
const packId = arg('pack-id', 'ket-core-parts')
const version = arg('version', '2026.12.7.1')
const partCount = Number(arg('parts', '2'))
const poolManifestPath = arg('pool-manifest', '/content/pool/2026.12.5.1.manifest.json')
const poolPath = arg('pool', '/content/pool/2026.12.5.1.json')
const outDir = resolve(root, 'public/content/packs', packId, version)

const source = JSON.parse(readFileSync(sourcePath, 'utf8'))
if (!Array.isArray(source.words) || source.words.length === 0) {
  throw new Error('source pack has no words')
}
if (Array.isArray(source.parts) && source.parts.length) {
  throw new Error('source pack already has parts')
}
if (!Number.isInteger(partCount) || partCount < 2 || partCount > source.words.length) {
  throw new Error(`parts must be an integer between 2 and ${source.words.length}`)
}

const EID = /^e_[a-z2-7]{8}$/
const seen = new Set()
const parts = []
const words = []
let cursor = 0
const baseSize = Math.floor(source.words.length / partCount)
const remainder = source.words.length % partCount

for (let index = 0; index < partCount; index += 1) {
  const partId = `p${index + 1}`
  const size = baseSize + (index < remainder ? 1 : 0)
  parts.push({ partId, name: `Part ${index + 1}`, theme: 'ket-core', order: index + 1 })
  for (const word of source.words.slice(cursor, cursor + size)) {
    if (!EID.test(word.eid)) throw new Error(`invalid eid in source pack: ${word.eid}`)
    if (seen.has(word.eid)) throw new Error(`duplicate eid in source pack: ${word.eid}`)
    seen.add(word.eid)
    words.push({
      eid: word.eid,
      order: words.length + 1,
      partId,
      ...(word.task ? { task: word.task } : {}),
    })
  }
  cursor += size
}

const pack = {
  packId,
  version,
  schemaVersion: 1,
  name: `${source.name} · 多 Part`,
  modules: source.modules ?? ['words'],
  poolRef: source.poolRef,
  parts,
  words,
}
const packBytes = Buffer.from(JSON.stringify(pack), 'utf8')
const packSha = createHash('sha256').update(packBytes).digest('hex')
const manifest = {
  packId,
  version,
  schemaVersion: 1,
  name: pack.name,
  count: words.length,
  sha256: packSha,
  rawBytes: packBytes.length,
  path: 'pack.json',
  poolRef: pack.poolRef,
  pool: { manifestPath: poolManifestPath, path: poolPath },
  source: relative(root, sourcePath).replace(/\\/g, '/'),
  generatedAt: new Date().toISOString(),
}

mkdirSync(outDir, { recursive: true })
writeFileSync(resolve(outDir, 'pack.json'), packBytes)
writeFileSync(resolve(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log(
  JSON.stringify(
    { packId, version, parts: parts.length, count: words.length, sha256: packSha, rawBytes: packBytes.length, outDir },
    null,
    2,
  ),
)
