/**
 * RECURRING: verify a built reading pack on disk (manifest → pack bytes → passage rules → audio).
 *
 * 按 services/content 安装链路的读取顺序复核产物：manifest.json → manifest.path → rawBytes/sha256
 * → 解析 pack → pack 与 manifest 身份一致（docs/spec/04 §10.1/§10.3）。模块专属契约断言
 * （assertPack / assertPackManifest 的 reading 分支）由 T-155 实现，本脚本不替代它。
 *
 * Usage:
 *   node content/scripts/check-reading-pack.mjs [--dir=public/content/reading/ket-passages-2026/2026.12.15.1]
 *     [--audio-root=public/content/audio] [--report=content/reports/reading-pack-check-<version>.json]
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

const dir = resolve(root, arg('dir', 'public/content/reading/ket-passages-2026/2026.12.15.1'))
const audioRoot = resolve(root, arg('audio-root', 'public/content/audio'))
const reportPath = resolve(root, arg('report', 'content/reports/reading-pack-check-2026.12.15.1.json'))

const PACK_ID = /^[a-z][a-z0-9-]{2,39}$/
const VERSION = /^\d+(?:\.\d+)*$/
const SHA256 = /^[a-f0-9]{64}$/
const EID = /^e_[a-z2-7]{8}$/
const PASSAGE_ID = /^[a-z0-9][a-z0-9-]{1,63}$/
const LEVEL = /^[A-C][12]$/
const AUDIO_PATH = /^passage\/[a-z0-9][a-z0-9-]{1,63}\/\d+\.mp3$/
const REVIEW_STATES = new Set(['pending', 'confirmed'])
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
check(
  'manifest has no poolRef/pool',
  manifest.poolRef === undefined && manifest.pool === undefined,
  '课文包不装词池；带 poolRef 的清单会被当成词包清单',
)

/* ---------- 2. pack 字节（rawBytes / sha256 / 解析） ---------- */

const packPath = join(dir, manifest.path ?? 'pack.json')
const packBytes = existsSync(packPath) ? readFileSync(packPath) : null
check('pack file exists', packBytes !== null, relative(root, packPath))
let pack = null
if (packBytes) {
  check('pack rawBytes matches manifest', packBytes.byteLength === manifest.rawBytes, packBytes.byteLength)
  check('pack sha256 matches manifest', createHash('sha256').update(packBytes).digest('hex') === manifest.sha256)
  try {
    pack = JSON.parse(packBytes.toString('utf8'))
  } catch (error) {
    fail(`pack is not valid JSON: ${error.message}`)
  }
}

