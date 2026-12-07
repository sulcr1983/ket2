/**
 * RECURRING: check word-audio coverage for a V3 pack and optionally copy the
 * matched local MP3s into public/content/audio/w for local playback smoke.
 *
 * Usage:
 *   node content/scripts/check-word-audio.mjs [--pack=...] [--pool=...]
 *     [--audio=content/source/audio] [--copy=public/content/audio]
 *     [--report=content/reports/word-audio-coverage.json]
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback

const packPath = resolve(root, arg('pack', 'public/content/packs/ket-core-parts/2026.12.7.1/pack.json'))
const poolPath = resolve(root, arg('pool', 'content/pool/2026.12.5.1.json'))
const audioDir = resolve(root, arg('audio', 'content/source/audio'))
const copyDir = arg('copy') ? resolve(root, arg('copy')) : undefined
const reportPath = resolve(root, arg('report', 'content/reports/word-audio-coverage.json'))

const pack = JSON.parse(readFileSync(packPath, 'utf8'))
const pool = JSON.parse(readFileSync(poolPath, 'utf8'))
const byEid = new Map(pool.entries.map((entry) => [entry.eid, entry]))
const copied = []
const missing = []

for (const word of pack.words ?? []) {
  const entry = byEid.get(word.eid)
  const slug = entry?.slug
  const source = slug ? join(audioDir, 'w', `${slug}.mp3`) : ''
  if (!slug || !existsSync(source)) {
    missing.push(slug || word.eid)
    continue
  }
  if (copyDir) {
    mkdirSync(join(copyDir, 'w'), { recursive: true })
    copyFileSync(source, join(copyDir, 'w', `${slug}.mp3`))
    copied.push(slug)
  }
}

const report = {
  packId: pack.packId,
  version: pack.version,
  poolVer: pool.ver,
  total: (pack.words ?? []).length,
  found: (pack.words ?? []).length - missing.length,
  missing,
  copied: copyDir ? copied : undefined,
  outputDir: copyDir,
  generatedAt: new Date().toISOString(),
}
mkdirSync(dirname(reportPath), { recursive: true })
writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
if (missing.length) process.exitCode = 1
