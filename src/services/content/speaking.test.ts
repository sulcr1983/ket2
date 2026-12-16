import 'fake-indexeddb/auto'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { SpeakingPack, SpeakingPackManifest } from '@/core/pack'
import { sha256Hex } from '@/platform/http'
import { closeDatabase, count, deleteDatabase, get, openDatabase, put } from '@/platform/idb'
import { listAvailablePacks } from '@/services/content/catalog-source'
import { getPack, listPacks } from '@/services/content/catalog'
import { SPEAKING_PACK_SOURCES } from './speaking-source'
import {
  getInstalledSpeakingPack,
  getSpeakingPackMeta,
  getSpeakingScene,
  installSpeakingPackData,
  installSpeakingPackFromUrl,
  listSpeakingPacks,
  listSpeakingScenes,
  speakingAudioUrl,
  speakingImageUrl,
  uninstallSpeakingPack,
} from './speaking'

const speakingPack: SpeakingPack = {
  schemaVersion: 1,
  packageId: 'ket-speaking-2026',
  version: '2026.12.15.1',
  title: 'KET 口语场景',
  level: 'A2',
  modules: ['speaking'],
  scenes: [
    {
      sceneId: 'sp-p1-01',
      mode: 'part1',
      topic: '自我介绍',
      roles: ['examiner', 'child'],
      img: '',
      points: [],
      turns: [
        {
          turnId: 'sp-p1-01-t1',
          itemId: 'p1-01',
          role: 'examiner',
          prompt: "What's your name?",
          sample: 'My name is Xinxin.',
          tip: '',
          tipErr: null,
          audio: 's/p1-01.mp3',
          sampleAudio: 's/p1-01-a.mp3',
        },
        {
          turnId: 'sp-p1-01-t2',
          itemId: 'p1-02',
          role: 'examiner',
          prompt: 'Where do you live?',
          sample: 'I live in Shanghai.',
          tip: '',
          tipErr: null,
          audio: '',
          sampleAudio: '',
        },
      ],
    },
    {
      sceneId: 'sp-p2-01',
      mode: 'part2',
      topic: '生日派对',
      roles: ['partner', 'child'],
      img: 'img/p2-01.jpg',
      points: ['买什么礼物', '在哪里办'],
      turns: [
        {
          turnId: 'sp-p2-01-t1',
          itemId: 'p2-01',
          role: 'partner',
          prompt: 'What present do you want?',
          sample: 'I want a book.',
          tip: '',
          tipErr: null,
          audio: 's/p2-01.mp3',
          sampleAudio: 's/p2-01-a.mp3',
        },
      ],
    },
  ],
}

