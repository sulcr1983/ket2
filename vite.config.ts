import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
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
          base: 'min-h-[var(--tap-min)] px-[var(--space-5)] text-[length:var(--fs-strong)] gap-2',
          leadingIcon: 'size-5',
          trailingIcon: 'size-5',
        },
        // 大号：主行动，等于原型 .btn 的 --tap-btn(52px)
        lg: {
          base: 'min-h-[var(--tap-btn)] px-[var(--space-5)] text-[length:var(--fs-strong)] gap-2',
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
  badge: {
    slots: {
      base: 'inline-flex items-center rounded-[var(--radius-pill)] font-semibold whitespace-nowrap',
    },
    variants: {
      size: {
        sm: 'px-2 py-0.5 text-[length:var(--fs-meta)]',
        md: 'px-2.5 py-1 text-[length:var(--fs-meta)]',
        lg: 'px-3 py-1 text-[length:var(--fs-body)]',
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

export default defineConfig({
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
    }),
    VitePWA({
      // 官方注入注册脚本：不依赖应用代码调用 registerSW，避免被 tree-shake 或静默失败
      registerType: 'prompt',
      injectRegister: 'script',
      manifest: {
        name: '小S英语 V3',
        short_name: '小S英语',
        description: '家庭自用的英语学习 PWA',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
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
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
