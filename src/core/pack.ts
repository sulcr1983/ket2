import {
  assertQuizQuestion,
  assertQuizQuestions,
  type QuizPackPart,
  type QuizQuestion,
} from './quiz'
import { assertReadingPassage, type ReadingPassage } from './reading'

export interface PackPart {
  partId: string
  name: string
  theme?: string
  order: number
  /** Part 成员（eid 列表）。存在时以它为准，允许一个词属于多个 Part（D-095）。 */
  eids?: string[]
}

export interface PackWord {
  eid: string
  order: number
  task?: string
  partId?: string
}

export interface WordPack {
  packId: string
  version: string
  schemaVersion?: number
  name: string
  modules: string[]
  poolRef: { ver: string; sha256: string }
  parts?: PackPart[]
  words: PackWord[]
}

export interface PackManifest {
  packId: string
  version: string
  schemaVersion?: number
  name?: string
  count: number
  sha256: string
  rawBytes: number
  path: string
  poolRef: { ver: string; sha256: string }
  pool: { manifestPath: string; path: string }
}

export interface PoolSense {
  sid: string
  zh?: string
  pos?: string
  [key: string]: unknown
}

export interface PoolEntry {
  eid: string
  slug: string
  w: string
  zh?: string
  aliases?: string[]
  senses?: PoolSense[]
  deprecated?: boolean
  [key: string]: unknown
}

export interface PoolData {
  poolId?: string
  ver: string
  count: number
  entries: PoolEntry[]
}

export interface PoolManifest {
  ver: string
  count: number
  sha256: string
  rawBytes: number
  gzipBytes?: number
  /** D-242：池以 gzip 发布（绕开 Pages 单文件 25MiB 上限），前端下载后透明解压 */
  encoding?: 'gzip'
  [key: string]: unknown
}

/** 真题包（docs/spec/02 §10.2）：题目原样保留在 `questions`，图片走包内 `media`。 */
export interface QuizPack {
  schemaVersion?: number
  bankId: string
  version: string
  title: string
  level?: string
  modules: string[]
  parts: QuizPackPart[]
  questions: QuizQuestion[]
  media: Record<string, string>
}

/** 真题包清单：没有词池（`poolRef` / `pool`），不写 `entries`。 */
export interface QuizPackManifest {
  packId: string
  version: string
  schemaVersion?: number
  name?: string
  count: number
  sha256: string
  rawBytes: number
  path: string
  source?: string
  generatedAt?: string
}

/**
 * 课文包（docs/spec/04 §10.1、D-187 第 5 条）：课文原样保留在 `passages`；
 * 逐句音频在包外（音频根下的 `passage/<passageId>/<i>.mp3`），`poolRef` 只记重点词候选用的词池版本。
 */
export interface ReadingPack {
  schemaVersion?: number
  packageId: string
  version: string
  title: string
  modules: string[]
  poolRef: { ver: string; sha256: string }
  passages: ReadingPassage[]
}

/** 课文包清单：与真题包清单同形，没有词池。 */
export interface ReadingPackManifest {
  packId: string
  version: string
  schemaVersion?: number
  name?: string
  count: number
  sha256: string
  rawBytes: number
  path: string
  source?: string
  generatedAt?: string
}

/** 口语轮次（docs/spec/03 §10.2）：对方台词 + 参考表达；音频缺失为空串，按无音频降级。 */
export interface SpeakingTurn {
  turnId: string
  itemId: string
  role: string
  prompt: string
  sample: string
  tip: string
  tipErr: string | null
  /** 对方台词音频（音频根下 `s/<id>.mp3`）。 */
  audio: string
  /** 示范回答音频（`s/<id>-a.mp3`）。 */
  sampleAudio: string
}

export interface SpeakingScene {
  sceneId: string
  mode: 'part1' | 'part2'
  topic: string
  roles: string[]
  /** Part 2 场景图（包内相对路径 `img/<name>.jpg`）；Part 1 为空串。 */
  img: string
  points: string[]
  turns: SpeakingTurn[]
}

/** 口语包（docs/spec/03 §10.2）：场景与轮次原样保留在 `scenes`；音频在包外（`/content/audio/s/`）。 */
export interface SpeakingPack {
  schemaVersion?: number
  packageId: string
  version: string
  title: string
  level: string
  modules: string[]
  scenes: SpeakingScene[]
}

