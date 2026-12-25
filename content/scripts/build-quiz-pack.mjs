/**
 * RECURRING: build the V3 quiz pack (KET reading part 1–5) from the source question bank.
 *
 * 真源：content/source/data/questions.json（D-176 第 1 条）
 * 图片源：content/source/packs-v1/p/ket-builtin-original/2026.11.17/pack.json 的 media.img_*（D-176 第 3 条）
 * 转换只做四件事（docs/spec/02 §10.2）：过滤 part、ASCII 引号规范化、image 裸名 → 包内 media 键、校验。
 *
 * Usage:
 *   node content/scripts/build-quiz-pack.mjs [--source=content/source/data/questions.json]
 *     [--media-source=content/source/packs-v1/p/ket-builtin-original/2026.11.17/pack.json]
 *     [--bank-id=ket-reading-2026] [--version=2026.12.14.1] [--title=KET 阅读 Part 1–5]
 *     [--parts=1,2,3,4,5] [--out=public/content/quiz]
 *     [--report=content/reports/quiz-pack-build-2026.12.14.1.json]
 *     [--diff-report=content/reports/quiz-pack-source-diff-2026.12.14.1.json]
 *
 * Output: <out>/<bankId>/<version>/pack.json + manifest.json + media/img_*.png
 * 重跑会先清空目标版本目录下的 media/（只清本脚本生成的目录），再按包内 media 键重写。
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const relPath = (path) => relative(root, path).replace(/\\/g, '/')

const sourcePath = resolve(root, arg('source', 'content/source/data/questions.json'))
const mediaSourcePath = resolve(
  root,
  arg('media-source', 'content/source/packs-v1/p/ket-builtin-original/2026.11.17/pack.json'),
)
const bankId = arg('bank-id', 'ket-reading-2026')
const version = arg('version', '2026.12.14.1')
const title = arg('title', 'KET 阅读 Part 1–5')
const partNumbers = arg('parts', '1,2,3,4,5')
  .split(',')
  .map((value) => Number(value))
const outRoot = resolve(root, arg('out', 'public/content/quiz'))
const reportPath = resolve(root, arg('report', 'content/reports/quiz-pack-build-2026.12.14.1.json'))
const diffReportPath = resolve(
  root,
  arg('diff-report', 'content/reports/quiz-pack-source-diff-2026.12.14.1.json'),
)

const PACK_ID = /^[a-z][a-z0-9-]{2,39}$/
const VERSION = /^\d+(?:\.\d+)*$/
const PNG_DATA_URI = 'data:image/png;base64,'
const QUESTION_TYPES = new Set(['mc3', 'set-stem', 'cloze'])
/** 无文本块（set-stem / cloze）的 Part 名；docs/spec/02 §10.2 示例给出 Part 1 的口径。 */
const PART_NAMES_WITHOUT_STEM = { 1: 'Part 1 · 告示与标识' }
const QUOTE_MAP = { '\u2018': "'", '\u2019': "'", '\u201C': '"', '\u201D': '"' }

function fail(message) {
  throw new Error(`quiz pack: ${message}`)
}

if (!PACK_ID.test(bankId)) fail(`invalid bankId: ${bankId}`)
if (!VERSION.test(version)) fail(`invalid version: ${version}`)
if (!partNumbers.length || partNumbers.some((n) => !Number.isInteger(n) || n < 1)) {
  fail(`invalid parts: ${partNumbers.join(',')}`)
}

const source = readJson(sourcePath)
const mediaSource = readJson(mediaSourcePath)
if (!Array.isArray(source.questions) || source.questions.length === 0) fail('source has no questions')
if (!mediaSource.media || typeof mediaSource.media !== 'object') fail('media source has no media map')

/* ---------- 1. 过滤 part + ASCII 引号规范化 ---------- */

const quoteStats = { stringsChanged: 0, replaced: { '\u2018': 0, '\u2019': 0, '\u201C': 0, '\u201D': 0 } }

