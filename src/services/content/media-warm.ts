/**
 * 词库媒体后台预下载（D-240；Batch C 性能整改）
 *
 * 目的：进入/装完某个词库后，在后台把该词库**全部词**的图片 / 词音 / 例句音
 * 预先下载进 Service Worker 的运行时缓存（与 vite.config.ts 里 CacheFirst 的
 * cacheName `content-media-v1` 同名），从而离线可用、二次打开秒开。
 *
 * 方式：使用标准 Cache Storage API（`caches.open` + 逐条 `fetch` / `cache.put`）——
 * 这是 Workbox `generateSW` 模式下唯一可行且官方推荐的最小改动做法（warmStrategyCache /
 * 动态 precache 都需切换 injectManifest 并在 SW 内执行；Background Fetch 非 Baseline）。
 *
 * Batch C 性能整改（2026-12-30）——整库预热降为低优先、学习时让路：
 * - **低优先（lowPriority）**：并发 3、批次间隔 140ms（原 5 / 60ms），减少与前台抢带宽；
 * - **学习让路**：处于学习路由（`#/learn/...`）时暂停整库预热批次，退出学习后继续，
 *   保证「当前学习队列 / 当前题目媒体」优先于整库后台预热（当前队列音频由
 *   `prefetchWordAudio` 在学习页打开时立即预取）；
 * - **不设"整库已完成"内存标记**：靠 `cache.match` 跳过已缓存条目、逐条 `put` 成功即缓存；
 *   某条失败或资源变化/缓存被清理后，下次进入会再次遍历补齐（因此不做会阻碍补下载的整库级"完成"标记）；
 * - **保留整库能力**：只是延后/让路，不是取消——离开学习路由即继续，直到整库完成。
 *
 * 注意（官方文档的坑）：
 * - **不要用 `cache.addAll`**：全或无，任一 404 会导致整批失败；逐条 match 后 put。
 * - 只缓存 `status === 200`（与 `cacheableResponse: { statuses: [0, 200] }` 对齐）。
 * - 离线时跳过，恢复在线下次再跑。
 * - 由页面侧发起，App 打开期间后台进行；关闭页面会中断（如需关页续传才需上 injectManifest）。
 */
import { getInstalledPack } from '@/services/content/read'
import { getWordMedia } from '@/services/content/media'

const CACHE_NAME = 'content-media-v1'
/** 普通/低优先并发与批次间隔（Batch C：整库预热走低优先，减少抢前台带宽） */
const CONCURRENCY_HIGH = 5
const CONCURRENCY_LOW = 3
const GAP_HIGH = 60
const GAP_LOW = 140
/** 学习路由让路轮询间隔 */
const STUDY_WAIT_MS = 500
const inFlight = new Set<string>()

function canPrefetch(): boolean {
  return (
    typeof caches !== 'undefined' &&
    typeof fetch === 'function' &&
    typeof navigator !== 'undefined' &&
    navigator.onLine !== false
  )
}

/** 是否处于学习路由（识别/词卡/朗读/拼写）：整库预热在这里主动让路。 */
function isStudyRoute(): boolean {
  return typeof location !== 'undefined' && /#\/learn\//.test(location.hash)
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export interface PrefetchPackOptions {
  /** 低优先（整库预热）：并发更小、批次间隔更长，且在学习路由下让路。 */
  lowPriority?: boolean
}

/**
 * 后台预下载某个已装词库的全部媒体到 content-media-v1 缓存。
 * 幂等：同一 packId 并发调用只跑一次；已缓存条目跳过（`cache.match`），失败条目下次再补。
 */
export async function prefetchPackMedia(
  db: IDBDatabase,
  packId: string,
  options: PrefetchPackOptions = {},
): Promise<void> {
  if (!packId || inFlight.has(packId) || !canPrefetch()) return
  inFlight.add(packId)
  const low = options.lowPriority === true
  const concurrency = low ? CONCURRENCY_LOW : CONCURRENCY_HIGH
  const gap = low ? GAP_LOW : GAP_HIGH
  try {
    const pack = await getInstalledPack(db, packId).catch(() => undefined)
    if (!pack) return
    const urls = new Set<string>()
    for (const word of pack.words) {
      const media = await getWordMedia(db, word.eid).catch(() => null)
      if (!media) continue
      for (const url of [media.image, media.wordAudio, media.exampleAudio]) {
        if (url) urls.add(url)
      }
    }
    const list = [...urls]
    if (!list.length) return
    const cache = await caches.open(CACHE_NAME)
    let i = 0
    while (i < list.length) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) break
      // 低优先整库预热：正在学习时让路（不推进批次），退出学习后继续——不取消、最终会下完。
      if (low && isStudyRoute()) {
        await sleep(STUDY_WAIT_MS)
        continue
      }
      const batch = list.slice(i, i + concurrency)
      await Promise.all(
        batch.map(async (url) => {
          try {
            if (await cache.match(url)) return
            const res = await fetch(url, { cache: 'no-cache' })
            if (res && res.status === 200) await cache.put(url, res.clone())
          } catch {
            // 单条失败不影响其它，下次打开会再补
          }
        }),
      )
      i += concurrency
      // 让出主线程 / 网络，避免和首屏渲染抢带宽
      await sleep(gap)
    }
  } finally {
    inFlight.delete(packId)
  }
}
