import { afterEach, describe, expect, it, vi } from 'vitest'
import type { StorePack } from './store-source'

vi.mock('./store-source', () => ({ listStorePacks: vi.fn() }))
vi.mock('./download', () => ({ downloadPack: vi.fn() }))
vi.mock('./quiz', () => ({ installQuizPackFromUrl: vi.fn() }))
vi.mock('./reading', () => ({ installReadingPackFromUrl: vi.fn() }))
vi.mock('./speaking', () => ({ installSpeakingPackFromUrl: vi.fn() }))

import { listStorePacks } from './store-source'
import { downloadPack } from './download'
import { installQuizPackFromUrl } from './quiz'
import { installReadingPackFromUrl } from './reading'
import { installSpeakingPackFromUrl } from './speaking'
import { autoUpdateInstalledPacks, isAutoUpdating } from './auto-update'

const db = {} as IDBDatabase

function pack(over: Partial<StorePack> & { packId: string }): StorePack {
  return {
    name: over.packId,
    version: '2026.12.24.1',
    baseUrl: `/content/packs/${over.packId}/2026.12.24.1`,
    state: 'needsUpdate',
    count: 0,
    desc: '',
    ...over,
  }
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('content auto-update (D-276)', () => {
  it('upgrades every needsUpdate pack across all four kinds and routes each to its installer', async () => {
    vi.mocked(listStorePacks).mockResolvedValue([
      pack({ packId: 'ket-core-parts' }),
      pack({ packId: 'ket-reading-2026', module: 'quiz' }),
      pack({ packId: 'ket-reading-a2-2026', module: 'reading' }),
      pack({ packId: 'elllo-speaking-2026', module: 'speaking' }),
      // 已最新 / 从未安装：都不该动
      pack({ packId: 'ket-official', state: 'installed' }),
      pack({ packId: 'px-ket-read', state: 'available' }),
    ])

    const result = await autoUpdateInstalledPacks(db)

    expect(result.pending).toBe(4)
    expect(result.updated.map((p) => p.packId).sort()).toEqual([
      'elllo-speaking-2026',
      'ket-core-parts',
      'ket-reading-2026',
      'ket-reading-a2-2026',
    ])
    expect(result.failed).toBe(0)
    // 词包走 downloadPack（词池相同会 reusePool），模块包各自走自己的安装入口
    expect(downloadPack).toHaveBeenCalledTimes(1)
    expect(vi.mocked(downloadPack).mock.calls[0]?.[1]).toMatchObject({
      packId: 'ket-core-parts',
      allowCellular: true,
    })
    expect(installQuizPackFromUrl).toHaveBeenCalledTimes(1)
    expect(installReadingPackFromUrl).toHaveBeenCalledTimes(1)
    expect(installSpeakingPackFromUrl).toHaveBeenCalledTimes(1)
    expect(listStorePacks).toHaveBeenCalled()
  })

  it('never installs a pack the user has not installed', async () => {
    vi.mocked(listStorePacks).mockResolvedValue([
      pack({ packId: 'a2-mocktest', module: 'quiz', state: 'available' }),
    ])

    const result = await autoUpdateInstalledPacks(db)

    expect(result.pending).toBe(0)
    expect(result.updated).toEqual([])
    expect(installQuizPackFromUrl).not.toHaveBeenCalled()
  })

  it('limits the run to the requested scopes', async () => {
    vi.mocked(listStorePacks).mockResolvedValue([
      pack({ packId: 'ket-core-parts' }),
      pack({ packId: 'ket-reading-2026', module: 'quiz' }),
    ])

    const result = await autoUpdateInstalledPacks(db, { scopes: ['quiz'] })

    expect(result.updated.map((p) => p.packId)).toEqual(['ket-reading-2026'])
    expect(downloadPack).not.toHaveBeenCalled()
    expect(installQuizPackFromUrl).toHaveBeenCalledTimes(1)
  })

  it('keeps going when one pack fails and reports it silently', async () => {
    vi.mocked(listStorePacks).mockResolvedValue([
      pack({ packId: 'ket-reading-2026', module: 'quiz' }),
      pack({ packId: 'ket-reading-a2-2026', module: 'reading' }),
    ])
    vi.mocked(installQuizPackFromUrl).mockRejectedValueOnce(new Error('network down'))

    const result = await autoUpdateInstalledPacks(db)

    expect(result.failed).toBe(1)
    expect(result.updated.map((p) => p.packId)).toEqual(['ket-reading-a2-2026'])
    expect(installReadingPackFromUrl).toHaveBeenCalledTimes(1)
  })

  it('gives up quietly when the store list cannot be read', async () => {
    vi.mocked(listStorePacks).mockRejectedValue(new Error('catalog unavailable'))

    const result = await autoUpdateInstalledPacks(db)

    expect(result).toEqual({ updated: [], failed: 0, pending: 0 })
    expect(downloadPack).not.toHaveBeenCalled()
  })

  it('reports progress per pack and reuses one in-flight round', async () => {
    vi.mocked(listStorePacks).mockResolvedValue([pack({ packId: 'ket-reading-2026', module: 'quiz' })])
    const seen: string[] = []
    const onProgress = vi.fn((p: StorePack) => seen.push(p.name))

    const first = autoUpdateInstalledPacks(db, { onProgress })
    // 同一轮未结束前再次调用必须复用，不重复下载
    const second = autoUpdateInstalledPacks(db)
    expect(isAutoUpdating()).toBe(true)
    const [a, b] = await Promise.all([first, second])

    expect(a).toBe(b)
    expect(installQuizPackFromUrl).toHaveBeenCalledTimes(1)
    expect(seen).toEqual(['ket-reading-2026'])
    expect(isAutoUpdating()).toBe(false)
  })

  it('does not let a narrow round stand in for a wider request', async () => {
    vi.mocked(listStorePacks).mockResolvedValue([
      pack({ packId: 'ket-core-parts' }),
      pack({ packId: 'ket-reading-2026', module: 'quiz' }),
    ])
    // 先跑只含词包的一轮（背词页），再要全量（App 启动）：全量必须真的发生，不能被窄轮顶替
    const narrow = autoUpdateInstalledPacks(db, { scopes: ['word'] })
    const wide = autoUpdateInstalledPacks(db)
    const [narrowResult, wideResult] = await Promise.all([narrow, wide])

    expect(narrowResult.updated.map((p) => p.packId)).toEqual(['ket-core-parts'])
    expect(wideResult.updated.map((p) => p.packId).sort()).toEqual(['ket-core-parts', 'ket-reading-2026'])
    // 窄轮不会下载模块包；全量轮补上
    expect(installQuizPackFromUrl).toHaveBeenCalledTimes(1)
    expect(isAutoUpdating()).toBe(false)
  })
})
