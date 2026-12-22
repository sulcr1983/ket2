/**
 * 词库媒体后台预下载（D-240）
 *
 * 目的：进入/装完某个词库后，在后台把该词库**全部词**的图片 / 词音 / 例句音
 * 预先下载进 Service Worker 的运行时缓存（与 vite.config.ts 里 CacheFirst 的
 * cacheName `content-media-v1` 同名），从而离线可用、二次打开秒开。
 *
 * 方式：使用标准 Cache Storage API（`caches.open` + 逐条 `fetch` / `cache.put`）——
 * 这是 Workbox `generateSW` 模式下唯一可行且官方推荐的最小改动做法（warmStrategyCache /
 * 动态 precache 都需切换 injectManifest 并在 SW 内执行；Background Fetch 非 Baseline）。
 *
 * 注意（官方文档的坑）：
 * - **不要用 `cache.addAll`**：全或无，任一 404 会导致整批失败；逐条 match 后 put。
 * - 只缓存 `status === 200`（与 `cacheableResponse: { statuses: [0, 200] }` 对齐）。
 * - 并发 4–6，分批并让出主线程；离线时跳过，恢复在线下次再跑。
 * - 由页面侧发起，App 打开期间后台进行；关闭页面会中断（如需关页续传才需上 injectManifest）。
 */
import { getInstalledPack } from '@/services/content/read'
import { getWordMedia } from '@/services/content/media'

const CACHE_NAME = 'content-media-v1'
const CONCURRENCY = 5
const inFlight = new Set<string>()

function canPrefetch(): boolean {
  return (
    typeof caches !== 'undefined' &&
    typeof fetch === 'function' &&
    typeof navigator !== 'undefined' &&
    navigator.onLine !== false
  )
}

/**
 * 后台预下载某个已装词库的全部媒体到 content-media-v1 缓存。
 * 幂等：同一 packId 并发调用只跑一次；已缓存条目跳过。
 */
export async function prefetchPackMedia(db: IDBDatabase, packId: string): Promise<void> {
  if (!packId || inFlight.has(packId) || !canPrefetch()) return
  inFlight.add(packId)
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
    for (let i = 0; i < list.length; i += CONCURRENCY) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) break
      await Promise.all(
        list.slice(i, i + CONCURRENCY).map(async (url) => {
          try {
            if (await cache.match(url)) return
            const res = await fetch(url, { cache: 'no-cache' })
            if (res && res.status === 200) await cache.put(url, res.clone())
          } catch {
            // 单条失败不影响其它，下次打开会再补
          }
        }),
      )
      // 让出主线程 / 网络，避免和首屏渲染抢带宽
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
  } finally {
    inFlight.delete(packId)
  }
}
