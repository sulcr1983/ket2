/**
 * RECURRING: build V3 reference-only packs from the V2 teaching layer.
 * Packs contain ONLY eid/order references; teaching fields stay in the pool
 * (spec 06 §2.2, "内容与学习分离").
 *
 * Usage:
 *   node content/scripts/build-teach-packs.mjs [--teach=content/source/teach]
 *     [--pool=content/pool/2026.12.5.1.json] [--pool-manifest=content/pool/2026.12.5.1.manifest.json]
 *     [--version=2026.12.7.1] [--packs=all] [--out=public/content/packs]
 *     [--report=content/reports/teach-packs-build-2026.12.7.json]
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))

const teachDir = arg('teach', 'content/source/teach')
const pool = readJson(arg('pool', 'content/pool/2026.12.5.1.json'))
const poolManifest = readJson(arg('pool-manifest', 'content/pool/2026.12.5.1.manifest.json'))
const version = arg('version', '2026.12.7.1')
const outRoot = resolve(root, arg('out', 'public/content/packs'))
const reportPath = arg('report', 'content/reports/teach-packs-build-2026.12.7.json')
const selected = arg('packs', 'all')

const NAMES = {
  'ket-1500': 'KET 官方词库',
  'ket-core': '强化词 · KET Part1 必背核心词',
  'ket-topic-all': 'KET 考试配搭词库',
  'pet-b1': 'PET 官方词库（B1）',
  'px-ket-listen': '培训机构 KET 听力讲义 · 真题高频词',
  'px-ket-read': '培训机构 KET 阅读讲义 · 真题高频词',
  'sight-dolch': 'Sight Words 全套 · 道尔奇 315',
  'sight-fry': 'Fry 高频词 1000',
  'sight-preschool': '幼儿高频词 · Sight Words 92',
  vocab: '基础词汇',
  'yle-flyers': 'YLE Flyers 词表（A2）',
  'yle-movers': 'YLE Movers 词表（A1）',
  'yle-starters': 'YLE Starters 词表（Pre A1）',
}

const byKey = new Map()
for (const entry of pool.entries ?? []) {
  for (const key of [entry.slug, entry.w, ...(entry.aliases ?? [])]) {
    const normalized = String(key ?? '').trim().toLowerCase()
    if (normalized && !byKey.has(normalized)) byKey.set(normalized, entry)
  }
}

const files = readdirSync(resolve(root, teachDir)).filter((file) => file.endsWith('.json'))
const wanted = selected === 'all' ? null : new Set(selected.split(',').map((id) => id.trim()))
const results = []

for (const file of files) {
  const body = readJson(join(teachDir, file))
  const packId = body.packId ?? file.replace(/\.json$/, '')
  if (wanted && !wanted.has(packId)) continue

  const keys = Object.keys(body.words ?? {})
  const words = []
  const seen = new Set()
  const missing = []
  for (const key of keys) {
    const entry = byKey.get(String(key).trim().toLowerCase())
    if (!entry) {
      missing.push(key)
      continue
    }
    if (seen.has(entry.eid)) throw new Error(`duplicate eid in ${packId}: ${entry.eid}`)
    seen.add(entry.eid)
    words.push({ eid: entry.eid, order: words.length + 1 })
  }
  if (missing.length) {
    results.push({ packId, skipped: true, missing })
    continue
  }

  const name = NAMES[packId] ?? packId
  const pack = {
    packId,
    version,
    schemaVersion: 1,
    name,
    modules: ['words'],
    poolRef: { ver: pool.ver, sha256: poolManifest.sha256 },
    words,
  }
  const packBytes = Buffer.from(JSON.stringify(pack), 'utf8')
  const sha = createHash('sha256').update(packBytes).digest('hex')
  const manifest = {
    packId,
    version,
    schemaVersion: 1,
    name,
    count: words.length,
    sha256: sha,
    rawBytes: packBytes.length,
    path: 'pack.json',
    poolRef: pack.poolRef,
    pool: {
      manifestPath: '/content/pool/2026.12.5.1.manifest.json',
      path: '/content/pool/2026.12.5.1.json',
    },
    source: `content/source/teach/${file}`,
    generatedAt: new Date().toISOString(),
  }

  const outDir = join(outRoot, packId, version)
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'pack.json'), packBytes)
  writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  results.push({ packId, name, words: words.length, sha256: sha, rawBytes: packBytes.length, outDir })
}

const built = results.filter((item) => !item.skipped)
const report = {
  generatedAt: new Date().toISOString(),
  version,
  poolVer: pool.ver,
  built: built.length,
  skipped: results.filter((item) => item.skipped),
  packs: built,
}
mkdirSync(dirname(resolve(root, reportPath)), { recursive: true })
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
