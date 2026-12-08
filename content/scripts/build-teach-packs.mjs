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

/** 这两个讲义包在 V1 源里带 kinds 分组（Test/Part），按 D-095 还原成 Part。 */
const PART_SOURCES = new Set(['px-ket-listen', 'px-ket-read'])

function partMetaFor(packId, kind) {
  if (packId === 'px-ket-listen') {
    const m = /^Test(\d+)\s+Part(\d+)/.exec(kind)
    if (!m) return null
    const test = Number(m[1])
    const part = Number(m[2])
    return { partId: `test${test}-part${part}`, name: `Test${test} Part${part}`, order: test * 100 + part }
  }
  const m = /^Test(\d+)\s*·\s*(.+)$/.exec(kind)
  if (!m) return null
  const test = Number(m[1])
  const label = m[2].trim()
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const page = /^P(\d+)/.exec(label)
  return {
    partId: `test${test}-${slug}`.slice(0, 40),
    name: `Test${test} · ${label}`,
    order: test * 1000 + (page ? Number(page[1]) : 0),
  }
}

function loadV1Words(packId) {
  const dir = resolve(root, 'content/source/packs-v1/p', packId)
  if (!existsSync(dir)) return null
  const versions = readdirSync(dir).sort()
  if (!versions.length) return null
  const body = JSON.parse(readFileSync(join(dir, versions[versions.length - 1], 'pack.json'), 'utf8'))
  const bySlug = new Map()
  for (const word of body.words ?? []) {
    bySlug.set(String(word.slug ?? word.w ?? '').trim().toLowerCase(), word)
  }
  return { bySlug }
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
  const slugByEid = new Map()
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
    slugByEid.set(entry.eid, String(key).trim().toLowerCase())
  }
  if (missing.length) {
    results.push({ packId, skipped: true, missing })
    continue
  }

  const name = NAMES[packId] ?? packId
  let parts
  if (PART_SOURCES.has(packId)) {
    const v1 = loadV1Words(packId)
    if (v1) {
      const groups = new Map()
      const extra = { partId: 'extra', name: '补充词汇', order: 9999, eids: [] }
      for (const word of words) {
        const kinds = v1.bySlug.get(slugByEid.get(word.eid))?.kinds ?? []
        const matched = []
        for (const kind of kinds) {
          const meta = partMetaFor(packId, kind)
          if (!meta) continue
          if (!groups.has(meta.partId)) groups.set(meta.partId, { ...meta, eids: [] })
          matched.push(groups.get(meta.partId))
        }
        if (!matched.length) extra.eids.push(word.eid)
        else for (const group of matched) group.eids.push(word.eid)
      }
      const list = [...groups.values()].filter((group) => group.eids.length > 0)
      if (extra.eids.length) list.push(extra)
      list.sort((a, b) => a.order - b.order)
      parts = list.map((group, index) => ({
        partId: group.partId,
        name: group.name,
        order: index + 1,
        eids: group.eids,
      }))
    }
  }
  const pack = {
    packId,
    version,
    schemaVersion: 1,
    name,
    modules: ['words'],
    poolRef: { ver: pool.ver, sha256: poolManifest.sha256 },
    ...(parts ? { parts } : {}),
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