function toAsciiQuotes(value) {
  let next = value
  for (const [from, to] of Object.entries(QUOTE_MAP)) {
    const count = next.split(from).length - 1
    if (count > 0) {
      quoteStats.replaced[from] += count
      next = next.split(from).join(to)
    }
  }
  if (next !== value) quoteStats.stringsChanged += 1
  return next
}

function normalizeDeep(value) {
  if (typeof value === 'string') return toAsciiQuotes(value)
  if (Array.isArray(value)) return value.map(normalizeDeep)
  if (value && typeof value === 'object') {
    const out = {}
    for (const [key, item] of Object.entries(value)) out[key] = normalizeDeep(item)
    return out
  }
  return value
}

const inScope = source.questions.filter((question) => partNumbers.includes(question.part))
const questions = normalizeDeep(inScope)
const deferred = normalizeDeep(source.questions.filter((question) => !partNumbers.includes(question.part)))

/* ---------- 2. 包头（parts / title / level） ---------- */

const partEntries = partNumbers.map((partNo) => {
  const items = questions.filter((question) => question.part === partNo)
  if (items.length === 0) fail(`part ${partNo} has no questions`)
  const stem = items.find((question) => question.type === 'set-stem' || question.type === 'cloze')
  const name = stem
    ? `Part ${partNo} · ${stem.kindZh}`
    : (PART_NAMES_WITHOUT_STEM[partNo] ?? `Part ${partNo}`)
  return {
    partId: `p${partNo}`,
    name: toAsciiQuotes(name),
    type: stem ? stem.type : 'mc3',
    count: items.length,
  }
})

const level = String(source.exam?.level ?? '')
if (!level) fail('source exam.level is missing')

/* ---------- 3. 校验（docs/spec/02 §10.2 + T-150） ---------- */

const errors = []
const warnings = []
const note = (message) => warnings.push(message)