const speakingManifest: SpeakingPackManifest = {
  packId: 'ket-speaking-2026',
  version: '2026.12.15.1',
  schemaVersion: 1,
  name: 'KET 口语场景',
  count: 2,
  sha256: 'd'.repeat(64),
  rawBytes: 100,
  path: 'pack.json',
}

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-speaking-content-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('speaking pack content service', () => {
  it('installs scenes and a pack record without touching the word pool or learning settings', async () => {
    const result = await installSpeakingPackData(db, {
      pack: speakingPack,
      packManifest: speakingManifest,
      now: 1_000,
    })
    expect(result).toEqual({
      installed: true,
      duplicate: false,
      packId: 'ket-speaking-2026',
      version: '2026.12.15.1',
      scenes: 2,
    })
    expect(await count(db, 'speakingScenes')).toBe(2)
    expect(await count(db, 'entries')).toBe(0)
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'reviews')).toBe(0)
    expect(await get(db, 'meta', 'pool')).toBeUndefined()
    expect(await get(db, 'settings', 'learning')).toBeUndefined()

    const record = await getInstalledSpeakingPack(db, 'ket-speaking-2026')
    expect(record).toMatchObject({
      packId: 'ket-speaking-2026',
      version: '2026.12.15.1',
      name: 'KET 口语场景',
      level: 'A2',
      status: 'installed',
      installedAt: 1_000,
      sceneCount: 2,
      turnCount: 3,
      audioOkCount: 2,
    })
    expect(await getSpeakingPackMeta(db, 'ket-speaking-2026')).toMatchObject({
      sceneCount: 2,
      turnCount: 3,
      audioOkCount: 2,
      baseUrl: '/content/packs/ket-speaking-2026/2026.12.15.1',
    })
    expect(await listSpeakingPacks(db)).toHaveLength(1)

    const scenes = await listSpeakingScenes(db, 'ket-speaking-2026')
    expect(scenes.map((scene) => scene.sceneId)).toEqual(['sp-p1-01', 'sp-p2-01'])
    expect(scenes[1]).toMatchObject({ mode: 'part2', img: 'img/p2-01.jpg' })
    expect((await getSpeakingScene(db, 'sp-p1-01'))?.turns[0]).toMatchObject({
      turnId: 'sp-p1-01-t1',
      audio: 's/p1-01.mp3',
      sampleAudio: 's/p1-01-a.mp3',
    })
    expect(await getSpeakingScene(db, 'nope')).toBeUndefined()
    expect(await listSpeakingScenes(db, 'other-pack')).toEqual([])
  })

  it('is idempotent for a repeated install', async () => {
    await installSpeakingPackData(db, { pack: speakingPack, packManifest: speakingManifest })
    const second = await installSpeakingPackData(db, { pack: speakingPack, packManifest: speakingManifest })
    expect(second).toMatchObject({ installed: true, duplicate: true })
    expect(await count(db, 'speakingScenes')).toBe(2)
  })

  it('rejects a manifest mismatch before writing anything', async () => {
    await expect(
      installSpeakingPackData(db, { pack: speakingPack, packManifest: { ...speakingManifest, count: 3 } }),
    ).rejects.toThrow(/count mismatch/)
    expect(await count(db, 'speakingScenes')).toBe(0)
    expect(await get(db, 'packs', 'ket-speaking-2026')).toBeUndefined()
  })

  it('rolls back every scene if installation is interrupted', async () => {
    const result = await installSpeakingPackData(db, {
      pack: speakingPack,
      packManifest: speakingManifest,
      faultAfterScenes: true,
    })
    expect(result).toMatchObject({ installed: false, duplicate: false, aborted: true })
    expect(await count(db, 'speakingScenes')).toBe(0)
    expect(await get(db, 'packs', 'ket-speaking-2026')).toBeUndefined()
  })

  it('replaces the previous version and drops scenes that are gone', async () => {
    await installSpeakingPackData(db, { pack: speakingPack, packManifest: speakingManifest })
    const next: SpeakingPack = {
      ...speakingPack,
      version: '2026.12.16.1',
      scenes: [{ ...speakingPack.scenes[0]!, topic: '自我介绍（修订）' }],
    }
    await installSpeakingPackData(db, {
      pack: next,
      packManifest: { ...speakingManifest, version: '2026.12.16.1', count: 1 },
    })

    expect((await getInstalledSpeakingPack(db, 'ket-speaking-2026'))?.version).toBe('2026.12.16.1')
    expect(await count(db, 'speakingScenes')).toBe(1)
    expect((await getSpeakingScene(db, 'sp-p1-01'))?.topic).toBe('自我介绍（修订）')
    expect(await getSpeakingScene(db, 'sp-p2-01')).toBeUndefined()
  })

  it('refuses a pack id used by another module and a scene owned by another pack', async () => {
    await put(db, 'packs', {
      packId: 'ket-speaking-2026',
      name: '词库',
      modules: ['words'],
      status: 'installed',
    })
    await expect(
      installSpeakingPackData(db, { pack: speakingPack, packManifest: speakingManifest }),
    ).rejects.toThrow('pack id is already used by another module: ket-speaking-2026')
    expect(await count(db, 'speakingScenes')).toBe(0)

    await put(db, 'packs', {
      packId: 'ket-speaking-2026',
      name: 'KET 口语场景',
      modules: ['speaking'],
      status: 'installed',
      version: '2026.12.1.1',
    })
    await put(db, 'speakingScenes', {
      sceneId: 'sp-p1-01',
      packId: 'other-speaking',
      version: '1.0.0',
      order: 1,
      scene: speakingPack.scenes[0],
    })
    await expect(
      installSpeakingPackData(db, { pack: speakingPack, packManifest: speakingManifest }),
    ).rejects.toThrow('speaking scene belongs to another pack: sp-p1-01')
    expect(await get(db, 'speakingScenes', 'sp-p2-01')).toBeUndefined()
  })

  it('keeps speaking packs out of the word-side catalog', async () => {
    await installSpeakingPackData(db, { pack: speakingPack, packManifest: speakingManifest })
    expect(await listPacks(db)).toEqual([])
    expect(await getPack(db, 'ket-speaking-2026')).toBeUndefined()
    expect(await listAvailablePacks(db, { loadCatalog: async () => undefined })).toEqual([])
  })

  it('builds audio and image urls', () => {
    expect(speakingAudioUrl('s/p1-01.mp3')).toBe('/content/audio/s/p1-01.mp3')
    expect(speakingAudioUrl('/s/p1-01-a.mp3', '/content/audio/')).toBe('/content/audio/s/p1-01-a.mp3')
    expect(speakingImageUrl('img/p2-01.jpg', '/content/packs/ket-speaking-2026/2026.12.15.1/')).toBe(
      '/content/packs/ket-speaking-2026/2026.12.15.1/img/p2-01.jpg',
    )
  })
})

