import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import ui from '@nuxt/ui/vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Nuxt UI 主题配置（spec 14 §7 落地映射）
 *
 * 关键：纯 Vite 模式下主题写在 `ui()` 的 `ui` 选项里，
 * **不是** src/ui/app.config.ts（那是 Nuxt 的机制，纯 Vite 不读）。
 *
 * 所有尺寸/圆角/字重都用 Tailwind 任意值引用 tokens.css 的令牌，
 * 不写死 px，也不在页面里重复定义 —— 组件视觉与原型保持一致。
 */
const uiTheme = {
  colors: {
    // 主色 → 品牌墨玉色阶 --c-brand-50..950
    primary: 'brand',
    // 中性色 → 雾灰绿阶 --c-neutral-50..950
    neutral: 'neutral',
    // 语义色 → 项目既有强调色
    success: 'mint',
    warning: 'amber',
    error: 'coral',
    info: 'sky',
  },

  // ---------- 按钮：对齐原型 .btn / .btn--primary 等 ----------
  button: {
    slots: {
      base: 'inline-flex items-center justify-center font-bold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60',
      label: 'truncate',
      leadingIcon: 'shrink-0',
      trailingIcon: 'shrink-0',
    },
    variants: {
      size: {
        // 小号：列表行内、次级操作
        sm: {
          base: 'min-h-9 px-3 text-[length:var(--fs-meta)] gap-1.5',
          leadingIcon: 'size-4',
          trailingIcon: 'size-4',
        },
        // 中号：常规操作，触控 ≥ --tap-min(44px)
        md: {
          base: 'min-h-[var(--tap-min)] px-[var(--space-5)] text-[length:var(--fs-body)] gap-2',
          leadingIcon: 'size-5',
          trailingIcon: 'size-5',
        },
        // 大号：主行动，等于原型 .btn 的 --tap-btn(52px)
        lg: {
          base: 'min-h-[var(--tap-btn)] px-[var(--space-5)] text-[length:var(--fs-body)] gap-2',
          leadingIcon: 'size-5',
          trailingIcon: 'size-5',
        },
      },
      variant: {
        solid: 'rounded-[var(--radius-ctl)] shadow-none',
        outline: 'rounded-[var(--radius-ctl)]',
        soft: 'rounded-[var(--radius-ctl)]',
        subtle: 'rounded-[var(--radius-ctl)]',
        ghost: 'rounded-[var(--radius-ctl)]',
        link: 'rounded-none',
      },
    },
  },

  // ---------- 卡片：对齐原型 .card ----------
  card: {
    slots: {
      root: 'rounded-[var(--radius-card)] border border-[var(--color-line)] bg-[var(--color-surface)]',
      header: 'p-[var(--space-4)]',
      body: 'p-[var(--space-4)]',
      footer: 'p-[var(--space-4)]',
    },
  },

  // ---------- 徽标：对齐原型 .chip ----------
  // Nuxt UI v4 的 tv 变体必须写成对象 { base: '...' }；
  // 写裸字符串会让类名拼接成 "[object Object]"，padding 失效、高度被撑到 76px。
  badge: {
    slots: {
      base: 'inline-flex items-center rounded-[var(--radius-pill)] font-semibold whitespace-nowrap',
    },
    variants: {
      size: {
        sm: { base: 'px-2 py-0.5 text-[length:var(--fs-meta)]' },
        md: { base: 'px-2.5 py-1 text-[length:var(--fs-meta)]' },
        lg: { base: 'px-3 py-1 text-[length:var(--fs-body)]' },
      },
    },
  },

  // ---------- 输入：对齐原型 .input ----------
  input: {
    slots: {
      base: 'rounded-[var(--radius-ctl)] text-[length:var(--fs-body)]',
    },
    variants: {
      size: {
        md: 'min-h-[var(--tap-min)] px-3',
      },
    },
  },
}

/**
 * Phase 4B：R2 音频/媒体运行时缓存白名单（按路径首段）。
 *
 * 旧规则直接用 `audioBase` 整域名生成 RegExp，一旦内容目录（pack-catalog / media-index
 * 等根目录 catalog，或 /packs/、/pool/）也走同一 R2 域，会被 CacheFirst 长期缓存。
 * 这里改为只匹配同源且首段属于白名单的 URL；`/img/` 是词图，保留原有缓存能力。
 */
export const AUDIO_RUNTIME_CACHE_PATH_PREFIXES = ['w', 'e2', 'passage', 's', 'q', 'img'] as const