function validateQuestions(list, label) {
  const ids = new Set()
  const stems = new Map()
  for (const question of list) {
    if (typeof question.id !== 'string' || !question.id) {
      errors.push(`${label}: question without id`)
      continue
    }
    if (ids.has(question.id)) errors.push(`${label}: duplicate id ${question.id}`)
    ids.add(question.id)
    if (!QUESTION_TYPES.has(question.type)) errors.push(`${label}: ${question.id} unknown type ${question.type}`)
    if (question.type === 'set-stem') stems.set(question.id, question)
  }

  for (const question of list) {
    const id = question.id
    if (question.type === 'mc3') {
      const options = question.options
      if (!Array.isArray(options) || options.length === 0) {
        errors.push(`${label}: ${id} options must be a non-empty array`)
        continue
      }
      if (options.some((option) => typeof option !== 'string' || !option)) {
        errors.push(`${label}: ${id} options must be non-empty strings`)
      }
      if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= options.length) {
        errors.push(`${label}: ${id} answer ${question.answer} out of range`)
      } else if (typeof question.answerText === 'string' && question.answerText) {
        if (question.answerText !== options[question.answer]) {
          errors.push(`${label}: ${id} answerText does not match options[answer]`)
        }
      } else {
        note(`${label}: ${id} answerText is empty（判分以 answer 下标为准）`)
      }
      if (question.setId !== undefined) {
        const stem = stems.get(question.setId)
        if (!stem) errors.push(`${label}: ${id} setId ${question.setId} has no set-stem in pack`)
        if (typeof question.subLabel !== 'string' || !question.subLabel) {
          errors.push(`${label}: ${id} missing subLabel`)
        }
        if (typeof question.prompt !== 'string' || !question.prompt) {
          errors.push(`${label}: ${id} missing prompt`)
        }
      } else if (typeof question.text !== 'string' || !question.text) {
        errors.push(`${label}: ${id} has neither setId nor text`)
      }
    } else if (question.type === 'set-stem') {
      if (!Array.isArray(question.blocks) || question.blocks.length === 0) {
        errors.push(`${label}: ${id} blocks must be a non-empty array`)
        continue
      }
      const placeholders = new Set()
      for (const block of question.blocks) {
        if (typeof block?.text !== 'string' || !block.text) errors.push(`${label}: ${id} block without text`)
        for (const match of String(block?.text ?? '').matchAll(/\[\[(\d+)\]\]/g)) {
          placeholders.add(match[1])
        }
      }
      if (placeholders.size > 0) {
        const labels = new Set(
          list
            .filter((item) => item.setId === id)
            .map((item) => String(item.subLabel))
            .filter((value) => value.length > 0),
        )
        const missing = [...placeholders].filter((value) => !labels.has(value))
        const extra = [...labels].filter((value) => !placeholders.has(value))
        if (missing.length) errors.push(`${label}: ${id} gap ${missing.join(',')} has no question`)
        if (extra.length) errors.push(`${label}: ${id} question ${extra.join(',')} has no gap in text`)
      }
      const children = list.filter((item) => item.setId === id)
      if (children.length === 0) errors.push(`${label}: ${id} has no questions referencing it`)
    } else if (question.type === 'cloze') {
      if (typeof question.text !== 'string' || !question.text) {
        errors.push(`${label}: ${id} text is required`)
        continue
      }
      const placeholders = [...question.text.matchAll(/\[\[(\d+)\]\]/g)].map((match) => match[1])
      const gaps = Array.isArray(question.gaps) ? question.gaps : []
      if (gaps.length === 0) {
        errors.push(`${label}: ${id} gaps must be a non-empty array`)
        continue
      }
      const gapNumbers = gaps.map((gap) => String(gap?.n))
      const sortedPlaceholders = [...placeholders].sort()
      const sortedGaps = [...gapNumbers].sort()
      if (new Set(placeholders).size !== placeholders.length) {
        errors.push(`${label}: ${id} text has duplicated [[n]] placeholders`)
      }
      if (sortedPlaceholders.join(',') !== sortedGaps.join(',')) {
        errors.push(
          `${label}: ${id} gaps [${sortedGaps.join(',')}] do not match text [[${sortedPlaceholders.join(',')}]]`,
        )
      }
      for (const gap of gaps) {
        if (!Number.isInteger(gap?.n) || gap.n < 1) errors.push(`${label}: ${id} gap n must be a positive integer`)
        if (typeof gap?.answer !== 'string' || !gap.answer) errors.push(`${label}: ${id} gap ${gap?.n} answer missing`)
        if (!Array.isArray(gap?.accept) || gap.accept.length === 0) {
          errors.push(`${label}: ${id} gap ${gap?.n} accept must be a non-empty array`)
        } else if (
          typeof gap.answer === 'string' &&
          !gap.accept.some((value) => String(value).trim().toLowerCase() === gap.answer.trim().toLowerCase())
        ) {
          errors.push(`${label}: ${id} gap ${gap.n} accept does not cover answer`)
        }
      }
    }
    if (typeof question.audio === 'string' && question.audio) {
      if (!/^q\/[A-Za-z0-9_-]+\.mp3$/.test(question.audio)) {
        errors.push(`${label}: ${id} invalid audio ${question.audio} (expect q/<id>.mp3)`)
      }
    }
  }
  return ids
}

validateQuestions(questions, 'pack')

/* ---------- 4. image 裸名 → 包内 media 键 + 独立图片资源 ---------- */

const mediaDir = join(outRoot, bankId, version, 'media')
const media = {}
const mediaFiles = []
const mediaReport = []
for (const question of questions) {
  if (!question.image) continue
  const key = `img_${question.image}`
  if (media[key]) continue
  const uri = mediaSource.media[key]
  if (typeof uri !== 'string' || !uri.startsWith(PNG_DATA_URI)) fail(`media source has no PNG for ${key}`)
  const bytes = Buffer.from(uri.slice(PNG_DATA_URI.length), 'base64')
  if (bytes.length < 24 || bytes.toString('hex', 0, 8) !== '89504e470d0a1a0a') fail(`${key} is not a PNG`)
  const path = `media/${key}.png`
  media[key] = path
  mediaFiles.push([join(mediaDir, `${key}.png`), bytes])
  mediaReport.push({
    key,
    path,
    rawBytes: bytes.length,
    sha256: sha256(bytes),
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  })
}