describe('speaking pack install from url', () => {
  const baseUrl = '/content/packs/ket-speaking-2026/2026.12.15.1'
  let originalFetch: typeof fetch

  beforeEach(() => {
    originalFetch = globalThis.fetch
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('verifies bytes and sha before installing, and remembers the source url', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(speakingPack))
    const manifest: SpeakingPackManifest = {
      ...speakingManifest,
      sha256: await sha256Hex(bytes),
      rawBytes: bytes.byteLength,
    }
    globalThis.fetch = (async (url: string) => {
      if (url.endsWith('manifest.json')) {
        return { ok: true, json: async () => manifest } as unknown as Response
      }
      return { ok: true, arrayBuffer: async () => bytes.buffer } as unknown as Response
    }) as typeof fetch

    const result = await installSpeakingPackFromUrl(db, { baseUrl: `${baseUrl}/` })
    expect(result).toMatchObject({ installed: true, duplicate: false, scenes: 2 })
    const record = await getInstalledSpeakingPack(db, 'ket-speaking-2026')
    expect(record?.baseUrl).toBe(baseUrl)
    expect(await count(db, 'speakingScenes')).toBe(2)
  })

  it('refuses a pack whose sha or size does not match the manifest', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(speakingPack))
    const serve = (manifest: SpeakingPackManifest): void => {
      globalThis.fetch = (async (url: string) => {
        if (url.endsWith('manifest.json')) {
          return { ok: true, json: async () => manifest } as unknown as Response
        }
        return { ok: true, arrayBuffer: async () => bytes.buffer } as unknown as Response
      }) as typeof fetch
    }
    serve({ ...speakingManifest, sha256: 'e'.repeat(64), rawBytes: bytes.byteLength })
    await expect(installSpeakingPackFromUrl(db, { baseUrl })).rejects.toThrow('pack sha256 mismatch')
    serve({ ...speakingManifest, sha256: await sha256Hex(bytes), rawBytes: 12 })
    await expect(installSpeakingPackFromUrl(db, { baseUrl })).rejects.toThrow('pack rawBytes mismatch')
    expect(await count(db, 'speakingScenes')).toBe(0)
  })
})

