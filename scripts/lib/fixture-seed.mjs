/**
 * 页面夹具注入（check-ui 与 ui-gap-audit 共用口径）
 *
 * 用生产服务层注入真实数据，不直接伪造表结构：装池 → 装包 → 提交首答 → 跳过 → 收藏 → 提额度。
 * 目的：让 17 页都处于「有数据的正常态」，而不是首启空态。
 *
 * 为什么必须 seed：`check:pages` 不注入夹具，截图与量测都是空态
 * （quiz 显示「pack not installed」、stats 显示「还没有选词库」），
 * 拿空态跟原型的正常态比对毫无意义。
 *
 * 必须在 dev server 下运行（依赖 `/src/...` 的模块动态 import）。
 */

/** 开发用内容包（与 public/content/packs 对应） */
export const PACK = {
  packId: 'ket-core-parts',
  version: '2026.12.7.1',
  baseUrl: '/content/packs/ket-core-parts/2026.12.7.1',
}

/**
 * 在页面内注入夹具。
 * @param {import('playwright-core').Page} page
 * @returns {Promise<object>} 夹具摘要
 */
export async function seed(page) {
  return page.evaluate(async ({ packId, version, baseUrl }) => {
    const idb = await import('/src/platform/idb.ts')
    const db = await idb.openDatabase()
    const { installPoolFromUrl } = await import('/src/services/content/install.ts')
    const { downloadPack } = await import('/src/services/content/download.ts')
    const { submitFirstAnswer } = await import('/src/services/learning/answer.ts')
    const { skipWord } = await import('/src/services/learning/skip.ts')
    const { setFavorite } = await import('/src/services/learning/library.ts')

    const pool = await idb.get(db, 'meta', 'pool')
    if (!pool) await installPoolFromUrl(db)

    let pack = await idb.get(db, 'packs', packId)
    if (!pack || pack.status !== 'installed') {
      const result = await downloadPack(db, { packId, version, baseUrl, allowCellular: true })
      if (!result.installed) throw new Error(`fixture install failed: ${JSON.stringify(result)}`)
      pack = await idb.get(db, 'packs', packId)
    }

    const device = await idb.get(db, 'meta', 'device')
    const deviceId = device?.deviceId || 'fixture-device'
    const words = (pack?.words || []).map((w) => w.eid)
    const seeded = words.slice(0, 24)
    const now = Date.now()

    let answers = 0
    for (let i = 0; i < 20; i += 1) {
      await submitFirstAnswer(db, {
        packId,
        eid: seeded[i],
        correct: i % 5 !== 0,
        opId: `op_fixture_${i}`,
        deviceId,
        now: now - i * 60000,
        mode: 'new',
      })
      answers += 1
    }
    for (let i = 20; i < 23; i += 1) {
      await skipWord(db, {
        packId,
        eid: seeded[i],
        stage: 'recognition',
        opId: `op_fixture_skip_${i}`,
        deviceId,
        now: now - i * 60000,
      })
    }
    await setFavorite(db, { packId, eid: seeded[2], fav: true })
    await setFavorite(db, { packId, eid: seeded[3], fav: true })

    const learning = await idb.get(db, 'settings', 'learning')
    // 夹具会造 20 个新词；默认额度 20 会让四关直接进「今日额度用完」空态，
    // 拍不到真实内容。这里把额度调高，只影响本 profile。
    await idb.put(db, 'settings', {
      ...(learning ?? {}),
      k: 'learning',
      wordPerDay: 80,
    })

    return {
      answers,
      skipped: 3,
      favorites: 2,
      seeded: seeded.length,
      totalWords: words.length,
      deviceId,
      wordPerDay: 80,
      currentPackId: learning?.currentPackId,
    }
  }, PACK)
}
