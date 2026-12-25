import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ReadingPack, ReadingPackManifest, SpeakingPack, SpeakingPackManifest } from '@/core/pack'
import { closeDatabase, deleteDatabase, openDatabase } from '@/platform/idb'
import { installReadingPackData, listReadingPassages } from './reading'
import { installSpeakingPackData, getSpeakingScene, listSpeakingScenes } from './speaking'
import { listAvailableReadingPacks } from './reading-source'
import { listAvailableSpeakingPacks } from './speaking-source'
import { listReadingProgress, saveReadingPosition } from '@/services/reading/progress'
import { getLearningSettings, updateLearningSettings } from '@/services/settings'

/** D-268 多包引擎集成测试：两个阅读包 + 两个口语包，切换/进度按包独立、旧 KET 包兼容。 */

function readingPack(packageId: string, passageId: string): ReadingPack {
  return {
    schemaVersion: 1,
    packageId,
    version: '2026.12.1.1',
    title: packageId,
    modules: ['reading'],
    poolRef: { ver: '2026.12.11.3', sha256: 'a'.repeat(64) },
    passages: [
      {
        passageId,
        title: 'T',
        titleSource: 'manual',
        level: 'A2',
        topic: 't',
        words: 5,
        audio: { status: 'none', reason: 'no audio' },
        sentences: [{ sid: `${passageId}-s0`, i: 0, en: 'Hello.', zh: '你好。', audio: '', keyWords: [] }],
      },
    ],
  }
}

function readingManifest(packageId: string): ReadingPackManifest {
  return {
    packId: packageId,
    version: '2026.12.1.1',
    schemaVersion: 1,
    name: packageId,
    count: 1,
    sha256: 'd'.repeat(64),
    rawBytes: 1,
    path: 'pack.json',
  }
}

function speakingPack(packageId: string, sceneId: string, itemId: string): SpeakingPack {
  return {
    schemaVersion: 1,
    packageId,
    version: '2026.12.1.1',
    title: packageId,
    level: 'A2',
    modules: ['speaking'],
    scenes: [
      {
        sceneId,
        mode: 'part1',
        topic: 'T',
        roles: ['examiner', 'child'],
        img: '',
        points: [],
        turns: [
          {
            turnId: `${sceneId}-t1`,
            itemId,
            role: 'examiner',
            prompt: 'Q?',
            sample: 'A.',
            tip: '',
            tipErr: null,
            audio: '',
            sampleAudio: '',
          },
        ],
      },
    ],
  }
}

function speakingManifest(packageId: string): SpeakingPackManifest {
  return {
    packId: packageId,
    version: '2026.12.1.1',
    schemaVersion: 1,
    name: packageId,
    count: 1,
    sha256: 'd'.repeat(64),
    rawBytes: 1,
    path: 'pack.json',
  }
}

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-multipack-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('multi-pack engine (reading + speaking)', () => {
  it('installs 2 reading packs, lists both, keeps passages/progress per pack, persists current pointer', async () => {
    await installReadingPackData(db, { pack: readingPack('r-a', 'a1'), packManifest: readingManifest('r-a'), now: 1_000 })
    await installReadingPackData(db, { pack: readingPack('r-b', 'b1'), packManifest: readingManifest('r-b'), now: 2_000 })

    const list = await listAvailableReadingPacks(db, {
      loadSources: async () => [
        { packId: 'r-a', version: '2026.12.1.1', name: 'r-a', baseUrl: '/content/packs/r-a/2026.12.1.1' },
        { packId: 'r-b', version: '2026.12.1.1', name: 'r-b', baseUrl: '/content/packs/r-b/2026.12.1.1' },
      ],
    })
    expect(list.map((pack) => pack.packId).sort()).toEqual(['r-a', 'r-b'])
    expect(list.every((pack) => pack.state === 'installed')).toBe(true)

    // 内容按包独立
    expect((await listReadingPassages(db, 'r-a')).map((p) => p.passageId)).toEqual(['a1'])
    expect((await listReadingPassages(db, 'r-b')).map((p) => p.passageId)).toEqual(['b1'])

    // 进度按包独立
    await saveReadingPosition(db, { packId: 'r-a', passageId: 'a1', sentenceIndex: 0, now: 3_000 })
    expect(await listReadingProgress(db, 'r-a')).toHaveLength(1)
    expect(await listReadingProgress(db, 'r-b')).toHaveLength(0)

    // 切换持久化：写 currentReadingPackId，不动 currentPackId
    await updateLearningSettings(db, { currentReadingPackId: 'r-b' })
    const settings = await getLearningSettings(db)
    expect(settings.currentReadingPackId).toBe('r-b')
    expect(settings.currentPackId).toBeUndefined()
  })

  it('installs old KET pack AND new ELLLO-style pack side by side; scenes independent; new naming works', async () => {
    await installSpeakingPackData(db, {
      pack: speakingPack('ket-speaking-2026', 'sp-p1-01', 'p1-01'),
      packManifest: speakingManifest('ket-speaking-2026'),
      now: 1_000,
    })
    await installSpeakingPackData(db, {
      pack: speakingPack('elllo-speaking-2026', 'sp-elllo-1451', 'elllo-1451-01'),
      packManifest: speakingManifest('elllo-speaking-2026'),
      now: 2_000,
    })

    const list = await listAvailableSpeakingPacks(db, {
      loadSources: async () => [
        { packId: 'ket-speaking-2026', version: '2026.12.1.1', name: 'KET', baseUrl: '/content/packs/ket-speaking-2026/2026.12.1.1' },
        { packId: 'elllo-speaking-2026', version: '2026.12.1.1', name: 'ELLLO', baseUrl: '/content/packs/elllo-speaking-2026/2026.12.1.1' },
      ],
    })
    expect(list.map((pack) => pack.packId).sort()).toEqual(['elllo-speaking-2026', 'ket-speaking-2026'])
    expect(list.every((pack) => pack.state === 'installed')).toBe(true)

    expect((await listSpeakingScenes(db, 'ket-speaking-2026')).map((s) => s.sceneId)).toEqual(['sp-p1-01'])
    expect((await listSpeakingScenes(db, 'elllo-speaking-2026')).map((s) => s.sceneId)).toEqual(['sp-elllo-1451'])

    // 旧包仍可读；新命名端到端可用
    expect((await getSpeakingScene(db, 'sp-p1-01'))?.turns[0].itemId).toBe('p1-01')
    expect((await getSpeakingScene(db, 'sp-elllo-1451'))?.turns[0].itemId).toBe('elllo-1451-01')

    await updateLearningSettings(db, { currentSpeakingPackId: 'elllo-speaking-2026' })
    expect((await getLearningSettings(db)).currentSpeakingPackId).toBe('elllo-speaking-2026')
  })
})
