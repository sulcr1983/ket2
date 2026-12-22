/**
 * RECURRING: import word-atlas (CC BY 4.0) into a per-eid example/extra index.
 *
 * Usage:
 *   node content/scripts/import-word-atlas.mjs [--pool=content/pool/2026.12.11.3.json]
 *     [--input=D:/test/_refs/word-atlas/word-atlas.json]
 *     [--out=content/source/examples/word-atlas.json]
 *     [--report=content/reports/examples-word-atlas-2026.12.22.json]
 */
import fs from 'node:fs'
import path from 'node:path'

const root = 'D:/test/ket2'
const arg = (name, fallback) =>
  process.argv.find((v) => v.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? fallback
const poolPath = arg('pool', path.join(root, 'content/pool/2026.12.11.3.json'))
const inputPath = arg('input', 'D:/test/_refs/word-atlas/word-atlas.json')
const outPath = arg('out', path.join(root, 'content/source/examples/word-atlas.json'))
const reportPath = arg('report', path.join(root, 'content/reports/examples-word-atlas-2026.12.22.json'))

const pool = JSON.parse(fs.readFileSync(poolPath, 'utf8'))
const byKey = new Map()
for (const e of pool.entries || []) {
  for (const k of [e.slug, e.w, ...(e.aliases || [])]) {
    const n = String(k || '').trim().toLowerCase()
    if (n && !byKey.has(n)) byKey.set(n, e)
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  source: 'word-atlas',
  license: 'CC BY 4.0',
  attribution: 'Word Atlas contributors — CC BY 4.0',
  aiGenerated: true,
  input: inputPath,
  poolVer: pool.ver,
  sourceEntries: 0,
  matched: 0,
  withExamples: 0,
  withCollocations: 0,
  withCefr: 0,
  withSynAnt: 0,
  missingInput: false,
  samples: [],
}
const entries = {}
if (!fs.existsSync(inputPath)) {
  report.missingInput = true
} else {
  const atlas = JSON.parse(fs.readFileSync(inputPath, 'utf8'))
  const list = Array.isArray(atlas) ? atlas : Object.values(atlas)
  report.sourceEntries = list.length
  for (const item of list) {
    const key = String(item.w || item.id || '').trim().toLowerCase()
    if (!key) continue
    const entry = byKey.get(key)
    if (!entry) continue
    const ex = (item.ex || []).filter((x) => x?.en && x?.zh).slice(0, 2).map((x) => ({
      en: String(x.en).trim(),
      zh: String(x.zh).trim(),
      src: 'word-atlas',
      license: 'CC BY 4.0',
      attribution: 'Word Atlas contributors — CC BY 4.0',
      aiGenerated: true,
    }))
    entries[entry.eid] = {
      w: item.w || entry.w,
      wordAtlas: {
        uk: item.uk || '',
        us: item.us || '',
        senses: item.senses || [],
        col: item.col || [],
        fam: item.fam || [],
        syn: item.syn || [],
        ant: item.ant || [],
        tip: item.tip || '',
        cefr: item.cefr || '',
        topic: item.topic || '',
        note: item.note || '',
      },
      examples: ex,
    }
    report.matched += 1
    if (ex.length) report.withExamples += 1
    if ((item.col || []).length) report.withCollocations += 1
    if (item.cefr) report.withCefr += 1
    if ((item.syn || []).length || (item.ant || []).length) report.withSynAnt += 1
    if (report.samples.length < 5) report.samples.push({ w: item.w, eid: entry.eid, examples: ex.length })
  }
}
fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, JSON.stringify({ schemaVersion: 1, source: 'word-atlas', license: 'CC BY 4.0', attribution: 'Word Atlas contributors — CC BY 4.0', generatedAt: report.generatedAt, entries }, null, 0) + '\n')
fs.mkdirSync(path.dirname(reportPath), { recursive: true })
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