/**
 * 生成 audioBase（音频/媒体域）的 `runtimeCaching.urlPattern`。
 *
 * - `^` 锚定开头并逐字符转义 `audioBase`，保证 origin（协议/主机/端口）与路径前缀都必须一致；
 * - 白名单目录后必须紧跟 `/`，形成路径段边界：`/w/` 不匹配 `/words/`、`/w2/`，`/img/` 不匹配 `/images/`；
 * - 目录后须还有至少一个字符（`/.+/`），目录根 `/w/` 本身不匹配；
 * - 只匹配白名单目录，根目录 catalog、`/packs/`、`/pool/` 等都不匹配；
 * - 允许 query/hash（不锚定结尾，与 Workbox 对完整 request.url 的测试一致）。
 */
export function createAudioRuntimeCachePattern(audioBase: string): RegExp {
  const escaped = audioBase.replace(/\/+$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${escaped}/(?:${AUDIO_RUNTIME_CACHE_PATH_PREFIXES.join('|')})/.+`)
}

/**
 * Phase 4B.2：把 `VITE_CONTENT_BASE` 规范化为可用于 SW 正则的绝对 origin+path。
 *
 * 只接受无 query/hash/空白的绝对 http(s) 地址（规则与 `src/platform/content-base.ts` 的
 * `parseContentBase` 对齐：去尾斜杠，保留 origin + pathname）。
 * 未配置（默认 `/content`）、相对路径或非法值 → null：
 * - 默认 `/content` 的同源图片由既有 `/content/(images|audio)/` 规则覆盖；
 * - 不把 `VITE_AUDIO_BASE` 当作内容域兜底（两个 base 可能不同，不能擅自假设）。
 */
export function normalizeContentBaseForRuntimeCache(raw: string | undefined): string | null {
  const value = typeof raw === 'string' ? raw.trim() : ''
  if (!value || /\s/.test(value)) return null
  if (!/^https?:\/\//i.test(value)) return null
  try {
    const url = new URL(value)
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.host || url.search || url.hash) {
      return null
    }
    const path = url.pathname.replace(/\/+$/, '')
    return `${url.origin}${path}`
  } catch {
    return null
  }
}

/**
 * Phase 4B.2：内容域上相对图片的 `runtimeCaching.urlPattern`。
 *
 * `media-index` 中 820 条相对图片（`/content/images/w/...`）与 `image-choice-words` 中 96 条
 * 相对图片会经 `contentUrl()` 映射到 `CONTENT_BASE + '/images/...'`，所以规则必须以
 * `VITE_CONTENT_BASE`（而非 `VITE_AUDIO_BASE`）为 origin。
 *
 * - `^` 锚定 origin（逐字符转义），不同 origin 不匹配；
 * - 只匹配 `<contentBase>/images/` 且目录下至少一个字符（`/images/` 目录根不匹配）；
 * - `/images2/`、`/images-old/`、catalog、`/packs/`、`/pool/` 都不匹配；
 * - query/hash 不锚定结尾，正常匹配。
 */
export function createContentImagesRuntimeCachePattern(contentBase: string): RegExp {
  const escaped = contentBase.replace(/\/+$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${escaped}/images/.+`)
}

/**
 * Phase 4B.2：内容域相对图片的独立 runtimeCaching 规则。
 *
 * 独立于音频白名单规则，沿用原图片策略：CacheFirst + `content-media-v1` +
 * 8000 条 / 30 天 + statuses [0, 200]（不继承音频的 20000 条 / 90 天）。
 * 与 `src/services/content/media-warm.ts` 的预热缓存名一致，使预热图片能被 SW 路由命中。
 */