/** 口语包清单：与真题 / 课文清单同形，没有词池。 */
export interface SpeakingPackManifest {
  packId: string
  version: string
  schemaVersion?: number
  name?: string
  count: number
  sha256: string
  rawBytes: number
  path: string
  source?: string
  generatedAt?: string
}

const PACK_ID = /^[a-z][a-z0-9-]{2,39}$/
const PART_ID = /^[a-z][a-z0-9-]{0,39}$/
const EID = /^e_[a-z2-7]{8}$/
const SID = /^s_[a-z2-7]{4}$/
const VERSION = /^\d+(?:\.\d+)*$/
const SHA256 = /^[a-f0-9]{64}$/
const MEDIA_PATH = /^media\/[A-Za-z0-9_-]+\.png$/
const SCENE_ID = /^sp-[a-z0-9][a-z0-9-]{1,40}$/
const SPEAKING_ITEM_ID = /^[a-z0-9][a-z0-9-]{1,40}$/
const SPEAKING_AUDIO = /^s\/[A-Za-z0-9_.-]+\.mp3$/
const SPEAKING_IMG = /^img\/[A-Za-z0-9_/-]+\.(?:jpg|jpeg|png|webp)$/

function fail(message: string): never {
  throw new Error(`pack contract: ${message}`)
}

