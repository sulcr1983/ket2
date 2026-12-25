/**
 * 已安装内容包的静默自动升级（D-132 / D-164 的补全，D-276）。
 *
 * 背景：D-164 的「全量静默更新」只实现了**词库包**（`WordsPage` 调 `listAvailablePacks`，
 * 而该函数按 D-253 只返回词包）。真题 / 读课文 / 口语三类模块包虽然都算出了
 * `needsUpdate`，却没有任何地方自动应用，只有词库商店里的手动「更新」按钮。
 * 结果：模块内容发新版后，设备上的包会长期停在旧版——例如题库 `2026.12.14.1`
 * 的题目没有 `audio` 字段，真题的「自动读题」因此整块不渲染（用户反馈）。
 *
 * 口径：
 * - 只升级**已安装**且有新版本的包，绝不自动安装用户没装过的包；
 * - 失败静默跳过（不阻断当前操作），下次进入该模块时会再试；
 * - 同一时刻只跑一轮（多个页面同时触发不会重复下载）。
 */
import { downloadPack } from './download'
import { installQuizPackFromUrl } from './quiz'
import { installReadingPackFromUrl } from './reading'
import { installSpeakingPackFromUrl } from './speaking'
import { listStorePacks, type StoreModuleKind, type StorePack } from './store-source'

/** 词包用 `'word'` 表示（`StorePack.module` 对词包是 undefined）。 */
export type AutoUpdateScope = StoreModuleKind | 'word'

export interface AutoUpdateOptions {
  /** 限定范围；缺省 = 全部四类（词包 + 真题 + 读课文 + 口语）。 */
  scopes?: AutoUpdateScope[]
  /** 每个包开始升级前回调（页面用于显示「正在更新：X…」）。 */
  onProgress?: (pack: StorePack) => void
}

export interface AutoUpdateResult {
  /** 实际升级成功的包。 */
  updated: StorePack[]
  /** 升级失败的包数（静默处理，仅用于日志/测试断言）。 */
  failed: number
  /** 本轮检查到的 `needsUpdate` 包数。 */
  pending: number
}

/** 当前在跑的一轮（含其范围），用于复用判断；同一时刻不并发下载同一批包。 */
let inFlight: { scopes?: AutoUpdateScope[]; promise: Promise<AutoUpdateResult> } | null = null

function scopeOf(pack: StorePack): AutoUpdateScope {
  return pack.module ?? 'word'
}

async function upgradeOne(db: IDBDatabase, pack: StorePack): Promise<void> {
  switch (pack.module) {
    case 'quiz':
      await installQuizPackFromUrl(db, { baseUrl: pack.baseUrl })
      return
    case 'reading':
      await installReadingPackFromUrl(db, { baseUrl: pack.baseUrl })
      return
    case 'speaking':
      await installSpeakingPackFromUrl(db, { baseUrl: pack.baseUrl })
      return
    default:
      // 词包：走既有下载链路（词池版本相同会 reusePool，增量只有一个 pack.json）
      await downloadPack(db, {
        packId: pack.packId,
        version: pack.version,
        baseUrl: pack.baseUrl,
        allowCellular: true,
      })
  }
}

/** 未指定 scopes 表示「全部」，覆盖任何子集请求。 */
function covers(has?: AutoUpdateScope[], want?: AutoUpdateScope[]): boolean {
  if (!has) return true
  if (!want) return false
  return want.every((scope) => has.includes(scope))
}

/**
 * 静默升级已安装包。调用方不需要 await（fire-and-forget）；
 * 需要知道结果时（例如当前词库升级后要重载页面）再 await。
 */
export function autoUpdateInstalledPacks(
  db: IDBDatabase,
  options: AutoUpdateOptions = {},
): Promise<AutoUpdateResult> {
  // 只有正在跑的那一轮范围够宽时才复用；否则窄轮会顶替全量轮，模块包反而漏升（D-276 的目的正是补全模块包）。
  if (inFlight && covers(inFlight.scopes, options.scopes)) return inFlight.promise

  // 已有轮在跑但范围不够：排在它后面，避免同一批包并发下载两次。
  const prev = inFlight?.promise ?? Promise.resolve()
  const round = { scopes: options.scopes, promise: undefined as unknown as Promise<AutoUpdateResult> }
  round.promise = prev
    .catch(() => undefined)
    .then(() => runAutoUpdate(db, options))
    .finally(() => {
      if (inFlight === round) inFlight = null
    })
  inFlight = round
  return round.promise
}

async function runAutoUpdate(db: IDBDatabase, options: AutoUpdateOptions): Promise<AutoUpdateResult> {
  const result: AutoUpdateResult = { updated: [], failed: 0, pending: 0 }
  let packs: StorePack[]
  try {
    packs = await listStorePacks(db)
  } catch {
    // 商店数据取不到（离线 / catalog 缺失）：本轮放弃，下次再试
    return result
  }

  const scopes = options.scopes
  const targets = packs.filter(
    (pack) => pack.state === 'needsUpdate' && (!scopes || scopes.includes(scopeOf(pack))),
  )
  result.pending = targets.length

  for (const pack of targets) {
    options.onProgress?.(pack)
    try {
      await upgradeOne(db, pack)
      result.updated.push(pack)
    } catch {
      // 单个包失败不影响其它包；下次进入该模块会再试
      result.failed += 1
    }
  }
  return result
}

/** 测试与调试用：当前是否有自动升级在跑。 */
export function isAutoUpdating(): boolean {
  return inFlight !== null
}