export function createContentImagesRuntimeCachingRule(contentBase: string) {
  return {
    urlPattern: createContentImagesRuntimeCachePattern(contentBase),
    handler: 'CacheFirst' as const,
    options: {
      cacheName: 'content-media-v1',
      expiration: { maxEntries: 8000, maxAgeSeconds: 60 * 60 * 24 * 30 },
      cacheableResponse: { statuses: [0, 200] },
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const audioBase = String(env.VITE_AUDIO_BASE || '').replace(/\/+$/, '')
  // Phase 4B.2：内容域（图片走这里）与音频域分别解析；没有绝对 VITE_CONTENT_BASE 时不生成规则。
  const contentBase = normalizeContentBaseForRuntimeCache(env.VITE_CONTENT_BASE)
  return {
  plugins: [
    vue(),
    ui({
      // 本项目只有浅色主题（spec 14 §2.1 color-scheme: light）
      colorMode: false,
      theme: {
        // 显式声明可用的色阶别名，Nuxt UI 才会为它们生成 --ui-color-* 变量。
        // 不声明时 primary 指向 brand 但色阶为空，组件会没有颜色。
        colors: ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'highlight'],
      },
      ui: uiTheme,
      /**
       * 图标本地化（D-193）：把源码里用到的 `i-ph-*` 在构建期打进应用，
       * 运行时不再向 api.iconify.design 发请求。
       *
       * 默认不打包 → 离线 / 墙内 / API 抖动时图标全空，还会让门禁的「0 console error」失败。
       * 这里用 @nuxt/ui 官方提供的 `icon.clientBundle.scan`（同 @nuxt/icon 的 client bundle），
       * 图标数据来自已安装的 `@iconify-json/ph`（devDependency），不新增依赖。
       * 默认扫描的 glob 不含 `.ts`，本项目的图标名也写在 `.ts` 里，所以显式列出 `src/**`。
       */
      icon: {
        clientBundle: {
          scan: {
            globInclude: ['src/**/*.{vue,ts}'],
            globExclude: ['node_modules', 'dist', 'build', 'coverage', 'tests'],
          },
        },
      },
    }),
    VitePWA({
      /**
       * D-162：采用 Workbox 官方的 autoUpdate 语义。
       *
       * - `autoUpdate`：与 `skipWaiting: true` + `clientsClaim: true` 一致（原 `prompt` 与实际行为矛盾）；
       * - `injectRegister: false`：不再注入简版 `/registerSW.js`，改由 `shell/pwa.ts` 原生注册，
       *   这样才能传 `updateViaCache: 'none'`，保证每次检查都取真实 `sw.js` 而不是 HTTP 缓存。
       */
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: {
        // 应用身份（D-124 / spec 14 §2.12）
        // - theme_color 取 --color-primary（#0d3b2e = --c-brand-700）
        // - background_color 取 --color-bg（#f2f5f3 = --c-neutral-50）
        // 两者必须与 index.html 的 theme-color 及画布色一致，否则 Android 状态栏会出现色带。
        id: '/',
        name: '小S英语 V3',
        short_name: '小S英语',
        description: '家庭自用的英语学习 PWA',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        // D-214：不锁竖屏——应用支持平板横屏（侧边 rail + 多栏），portrait-primary 会强制 Android 安装后只能竖屏。
        orientation: 'any',
        // lang 必须显式给：vite-plugin-pwa 默认注入 'en'，会让读屏、字体回退与安装对话框按英文处理（D-124 决策 4）
        lang: 'zh-CN',
        categories: ['education'],
        background_color: '#f2f5f3',
        theme_color: '#0d3b2e',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        // 长按图标快捷入口（D-124 决策 4）；本项目是 hash 路由，url 走 /#/<name>
        shortcuts: [
          {
            name: '继续背单词',
            short_name: '背单词',
            url: '/#/words',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: '查看学习统计',
            short_name: '统计',
            url: '/#/stats',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: '打开词汇表',
            short_name: '词汇表',
            url: '/#/words/list',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        // 安装对话框预览（D-124 决策 4）；412×915 取自真实生产截图
        screenshots: [
          {
            src: '/screenshots/home-412.png',
            sizes: '412x915',
            type: 'image/png',
            form_factor: 'narrow',
            label: '今日学习',
          },
          {
            src: '/screenshots/stats-412.png',
            sizes: '412x915',
            type: 'image/png',
            form_factor: 'narrow',
            label: '学习统计',
          },
        ],
      },
      workbox: {
        // D-083 §3：Workbox 只缓存应用壳；词池、内容包、词音、词图等 content/** 不进 Workbox。
        // Cloudflare Pages 对 /index.html、/404.html 发 308 重定向，Workbox 拒绝缓存重定向响应；
        // 因此改为预缓存根路径 `/`（Pages 对 `/` 返回 200）并作为导航回退。
        // Vite 会把 src/assets 中的插画也输出到 assets/，因此不能用 assets/**/*.webp|png
        // 这类宽泛规则，否则会把 assets/generated/** 一起预缓存，拖慢 SW 安装/更新。
        globPatterns: [
          'favicon.svg',
          'manifest.webmanifest',
          'icons/**/*.{png,svg}',
          'assets/**/*.{js,css}',
        ],
        additionalManifestEntries: [{ url: '/', revision: String(Date.now()) }],
        navigateFallback: '/',
        // G1：/game/ 下的独立 iframe 页面是真实静态 HTML，不能被 SPA navigateFallback 回退成根 index.html。
        navigateFallbackDenylist: [/\/game\//],
        cleanupOutdatedCaches: true,
        // D-108（2026-12-09）：新 SW 安装后立即接管。
        // 原来是 false/false，导致新版本长期停在 waiting：用户每次打开都由旧 SW
        // 返回预缓存的旧 index.html，点“检查更新”也换不到新版。
        // 立即接管不会自动刷新当前页面，所以不影响学习四关（D-083 的“不打断”仍成立）；
        // 页面侧由 applyAppUpdate() 决定何时 reload。
        clientsClaim: true,
        skipWaiting: true,
        // D-239：图片 / 音频首次访问后本地 CacheFirst 缓存，重复访问秒开。
        // 仅运行时缓存**已实际访问**的资源，不进预缓存、不影响 SW 安装体积；
        // 修订 D-083「content 不进 Workbox」口径——该条只约束预缓存，图片/音频允许运行时缓存。
        runtimeCaching: [
          {
            // 内容索引（2.5MB）首次进入游戏的主要耗时来源：StaleWhileRevalidate，
            // 首次访问后缓存，之后秒开，同时后台静默更新。
            urlPattern: ({ url }) => url.pathname === '/content/media-index.json',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'content-index-v1',
              expiration: { maxEntries: 4, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // D-338：游戏 HTML / CSS 走 NetworkFirst。此前与 vendor 同用 CacheFirst（30 天），
            // 实测导致游戏代码更新后老用户仍拿到旧 index.html（修复不生效）。
            // 网络优先 + 超时回退缓存，既保证更新及时，也保留离线可玩。
            // 同时匹配目录入口 `/game/<id>/`（避免 /index.html 的 308 重定向导致 SW 无法缓存）。
            urlPattern: ({ url }) =>
              /^\/game\/[a-z0-9-]+\/(?:index\.html|css\/|$)/.test(url.pathname),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'game-shell-v2',
              networkTimeoutSeconds: 8,
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // D-338：游戏大体积静态资源（three vendor / GLB 模型 / 渲染图）仍 CacheFirst，
            // 这类文件内容不随游戏逻辑改动，首次访问后离线秒开；不进 Workbox 预缓存。
            urlPattern: ({ url }) =>
              /^\/game\/[a-z0-9-]+\/(vendor|models|art)\//.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'game-assets-v1',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/content\/(images|audio)\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'content-media-v1',
              expiration: { maxEntries: 8000, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          ...(audioBase
            ? [
                {
                  // Phase 4B：只匹配同源 + 白名单目录（/w/ /e2/ /passage/ /s/ /q/ /img/），
                  // 避免把根目录 catalog、/packs/、/pool/ 也 CacheFirst 长期缓存。
                  urlPattern: createAudioRuntimeCachePattern(audioBase),
                  handler: 'CacheFirst' as const,
                  options: {
                    cacheName: 'content-media-v1',
                    expiration: { maxEntries: 20000, maxAgeSeconds: 60 * 60 * 24 * 90 },
                    cacheableResponse: { statuses: [0, 200] },
                  },
                },
              ]
            : []),
          // Phase 4B.2：内容域（VITE_CONTENT_BASE）下的相对图片；独立参数（8000 条 / 30 天），
          // 与音频规则分开。未配置绝对 VITE_CONTENT_BASE 时不生成（默认 /content 由第 1 条覆盖）。
          ...(contentBase ? [createContentImagesRuntimeCachingRule(contentBase)] : []),
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    /**
     * D-322：不再让 Vite 自动复制整个 public/ → dist/。
     *
     * public/content/audio（606MB / 33,484 文件）D-257 后只作 R2 上传源、不进 Pages；
     * public/content/pool（222MB / 11 个历史版本）只有被引用的版本以 .json.gz 进 dist。
     * 自动复制会把它们先全量拷进 dist 再删掉（vite:prepare-out-dir 104s 的主因），
     * 改为 `scripts/copy-public.mjs` 跳过这两个目录 + `prepare-pool-gz` 按引用压缩输出。
     */
    copyPublicDir: false,
    /**
     * D-224：单包输出（inlineDynamicImports）。
     * 应用总 JS 仅 ~800KB（gzip ~300KB），而默认按路由拆成 75 个 chunk 后，
     * Workbox 预缓存要逐个请求（慢网每次 1–2 秒，安装可达 1–2 分钟，更新“没反应”）。
     * 合并为单个入口脚本后预缓存条目从 88 降到个位数，SW 安装/切换可在数秒内完成；
     * 代价是首屏多下载约 180KB（gzip），PWA 安装后由 SW 缓存兜底。
     */
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
  }
})
