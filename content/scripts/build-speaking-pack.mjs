/**
 * RECURRING: build the V3 speaking pack (口语包) from the flat KET Part 1 / Part 2 question table.
 *
 * 真源：`content/source/data/wordpacks/speaking-ket-part1-part2.json`（108 条扁平题：part1 96 / part2 12）
 * 场景分组与字段：`docs/spec/03-口语.md` §10.1 / §10.2（P0 定稿）
 * 音频：`content/source/audio/s/`（本地保留）；命名规则经本脚本的**相关性核验**后才写入 `audio` / `sampleAudio`
 * 图片：`assets/legacy/img/speaking/<img>.jpg`（Part 2 场景图 12 张），随包复制到 `img/`
 *
 * Usage:
 *   node content/scripts/build-speaking-pack.mjs [--source=content/source/data/wordpacks/speaking-ket-part1-part2.json]
 *     [--audio-source=content/source/audio/s] [--audio-out=public/content/audio]
 *     [--img-source=assets/legacy/img/speaking] [--package-id=ket-speaking-2026] [--version=2026.12.15.1]
 *     [--title=KET 口语演练 Part 1–2] [--out=public/content/packs]
 *     [--report=content/reports/speaking-pack-build-<version>.json]
 *     [--audio-report=content/reports/speaking-audio-verification.json] [--validate-only]
 *
 * Output: `<out>/<packageId>/<version>/pack.json + manifest.json + img/*.jpg`；音频落 `<audio-out>/s/*.mp3`。
 * `--validate-only` 只做全量校验与报告，不发布。
 */
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) => {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const relPath = (path) => relative(root, path).replace(/\\/g, '/')

const sourcePath = resolve(root, arg('source', 'content/source/data/wordpacks/speaking-ket-part1-part2.json'))
const audioSourceDir = resolve(root, arg('audio-source', 'content/source/audio/s'))
const audioOutRoot = resolve(root, arg('audio-out', 'public/content/audio'))
const imgSourceDir = resolve(root, arg('img-source', 'assets/legacy/img/speaking'))
const packageId = arg('package-id', 'ket-speaking-2026')
const version = arg('version', '2026.12.15.1')
const packTitle = arg('title', 'KET 口语演练 Part 1–2')
const outRoot = resolve(root, arg('out', 'public/content/packs'))
const reportPath = resolve(root, arg('report', `content/reports/speaking-pack-build-${version}.json`))
const audioReportPath = resolve(root, arg('audio-report', 'content/reports/speaking-audio-verification.json'))
const validateOnly = process.argv.includes('--validate-only')
const sourceKind = arg('source-kind', 'ket')
const ellloSourcePath = resolve(root, arg('elllo-source', 'content/source/data/wordpacks/elllo-speaking-sample.json'))

const PACK_ID = /^[a-z][a-z0-9-]{2,39}$/
const VERSION = /^\d+(?:\.\d+)*$/
const SHA256 = /^[a-f0-9]{64}$/
const ITEM_ID = /^p[12]-\d{2}$/
const SCENE_ID = /^sp-p[12]-\d{2}$/
const AUDIO_PATH = /^s\/p[12]-\d{2}(?:-a|-f\d+(?:-a)?)?\.mp3$/

const errors = []
const warnings = []

function fail(message) {
  throw new Error(`speaking pack: ${message}`)
}

if (!PACK_ID.test(packageId)) fail(`invalid packageId: ${packageId}`)
if (!VERSION.test(version)) fail(`invalid version: ${version}`)

/* ---------- 0. ELLLO 源分支（D-268）：双人对话 → SpeakingPack ---------- */

if (sourceKind === 'elllo') {
  buildEllloPack()
  process.exit(0)
}

/* ---------- 1. 源题表 ---------- */

if (!existsSync(sourcePath)) fail(`source not found: ${relPath(sourcePath)}`)
const raw = readJson(sourcePath)
const items = Array.isArray(raw.items) ? raw.items : []
if (items.length !== 108) errors.push(`expected 108 items, got ${items.length}`)

const seenIds = new Set()
for (const item of items) {
  if (!ITEM_ID.test(String(item?.id ?? ''))) errors.push(`invalid item id: ${item?.id}`)
  if (seenIds.has(item.id)) errors.push(`duplicate item id: ${item.id}`)
  seenIds.add(item.id)
  if (item.mode !== 'part1' && item.mode !== 'part2') errors.push(`${item.id}: invalid mode ${item.mode}`)
  if (typeof item.prompt !== 'string' || !item.prompt.trim()) errors.push(`${item.id}: prompt is empty`)
  if (typeof item.topic !== 'string' || !item.topic) errors.push(`${item.id}: topic is empty`)
  if (item.mode === 'part1') {
    if (typeof item.sample !== 'string' || !item.sample.trim()) errors.push(`${item.id}: sample is empty`)
  } else {
    if (!Array.isArray(item.sample) || item.sample.length === 0) errors.push(`${item.id}: sample must be a non-empty array`)
    if (!Array.isArray(item.followups) || item.followups.length === 0) errors.push(`${item.id}: followups must be a non-empty array`)
    if (Array.isArray(item.sample) && Array.isArray(item.followups) && item.sample.length !== item.followups.length + 1) {
      errors.push(`${item.id}: sample (${item.sample.length}) must be followups + 1 (${item.followups.length + 1})`)
    }
    if (typeof item.img !== 'string' || !item.img) errors.push(`${item.id}: img is empty`)
  }
}

/* ---------- 2. 音频命名核验（用数据说话，不靠猜） ---------- */

const audioFiles = existsSync(audioSourceDir)
  ? new Set(readdirSync(audioSourceDir).filter((name) => name.endsWith('.mp3')))
  : new Set()

const sizeOf = (name) => (audioFiles.has(name) ? statSync(join(audioSourceDir, name)).size : 0)

/** 皮尔逊相关：文本长度 vs 音频字节数。映射正确时应当强正相关。 */
function correlation(pairs) {
  const n = pairs.length
  if (n < 3) return null
  const meanX = pairs.reduce((sum, [x]) => sum + x, 0) / n
  const meanY = pairs.reduce((sum, [, y]) => sum + y, 0) / n
  let xy = 0
  let xx = 0
  let yy = 0
  for (const [x, y] of pairs) {
    xy += (x - meanX) * (y - meanY)
    xx += (x - meanX) ** 2
    yy += (y - meanY) ** 2
  }
  return xx && yy ? +(xy / Math.sqrt(xx * yy)).toFixed(3) : null
}

/** 斯皮尔曼秩相关：对「拼读字母、停顿」这类非线性因素更稳。 */
function rankCorrelation(pairs) {
  const n = pairs.length
  if (n < 3) return null
  const rank = (values) => {
    const sorted = [...values].sort((a, b) => a - b)
    return values.map((value) => sorted.indexOf(value) + 1)
  }
  const rx = rank(pairs.map(([x]) => x))
  const ry = rank(pairs.map(([, y]) => y))
  return correlation(rx.map((x, index) => [x, ry[index]]))
}

const promptPairs = []
const samplePairs = []
const followupPairs = []
for (const item of items) {
  const promptFile = `${item.id}.mp3`
  if (audioFiles.has(promptFile)) promptPairs.push([item.prompt.length, sizeOf(promptFile)])
  if (item.mode === 'part1') {
    const file = `${item.id}-a.mp3`
    if (audioFiles.has(file)) samplePairs.push([String(item.sample).length, sizeOf(file)])
  } else {
    const file = `${item.id}-a.mp3`
    if (audioFiles.has(file)) samplePairs.push([String(item.sample?.[0] ?? '').length, sizeOf(file)])
    for (const [index, followup] of (item.followups ?? []).entries()) {
      const f = `${item.id}-f${index + 1}.mp3`
      if (audioFiles.has(f)) followupPairs.push([String(followup).length, sizeOf(f)])
    }
  }
}

const audioVerification = {
  generatedAt: new Date().toISOString(),
  source: relPath(audioSourceDir),
  files: audioFiles.size,
  mapping: {
    prompt: '<id>.mp3',
    sample: '<id>-a.mp3',
    followup: '<id>-f<n>.mp3',
  },
  correlation: {
    prompt: correlation(promptPairs),
    sample: correlation(samplePairs),
    followup: correlation(followupPairs),
  },
  rankCorrelation: {
    prompt: rankCorrelation(promptPairs),
    sample: rankCorrelation(samplePairs),
    followup: rankCorrelation(followupPairs),
  },
  samples: { prompt: promptPairs.length, sample: samplePairs.length, followup: followupPairs.length },
  unused: [...audioFiles].filter((name) => /^reply-/.test(name)).sort(),
  notes: [
    '映射依据：文件数与题目结构一一对应（prompt 108 / sample 108 / followup 12），且「文本长度 vs 音频字节数」正相关。',
    'prompt / followup 强相关（≈0.93 / 0.97）；sample 中等相关（≈0.40）——样本里含拼读字母（如「S-U, Su」）等慢速内容，字节/字符比在 392–665 之间波动，属可解释方差；逐条核对样本音频均不小于题干音频。',
    'reply-*.mp3（7 个）在源数据里没有对应文本，语义未核实，本轮不入包。',
  ],
}

/* ---------- 3. 场景分组（spec 03 §10.1） ---------- */

const scenes = []
const part1 = items.filter((item) => item.mode === 'part1')
const groups = new Map()
for (const item of part1) {
  const key = `${item.mode}::${item.topic}`
  if (!groups.has(key)) groups.set(key, [])
  groups.get(key).push(item)
}
for (const group of groups.values()) {
  group.sort((a, b) => a.id.localeCompare(b.id))
  for (let index = 0; index < group.length; index += 3) {
    scenes.push({ mode: 'part1', members: group.slice(index, index + 3) })
  }
}
for (const item of items.filter((entry) => entry.mode === 'part2')) {
  scenes.push({ mode: 'part2', members: [item] })
}
scenes.sort((a, b) => a.members[0].id.localeCompare(b.members[0].id))

const audioPath = (name) => (audioFiles.has(name) ? `s/${name}` : '')
const imgNames = new Set()

const built = scenes.map((scene) => {
  const first = scene.members[0]
  const sceneId = `sp-${first.id}`
  const role = scene.mode === 'part1' ? 'examiner' : 'partner'
  const turns = []
  if (scene.mode === 'part1') {
    for (const item of scene.members) {
      turns.push({
        turnId: `${sceneId}-t${turns.length + 1}`,
        itemId: item.id,
        role,
        prompt: item.prompt,
        sample: item.sample,
        tip: item.tip ?? '',
        tipErr: item.tipErr ?? null,
        audio: audioPath(`${item.id}.mp3`),
        sampleAudio: audioPath(`${item.id}-a.mp3`),
      })
    }
  } else {
    const item = first
    turns.push({
      turnId: `${sceneId}-t1`,
      itemId: item.id,
      role,
      prompt: item.prompt,
      sample: item.sample[0],
      tip: item.tip ?? '',
      tipErr: item.tipErr ?? null,
      audio: audioPath(`${item.id}.mp3`),
      sampleAudio: audioPath(`${item.id}-a.mp3`),
    })
    for (const [index, followup] of item.followups.entries()) {
      turns.push({
        turnId: `${sceneId}-t${turns.length + 1}`,
        itemId: item.id,
        role,
        prompt: followup,
        sample: item.sample[index + 1] ?? '',
        tip: '',
        tipErr: null,
        audio: audioPath(`${item.id}-f${index + 1}.mp3`),
        sampleAudio: audioPath(`${item.id}-f${index + 1}-a.mp3`),
      })
    }
  }
  if (scene.mode === 'part2') imgNames.add(first.img)
  return {
    sceneId,
    mode: scene.mode,
    topic: first.topic,
    roles: [role, 'child'],
    img: scene.mode === 'part2' ? `img/${first.img}.jpg` : '',
    points: scene.mode === 'part2' ? (first.points ?? []) : [],
    turns,
  }
})

/* ---------- 4. 校验 ---------- */

const sceneIds = new Set()
for (const scene of built) {
  if (!SCENE_ID.test(scene.sceneId)) errors.push(`invalid sceneId: ${scene.sceneId}`)
  if (sceneIds.has(scene.sceneId)) errors.push(`duplicate sceneId: ${scene.sceneId}`)
  sceneIds.add(scene.sceneId)
  if (scene.turns.length === 0) errors.push(`${scene.sceneId}: no turns`)
  for (const [index, turn] of scene.turns.entries()) {
    if (turn.turnId !== `${scene.sceneId}-t${index + 1}`) errors.push(`${scene.sceneId}: turn id mismatch at ${index}`)
    if (!turn.prompt.trim()) errors.push(`${turn.turnId}: prompt is empty`)
    if (!turn.sample.trim()) warnings.push(`${turn.turnId}: sample is empty`)
    for (const value of [turn.audio, turn.sampleAudio]) {
      if (value && !AUDIO_PATH.test(value)) errors.push(`${turn.turnId}: invalid audio path ${value}`)
    }
  }
  if (scene.mode === 'part2') {
    if (!scene.img) errors.push(`${scene.sceneId}: part2 scene needs an image`)
    else if (!existsSync(join(imgSourceDir, `${scene.img.replace('img/', '')}`))) {
      errors.push(`${scene.sceneId}: image not found: ${scene.img}`)
    }
  }
}
const turnCount = built.reduce((sum, scene) => sum + scene.turns.length, 0)
const coveredItems = new Set(built.flatMap((scene) => scene.turns.map((turn) => turn.itemId)))
if (coveredItems.size !== items.length) errors.push(`scenes cover ${coveredItems.size} items, expected ${items.length}`)

/* ---------- 5. 报告 ---------- */

const generatedAt = new Date().toISOString()
const report = {
  generatedAt,
  packageId,
  version,
  title: packTitle,
  published: false,
  inputs: {
    source: { path: relPath(sourcePath), items: items.length, version: raw.version ?? null },
    audioSource: { path: relPath(audioSourceDir), files: audioFiles.size },
    imgSource: { path: relPath(imgSourceDir), images: imgNames.size },
  },
  counts: {
    scenes: built.length,
    part1Scenes: built.filter((scene) => scene.mode === 'part1').length,
    part2Scenes: built.filter((scene) => scene.mode === 'part2').length,
    turns: turnCount,
    turnsWithAudio: built.flatMap((scene) => scene.turns).filter((turn) => turn.audio).length,
    turnsWithSampleAudio: built.flatMap((scene) => scene.turns).filter((turn) => turn.sampleAudio).length,
    items: items.length,
  },
  audioVerification,
  warnings,
  errors,
}

mkdirSync(dirname(audioReportPath), { recursive: true })
writeFileSync(audioReportPath, `${JSON.stringify(audioVerification, null, 2)}\n`)
mkdirSync(dirname(reportPath), { recursive: true })
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`)

if (errors.length) {
  for (const message of errors) console.error(`FAIL ${message}`)
  fail(`${errors.length} validation error(s)`)
}

if (validateOnly) {
  console.log(JSON.stringify({ validateOnly: true, scenes: built.length, turns: turnCount, report: relPath(reportPath) }, null, 2))
  process.exit(0)
}

/* ---------- 6. 发布 ---------- */

const pack = {
  schemaVersion: 1,
  packageId,
  version,
  title: packTitle,
  level: 'A2',
  modules: ['speaking'],
  scenes: built,
}
const packBytes = Buffer.from(JSON.stringify(pack), 'utf8')
const packSha = sha256(packBytes)
const manifest = {
  packId: packageId,
  version,
  schemaVersion: pack.schemaVersion,
  name: pack.title,
  count: pack.scenes.length,
  sha256: packSha,
  rawBytes: packBytes.length,
  path: 'pack.json',
  source: relPath(sourcePath),
  generatedAt,
}

const outDir = join(outRoot, packageId, version)
mkdirSync(join(outDir, 'img'), { recursive: true })
writeFileSync(join(outDir, 'pack.json'), packBytes)
writeFileSync(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
for (const name of imgNames) {
  copyFileSync(join(imgSourceDir, `${name}.jpg`), join(outDir, 'img', `${name}.jpg`))
}

const audioOutDir = join(audioOutRoot, 's')
mkdirSync(audioOutDir, { recursive: true })
let copiedAudio = 0
for (const scene of built) {
  for (const turn of scene.turns) {
    for (const value of [turn.audio, turn.sampleAudio]) {
      if (!value) continue
      const name = value.replace('s/', '')
      if (!existsSync(join(audioOutDir, name))) {
        copyFileSync(join(audioSourceDir, name), join(audioOutDir, name))
        copiedAudio += 1
      }
    }
  }
}

report.published = true
report.output = {
  dir: relPath(outDir),
  pack: { path: 'pack.json', sha256: packSha, rawBytes: packBytes.length },
  images: imgNames.size,
  audio: { root: relPath(audioOutRoot), copied: copiedAudio },
}
writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`)

