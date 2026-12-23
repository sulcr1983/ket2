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

console.log('[VITE-CONFIG] uiTheme.button 传入了吗 =', !!uiTheme.button, '| colors =', JSON.stringify(uiTheme.colors))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const audioBase = String(env.VITE_AUDIO_BASE || '').replace(/\/+$/, '')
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
                  urlPattern: new RegExp(audioBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
                  handler: 'CacheFirst' as const,
                  options: {
                    cacheName: 'content-media-v1',
                    expiration: { maxEntries: 20000, maxAgeSeconds: 60 * 60 * 24 * 90 },
                    cacheableResponse: { statuses: [0, 200] },
                  },
                },
              ]
            : []),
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
