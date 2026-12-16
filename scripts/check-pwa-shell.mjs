/**
 * RECURRING: verify the generated Workbox SW precaches only the application shell.
 * D-083: content, packs, audio and generated illustrations must not be precached.
 * D-124 / D-127: 同时校验应用身份——manifest 字段完整性、theme-color 三处一致、iOS meta 5 项。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const swPath = resolve('dist/sw.js')
const source = readFileSync(swPath, 'utf8')
const forbidden = ['assets/generated/', '/content/pool/', '/content/packs/', '/content/audio/']
const hits = forbidden.filter((token) => source.includes(token))
const entries = [...source.matchAll(/\{url:"([^"]+)",revision:/g)].map((match) => match[1])
const generated = entries.filter((url) => url.includes('assets/generated/'))

/* ---------- D-124 / D-127 应用身份断言 ---------- */

const manifest = JSON.parse(readFileSync(resolve('dist/manifest.webmanifest'), 'utf8'))
const indexHtml = readFileSync(resolve('dist/index.html'), 'utf8')
const tokensCss = readFileSync(resolve('src/ui/tokens.css'), 'utf8')

/** 取 tokens.css 里某个基础层令牌的原值（如 c-brand-700 → #0d3b2e） */
function tokenValue(name) {
  const m = tokensCss.match(new RegExp(`--${name}:\\s*([^;]+);`))
  return m ? m[1].trim() : null
}
const primary = tokenValue('c-brand-700') // --color-primary 的指向
const bg = tokenValue('c-neutral-50') // --color-bg 的指向

// 1. manifest 字段完整性（spec 14 §2.12）
const REQUIRED_MANIFEST = ['id', 'scope', 'orientation', 'lang', 'categories', 'shortcuts', 'screenshots']
const missingManifest = REQUIRED_MANIFEST.filter((k) => !(k in manifest))
const langOk = manifest.lang === 'zh-CN'
const shortcutsOk = Array.isArray(manifest.shortcuts) && manifest.shortcuts.length > 0
const screenshotsOk = Array.isArray(manifest.screenshots) && manifest.screenshots.length > 0

// 2. 主题色/背景色三处一致：index.html theme-color == manifest.theme_color == --color-primary
const htmlTheme = (indexHtml.match(/name="theme-color" content="([^"]+)"/) || [])[1] ?? null
const norm = (v) => String(v ?? '').trim().toLowerCase()
const themeConsistent =
  Boolean(htmlTheme) &&
  norm(htmlTheme) === norm(manifest.theme_color) &&
  norm(manifest.theme_color) === norm(primary)
const backgroundConsistent = norm(manifest.background_color) === norm(bg)

// 3. iOS meta 5 项（spec 14 §2.12）
const IOS_META = [
  'apple-mobile-web-app-capable',
  'apple-mobile-web-app-status-bar-style',
  'apple-mobile-web-app-title',
  'apple-touch-icon',
  'mobile-web-app-capable',
]
const missingIosMeta = IOS_META.filter((k) => !indexHtml.includes(k))

// 4. 图标文件真实存在（D-124 决策 1：不得回退到 legacy 蓝色图标）
const iconSrcs = Array.isArray(manifest.icons) ? manifest.icons.map((i) => i.src) : []
const missingIcons = iconSrcs.filter((src) => {
  try {
    readFileSync(resolve('dist', src.replace(/^\//, '')))
    return false
  } catch {
    return true
  }
})

// 2026-12-16：真题/阅读/口语页面与日历/宠物组件上线后，壳层预缓存 82 项（原上限 80）；
// 上限调到 120 只反映壳层 chunk 增长，内容 / 音频 / 生成图仍由 forbidden 列表禁止预缓存。
const shellOk = hits.length === 0 && generated.length === 0 && entries.length > 0 && entries.length < 120
const identityOk =
  missingManifest.length === 0 &&
  langOk &&
  shortcutsOk &&
  screenshotsOk &&
  themeConsistent &&
  backgroundConsistent &&
  missingIosMeta.length === 0 &&
  missingIcons.length === 0

const result = {
  ok: shellOk && identityOk,
  entries: entries.length,
  forbiddenHits: hits,
  generatedEntries: generated,
  hasRoot: entries.includes('/'),
  identity: {
    missingManifest,
    lang: manifest.lang,
    langOk,
    shortcuts: manifest.shortcuts?.length ?? 0,
    screenshots: manifest.screenshots?.length ?? 0,
    themeColor: { html: htmlTheme, manifest: manifest.theme_color, token: primary, consistent: themeConsistent },
    backgroundColor: { manifest: manifest.background_color, token: bg, consistent: backgroundConsistent },
    missingIosMeta,
    missingIcons,
  },
}
console.log(JSON.stringify(result, null, 2))
process.exit(result.ok ? 0 : 1)
