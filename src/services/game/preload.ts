/**
 * 游戏资源预取（提前加载 / 后台悄悄下载）
 *
 * 游戏中心通行做法：
 * 1. 空闲时（requestIdleCallback）后台预取「游戏壳」与内容索引；
 * 2. 用户 hover / focus / 点击卡片时立即预取该游戏壳，与路由跳转并行；
 * 3. 缓存写入与 Service Worker 运行时缓存同名，真正进入游戏时直接命中，离线可用。
 *
 * 缓存名必须与 vite.config.ts 的 runtimeCaching 保持一致：
 * - game-shell-v2：游戏 index.html / css
 * - game-assets-v1：游戏 vendor / models / art
 * - content-index-v1：media-index.json
 */
import { contentUrl } from '@/platform/content-base'

interface GameShell {
  /** iframe 入口（目录形式，避免 /index.html 的 308 重定向） */
  html: string
  /** 首屏必需的静态资源 */
  assets: string[]
}

const SHELLS: Record<string, GameShell> = {
  'whack-a-mole': {
    html: '/game/whack-a-mole/',
    assets: ['/game/whack-a-mole/vendor/phaser.min.js'],
  },
  'word-connect-3d': {
    html: '/game/word-connect-3d/',
    assets: [
      '/game/word-connect-3d/css/tokens.css',
      '/game/word-connect-3d/css/base.css',
      '/game/word-connect-3d/css/components.css',
      '/game/word-connect-3d/vendor/tailwind-browser.js',
      '/game/word-connect-3d/vendor/three.min.js',
      '/game/word-connect-3d/vendor/Tone.js',
    ],
  },
  'town-3d': {
    html: '/game/town-3d/',
    assets: [
      '/game/town-3d/css/tokens.css',
      '/game/town-3d/css/base.css',
      '/game/town-3d/css/components.css',
      '/game/town-3d/vendor/three.min.js',
      '/game/town-3d/vendor/OrbitControls.js',
      '/game/town-3d/vendor/GLTFLoader.js',
    ],
  },
}

const inFlight = new Map<string, Promise<void>>()

function canCache(): boolean {
  return typeof caches !== 'undefined' && typeof fetch === 'function'
}

/** 把单个 URL 写入指定缓存（已存在则跳过；单条失败不影响其它）。 */
async function cachePut(cacheName: string, url: string): Promise<void> {
  if (!canCache()) return
  try {
    const cache = await caches.open(cacheName)
    if (await cache.match(url)) return
    const res = await fetch(url, { cache: 'no-cache' })
    if (res && res.status === 200) await cache.put(url, res.clone())
  } catch {
    // 预取失败不影响正常进入（真正进入时仍走网络）
  }
}

/** 预取某个 iframe 游戏的壳（入口 HTML + css + vendor）。幂等。 */
export function preloadGameShell(id: string): Promise<void> {
  const shell = SHELLS[id]
  if (!shell) return Promise.resolve()
  let task = inFlight.get(id)
  if (!task) {
    task = (async () => {
      await Promise.all([
        cachePut('game-shell-v2', shell.html),
        ...shell.assets.map((url) =>
          cachePut(url.includes('/css/') ? 'game-shell-v2' : 'game-assets-v1', url),
        ),
      ])
    })().finally(() => inFlight.delete(id))
    inFlight.set(id, task)
  }
  return task
}

/** 预取内容索引（2.5MB，首次进入游戏的主要耗时来源）。幂等。 */
export function preloadMediaIndex(): Promise<void> {
  const url = contentUrl('/content/media-index.json')
  let task = inFlight.get('__media_index__')
  if (!task) {
    task = cachePut('content-index-v1', url).finally(() => inFlight.delete('__media_index__'))
    inFlight.set('__media_index__', task)
  }
  return task
}

/** 空闲时后台预取全部 iframe 游戏壳（不阻塞首屏）。 */
export function preloadAllGameShells(): void {
  for (const id of Object.keys(SHELLS)) void preloadGameShell(id)
}

/** 游戏中心挂载后调用：立即预取索引，空闲时再预取全部游戏壳。 */
export function warmUpGames(): void {
  void preloadMediaIndex()
  const run = (): void => preloadAllGameShells()
  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    window.requestIdleCallback(run, { timeout: 3000 })
  } else {
    setTimeout(run, 1200)
  }
}