describe('shipped speaking pack', () => {
  it('installs the published pack from public/content/packs and materializes every scene', async () => {
    const source = SPEAKING_PACK_SOURCES[0]
    const dir = resolve(process.cwd(), 'public', source.baseUrl.replace(/^\//, ''))
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as SpeakingPackManifest
    const bytes = readFileSync(join(dir, manifest.path))
    expect(bytes.byteLength).toBe(manifest.rawBytes)
    expect(await sha256Hex(new Uint8Array(bytes))).toBe(manifest.sha256)

    const pack = JSON.parse(bytes.toString('utf8')) as SpeakingPack
    const result = await installSpeakingPackData(db, {
      pack,
      packManifest: manifest,
      baseUrl: source.baseUrl,
    })
    expect(result).toMatchObject({ installed: true, duplicate: false, scenes: manifest.count })

    const scenes = await listSpeakingScenes(db, source.packId)
    const turns = scenes.flatMap((scene) => scene.turns)
    expect(scenes).toHaveLength(manifest.count)
    expect(turns).toHaveLength(120)
    expect(scenes.filter((scene) => scene.mode === 'part2')).toHaveLength(12)
    for (const scene of scenes.filter((item) => item.mode === 'part2')) {
      expect(existsSync(join(dir, scene.img))).toBe(true)
    }
    const meta = await getSpeakingPackMeta(db, source.packId)
    expect(meta?.turnCount).toBe(120)
    expect(meta?.audioOkCount).toBe(turns.filter((turn) => turn.audio !== '').length)
    expect(meta?.baseUrl).toBe(source.baseUrl)
  })
})

describe('speaking pack uninstall', () => {
  it('removes the pack, its scenes and unfinished sessions but keeps results', async () => {
    await installSpeakingPackData(db, { pack: speakingPack, packManifest: speakingManifest, now: 1_000 })
    await put(db, 'speakingSessions', {
      sessionId: 'sp_fixture_1',
      packId: 'ket-speaking-2026',
      packVersion: '2026.12.15.1',
      sceneId: 'sp-p1-01',
      turnIds: ['sp-p1-01-t1'],
      answers: [],
      turnIndex: 0,
      status: 'active',
      startedAt: 2_000,
      updatedAt: 2_000,
    })
    await put(db, 'speakingResults', {
      sessionId: 'sp_fixture_0',
      packId: 'ket-speaking-2026',
      packVersion: '2026.12.15.1',
      sceneId: 'sp-p1-01',
      topic: '自我介绍',
      mode: 'part1',
      total: 2,
      scoredCount: 1,
      score: 80,
      rounds: [],
      unscored: [],
      completedAt: 1_500,
      opId: 'op_fixture_0',
    })

    const result = await uninstallSpeakingPack(db, 'ket-speaking-2026')
    expect(result).toEqual({
      uninstalled: true,
      packId: 'ket-speaking-2026',
      scenes: 2,
      sessions: 1,
    })
    expect(await getInstalledSpeakingPack(db, 'ket-speaking-2026')).toBeUndefined()
    expect(await count(db, 'speakingScenes')).toBe(0)
    expect(await count(db, 'speakingSessions')).toBe(0)
    expect(await count(db, 'speakingResults')).toBe(1)
  })

  it('reports not-installed and refuses a pack that is not a speaking pack', async () => {
    expect(await uninstallSpeakingPack(db, 'nope')).toMatchObject({
      uninstalled: false,
      reason: 'not-installed',
    })
    await put(db, 'packs', {
      packId: 'ket-core',
      name: 'KET 核心',
      modules: ['words'],
      status: 'installed',
      words: [],
    })
    expect(await uninstallSpeakingPack(db, 'ket-core')).toMatchObject({
      uninstalled: false,
      reason: 'not-a-speaking-pack',
    })
    expect(await get(db, 'packs', 'ket-core')).toBeTruthy()
  })
})
