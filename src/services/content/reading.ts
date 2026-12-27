import {
  assertReadingPack,
  assertReadingPackManifest,
  assertReadingPackMatchesManifest,
  hasReadingModule,
  type ReadingPack,
  type ReadingPackManifest,
} from '@/core/pack'
import type { ReadingPassage } from '@/core/reading'
import { fetchBytes, fetchJson, sha256Hex } from '@/platform/http'
import { get, getAll, idbRequest, txDone } from '@/platform/idb'
import { contentUrl } from '@/platform/content-base'

/** `packs` 店里的课文包记录：与词包 / 真题包共用店，课文本体在 `readingPassages`。 */
export interface ReadingPackRecord {
  packId: string
  version: string
  schemaVersion: number
  name: string
  modules: string[]
  status: 'installed' | 'needsUpdate'
  installedAt: number
  poolRef: { ver: string; sha256: string }
  passageCount: number
  sentenceCount: number
  /** 逐句音频齐全的篇数；其余篇降级纯文本（D-176 第 5 条）。 */
  audioOkCount: number
  /** 安装来源；课文包本身不带媒体（音频在音频根下），保留给模块首页展示与排查。 */
  baseUrl?: string
}

export interface ReadingPackMeta {
  packId: string
  version: string
  name: string
  status: ReadingPackRecord['status']
  installedAt: number
  passageCount: number
  sentenceCount: number
  audioOkCount: number
  poolVer: string
}

export interface ReadingPassageRecord {
  passageId: string
  packId: string
  version: string
  order: number
  passage: ReadingPassage
}

/** 逐句音频地址：`audio` 字段是音频根下的相对路径（`passage/<passageId>/<i>.mp3`）。 */
import { AUDIO_BASE } from '@/platform/audio-base'