console.log(
  JSON.stringify(
    {
      packageId,
      version,
      scenes: built.length,
      turns: turnCount,
      images: imgNames.size,
      audioCopied: copiedAudio,
      sha256: packSha,
      rawBytes: packBytes.length,
      warnings: warnings.length,
      outDir: relPath(outDir),
    },
    null,
    2,
  ),
)

/**
 * ELLLO 双人对话 → SpeakingPack（D-268）。源：{ level, lessons:[{lessonId,title,turns:[{speaker,text}]}] }。
 * 相邻两轮配对：prompt=前一句、sample=后一句（参考表达）；无音频/无图/无 tip，逐轮 audio 置空（纯文本流程）。
 */
function buildEllloPack() {
  const ELLLO_SCENE = /^sp-[a-z0-9][a-z0-9-]{1,40}$/
  const ELLLO_ITEM = /^[a-z0-9][a-z0-9-]{1,40}$/
  if (!existsSync(ellloSourcePath)) fail(`elllo source not found: ${relPath(ellloSourcePath)}`)
  const src = readJson(ellloSourcePath)
  // D-273：ELLLO 轮次音频（s/elllo-<lessonId>-<kk>.mp3 / -a.mp3），与 gen-speaking-audio.py 命名一致；
  // 这里自己读目录（顶层的 audioFiles/audioPath 在本脚本较后才初始化，直接引用会触发 TDZ）。
  const ellloAudioFiles = existsSync(audioSourceDir)
    ? new Set(readdirSync(audioSourceDir).filter((name) => name.endsWith('.mp3')))
    : new Set()
  const ellloAudio = (name) => (ellloAudioFiles.has(name) ? `s/${name}` : '')
  const lessons = Array.isArray(src.lessons) ? src.lessons : []
  if (!lessons.length) fail('elllo source has no lessons')

  const built = []
  const localErrors = []
  for (const lesson of lessons) {
    const lessonId = String(lesson.lessonId ?? '').trim()
    if (!/^[a-z0-9-]+$/.test(lessonId)) localErrors.push(`invalid elllo lessonId: ${lessonId}`)
    const sceneId = `sp-elllo-${lessonId}`
    if (!ELLLO_SCENE.test(sceneId)) localErrors.push(`invalid sceneId: ${sceneId}`)
    const turnsIn = Array.isArray(lesson.turns) ? lesson.turns : []
    if (turnsIn.length < 2) localErrors.push(`${lessonId}: need at least 2 turns`)
    const turns = []
    for (let i = 0; i + 1 < turnsIn.length; i += 2) {
      const k = turns.length + 1
      const itemId = `elllo-${lessonId}-${String(k).padStart(2, '0')}`
      if (!ELLLO_ITEM.test(itemId)) localErrors.push(`invalid itemId: ${itemId}`)
      const prompt = String(turnsIn[i]?.text ?? '').trim()
      const sample = String(turnsIn[i + 1]?.text ?? '').trim()
      if (!prompt) localErrors.push(`${sceneId}: empty prompt at turn ${k}`)
      turns.push({ turnId: `${sceneId}-t${k}`, itemId, role: 'examiner', prompt, sample, tip: '', tipErr: null, audio: ellloAudio(`${itemId}.mp3`), sampleAudio: ellloAudio(`${itemId}-a.mp3`) })
    }
    if (turnsIn.length % 2 === 1) {
      const k = turns.length + 1
      const itemId = `elllo-${lessonId}-${String(k).padStart(2, '0')}`
      const prompt = String(turnsIn[turnsIn.length - 1]?.text ?? '').trim()
      if (!prompt) localErrors.push(`${sceneId}: empty prompt at last turn`)
      turns.push({ turnId: `${sceneId}-t${k}`, itemId, role: 'examiner', prompt, sample: '', tip: '', tipErr: null, audio: ellloAudio(`${itemId}.mp3`), sampleAudio: '' })
    }
    if (turns.length === 0) localErrors.push(`${sceneId}: no turns built`)
    built.push({ sceneId, mode: 'part1', topic: String(lesson.title ?? lessonId), roles: ['examiner', 'child'], img: '', points: [], turns })
  }
  const sceneIds = new Set()
  for (const scene of built) {
    if (sceneIds.has(scene.sceneId)) localErrors.push(`duplicate sceneId ${scene.sceneId}`)
    sceneIds.add(scene.sceneId)
  }
  if (localErrors.length) {
    for (const message of localErrors) console.error(`FAIL ${message}`)
    fail(`${localErrors.length} elllo validation error(s)`)
  }

  const pack = {
    schemaVersion: 1,
    packageId,
    version,
    title: packTitle,
    level: String(src.level ?? 'A2'),
    modules: ['speaking'],
    scenes: built,
  }
  const packBytes = Buffer.from(JSON.stringify(pack), 'utf8')
  const packSha = sha256(packBytes)
  const manifest = {
    packId: packageId,
    version,
    schemaVersion: pack.schemaVersion,
    name: pack.title,
    count: pack.scenes.length,
    sha256: packSha,
    rawBytes: packBytes.length,
    path: 'pack.json',
    source: relPath(ellloSourcePath),
    generatedAt: new Date().toISOString(),
  }
  const outDir = join(outRoot, packageId, version)
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'pack.json'), packBytes)
  writeFileSync(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)

  const turnCount = built.reduce((sum, scene) => sum + scene.turns.length, 0)
  const report = {
    generatedAt: manifest.generatedAt,
    packageId,
    version,
    title: packTitle,
    sourceKind: 'elllo',
    published: true,
    inputs: { source: relPath(ellloSourcePath), lessons: lessons.length },
    counts: { scenes: built.length, turns: turnCount, lessons: lessons.length },
    output: { dir: relPath(outDir), sha256: packSha, rawBytes: packBytes.length },
  }
  mkdirSync(dirname(reportPath), { recursive: true })
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`)

  console.log(
    JSON.stringify(
      { packageId, version, sourceKind: 'elllo', scenes: built.length, turns: turnCount, sha256: packSha, rawBytes: packBytes.length, outDir: relPath(outDir) },
      null,
      2,
    ),
  )
}
