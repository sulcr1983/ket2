/**
 * RECURRING: fill missing draft titles in the manual title list (docs/spec/04 §10.2, D-176 第 4 条).
 *
 * 草案规则：
 *   1. 源标题去掉切段后缀（`A family of dancers（1/3）` → `A family of dancers`）；
 *   2. 纯编号标题（`1 (A2)（1/3）` → `1 (A2)`）用首句前 6 词作草案。
 * 草案一律 `review: "pending"`；未确认的篇不入包（build-reading-pack.mjs 只收 `confirmed`）。
 * 只补缺失的篇，**绝不覆盖已有条目**——已确认的标题是人工维护结果。
 *
 * Usage:
 *   node content/scripts/draft-passage-titles.mjs [--source=content/source/data/passages]
 *     [--titles=content/source/data/passages-titles.json]
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

const sourceDir = resolve(root, arg('source', 'content/source/data/passages'))
const titlesPath = resolve(root, arg('titles', 'content/source/data/passages-titles.json'))

const SEGMENT_SUFFIX = /\s*(?:（\d+\/\d+）|\(\d+\/\d+\))\s*$/
const NUMERIC_TITLE = /^\d+(?:\s*\([A-Za-z]\d\))?$/
const QUOTE_MAP = { '\u2018': "'", '\u2019': "'", '\u201C': '"', '\u201D': '"' }
const REVIEW_STATES = new Set(['pending', 'confirmed'])

function fail(message) {
  throw new Error(`passage titles: ${message}`)
}

function toAsciiQuotes(value) {
  let next = value
  for (const [from, to] of Object.entries(QUOTE_MAP)) next = next.split(from).join(to)
  return next
}

function draftTitle(passage) {
  const stripped = toAsciiQuotes(String(passage.title ?? '').replace(SEGMENT_SUFFIX, '').trim())
  if (!stripped) fail(`${passage.id} has an empty source title`)
  if (!NUMERIC_TITLE.test(stripped)) return { title: stripped, from: 'source-title' }
  const words = toAsciiQuotes(String(passage.sentences?.[0]?.en ?? '').trim())
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
  if (words.length === 0) fail(`${passage.id} has no first sentence to draft a title from`)
  return { title: words.join(' '), from: 'first-sentence' }
}

const files = readdirSync(sourceDir)
  .filter((file) => file.endsWith('.json') && file !== 'index.json')
  .sort()

let existing = {}
if (existsSync(titlesPath)) {
  const parsed = JSON.parse(readFileSync(titlesPath, 'utf8'))
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) fail('titles file must be an object')
  existing = parsed
}

const titles = {}
const added = { 'source-title': 0, 'first-sentence': 0 }
let kept = 0

for (const file of files) {
  const passage = JSON.parse(readFileSync(resolve(sourceDir, file), 'utf8'))
  const id = passage?.id
  if (typeof id !== 'string' || !id) fail(`${file} has no id`)
  const current = existing[id]
  if (current !== undefined) {
    if (!current || typeof current !== 'object' || Array.isArray(current)) fail(`${id} entry must be an object`)
    if (typeof current.title !== 'string' || !current.title.trim()) fail(`${id} title must be a non-empty string`)
    if (!REVIEW_STATES.has(current.review)) fail(`${id} review must be pending or confirmed`)
    if (Object.keys(current).some((key) => key !== 'title' && key !== 'review')) {
      fail(`${id} entry has unexpected keys: ${Object.keys(current).join(', ')}`)
    }
    titles[id] = { title: current.title, review: current.review }
    kept += 1
    continue
  }
  const draft = draftTitle(passage)
  titles[id] = { title: draft.title, review: 'pending' }
  added[draft.from] += 1
}

const unknown = Object.keys(existing).filter((id) => !titles[id])
if (unknown.length) fail(`titles file has entries without a source passage: ${unknown.join(', ')}`)

writeFileSync(titlesPath, JSON.stringify(titles, null, 2) + '\n')

console.log(
  JSON.stringify(
    {
      passages: files.length,
      kept,
      drafted: added['source-title'] + added['first-sentence'],
      draftedFromSourceTitle: added['source-title'],
      draftedFromFirstSentence: added['first-sentence'],
      confirmed: Object.values(titles).filter((entry) => entry.review === 'confirmed').length,
      titles: titlesPath.replace(/\\/g, '/').replace(`${root.replace(/\\/g, '/')}/`, ''),
    },
    null,
    2,
  ),
)