export function readingAudioUrl(path: string, baseUrl = AUDIO_BASE): string {
  return `${baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
}

export function readingPackMetaOf(pack: ReadingPackRecord): ReadingPackMeta {
  return {
    packId: pack.packId,
    version: pack.version,
    name: pack.name,
    status: pack.status,
    installedAt: pack.installedAt,
    passageCount: pack.passageCount,
    sentenceCount: pack.sentenceCount,
    audioOkCount: pack.audioOkCount,
    poolVer: pack.poolRef.ver,
  }
}

export async function getInstalledReadingPack(
  db: IDBDatabase,
  packId: string,
): Promise<ReadingPackRecord | undefined> {
  const pack = await get<ReadingPackRecord>(db, 'packs', packId)
  return pack?.status === 'installed' && hasReadingModule(pack) ? pack : undefined
}

export async function getReadingPackMeta(
  db: IDBDatabase,
  packId: string,
): Promise<ReadingPackMeta | undefined> {
  const pack = await getInstalledReadingPack(db, packId)
  return pack ? readingPackMetaOf(pack) : undefined
}

export async function listReadingPacks(db: IDBDatabase): Promise<ReadingPackMeta[]> {
  const packs = await getAll<ReadingPackRecord>(db, 'packs')
  return packs
    .filter(hasReadingModule)
    .map(readingPackMetaOf)
    .sort((a, b) => a.installedAt - b.installedAt || a.packId.localeCompare(b.packId))
}

export async function getReadingPassage(
  db: IDBDatabase,
  passageId: string,
): Promise<ReadingPassage | undefined> {
  const record = await get<ReadingPassageRecord>(db, 'readingPassages', passageId)
  return record?.passage
}

/** 包内课文，按包内顺序。 */
export async function listReadingPassages(db: IDBDatabase, packId: string): Promise<ReadingPassage[]> {
  const records = await getAll<ReadingPassageRecord>(db, 'readingPassages', packId, 'packId')
  return records.sort((a, b) => a.order - b.order).map((record) => record.passage)
}

export interface ReadingInstallData {
  pack: ReadingPack
  packManifest: ReadingPackManifest
  baseUrl?: string
  now?: number
  /** 测试用：写入一部分课文后中断，验证整包回滚。 */
  faultAfterPassages?: boolean
}

export interface ReadingInstallResult {
  installed: boolean
  duplicate: boolean
  aborted?: boolean
  packId: string
  version: string
  passages: number
}

/**
 * 安装课文包：只写 `packs` + `readingPassages`，不写 `entries`、不碰 `meta.pool`、
 * 不改 `settings.learning.currentPackId`（课文不是词库）。
 * 新版本覆盖同 `passageId` 的旧课文，并删掉新版本里没有的旧课文；阅读进度按 `packId:passageId` 保留。
 */
export async function installReadingPackData(
  db: IDBDatabase,
  input: ReadingInstallData,
): Promise<ReadingInstallResult> {
  const { pack, packManifest, baseUrl, now = Date.now(), faultAfterPassages = false } = input
  assertReadingPack(pack)
  assertReadingPackManifest(packManifest)
  assertReadingPackMatchesManifest(pack, packManifest)

  const tx = db.transaction(['packs', 'readingPassages'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const passages = tx.objectStore('readingPassages')

  try {
    const existing = (await idbRequest(packs.get(pack.packageId))) as
      | { version?: string; status?: string; modules?: string[] }
      | undefined
    if (existing && !hasReadingModule(existing)) {
      throw new Error(`pack id is already used by another module: ${pack.packageId}`)
    }
    if (existing?.version === pack.version && existing.status === 'installed') {
      await done
      return {
        installed: true,
        duplicate: true,
        packId: pack.packageId,
        version: pack.version,
        passages: pack.passages.length,
      }
    }

    if (faultAfterPassages) {
      pack.passages
        .slice(0, Math.ceil(pack.passages.length / 2))
        .forEach((passage, index) => passages.put(passageRecord(pack, passage, index + 1)))
      tx.abort()
      try {
        await done
      } catch {
        // expected abort
      }
      return {
        installed: false,
        duplicate: false,
        aborted: true,
        packId: pack.packageId,
        version: pack.version,
        passages: 0,
      }
    }

    const incoming = new Set(pack.passages.map((passage) => passage.passageId))
    const previous = (await idbRequest(
      passages.index('packId').getAll(pack.packageId),
    )) as ReadingPassageRecord[]
    // 请求发出后必须立刻挂处理器：等过再挂会错过 success 事件。
    const writes: Promise<unknown>[] = []
    for (const record of previous) {
      if (!incoming.has(record.passageId)) writes.push(idbRequest(passages.delete(record.passageId)))
    }
    for (const passage of pack.passages) {
      const owner = (await idbRequest(passages.get(passage.passageId))) as
        | { packId?: string }
        | undefined
      if (owner && owner.packId !== pack.packageId) {
        throw new Error(`reading passage belongs to another pack: ${passage.passageId}`)
      }
    }

    pack.passages.forEach((passage, index) => {
      writes.push(idbRequest(passages.put(passageRecord(pack, passage, index + 1))))
    })
    writes.push(
      idbRequest(
        packs.put({
          packId: pack.packageId,
          version: pack.version,
          schemaVersion: pack.schemaVersion ?? 1,
          name: pack.title,
          modules: pack.modules,
          status: 'installed',
          installedAt: now,
          poolRef: pack.poolRef,
          passageCount: pack.passages.length,
          sentenceCount: pack.passages.reduce((sum, passage) => sum + passage.sentences.length, 0),
          audioOkCount: pack.passages.filter((passage) => passage.audio.status === 'ok').length,
          ...(baseUrl ? { baseUrl } : {}),
        } satisfies ReadingPackRecord),
      ),
    )

    await Promise.all(writes)
    await done
    return {
      installed: true,
      duplicate: false,
      packId: pack.packageId,
      version: pack.version,
      passages: pack.passages.length,
    }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}

function passageRecord(pack: ReadingPack, passage: ReadingPassage, order: number): ReadingPassageRecord {
  return {
    passageId: passage.passageId,
    packId: pack.packageId,
    version: pack.version,
    order,
    passage,
  }
}

export interface InstallReadingFromUrlOptions {
  baseUrl: string
  now?: number
}

export interface UninstallReadingResult {
  uninstalled: boolean
  reason?: 'not-installed' | 'not-a-reading-pack'
  packId: string
  passages: number
}

/**
 * 卸载课文包（D-194）：删 `packs` + `readingPassages`；**保留** `readingProgress` 与事件。
 *
 * 进度按 `packId:passageId` 记，重装同版本后「读到第 N 句 / 已读完」原样回来
 * （与词包卸载保留学习记录同口径）；课文本体删掉后模块首页回到空态。
 */
export async function uninstallReadingPack(
  db: IDBDatabase,
  packId: string,
): Promise<UninstallReadingResult> {
  const tx = db.transaction(['packs', 'readingPassages'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const passages = tx.objectStore('readingPassages')

  try {
    const pack = (await idbRequest(packs.get(packId))) as { modules?: string[] } | undefined
    if (!pack) {
      await done
      return { uninstalled: false, reason: 'not-installed', packId, passages: 0 }
    }
    if (!hasReadingModule(pack)) {
      await done
      return { uninstalled: false, reason: 'not-a-reading-pack', packId, passages: 0 }
    }

    const keys = (await idbRequest(passages.index('packId').getAllKeys(packId))) as IDBValidKey[]
    const writes: Promise<unknown>[] = [
      ...keys.map((key) => idbRequest(passages.delete(key))),
      idbRequest(packs.delete(packId)),
    ]
    await Promise.all(writes)
    await done
    return { uninstalled: true, packId, passages: keys.length }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already aborted
    }
    await done.catch(() => {})
    throw error
  }
}

/** 下载并安装课文包：manifest → pack 字节 → rawBytes / sha256 → 契约 → 入库。 */
export async function installReadingPackFromUrl(
  db: IDBDatabase,
  options: InstallReadingFromUrlOptions,
): Promise<ReadingInstallResult> {
  const baseUrl = options.baseUrl.replace(/\/$/, '')
  const manifest = await fetchJson<ReadingPackManifest>(contentUrl(`${baseUrl}/manifest.json`))
  assertReadingPackManifest(manifest)
  const bytes = await fetchBytes(contentUrl(`${baseUrl}/${manifest.path}`))
  if (bytes.byteLength !== manifest.rawBytes) throw new Error('pack rawBytes mismatch')
  if ((await sha256Hex(bytes)) !== manifest.sha256) throw new Error('pack sha256 mismatch')
  const pack = JSON.parse(new TextDecoder().decode(bytes)) as ReadingPack
  return installReadingPackData(db, { pack, packManifest: manifest, baseUrl, now: options.now })
}
