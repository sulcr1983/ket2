/**
 * RECURRING: verify a built quiz pack on disk (manifest → pack bytes → question rules → media).
 *
 * 按 services/content 安装链路的读取顺序复核产物：manifest.json → manifest.path → rawBytes/sha256
 * → 解析 pack → pack 与 manifest 身份一致（docs/spec/02 §10.2）。模块专属契约断言
 * （assertPack / assertPackManifest 的 quiz 分支）由 T-151 实现，本脚本不替代它。
 *
 * Usage:
 *   node content/scripts/check-quiz-pack.mjs [--dir=public/content/quiz/ket-reading-2026/2026.12.14.1]
 *     [--report=content/reports/quiz-pack-check-2026.12.14.1.json]
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

const dir = resolve(root, arg('dir', 'public/content/quiz/ket-reading-2026/2026.12.14.1'))
const reportPath = resolve(root, arg('report', 'content/reports/quiz-pack-check-2026.12.14.1.json'))

const PACK_ID = /^[a-z][a-z0-9-]{2,39}$/
const VERSION = /^\d+(?:\.\d+)*$/
const SHA256 = /^[a-f0-9]{64}$/
const PART_ID = /^p[1-9]\d*$/
const QUESTION_TYPES = new Set(['mc3', 'set-stem', 'cloze'])
const CURLY = /[\u2018\u2019\u201C\u201D]/

const errors = []
const warnings = []
const checks = []
const fail = (message) => errors.push(message)
const check = (name, ok, detail) => {
  checks.push({ name, ok, ...(detail === undefined ? {} : { detail }) })
  if (!ok) fail(name + (detail === undefined ? '' : `: ${detail}`))
}

const manifestPath = join(dir, 'manifest.json')
if (!existsSync(manifestPath)) {
  console.error(`FAIL manifest not found: ${manifestPath}`)
  process.exit(1)
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))

/* ---------- 1. manifest 形状（安装链路读取的第一份文件） ---------- */

check('manifest.packId shape', PACK_ID.test(String(manifest.packId ?? '')), manifest.packId)
check('manifest.version numeric', VERSION.test(String(manifest.version ?? '')), manifest.version)
check(
  'manifest.schemaVersion positive integer',
  Number.isInteger(manifest.schemaVersion) && manifest.schemaVersion >= 1,
  manifest.schemaVersion,
)
check('manifest.name non-empty', typeof manifest.name === 'string' && manifest.name.length > 0)
check('manifest.count positive integer', Number.isInteger(manifest.count) && manifest.count > 0, manifest.count)
check('manifest.sha256 hex', SHA256.test(String(manifest.sha256 ?? '')))
check('manifest.rawBytes integer', Number.isInteger(manifest.rawBytes) && manifest.rawBytes >= 0, manifest.rawBytes)
check('manifest.path non-empty', typeof manifest.path === 'string' && manifest.path.length > 0, manifest.path)

/* ---------- 2. pack 字节（rawBytes / sha256 / 解析） ---------- */

const packPath = join(dir, manifest.path ?? 'pack.json')
const packBytes = existsSync(packPath) ? readFileSync(packPath) : null
check('pack file exists', packBytes !== null, relative(root, packPath))
let pack = null
if (packBytes) {
  check('pack rawBytes matches manifest', packBytes.byteLength === manifest.rawBytes, packBytes.byteLength)
  check(
    'pack sha256 matches manifest',
    createHash('sha256').update(packBytes).digest('hex') === manifest.sha256,
  )
  try {
    pack = JSON.parse(packBytes.toString('utf8'))
  } catch (error) {
    fail(`pack is not valid JSON: ${error.message}`)
  }
}

