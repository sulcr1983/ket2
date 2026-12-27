import {
  assertSpeakingPack,
  assertSpeakingPackManifest,
  assertSpeakingPackMatchesManifest,
  hasSpeakingModule,
  type SpeakingPack,
  type SpeakingPackManifest,
  type SpeakingScene,
} from '@/core/pack'
import { fetchBytes, fetchJson, sha256Hex } from '@/platform/http'
import { get, getAll, idbRequest, txDone } from '@/platform/idb'
import { contentUrl } from '@/platform/content-base'

/** `packs` 店里的口语包记录：与词包 / 真题 / 课文共用店，场景本体在 `speakingScenes`。 */
export interface SpeakingPackRecord {
  packId: string
  version: string
  schemaVersion: number
  name: string
  level: string
  modules: string[]
  status: 'installed' | 'needsUpdate'
  installedAt: number
  sceneCount: number
  turnCount: number
  /** 对方台词音频齐全的轮次数；其余轮次降级纯文本（docs/spec/03 §10.2）。 */
  audioOkCount: number
  /** 安装来源；场景图在包内 `img/`，音频在音频根下。 */
  baseUrl?: string
}

export interface SpeakingPackMeta {
  packId: string
  version: string
  name: string
  level: string
  status: SpeakingPackRecord['status']
  installedAt: number
  sceneCount: number
  turnCount: number
  audioOkCount: number
  baseUrl: string
}

export interface SpeakingSceneRecord {
  sceneId: string
  packId: string
  version: string
  order: number
  scene: SpeakingScene
}

/** 轮次音频地址：`audio` / `sampleAudio` 是音频根下的相对路径（`s/<题目 id>.mp3`）。 */
import { AUDIO_BASE } from '@/platform/audio-base'

