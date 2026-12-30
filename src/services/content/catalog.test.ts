import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase } from '@/platform/idb'
import {
  ensureGamePackId,
  getCurrentPack,
  getGamePackId,
  getPackDetail,
  listPacks,
  resolveGamePackForRoute,
  setCurrentPack,
  setGamePackId,
} from '@/services/content/catalog'
import { getPackMeta } from '@/services/content/read'
import { getLearningSettings, updateLearningSettings } from '@/services/settings'
import { installPackData } from '@/services/content/install'
import { submitFirstAnswer } from '@/services/learning/answer'
import { completeSession } from '@/services/learning/session'

const poolRef = { ver: '2026.12.5.1', sha256: 'b'.repeat(64) }
const pool = {
  ver: '2026.12.5.1',
  count: 4,
  entries: [
    { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple', senses: [{ sid: 's_aaaa', zh: '苹果' }] },
    { eid: 'e_aaaaaaab', slug: 'book', w: 'book', senses: [{ sid: 's_aaab', zh: '书' }] },
    { eid: 'e_aaaaaaac', slug: 'cat', w: 'cat', senses: [{ sid: 's_aaac', zh: '猫' }] },
    { eid: 'e_aaaaaaad', slug: 'dog', w: 'dog', senses: [{ sid: 's_aaad', zh: '狗' }] },
  ],
}
const pack = {
  packId: 'catalog-test',
  version: '1.0.0',
  schemaVersion: 1,
  name: 'Catalog Test',
  modules: ['words'],
  poolRef,
  parts: [
    { partId: 'p1', name: 'Part 1', order: 1 },
    { partId: 'p2', name: 'Part 2', order: 2 },
  ],
  words: [
    { eid: 'e_aaaaaaaa', order: 1, partId: 'p1' },
    { eid: 'e_aaaaaaab', order: 2, partId: 'p1' },
    { eid: 'e_aaaaaaac', order: 3, partId: 'p2' },
    { eid: 'e_aaaaaaad', order: 4, partId: 'p2' },
  ],
}
const packManifest = {
  packId: 'catalog-test',
  version: '1.0.0',
  schemaVersion: 1,
  count: 4,
  sha256: 'a'.repeat(64),
  rawBytes: 1,
  path: 'pack.json',
  poolRef,
  pool: { manifestPath: 'pool.manifest.json', path: 'pool.json' },
}
const poolManifest = { ver: '2026.12.5.1', count: 4, sha256: 'b'.repeat(64), rawBytes: 1 }

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-catalog-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await installPackData(db, { pack, packManifest, pool, poolManifest })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('content catalog service', () => {
  it('lists installed packs with part metadata', async () => {
    await expect(listPacks(db)).resolves.toEqual([
      expect.objectContaining({ packId: 'catalog-test', status: 'installed', wordCount: 4, partCount: 2 }),
    ])
  })

  it('reports the same word counts as getPackMeta so pages never hardcode numbers', async () => {
    const [summary] = await listPacks(db)
    const meta = await getPackMeta(db, 'catalog-test')
    expect(meta).toBeDefined()
    expect(summary?.wordCount).toBe(meta?.wordCount)
    expect(summary?.partCount).toBe(meta?.partCount)
    expect(summary?.parts.map((part) => [part.partId, part.wordCount])).toEqual(
      meta?.parts.map((part) => [part.partId, part.wordCount]),
    )
    // 各 Part 词数相加必须等于总词数（本夹具无未归属词）
    expect(summary?.parts.reduce((sum, part) => sum + part.wordCount, 0)).toBe(summary?.wordCount)
  })

  it('reads pack detail and part progress from seen cards', async () => {
    for (const [index, eid] of ['e_aaaaaaaa', 'e_aaaaaaab'].entries()) {
      await submitFirstAnswer(db, {
        packId: 'catalog-test',
        eid,
        correct: true,
        opId: `op_dev_000${index}_aaaaaa`,
        deviceId: 'dev-test',
        now: 1000 + index,
      })
    }
    const detail = await getPackDetail(db, 'catalog-test')
    expect(detail?.overall).toMatchObject({ total: 4, seen: 2, ratio: 0.5 })
    expect(detail?.parts[0]).toMatchObject({ partId: 'p1', total: 2, seen: 2, ratio: 1, done: true })
    expect(detail?.parts[1]).toMatchObject({ partId: 'p2', total: 2, seen: 0, done: false })
  })

  it('exposes partProgress meta written by session completion', async () => {
    await submitFirstAnswer(db, {
      packId: 'catalog-test',
      eid: 'e_aaaaaaaa',
      correct: true,
      opId: 'op_dev_0010_bbbbbb',
      deviceId: 'dev-test',
      now: 2000,
    })
    await submitFirstAnswer(db, {
      packId: 'catalog-test',
      eid: 'e_aaaaaaab',
      correct: true,
      opId: 'op_dev_0011_cccccc',
      deviceId: 'dev-test',
      now: 2001,
    })
    await completeSession(db, {
      packId: 'catalog-test',
      partId: 'p1',
      kind: 'new',
      summary: { completed: 2, correct: 2, accuracy: 1, skipped: 0, durationMs: 100, weakWords: [] },
      opId: 'op_dev_0012_dddddd',
      deviceId: 'dev-test',
      now: 3000,
    })
    const detail = await getPackDetail(db, 'catalog-test')
    expect(detail?.progressMeta?.parts.p1).toMatchObject({ doneAt: 3000, lastAt: 3000 })
  })

  it('falls back to the first installed pack when none is selected', async () => {
    const current = await getCurrentPack(db)
    expect(current?.packId).toBe('catalog-test')
    expect(current?.meta.wordCount).toBe(4)
    expect(current?.detail.overall).toMatchObject({ total: 4, seen: 0 })
  })

  it('switches the current pack and persists it in learning settings', async () => {
    const view = await setCurrentPack(db, 'catalog-test')
    expect(view.packId).toBe('catalog-test')
    expect(view.meta.partCount).toBe(2)
    const settings = await getLearningSettings(db)
    expect(settings.currentPackId).toBe('catalog-test')
    // 切换后默认包解析为同一个
    await expect(getCurrentPack(db)).resolves.toMatchObject({ packId: 'catalog-test' })
  })

  it('refuses to switch to a pack that is not installed', async () => {
    const before = (await getLearningSettings(db)).currentPackId
    await expect(setCurrentPack(db, 'not-installed')).rejects.toThrow('pack not installed: not-installed')
    // 失败不得改动既有选择
    expect((await getLearningSettings(db)).currentPackId).toBe(before)
  })

  it('game pack pointer is independent from the learning pack (Phase 3A / D-348)', async () => {
    await setCurrentPack(db, 'catalog-test')
    // 未初始化时纯读返回 undefined（不再隐式跟随背词包）
    expect(await getGamePackId(db)).toBeUndefined()
    // 首次进入游戏（或游戏中心）通过 ensureGamePackId 播种并写回游戏指针
    expect(await ensureGamePackId(db)).toBe('catalog-test')
    const settings = await getLearningSettings(db)
    expect(settings.currentGamePackId).toBe('catalog-test')
    // 只写游戏指针，背词指针保持原值
    expect(settings.currentPackId).toBe('catalog-test')
  })

  it('repairs an uninstalled game pack pointer instead of falling back forever (Phase 3A / D-348)', async () => {
    await setCurrentPack(db, 'catalog-test')
    await updateLearningSettings(db, { currentGamePackId: 'ghost-pack' })
    expect(await getGamePackId(db)).toBeUndefined()
    expect(await ensureGamePackId(db)).toBe('catalog-test')
    expect((await getLearningSettings(db)).currentGamePackId).toBe('catalog-test')
  })

  it('syncs the game route pack param with the game pointer (Phase 3A / D-348)', async () => {
    // 有效路由参数（已安装）→ 以路由为准并写回游戏指针
    expect(await resolveGamePackForRoute(db, 'catalog-test')).toBe('catalog-test')
    expect((await getLearningSettings(db)).currentGamePackId).toBe('catalog-test')
    // 无效路由参数（已卸载/不存在）→ 修复为有效游戏词库
    await updateLearningSettings(db, { currentGamePackId: 'ghost-pack' })
    expect(await resolveGamePackForRoute(db, 'ghost-pack')).toBe('catalog-test')
    expect((await getLearningSettings(db)).currentGamePackId).toBe('catalog-test')
  })

  it('refuses to switch the game pack to an uninstalled pack (D-337)', async () => {
    await setCurrentPack(db, 'catalog-test')
    const before = (await getLearningSettings(db)).currentGamePackId
    await expect(setGamePackId(db, 'not-installed')).rejects.toThrow('pack not installed: not-installed')
    expect((await getLearningSettings(db)).currentGamePackId).toBe(before)
  })
})
