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
  [key: string]: unknown
}

const PACK_ID = /^[a-z][a-z0-9-]{2,39}$/
const PART_ID = /^[a-z][a-z0-9-]{0,39}$/
const EID = /^e_[a-z2-7]{8}$/
const SID = /^s_[a-z2-7]{4}$/
const VERSION = /^\d+(?:\.\d+)*$/
const SHA256 = /^[a-f0-9]{64}$/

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

export function assertPackManifest(value: unknown): asserts value is PackManifest {
  const manifest = object(value, 'manifest')
  string(manifest.packId, 'manifest.packId')
  string(manifest.version, 'manifest.version')
  if (manifest.schemaVersion !== undefined) {
    const schemaVersion = number(manifest.schemaVersion, 'manifest.schemaVersion')
    if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
      fail('manifest.schemaVersion must be a positive integer')
    }
  }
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

export function assertPack(value: unknown): asserts value is WordPack {
  const pack = object(value, 'pack')
  if (!PACK_ID.test(string(pack.packId, 'pack.packId'))) fail('invalid packId')
  string(pack.version, 'pack.version')
  if (pack.schemaVersion !== undefined) {
    const schemaVersion = number(pack.schemaVersion, 'pack.schemaVersion')
    if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
      fail('pack.schemaVersion must be a positive integer')
    }
  }
  string(pack.name, 'pack.name')
  if (!Array.isArray(pack.modules) || !pack.modules.includes('words')) fail('pack.modules must include words')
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

export function assertPoolManifest(value: unknown): asserts value is PoolManifest {
  const manifest = object(value, 'pool manifest')
  if (!VERSION.test(string(manifest.ver, 'pool manifest.ver'))) fail('pool ver must be numeric')
  number(manifest.count, 'pool manifest.count')
  if (!SHA256.test(string(manifest.sha256, 'pool manifest.sha256'))) fail('pool sha256 must be sha256 hex')
  number(manifest.rawBytes, 'pool manifest.rawBytes')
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

export function assertPackMatchesManifest(pack: WordPack, manifest: PackManifest): void {
  if (pack.packId !== manifest.packId) fail('packId mismatch')
  if (pack.version !== manifest.version) fail('version mismatch')
  if ((pack.schemaVersion ?? 1) !== (manifest.schemaVersion ?? 1)) fail('schemaVersion mismatch')
  if (pack.words.length !== manifest.count) fail('count mismatch')
  if (pack.poolRef.ver !== manifest.poolRef.ver || pack.poolRef.sha256 !== manifest.poolRef.sha256) {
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