if (errors.length) {
  for (const message of errors) console.error(`FAIL ${message}`)
  fail(`${errors.length} validation error(s)`)
}

/* ---------- 5. 落盘 ---------- */

const pack = {
  schemaVersion: 1,
  bankId,
  version,
  title: toAsciiQuotes(title),
  level,
  modules: ['quiz'],
  parts: partEntries,
  questions,
  media,
}
const packBytes = Buffer.from(JSON.stringify(pack), 'utf8')
const packSha = sha256(packBytes)
const manifest = {
  packId: bankId,
  version,
  schemaVersion: pack.schemaVersion,
  name: pack.title,
  count: questions.length,
  sha256: packSha,
  rawBytes: packBytes.length,
  path: 'pack.json',
  source: relPath(sourcePath),
  generatedAt: new Date().toISOString(),
}

rmSync(mediaDir, { recursive: true, force: true })
mkdirSync(mediaDir, { recursive: true })
for (const [path, bytes] of mediaFiles) writeFileSync(path, bytes)
writeFileSync(join(outRoot, bankId, version, 'pack.json'), packBytes)
writeFileSync(join(outRoot, bankId, version, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

/* ---------- 6. 差异报告（包源 226 题 vs JSON 221 题） ---------- */

const packSourceUnits = (mediaSource.parts ?? []).reduce(
  (sum, part) => sum + (Array.isArray(part.questions) ? part.questions.length : 0),
  0,
)

/**
 * V1 包的 Part 号不可靠（l2 的 no=2 与 r2 重复），因此：
 * 有 audio 的 Part 按 `aud_<题号>` 找到 JSON 里的同号对象取 part；阅读 Part 直接用 no。
 */
function resolvePartNo(part) {
  if (typeof part.audio === 'string' && part.audio.startsWith('aud_')) {
    const match = source.questions.find((question) => question.id === part.audio.slice(4))
    if (match) return { partNo: match.part, derivedBy: `audio:${part.audio}` }
  }
  if (part.section === 'reading') return { partNo: part.no, derivedBy: 'section+no' }
  return { partNo: null, derivedBy: null }
}

function compareWithPackSource() {
  const mapping = []
  const packOnly = []
  const jsonOnly = []
  const unmapped = []
  const sourceAnomalies = []
  for (const part of mediaSource.parts ?? []) {
    const { partNo, derivedBy } = resolvePartNo(part)
    if (partNo === null) {
      unmapped.push({ packPartId: part.id, packNo: part.no, reason: 'no audio and not a reading part' })
      continue
    }
    if (partNo !== part.no) {
      sourceAnomalies.push({
        packPartId: part.id,
        packNo: part.no,
        derivedPartNo: partNo,
        derivedBy,
        reason: 'V1 包 Part 号与 questions.json 的 part 不一致，按 audio 推导',
      })
    }
    const jsonObjects = source.questions.filter((question) => question.part === partNo)
    const stem = jsonObjects.find((question) => question.type === 'set-stem' || question.type === 'cloze')
    const units = !stem
      ? jsonObjects
      : stem.type === 'cloze'
        ? stem.gaps.map((gap) => ({ id: `${stem.id}#${gap.n}`, gap }))
        : jsonObjects.filter((question) => question.setId === stem.id)
    const packQuestions = Array.isArray(part.questions) ? part.questions : []
    const problems = []

    let stemTextMatch = null
    if (stem) {
      if (Array.isArray(part.options)) {
        const blocks = stem.blocks ?? []
        stemTextMatch =
          blocks.length === part.options.length &&
          part.options.every(
            (option, index) =>
              option.key === blocks[index]?.label &&
              option.title === blocks[index]?.title &&
              option.text === blocks[index]?.text,
          )
      } else if (typeof part.passage?.text === 'string') {
        const normalized = part.passage.text.replace(/\{\{(\d+)\}\}/g, '[[$1]]')
        stemTextMatch = normalized === (stem.blocks?.[0]?.text ?? stem.text ?? '')
      }
      if (stemTextMatch === false) problems.push('stem text differs from JSON blocks')
    }

    const total = Math.max(packQuestions.length, units.length)
    for (let index = 0; index < total; index += 1) {
      const packQuestion = packQuestions[index]
      const unit = units[index]
      if (!unit) {
        packOnly.push({ packPartId: part.id, no: packQuestion.no })
        continue
      }
      if (!packQuestion) {
        jsonOnly.push({ packPartId: part.id, id: unit.id })
        continue
      }
      const label = `${part.id}#${packQuestion.no}`
      if (unit.gap) {
        if (packQuestion.no !== unit.gap.n) problems.push(`${label}: gap number ${packQuestion.no} vs ${unit.gap.n}`)
        if (JSON.stringify(packQuestion.accept) !== JSON.stringify(unit.gap.accept)) {
          problems.push(`${label}: accept differs`)
        }
        continue
      }
      if (Array.isArray(packQuestion.opts)) {
        if (JSON.stringify(packQuestion.opts) !== JSON.stringify(unit.options)) {
          problems.push(`${label}: options differ`)
        }
      }
      if (typeof packQuestion.answer === 'number') {
        if (packQuestion.answer !== unit.answer) problems.push(`${label}: answer ${packQuestion.answer} vs ${unit.answer}`)
      } else if (typeof packQuestion.answer === 'string') {
        const expectedIndex = packQuestion.answer.charCodeAt(0) - 65
        if (unit.answer !== expectedIndex || unit.answerText !== `Text ${packQuestion.answer}`) {
          problems.push(`${label}: answer letter ${packQuestion.answer} vs ${unit.answerText}`)
        }
      }
      if (packQuestion.img !== undefined) {
        const expected = unit.image ? `img_${unit.image}` : undefined
        if (packQuestion.img !== expected) problems.push(`${label}: image ${packQuestion.img} vs ${expected}`)
      }
    }

    mapping.push({
      packPartId: part.id,
      packNo: part.no,
      partNo,
      derivedBy,
      packKind: part.kind,
      packQuestions: packQuestions.length,
      jsonObjects: jsonObjects.length,
      jsonUnits: units.length,
      stemId: stem?.id ?? null,
      stemType: stem?.type ?? null,
      stemTextMatch,
      problems,
    })
  }
  return { mapping, packOnly, jsonOnly, unmapped, sourceAnomalies }
}

const { mapping, packOnly, jsonOnly, unmapped, sourceAnomalies } = compareWithPackSource()

const missingStem = source.questions
  .filter((question) => {
    if (question.type === 'mc3') return !question.setId && !question.text
    if (question.type === 'cloze') return !question.text
    if (question.type === 'set-stem') {
      return !Array.isArray(question.blocks) || question.blocks.length === 0
    }
    return false
  })
  .map((question) => ({ id: question.id, part: question.part, type: question.type }))
const missingStemInScope = missingStem.filter((item) => partNumbers.includes(item.part))

const packQuestionsWithoutStemFields = (mediaSource.parts ?? []).reduce(
  (sum, part) =>
    sum +
    (part.questions ?? []).filter(
      (question) => question.text === undefined && question.prompt === undefined && question.stem === undefined,
    ).length,
  0,
)

const deferredListening = deferred.map((question) => ({
  id: question.id,
  part: question.part,
  type: question.type,
  kind: question.kind,
  setId: question.setId ?? null,
  audio: question.audio || null,
}))

const contentDifferences =
  packOnly.length +
  jsonOnly.length +
  unmapped.length +
  mapping.reduce((sum, item) => sum + item.problems.length, 0)

const diffReport = {
  generatedAt: manifest.generatedAt,
  questionSource: relPath(sourcePath),
  packSource: relPath(mediaSourcePath),
  packSourceQuestionUnits: packSourceUnits,
  jsonQuestionObjects: source.questions.length,
  delta: packSourceUnits - source.questions.length,
  contentDifferences,
  deltaExplanation: [
    '题库包按「题」计数：完形填空按空拆成多题（r5 6 题、l2 5 题），文本块不作为题目对象。',
    'questions.json 按「对象」计数：set-stem 文本块各占 1 个对象，完形填空整篇占 1 个对象。',
    `因此 ${packSourceUnits} − ${source.questions.length} = ${packSourceUnits - source.questions.length}。`,
    contentDifferences === 0
      ? '逐题比对（选项 / 答案 / 图片 / 空位 accept / 文本块）无差异，差异只来自计数口径。'
      : `逐题比对发现 ${contentDifferences} 处差异，见 mapping[].problems / packOnly / jsonOnly。`,
  ],
  mapping,
  packOnly,
  jsonOnly,
  unmapped,
  sourceAnomalies,
  packQuestionsWithoutStemFields,
  missingStem,
  missingStemInScope,
  excludedForMissingStem: missingStemInScope.length,
  deferredListening,
  deferredListeningCount: deferredListening.length,
  notes: [
    '题库包内题目对象只有 no/opts/answer/img/accept/vocab，没有题干、id、解析；题干与解析全部来自 questions.json。',
    `本轮入库 ${questions.length} 题（part ${partNumbers.join('–')}），因缺题干剔除 ${missingStemInScope.length} 题。`,
    `听力等后置对象共 ${deferredListening.length} 个（D-176 第 2 条）；其中 set-stem 的 blocks 为空、题干在 script 里。`,
  ],
}

/* ---------- 7. 报告 ---------- */

const report = {
  generatedAt: manifest.generatedAt,
  bankId,
  version,
  title: pack.title,
  level,
  outDir: relPath(join(outRoot, bankId, version)),
  inputs: {
    questions: { path: relPath(sourcePath), sha256: sha256(readFileSync(sourcePath)), questions: source.questions.length },
    media: { path: relPath(mediaSourcePath), sha256: sha256(readFileSync(mediaSourcePath)) },
  },
  output: {
    pack: { path: 'pack.json', sha256: packSha, rawBytes: packBytes.length },
    manifest: { path: 'manifest.json' },
    mediaCount: mediaFiles.length,
    mediaBytes: mediaReport.reduce((sum, item) => sum + item.rawBytes, 0),
  },
  parts: partEntries,
  counts: {
    questions: questions.length,
    byType: questions.reduce((acc, question) => {
      acc[question.type] = (acc[question.type] ?? 0) + 1
      return acc
    }, {}),
    byPart: partEntries.map((part) => ({ partId: part.partId, count: part.count })),
    withImage: questions.filter((question) => question.image).length,
    uniqueImages: mediaFiles.length,
  },
  quoteNormalization: quoteStats,
  answerTextEmpty: questions
    .filter((question) => question.type === 'mc3' && !question.answerText)
    .map((question) => question.id),
  warnings,
  media: mediaReport,
}

mkdirSync(dirname(reportPath), { recursive: true })
writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')
mkdirSync(dirname(diffReportPath), { recursive: true })
writeFileSync(diffReportPath, JSON.stringify(diffReport, null, 2) + '\n')

console.log(
  JSON.stringify(
    {
      bankId,
      version,
      questions: questions.length,
      parts: partEntries.length,
      media: mediaFiles.length,
      mediaBytes: report.output.mediaBytes,
      sha256: packSha,
      rawBytes: packBytes.length,
      warnings: warnings.length,
      outDir: report.outDir,
    },
    null,
    2,
  ),
)