function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} must be object`)
  return value as Record<string, unknown>
}

function string(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value) fail(`${label} must be non-empty string`)
  return value
}

function number(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) fail(`${label} must be a finite number`)
  return value
}

function assertSchemaVersion(value: unknown, label: string): void {
  if (value === undefined) return
  const schemaVersion = number(value, label)
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
    fail(`${label} must be a positive integer`)
  }
}

function modulesOf(value: unknown): unknown[] | undefined {
  const modules = (value as { modules?: unknown } | null | undefined)?.modules
  return Array.isArray(modules) ? modules : undefined
}

/** 词包判定：没有 `modules` 的旧记录按词包处理；真题包必须显式声明 `quiz`。 */
export function hasWordModule(value: unknown): boolean {
  const modules = modulesOf(value)
  return modules === undefined || modules.includes('words')
}

export function hasQuizModule(value: unknown): boolean {
  return modulesOf(value)?.includes('quiz') === true
}

export function hasReadingModule(value: unknown): boolean {
  return modulesOf(value)?.includes('reading') === true
}

export function hasSpeakingModule(value: unknown): boolean {
  return modulesOf(value)?.includes('speaking') === true
}

export function assertWordPackManifest(value: unknown): asserts value is PackManifest {
  const manifest = object(value, 'manifest')
  string(manifest.packId, 'manifest.packId')
  string(manifest.version, 'manifest.version')
  assertSchemaVersion(manifest.schemaVersion, 'manifest.schemaVersion')
  number(manifest.count, 'manifest.count')
  if (!SHA256.test(string(manifest.sha256, 'manifest.sha256'))) fail('manifest.sha256 must be sha256 hex')
  number(manifest.rawBytes, 'manifest.rawBytes')
  string(manifest.path, 'manifest.path')
  const poolRef = object(manifest.poolRef, 'manifest.poolRef')
  if (!VERSION.test(string(poolRef.ver, 'manifest.poolRef.ver'))) fail('manifest.poolRef.ver must be numeric')
  if (!SHA256.test(string(poolRef.sha256, 'manifest.poolRef.sha256'))) fail('manifest.poolRef.sha256 must be sha256 hex')
  const pool = object(manifest.pool, 'manifest.pool')
  string(pool.manifestPath, 'manifest.pool.manifestPath')
  string(pool.path, 'manifest.pool.path')
}

export function assertQuizPackManifest(value: unknown): asserts value is QuizPackManifest {
  const manifest = object(value, 'manifest')
  string(manifest.packId, 'manifest.packId')
  string(manifest.version, 'manifest.version')
  assertSchemaVersion(manifest.schemaVersion, 'manifest.schemaVersion')
  number(manifest.count, 'manifest.count')
  if (!SHA256.test(string(manifest.sha256, 'manifest.sha256'))) fail('manifest.sha256 must be sha256 hex')
  number(manifest.rawBytes, 'manifest.rawBytes')
  string(manifest.path, 'manifest.path')
}

/** 课文包清单：与真题包清单同形，但绝不能带词池（带 `poolRef` 会被 `assertPackManifest` 当成词包清单）。 */
export function assertReadingPackManifest(value: unknown): asserts value is ReadingPackManifest {
  assertQuizPackManifest(value)
  const manifest = value as unknown as Record<string, unknown>
  if (manifest.poolRef !== undefined || manifest.pool !== undefined) {
    fail('reading manifest must not carry a pool')
  }
}

/** 口语包清单：与真题 / 课文清单同形，同样不能带词池。 */
export function assertSpeakingPackManifest(value: unknown): asserts value is SpeakingPackManifest {
  assertQuizPackManifest(value)
  const manifest = value as unknown as Record<string, unknown>
  if (manifest.poolRef !== undefined || manifest.pool !== undefined) {
    fail('speaking manifest must not carry a pool')
  }
}

/** 按 `modules` 分派（D-175 第 1 条）：带 `poolRef` 的是词包清单，否则是真题包清单。 */
export function assertPackManifest(
  value: unknown,
): asserts value is PackManifest | QuizPackManifest | ReadingPackManifest {
  const manifest = object(value, 'manifest')
  if (manifest.poolRef !== undefined) {
    assertWordPackManifest(manifest)
    return
  }
  // 真题与课文清单同形（都没有词池）；具体模块由 assertPack 按 modules 分派。
  assertQuizPackManifest(manifest)
}

export function assertWordPack(value: unknown): asserts value is WordPack {
  const pack = object(value, 'pack')
  // 先判模块：真题包没有 packId/words，在这里就以词包口径拒绝。
  if (!Array.isArray(pack.modules) || !pack.modules.includes('words')) fail('pack.modules must include words')
  if (!PACK_ID.test(string(pack.packId, 'pack.packId'))) fail('invalid packId')
  string(pack.version, 'pack.version')
  assertSchemaVersion(pack.schemaVersion, 'pack.schemaVersion')
  string(pack.name, 'pack.name')
  const poolRef = object(pack.poolRef, 'pack.poolRef')
  if (!VERSION.test(string(poolRef.ver, 'pack.poolRef.ver'))) fail('pack.poolRef.ver must be numeric')
  if (!SHA256.test(string(poolRef.sha256, 'pack.poolRef.sha256'))) fail('pack.poolRef.sha256 must be sha256 hex')

  const partIds = new Set<string>()
  let usesPartEids = false
  if (pack.parts !== undefined) {
    if (!Array.isArray(pack.parts) || pack.parts.length === 0) fail('pack.parts must be a non-empty array')
    if (pack.parts.some((raw) => raw && typeof raw === 'object' && Array.isArray((raw as PackPart).eids))) {
      usesPartEids = true
    }
    pack.parts.forEach((raw, index) => {
      const part = object(raw, `pack.parts[${index}]`)
      const partId = string(part.partId, `pack.parts[${index}].partId`)
      if (!PART_ID.test(partId)) fail(`invalid partId at ${index}`)
      if (partIds.has(partId)) fail('duplicate partId in pack')
      partIds.add(partId)
      string(part.name, `pack.parts[${index}].name`)
      if (part.theme !== undefined) string(part.theme, `pack.parts[${index}].theme`)
      if (part.order !== index + 1) fail('pack.parts order must be 1..n')
      if (part.eids !== undefined) {
        if (!Array.isArray(part.eids) || part.eids.length === 0) fail(`pack.parts[${index}].eids must be non-empty`)
        const seenPartEids = new Set<string>()
        part.eids.forEach((eid, eidIndex) => {
          if (!EID.test(string(eid, `pack.parts[${index}].eids[${eidIndex}]`))) {
            fail(`invalid eid in pack.parts[${index}].eids`)
          }
          if (seenPartEids.has(eid as string)) fail(`duplicate eid in pack.parts[${index}]`)
          seenPartEids.add(eid as string)
        })
      }
    })
  }

  if (!Array.isArray(pack.words) || pack.words.length === 0) fail('pack.words must be non-empty')
  const seen = new Set<string>()
  pack.words.forEach((raw, index) => {
    const word = object(raw, `pack.words[${index}]`)
    if (!EID.test(string(word.eid, `pack.words[${index}].eid`))) fail(`invalid eid at ${index}`)
    if (word.task !== undefined && (typeof word.task !== 'string' || !word.task || word.task.includes(':'))) {
      fail(`invalid task at ${index}`)
    }
    if (word.partId !== undefined) {
      if (partIds.size === 0) fail(`word partId without pack.parts at ${index}`)
      const partId = string(word.partId, `pack.words[${index}].partId`)
      if (!PART_ID.test(partId)) fail(`invalid word partId at ${index}`)
      if (!partIds.has(partId)) fail(`unknown partId at ${index}: ${partId}`)
    } else if (partIds.size > 0 && !usesPartEids) {
      fail(`word missing partId at ${index}`)
    }
    if (word.order !== index + 1) fail('pack.words order must be 1..n')
    if (seen.has(word.eid as string)) fail('duplicate eid in pack')
    seen.add(word.eid as string)
  })

  // Part 的 eids 必须都能在 words 中找到（D-095）
  if (usesPartEids) {
    for (const raw of pack.parts ?? []) {
      const part = raw as PackPart
      for (const eid of part.eids ?? []) {
        if (!seen.has(eid)) fail(`part ${part.partId} references unknown eid: ${eid}`)
      }
    }
  }
}

export function assertQuizPack(value: unknown): asserts value is QuizPack {
  const pack = object(value, 'pack')
  if (!PACK_ID.test(string(pack.bankId, 'pack.bankId'))) fail('invalid bankId')
  if (!VERSION.test(string(pack.version, 'pack.version'))) fail('pack.version must be numeric')
  assertSchemaVersion(pack.schemaVersion, 'pack.schemaVersion')
  string(pack.title, 'pack.title')
  if (pack.level !== undefined) string(pack.level, 'pack.level')
  if (!Array.isArray(pack.modules) || !pack.modules.includes('quiz')) fail('pack.modules must include quiz')
  if (!Array.isArray(pack.parts) || pack.parts.length === 0) fail('pack.parts must be a non-empty array')
  if (!Array.isArray(pack.questions) || pack.questions.length === 0) {
    fail('pack.questions must be a non-empty array')
  }
  const questions = pack.questions as QuizQuestion[]
  questions.forEach((raw, index) => assertQuizQuestion(raw, `pack.questions[${index}]`))
  assertQuizQuestions(questions, pack.parts as QuizPackPart[])

  const media = object(pack.media, 'pack.media')
  for (const [key, path] of Object.entries(media)) {
    if (typeof path !== 'string' || !MEDIA_PATH.test(path)) fail(`invalid media path: ${key}`)
  }
  for (const question of questions) {
    if (!question.image) continue
    if (typeof media[`img_${question.image}`] !== 'string') {
      fail(`question ${question.id} has no media entry for ${question.image}`)
    }
  }
}

export function assertReadingPack(value: unknown): asserts value is ReadingPack {
  const pack = object(value, 'pack')
  if (!PACK_ID.test(string(pack.packageId, 'pack.packageId'))) fail('invalid packageId')
  if (!VERSION.test(string(pack.version, 'pack.version'))) fail('pack.version must be numeric')
  assertSchemaVersion(pack.schemaVersion, 'pack.schemaVersion')
  string(pack.title, 'pack.title')
  if (!Array.isArray(pack.modules) || !pack.modules.includes('reading')) {
    fail('pack.modules must include reading')
  }
  const poolRef = object(pack.poolRef, 'pack.poolRef')
  if (!VERSION.test(string(poolRef.ver, 'pack.poolRef.ver'))) fail('pack.poolRef.ver must be numeric')
  if (!SHA256.test(string(poolRef.sha256, 'pack.poolRef.sha256'))) {
    fail('pack.poolRef.sha256 must be sha256 hex')
  }
  const passages = pack.passages
  if (!Array.isArray(passages) || passages.length === 0) fail('pack.passages must be a non-empty array')
  const ids = new Set<string>()
  passages.forEach((raw, index) => {
    assertReadingPassage(raw, `pack.passages[${index}]`)
    const id = (raw as ReadingPassage).passageId
    if (ids.has(id)) fail(`duplicate passageId: ${id}`)
    ids.add(id)
  })
}

export function assertSpeakingPack(value: unknown): asserts value is SpeakingPack {
  const pack = object(value, 'pack')
  if (!PACK_ID.test(string(pack.packageId, 'pack.packageId'))) fail('invalid packageId')
  if (!VERSION.test(string(pack.version, 'pack.version'))) fail('pack.version must be numeric')
  assertSchemaVersion(pack.schemaVersion, 'pack.schemaVersion')
  string(pack.title, 'pack.title')
  string(pack.level, 'pack.level')
  if (!Array.isArray(pack.modules) || !pack.modules.includes('speaking')) {
    fail('pack.modules must include speaking')
  }
  const scenes = pack.scenes
  if (!Array.isArray(scenes) || scenes.length === 0) fail('pack.scenes must be a non-empty array')
  const ids = new Set<string>()
  scenes.forEach((raw, index) => {
    const scene = object(raw, `pack.scenes[${index}]`)
    const sceneId = string(scene.sceneId, `pack.scenes[${index}].sceneId`)
    if (!SCENE_ID.test(sceneId)) fail(`invalid sceneId: ${sceneId}`)
    if (ids.has(sceneId)) fail(`duplicate sceneId: ${sceneId}`)
    ids.add(sceneId)
    if (scene.mode !== 'part1' && scene.mode !== 'part2') fail(`${sceneId}: mode must be part1 or part2`)
    string(scene.topic, `${sceneId}.topic`)
    if (!Array.isArray(scene.roles) || scene.roles.length !== 2) fail(`${sceneId}: roles must have two entries`)
    if (typeof scene.img !== 'string') fail(`${sceneId}: img must be string`)
    if (scene.mode === 'part2') {
      if (!SPEAKING_IMG.test(scene.img)) fail(`${sceneId}: part2 scene needs img/<name>.jpg`)
    } else if (scene.img !== '') {
      fail(`${sceneId}: part1 scene must not have an image`)
    }
    if (!Array.isArray(scene.points)) fail(`${sceneId}: points must be array`)
    const turns = scene.turns
    if (!Array.isArray(turns) || turns.length === 0) fail(`${sceneId}: turns must be a non-empty array`)
    turns.forEach((rawTurn, turnIndex) => {
      const turn = object(rawTurn, `${sceneId}.turns[${turnIndex}]`)
      const expected = `${sceneId}-t${turnIndex + 1}`
      if (turn.turnId !== expected) fail(`${sceneId}: turn id must be ${expected}`)
      if (!SPEAKING_ITEM_ID.test(string(turn.itemId, `${expected}.itemId`))) fail(`${expected}: invalid itemId`)
      string(turn.role, `${expected}.role`)
      string(turn.prompt, `${expected}.prompt`)
      if (typeof turn.sample !== 'string') fail(`${expected}: sample must be string`)
      if (typeof turn.tip !== 'string') fail(`${expected}: tip must be string`)
      if (turn.tipErr !== null && typeof turn.tipErr !== 'string') fail(`${expected}: tipErr must be string or null`)
      for (const label of ['audio', 'sampleAudio'] as const) {
        const value = turn[label]
        if (typeof value !== 'string') fail(`${expected}: ${label} must be string`)
        if (value !== '' && !SPEAKING_AUDIO.test(value)) fail(`${expected}: invalid ${label} ${value}`)
      }
    })
  })
}

/** 按 `modules` 分派（D-175 第 1 条）：词包不再要求所有包都有 `words` 与词池。 */
export function assertPack(value: unknown): asserts value is WordPack | QuizPack | ReadingPack | SpeakingPack {
  if (hasQuizModule(value)) {
    assertQuizPack(value)
    return
  }
  if (hasReadingModule(value)) {
    assertReadingPack(value)
    return
  }
  if (hasSpeakingModule(value)) {
    assertSpeakingPack(value)
    return
  }
  assertWordPack(value)
}

export function assertPoolManifest(value: unknown): asserts value is PoolManifest {
  const manifest = object(value, 'pool manifest')
  if (!VERSION.test(string(manifest.ver, 'pool manifest.ver'))) fail('pool ver must be numeric')
  number(manifest.count, 'pool manifest.count')
  if (!SHA256.test(string(manifest.sha256, 'pool manifest.sha256'))) fail('pool sha256 must be sha256 hex')
  number(manifest.rawBytes, 'pool manifest.rawBytes')
  const gzipBytes = manifest.gzipBytes
  if (gzipBytes !== undefined && gzipBytes !== null) {
    const parsed = number(gzipBytes, 'pool manifest.gzipBytes')
    if (parsed <= 0) fail('pool manifest.gzipBytes must be positive')
  }
}

export function assertPool(value: unknown): asserts value is PoolData {
  const pool = object(value, 'pool')
  if (!VERSION.test(string(pool.ver, 'pool.ver'))) fail('pool ver must be numeric')
  number(pool.count, 'pool.count')
  if (!Array.isArray(pool.entries)) fail('pool.entries must be array')
  if (pool.entries.length !== pool.count) fail('pool count does not match entries')
  const seen = new Set<string>()
  for (const [index, raw] of pool.entries.entries()) {
    const entry = object(raw, `pool.entries[${index}]`)
    const eid = string(entry.eid, `pool.entries[${index}].eid`)
    if (!EID.test(eid)) fail(`invalid eid at pool entry ${index}`)
    string(entry.slug, `pool.entries[${index}].slug`)
    string(entry.w, `pool.entries[${index}].w`)
    if (seen.has(eid)) fail('duplicate eid in pool')
    seen.add(eid)
    if (entry.senses !== undefined) {
      if (!Array.isArray(entry.senses)) fail(`senses at ${index} must be array`)
      for (const sense of entry.senses) {
        const item = object(sense, `pool.entries[${index}].sense`)
        if (!SID.test(string(item.sid, `pool.entries[${index}].sense.sid`))) fail(`invalid sid at pool entry ${index}`)
      }
    }
  }
}

export function assertQuizPackMatchesManifest(pack: QuizPack, manifest: QuizPackManifest): void {
  if (pack.bankId !== manifest.packId) fail('packId mismatch')
  if (pack.version !== manifest.version) fail('version mismatch')
  if ((pack.schemaVersion ?? 1) !== (manifest.schemaVersion ?? 1)) fail('schemaVersion mismatch')
  if (pack.questions.length !== manifest.count) fail('count mismatch')
}

export function assertReadingPackMatchesManifest(pack: ReadingPack, manifest: ReadingPackManifest): void {
  if (pack.packageId !== manifest.packId) fail('packId mismatch')
  if (pack.version !== manifest.version) fail('version mismatch')
  if ((pack.schemaVersion ?? 1) !== (manifest.schemaVersion ?? 1)) fail('schemaVersion mismatch')
  if (pack.passages.length !== manifest.count) fail('count mismatch')
}

export function assertSpeakingPackMatchesManifest(pack: SpeakingPack, manifest: SpeakingPackManifest): void {
  if (pack.packageId !== manifest.packId) fail('packId mismatch')
  if (pack.version !== manifest.version) fail('version mismatch')
  if ((pack.schemaVersion ?? 1) !== (manifest.schemaVersion ?? 1)) fail('schemaVersion mismatch')
  if (pack.scenes.length !== manifest.count) fail('count mismatch')
}

export function assertPackMatchesManifest(
  pack: WordPack | QuizPack | ReadingPack | SpeakingPack,
  manifest: PackManifest | QuizPackManifest | ReadingPackManifest | SpeakingPackManifest,
): void {
  if (hasQuizModule(pack)) {
    assertQuizPackMatchesManifest(pack as QuizPack, manifest as QuizPackManifest)
    return
  }
  if (hasReadingModule(pack)) {
    assertReadingPackMatchesManifest(pack as ReadingPack, manifest as ReadingPackManifest)
    return
  }
  if (hasSpeakingModule(pack)) {
    assertSpeakingPackMatchesManifest(pack as SpeakingPack, manifest as SpeakingPackManifest)
    return
  }
  const wordPack = pack as WordPack
  const wordManifest = manifest as PackManifest
  if (wordPack.packId !== wordManifest.packId) fail('packId mismatch')
  if (wordPack.version !== wordManifest.version) fail('version mismatch')
  if ((wordPack.schemaVersion ?? 1) !== (wordManifest.schemaVersion ?? 1)) fail('schemaVersion mismatch')
  if (wordPack.words.length !== wordManifest.count) fail('count mismatch')
  const poolRef = object(wordManifest.poolRef, 'manifest.poolRef')
  if (wordPack.poolRef.ver !== poolRef.ver || wordPack.poolRef.sha256 !== poolRef.sha256) {
    fail('poolRef mismatch')
  }
}

export function compareVersions(a: string, b: string): number {
  if (!VERSION.test(a) || !VERSION.test(b)) throw new Error('version must be numeric')
  const left = a.split('.').map(Number)
  const right = b.split('.').map(Number)
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    const x = left[index] ?? 0
    const y = right[index] ?? 0
    if (x !== y) return x > y ? 1 : -1
  }
  return 0
}

export function assertPackCoverage(pack: WordPack, pool: PoolData): void {
  if (pool.ver !== pack.poolRef.ver) fail('pool version mismatch')
  const eids = new Set(pool.entries.map((entry) => entry.eid))
  const missing = pack.words.map((word) => word.eid).filter((eid) => !eids.has(eid))
  if (missing.length) fail(`pack entries missing from pool: ${missing.join(',')}`)
}

export function entryForEid(pool: PoolData, eid: string): PoolEntry {
  const entry = pool.entries.find((item) => item.eid === eid)
  if (!entry) fail(`entry not found: ${eid}`)
  return entry
}