let audioFilesChecked = 0
if (pack) {
  /* ---------- 3. pack 头与 manifest 身份 ---------- */

  check('pack.packageId === manifest.packId', pack.packageId === manifest.packId, pack.packageId)
  check('pack.version === manifest.version', pack.version === manifest.version, pack.version)
  check('pack.schemaVersion === manifest.schemaVersion', pack.schemaVersion === manifest.schemaVersion)
  check('pack.title === manifest.name', pack.title === manifest.name, pack.title)
  check('pack.modules includes reading', Array.isArray(pack.modules) && pack.modules.includes('reading'), pack.modules)
  check('pack.passages is array', Array.isArray(pack.passages))
  check('pack.passages length === manifest.count', pack.passages?.length === manifest.count, pack.passages?.length)
  check('pack.poolRef ver numeric', VERSION.test(String(pack.poolRef?.ver ?? '')), pack.poolRef?.ver)
  check('pack.poolRef sha256 hex', SHA256.test(String(pack.poolRef?.sha256 ?? '')))

  /* ---------- 4. 课文规则（docs/spec/04 §10.1/§10.4） ---------- */

  const passages = Array.isArray(pack.passages) ? pack.passages : []
  const ids = new Set()
  const audioRootExists = existsSync(audioRoot)
  if (!audioRootExists) {
    warnings.push(`audio root not found: ${relative(root, audioRoot)}（音频本地保留；跳过音频文件核对）`)
  }
  const missingAudio = []

  for (const passage of passages) {
    const id = passage?.passageId
    if (typeof id !== 'string' || !PASSAGE_ID.test(id)) {
      fail(`passage without a valid passageId: ${JSON.stringify(id)}`)
      continue
    }
    if (ids.has(id)) fail(`duplicate passageId ${id}`)
    ids.add(id)
    if (typeof passage.title !== 'string' || !passage.title.trim()) fail(`${id}: title is empty`)
    if (passage.titleSource !== 'manual') fail(`${id}: titleSource must be manual`)
    if (CURLY.test(String(passage.title ?? ''))) fail(`${id}: title has curly quotes`)
    if (!LEVEL.test(String(passage.level ?? ''))) fail(`${id}: invalid level ${passage.level}`)
    if (typeof passage.topic !== 'string' || !passage.topic) fail(`${id}: topic is empty`)
    if (!Number.isInteger(passage.words) || passage.words <= 0) fail(`${id}: words must be a positive integer`)
    if (passage.audio?.status !== 'ok' && passage.audio?.status !== 'none') {
      fail(`${id}: audio.status must be ok or none`)
    }
    if (passage.audio?.status === 'none' && !passage.audio.reason) fail(`${id}: audio none needs a reason`)
    if (!Array.isArray(passage.sentences) || passage.sentences.length === 0) {
      fail(`${id}: sentences must be a non-empty array`)
      continue
    }

    const sids = new Set()
    passage.sentences.forEach((sentence, index) => {
      const sid = sentence?.sid
      if (sid !== `${id}-s${index}`) fail(`${id}: sentence ${index} sid ${sid} is not <passageId>-s<i>`)
      if (sids.has(sid)) fail(`${id}: duplicate sid ${sid}`)
      sids.add(sid)
      if (sentence?.i !== index) fail(`${id}: sentence ${index} has i=${sentence?.i}`)
      if (typeof sentence?.en !== 'string' || !sentence.en.trim()) fail(`${sid}: en is empty`)
      if (typeof sentence?.zh !== 'string' || !sentence.zh.trim()) fail(`${sid}: zh is empty`)
      if (CURLY.test(String(sentence?.en ?? ''))) fail(`${sid}: en has curly quotes`)

      if (passage.audio?.status === 'ok') {
        if (sentence?.audio !== `passage/${id}/${index}.mp3`) fail(`${sid}: audio path is wrong`)
        if (!AUDIO_PATH.test(String(sentence?.audio ?? ''))) fail(`${sid}: audio path shape is wrong`)
        if (audioRootExists) {
          const file = join(audioRoot, String(sentence?.audio ?? ''))
          if (!existsSync(file)) missingAudio.push(String(sentence?.audio))
          else {
            audioFilesChecked += 1
            if (statSync(file).size === 0) fail(`${sid}: audio file is empty`)
          }
        }
      } else if (sentence?.audio !== '') {
        fail(`${sid}: audio must be empty when the passage has no audio`)
      }

      if (!Array.isArray(sentence?.keyWords)) {
        fail(`${sid}: keyWords must be an array`)
        return
      }
      const eids = new Set()
      for (const word of sentence.keyWords) {
        if (!EID.test(String(word?.eid ?? ''))) fail(`${sid}: keyWord eid is invalid`)
        if (typeof word?.w !== 'string' || !word.w) fail(`${sid}: keyWord w is empty`)
        if (!REVIEW_STATES.has(word?.review)) fail(`${sid}: keyWord review must be pending or confirmed`)
        if (eids.has(word?.eid)) fail(`${sid}: duplicate keyWord eid ${word?.eid}`)
        eids.add(word?.eid)
      }
    })
  }

  check('every declared sentence audio file exists', missingAudio.length === 0, missingAudio.slice(0, 5).join(' | '))

  /* ---------- 5. 报告 ---------- */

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
      packBytesOk: checks
        .filter((item) => item.name.startsWith('pack rawBytes') || item.name.startsWith('pack sha256'))
        .every((item) => item.ok),
      identityOk: checks.filter((item) => item.name.includes('=== manifest')).every((item) => item.ok),
      note: '模块专属契约断言（assertPack / assertPackManifest 的 reading 分支）由 T-155 实现，本脚本只复核读取顺序与内容规则。',
    },
    counts: {
      passages: passages.length,
      sentences: passages.reduce((sum, passage) => sum + (passage?.sentences?.length ?? 0), 0),
      audioOk: passages.filter((passage) => passage?.audio?.status === 'ok').length,
      audioNone: passages.filter((passage) => passage?.audio?.status === 'none').length,
      keyWords: passages.reduce(
        (sum, passage) =>
          sum + (passage?.sentences ?? []).reduce((inner, sentence) => inner + (sentence?.keyWords?.length ?? 0), 0),
        0,
      ),
      keyWordsConfirmed: passages.reduce(
        (sum, passage) =>
          sum +
          (passage?.sentences ?? []).reduce(
            (inner, sentence) =>
              inner + (sentence?.keyWords ?? []).filter((word) => word?.review === 'confirmed').length,
            0,
          ),
        0,
      ),
      audioFilesChecked,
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
  console.error(`reading pack check failed: ${errors.length} error(s)`)
  process.exit(1)
}
console.log(
  JSON.stringify(
    {
      dir: relative(root, dir).replace(/\\/g, '/'),
      passages: pack?.passages?.length ?? 0,
      checks: checks.length,
      warnings: warnings.length,
      report: relative(root, reportPath).replace(/\\/g, '/'),
    },
    null,
    2,
  ),
)