export function speakingAudioUrl(path: string, baseUrl = AUDIO_BASE): string {
  return `${baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
}

/** Part 2 场景图地址：`img` 是包内相对路径（`img/<name>.jpg`），按包目录解析。 */
export function speakingImageUrl(img: string, packBaseUrl: string): string {
  return `${contentUrl(packBaseUrl).replace(/\/$/, '')}/${img.replace(/^\//, '')}`
}

export function speakingPackMetaOf(pack: SpeakingPackRecord): SpeakingPackMeta {
  return {
    packId: pack.packId,
    version: pack.version,
    name: pack.name,
    level: pack.level,
    status: pack.status,
    installedAt: pack.installedAt,
    sceneCount: pack.sceneCount,
    turnCount: pack.turnCount,
    audioOkCount: pack.audioOkCount,
    baseUrl: pack.baseUrl ?? `/content/packs/${pack.packId}/${pack.version}`,
  }
}

export async function getInstalledSpeakingPack(
  db: IDBDatabase,
  packId: string,
): Promise<SpeakingPackRecord | undefined> {
  const pack = await get<SpeakingPackRecord>(db, 'packs', packId)
  return pack?.status === 'installed' && hasSpeakingModule(pack) ? pack : undefined
}

export async function getSpeakingPackMeta(
  db: IDBDatabase,
  packId: string,
): Promise<SpeakingPackMeta | undefined> {
  const pack = await getInstalledSpeakingPack(db, packId)
  return pack ? speakingPackMetaOf(pack) : undefined
}

export async function listSpeakingPacks(db: IDBDatabase): Promise<SpeakingPackMeta[]> {
  const packs = await getAll<SpeakingPackRecord>(db, 'packs')
  return packs
    .filter(hasSpeakingModule)
    .map(speakingPackMetaOf)
    .sort((a, b) => a.installedAt - b.installedAt || a.packId.localeCompare(b.packId))
}

export async function getSpeakingScene(
  db: IDBDatabase,
  sceneId: string,
): Promise<SpeakingScene | undefined> {
  const record = await get<SpeakingSceneRecord>(db, 'speakingScenes', sceneId)
  return record?.scene
}

/** 包内场景，按包内顺序。 */
export async function listSpeakingScenes(db: IDBDatabase, packId: string): Promise<SpeakingScene[]> {
  const records = await getAll<SpeakingSceneRecord>(db, 'speakingScenes', packId, 'packId')
  return records.sort((a, b) => a.order - b.order).map((record) => record.scene)
}

export interface SpeakingInstallData {
  pack: SpeakingPack
  packManifest: SpeakingPackManifest
  baseUrl?: string
  now?: number
  /** 测试用：写入一部分场景后中断，验证整包回滚。 */
  faultAfterScenes?: boolean
}

export interface SpeakingInstallResult {
  installed: boolean
  duplicate: boolean
  aborted?: boolean
  packId: string
  version: string
  scenes: number
}

/**
 * 安装口语包：只写 `packs` + `speakingScenes`，不写 `entries`、不碰 `meta.pool`、
 * 不改 `settings.learning.currentPackId`（口语不是词库）。
 * 新版本覆盖同 `sceneId` 的旧场景，并删掉新版本里没有的旧场景；会话与成绩按 `sceneId` 保留。
 */
export async function installSpeakingPackData(
  db: IDBDatabase,
  input: SpeakingInstallData,
): Promise<SpeakingInstallResult> {
  const { pack, packManifest, baseUrl, now = Date.now(), faultAfterScenes = false } = input
  assertSpeakingPack(pack)
  assertSpeakingPackManifest(packManifest)
  assertSpeakingPackMatchesManifest(pack, packManifest)

  const tx = db.transaction(['packs', 'speakingScenes'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const scenes = tx.objectStore('speakingScenes')

  try {
    const existing = (await idbRequest(packs.get(pack.packageId))) as
      | { version?: string; status?: string; modules?: string[] }
      | undefined
    if (existing && !hasSpeakingModule(existing)) {
      throw new Error(`pack id is already used by another module: ${pack.packageId}`)
    }
    if (existing?.version === pack.version && existing.status === 'installed') {
      await done
      return {
        installed: true,
        duplicate: true,
        packId: pack.packageId,
        version: pack.version,
        scenes: pack.scenes.length,
      }
    }

    if (faultAfterScenes) {
      pack.scenes
        .slice(0, Math.ceil(pack.scenes.length / 2))
        .forEach((scene, index) => scenes.put(sceneRecord(pack, scene, index + 1)))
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
        scenes: 0,
      }
    }

    const incoming = new Set(pack.scenes.map((scene) => scene.sceneId))
    const previous = (await idbRequest(
      scenes.index('packId').getAll(pack.packageId),
    )) as SpeakingSceneRecord[]
    // 请求发出后必须立刻挂处理器：等过再挂会错过 success 事件。
    const writes: Promise<unknown>[] = []
    for (const record of previous) {
      if (!incoming.has(record.sceneId)) writes.push(idbRequest(scenes.delete(record.sceneId)))
    }
    for (const scene of pack.scenes) {
      const owner = (await idbRequest(scenes.get(scene.sceneId))) as { packId?: string } | undefined
      if (owner && owner.packId !== pack.packageId) {
        throw new Error(`speaking scene belongs to another pack: ${scene.sceneId}`)
      }
    }

    pack.scenes.forEach((scene, index) => {
      writes.push(idbRequest(scenes.put(sceneRecord(pack, scene, index + 1))))
    })
    const turns = pack.scenes.flatMap((scene) => scene.turns)
    writes.push(
      idbRequest(
        packs.put({
          packId: pack.packageId,
          version: pack.version,
          schemaVersion: pack.schemaVersion ?? 1,
          name: pack.title,
          level: pack.level,
          modules: pack.modules,
          status: 'installed',
          installedAt: now,
          sceneCount: pack.scenes.length,
          turnCount: turns.length,
          audioOkCount: turns.filter((turn) => turn.audio !== '').length,
          ...(baseUrl ? { baseUrl } : {}),
        } satisfies SpeakingPackRecord),
      ),
    )

    await Promise.all(writes)
    await done
    return {
      installed: true,
      duplicate: false,
      packId: pack.packageId,
      version: pack.version,
      scenes: pack.scenes.length,
    }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already completed/aborted
    }
    await done.catch(() => {})
    throw error
  }
}

function sceneRecord(pack: SpeakingPack, scene: SpeakingScene, order: number): SpeakingSceneRecord {
  return {
    sceneId: scene.sceneId,
    packId: pack.packageId,
    version: pack.version,
    order,
    scene,
  }
}

export interface InstallSpeakingFromUrlOptions {
  baseUrl: string
  now?: number
}

export interface UninstallSpeakingResult {
  uninstalled: boolean
  reason?: 'not-installed' | 'not-a-speaking-pack'
  packId: string
  scenes: number
  sessions: number
}

/**
 * 卸载口语包：删 `packs` + `speakingScenes` + 未完成的 `speakingSessions`；
 * **保留** `speakingResults` 与事件——成绩是评分汇总（分数、时间、场景 / 轮次），属学习记录，
 * 与课文进度同口径（`uninstallReadingPack`）。进行中的会话没了场景就打不开，随包一起删。
 */
export async function uninstallSpeakingPack(
  db: IDBDatabase,
  packId: string,
): Promise<UninstallSpeakingResult> {
  const tx = db.transaction(['packs', 'speakingScenes', 'speakingSessions'], 'readwrite')
  const done = txDone(tx)
  const packs = tx.objectStore('packs')
  const scenes = tx.objectStore('speakingScenes')
  const sessions = tx.objectStore('speakingSessions')

  try {
    const pack = (await idbRequest(packs.get(packId))) as { modules?: string[] } | undefined
    if (!pack) {
      await done
      return { uninstalled: false, reason: 'not-installed', packId, scenes: 0, sessions: 0 }
    }
    if (!hasSpeakingModule(pack)) {
      await done
      return { uninstalled: false, reason: 'not-a-speaking-pack', packId, scenes: 0, sessions: 0 }
    }

    const sceneKeys = (await idbRequest(scenes.index('packId').getAllKeys(packId))) as IDBValidKey[]
    const sessionKeys = (await idbRequest(
      sessions.index('packId').getAllKeys(packId),
    )) as IDBValidKey[]
    const writes: Promise<unknown>[] = [
      ...sceneKeys.map((key) => idbRequest(scenes.delete(key))),
      ...sessionKeys.map((key) => idbRequest(sessions.delete(key))),
      idbRequest(packs.delete(packId)),
    ]
    await Promise.all(writes)
    await done
    return { uninstalled: true, packId, scenes: sceneKeys.length, sessions: sessionKeys.length }
  } catch (error) {
    try {
      tx.abort()
    } catch {
      // already completed/aborted
    }
    await done.catch(() => {})
    throw error
  }
}

/** 下载并安装口语包：manifest → pack 字节 → rawBytes / sha256 → 契约 → 入库。 */
export async function installSpeakingPackFromUrl(
  db: IDBDatabase,
  options: InstallSpeakingFromUrlOptions,
): Promise<SpeakingInstallResult> {
  const baseUrl = options.baseUrl.replace(/\/$/, '')
  const manifest = await fetchJson<SpeakingPackManifest>(contentUrl(`${baseUrl}/manifest.json`))
  assertSpeakingPackManifest(manifest)
  const bytes = await fetchBytes(contentUrl(`${baseUrl}/${manifest.path}`))
  if (bytes.byteLength !== manifest.rawBytes) throw new Error('pack rawBytes mismatch')
  if ((await sha256Hex(bytes)) !== manifest.sha256) throw new Error('pack sha256 mismatch')
  const pack = JSON.parse(new TextDecoder().decode(bytes)) as SpeakingPack
  return installSpeakingPackData(db, { pack, packManifest: manifest, baseUrl, now: options.now })
}