if (pack) {
  /* ---------- 3. pack 头与 manifest 身份 ---------- */

  check('pack.bankId === manifest.packId', pack.bankId === manifest.packId, pack.bankId)
  check('pack.version === manifest.version', pack.version === manifest.version, pack.version)
  check('pack.schemaVersion === manifest.schemaVersion', pack.schemaVersion === manifest.schemaVersion)
  check('pack.title === manifest.name', pack.title === manifest.name, pack.title)
  check('pack.level non-empty', typeof pack.level === 'string' && pack.level.length > 0, pack.level)
  check('pack.modules includes quiz', Array.isArray(pack.modules) && pack.modules.includes('quiz'), pack.modules)
  check('pack.questions is array', Array.isArray(pack.questions))
  check('pack.questions length === manifest.count', pack.questions?.length === manifest.count, pack.questions?.length)
  check('pack.parts is non-empty array', Array.isArray(pack.parts) && pack.parts.length > 0)
  check('pack.media is object', pack.media !== null && typeof pack.media === 'object' && !Array.isArray(pack.media))

  const questions = Array.isArray(pack.questions) ? pack.questions : []
  const parts = Array.isArray(pack.parts) ? pack.parts : []
  const partIds = new Set()
  for (const part of parts) {
    check(`part ${part?.partId} id shape`, PART_ID.test(String(part?.partId ?? '')), part?.partId)
    check(`part ${part?.partId} unique`, !partIds.has(part?.partId))
    partIds.add(part?.partId)
    check(`part ${part?.partId} name non-empty`, typeof part?.name === 'string' && part.name.length > 0)
    check(`part ${part?.partId} type known`, QUESTION_TYPES.has(part?.type), part?.type)
    const count = questions.filter((question) => question.part === Number(String(part?.partId).slice(1))).length
    check(`part ${part?.partId} count matches questions`, count === part?.count, `${count} vs ${part?.count}`)
  }
  check(
    'sum of part counts === manifest.count',
    parts.reduce((sum, part) => sum + (Number.isInteger(part?.count) ? part.count : 0), 0) === manifest.count,
  )

  /* ---------- 4. 题目规则（docs/spec/02 §10.2） ---------- */

  const ids = new Set()
  const stems = new Map()
  for (const question of questions) {
    if (typeof question?.id !== 'string' || !question.id) {
      fail('question without id')
      continue
    }
    if (ids.has(question.id)) fail(`duplicate id ${question.id}`)
    ids.add(question.id)
    if (!QUESTION_TYPES.has(question.type)) fail(`${question.id}: unknown type ${question.type}`)
    if (!partIds.has(`p${question.part}`)) fail(`${question.id}: part ${question.part} is not declared in pack.parts`)
    if (question.type === 'set-stem') stems.set(question.id, question)
  }

  for (const question of questions) {
    const id = question?.id
    if (question?.type === 'mc3') {
      const options = question.options
      if (!Array.isArray(options) || options.length === 0) {
        fail(`${id}: options must be a non-empty array`)
        continue
      }
      if (options.some((option) => typeof option !== 'string' || !option)) fail(`${id}: options must be non-empty strings`)
      if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= options.length) {
        fail(`${id}: answer ${question.answer} out of range`)
      } else if (typeof question.answerText === 'string' && question.answerText) {
        if (question.answerText !== options[question.answer]) fail(`${id}: answerText does not match options[answer]`)
      } else {
        warnings.push(`${id}: answerText is empty（判分以 answer 下标为准）`)
      }
      if (question.setId !== undefined) {
        if (!stems.has(question.setId)) fail(`${id}: setId ${question.setId} has no set-stem in pack`)
        if (typeof question.subLabel !== 'string' || !question.subLabel) fail(`${id}: missing subLabel`)
        if (typeof question.prompt !== 'string' || !question.prompt) fail(`${id}: missing prompt`)
      } else if (typeof question.text !== 'string' || !question.text) {
        fail(`${id}: has neither setId nor text`)
      }
    } else if (question?.type === 'set-stem') {
      if (!Array.isArray(question.blocks) || question.blocks.length === 0) {
        fail(`${id}: blocks must be a non-empty array`)
        continue
      }
      const placeholders = new Set()
      for (const block of question.blocks) {
        if (typeof block?.text !== 'string' || !block.text) fail(`${id}: block without text`)
        for (const match of String(block?.text ?? '').matchAll(/\[\[(\d+)\]\]/g)) placeholders.add(match[1])
      }
      if (placeholders.size > 0) {
        const labels = new Set(
          questions
            .filter((item) => item.setId === id)
            .map((item) => String(item.subLabel))
            .filter((value) => value.length > 0),
        )
        const missing = [...placeholders].filter((value) => !labels.has(value))
        const extra = [...labels].filter((value) => !placeholders.has(value))
        if (missing.length) fail(`${id}: gap ${missing.join(',')} has no question`)
        if (extra.length) fail(`${id}: question ${extra.join(',')} has no gap in text`)
      }
      if (!questions.some((item) => item.setId === id)) fail(`${id}: no questions reference this set-stem`)
    } else if (question?.type === 'cloze') {
      if (typeof question.text !== 'string' || !question.text) {
        fail(`${id}: text is required`)
        continue
      }
      const placeholders = [...question.text.matchAll(/\[\[(\d+)\]\]/g)].map((match) => match[1])
      const gaps = Array.isArray(question.gaps) ? question.gaps : []
      if (gaps.length === 0) {
        fail(`${id}: gaps must be a non-empty array`)
        continue
      }
      const gapNumbers = gaps.map((gap) => String(gap?.n)).sort()
      if (new Set(placeholders).size !== placeholders.length) fail(`${id}: text has duplicated [[n]] placeholders`)
      if ([...placeholders].sort().join(',') !== gapNumbers.join(',')) {
        fail(`${id}: gaps [${gapNumbers.join(',')}] do not match text [[${[...placeholders].sort().join(',')}]]`)
      }
      for (const gap of gaps) {
        if (!Number.isInteger(gap?.n) || gap.n < 1) fail(`${id}: gap n must be a positive integer`)
        if (typeof gap?.answer !== 'string' || !gap.answer) fail(`${id}: gap ${gap?.n} answer missing`)
        if (!Array.isArray(gap?.accept) || gap.accept.length === 0) {
          fail(`${id}: gap ${gap?.n} accept must be a non-empty array`)
        } else if (
          typeof gap.answer === 'string' &&
          !gap.accept.some((value) => String(value).trim().toLowerCase() === gap.answer.trim().toLowerCase())
        ) {
          fail(`${id}: gap ${gap.n} accept does not cover answer`)
        }
      }
    }
    if (typeof question?.audio === 'string' && question.audio) {
      if (!/^q\/[A-Za-z0-9_-]+\.mp3$/.test(question.audio)) {
        fail(`${id}: invalid audio ${question.audio} (expect q/<id>.mp3)`)
      }
    }
  }

  /* ---------- 5. ASCII 引号 ---------- */

  const curlyHits = []
  const walk = (value, path) => {
    if (typeof value === 'string') {
      if (CURLY.test(value)) curlyHits.push(path)
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`))
    } else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) walk(item, `${path}.${key}`)
    }
  }
  walk(pack, 'pack')
  check('no curly quotes left', curlyHits.length === 0, curlyHits.slice(0, 5).join(' | '))

  /* ---------- 6. image → media 键 → 文件 ---------- */

  const media = pack.media ?? {}
  const usedKeys = new Set()
  for (const question of questions) {
    if (!question.image) continue
    const key = `img_${question.image}`
    usedKeys.add(key)
    if (!media[key]) {
      fail(`${question.id}: image ${question.image} has no media key ${key}`)
      continue
    }
    const file = join(dir, media[key])
    if (!existsSync(file)) {
      fail(`${question.id}: media file missing ${media[key]}`)
      continue
    }
    const bytes = readFileSync(file)
    if (bytes.toString('hex', 0, 8) !== '89504e470d0a1a0a') fail(`${question.id}: ${media[key]} is not a PNG`)
  }
  const mediaFiles = existsSync(join(dir, 'media'))
    ? readdirSync(join(dir, 'media')).filter((name) => name.endsWith('.png'))
    : []
  const declared = new Set(Object.values(media).map((value) => String(value).replace(/^media\//, '')))
  const orphanFiles = mediaFiles.filter((name) => !declared.has(name))
  const missingFiles = [...declared].filter((name) => !mediaFiles.includes(name))
  check('every declared media file exists', missingFiles.length === 0, missingFiles.join(','))
  check('no orphan media files', orphanFiles.length === 0, orphanFiles.join(','))
  check('every media key is used by a question', [...Object.keys(media)].every((key) => usedKeys.has(key)))

  /* ---------- 7. 报告 ---------- */

  const report = {
    generatedAt: new Date().toISOString(),
    dir: relative(root, dir).replace(/\\/g, '/'),
    manifest: {
      packId: manifest.packId,
      version: manifest.version,
      schemaVersion: manifest.schemaVersion,
      count: manifest.count,
      rawBytes: manifest.rawBytes,
      sha256: manifest.sha256,
      path: manifest.path,
    },
    installChainRead: {
      manifestOk: checks.filter((item) => item.name.startsWith('manifest.')).every((item) => item.ok),
      packBytesOk: checks.filter((item) => item.name.startsWith('pack rawBytes') || item.name.startsWith('pack sha256')).every((item) => item.ok),
      identityOk: checks.filter((item) => item.name.includes('=== manifest')).every((item) => item.ok),
      note: '模块专属契约断言（assertPack / assertPackManifest 的 quiz 分支）由 T-151 实现，本脚本只复核读取顺序与内容规则。',
    },
    counts: {
      questions: questions.length,
      parts: parts.length,
      mediaKeys: Object.keys(media).length,
      mediaFiles: mediaFiles.length,
      byType: questions.reduce((acc, question) => {
        acc[question.type] = (acc[question.type] ?? 0) + 1
        return acc
      }, {}),
    },
    checks,
    warnings,
    errors,
  }

  mkdirSync(dirname(reportPath), { recursive: true })
  writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n')
}

for (const message of warnings) console.log(`WARN ${message}`)
for (const message of errors) console.error(`FAIL ${message}`)
if (errors.length) {
  console.error(`quiz pack check failed: ${errors.length} error(s)`)
  process.exit(1)
}
console.log(
  JSON.stringify(
    {
      dir: relative(root, dir).replace(/\\/g, '/'),
      questions: pack?.questions?.length ?? 0,
      checks: checks.length,
      warnings: warnings.length,
      report: relative(root, reportPath).replace(/\\/g, '/'),
    },
    null,
    2,
  ),
)
