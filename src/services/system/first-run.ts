/**
 * 首启自动准备学习资源（D-204）。
 *
 * 首次打开应用时自动完成：
 * 1. 没有基础词池 → 下载 + 校验 + 写入 24,079 词（不需要用户点按钮）；
 * 2. 没有任何已装词包 → 装入门词包 `ket-core-parts`（复用已装词池，不再下载第二遍）。
 *
 * 全程只报进度，不弹确认；失败把错误交给调用方（首页显示重试）。
 * 传输压缩由 Cloudflare Pages 自动完成（实测 pool JSON `Content-Encoding: br`，
 * 13.58MB → 3.74MB），应用侧不做二次压缩。
 */
import { hasWordModule } from '@/core/pack'
import {
  canUseContentWorker,
  installPoolInWorker,
  isContentWorkerUnavailable,
} from '@/services/content/content-worker-client'
import { downloadPack } from '@/services/content/download'
import { DEFAULT_POOL_MANIFEST, installPoolFromUrl } from '@/services/content/install'
import { getPoolMeta } from '@/services/content/read'
import {
  DEFAULT_STARTER_BASE_URL,
  STARTER_PACK_ID,
  STARTER_VERSION,
} from '@/services/content/starter'
import { getAll } from '@/platform/idb'

export type PrepareStage = 'pool' | 'pool-write' | 'pack' | 'done'

export interface PrepareProgress {
  stage: PrepareStage
  loaded: number
  total: number
  /** 0–100；total 未知时为 0。 */
  pct: number
  message: string
}

export interface PrepareOptions {
  onProgress?: (progress: PrepareProgress) => void
  poolManifestPath?: string
  starterBaseUrl?: string
  now?: number
}

export interface PrepareResult {
  /** 本次是否下载并写入了基础词池。 */
  poolInstalled: boolean
  /** 本次是否装了入门词包。 */
  packInstalled: boolean
  packId?: string
  version?: string
}

const STAGE_TEXT: Record<PrepareStage, string> = {
  pool: '正在下载基础词池',
  'pool-write': '正在写入词库',
  pack: '正在准备入门词库',
  done: '准备完成',
}

export async function prepareFirstRun(
  db: IDBDatabase,
  options: PrepareOptions = {},
): Promise<PrepareResult> {
  const emit = (stage: PrepareStage, loaded: number, total: number): void => {
    options.onProgress?.({
      stage,
      loaded,
      total,
      pct: total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0,
      message: STAGE_TEXT[stage],
    })
  }

  let poolInstalled = false
  if (!(await getPoolMeta(db))) {
    emit('pool', 0, 0)
    const poolOptions = {
      ...(options.poolManifestPath
        ? { manifestPath: options.poolManifestPath }
        : { manifestPath: DEFAULT_POOL_MANIFEST }),
      onProgress: (p: { loaded: number; total: number }) => emit('pool', p.loaded, p.total),
      onWriteProgress: (p: { done: number; total: number }) => emit('pool-write', p.done, p.total),
      ...(options.now !== undefined ? { now: options.now } : {}),
    }
    // D-212：浏览器里把池下载/校验/解析/写库整体放 Worker（消除 13.58MB JSON.parse 主线程长任务）；
    // Node/vitest 无 Worker 或 Worker 创建失败时回退主线程原路径。
    if (canUseContentWorker()) {
      try {
        await installPoolInWorker(poolOptions)
      } catch (error) {
        if (!isContentWorkerUnavailable(error)) throw error
        await installPoolFromUrl(db, poolOptions)
      }
    } else {
      await installPoolFromUrl(db, poolOptions)
    }
    poolInstalled = true
  }

  const packs = await getAll<{ packId?: string; status?: string; version?: string }>(db, 'packs')
  const installed = packs.find((pack) => pack.status === 'installed' && hasWordModule(pack))
  if (installed?.packId) {
    emit('done', 1, 1)
    return { poolInstalled, packInstalled: false, packId: installed.packId, version: installed.version }
  }

  emit('pack', 0, 0)
  const result = await downloadPack(db, {
    packId: STARTER_PACK_ID,
    version: STARTER_VERSION,
    baseUrl: options.starterBaseUrl ?? DEFAULT_STARTER_BASE_URL,
    // 首启准备是用户明确要的行为，不因移动数据再弹确认。
    allowCellular: true,
    onProgress: (p) => emit('pack', p.received, p.total ?? 0),
    ...(options.now !== undefined ? { now: options.now } : {}),
  })
  emit('done', 1, 1)
  return {
    poolInstalled,
    packInstalled: result.installed,
    packId: result.packId,
    version: result.version,
  }
}
