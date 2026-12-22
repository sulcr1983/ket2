# Release 0.1.42 — 2026-12-22

- 版本：0.1.42
- 构建：`NODE_OPTIONS= npm run build`；入口 `assets/index-CIOni3ft.js` / 样式 `assets/index-B74eJTnk.css`；precache 17 项
- 门禁：`npm run check` 125 文件 / 733 项 全过
- 部署：Cloudflare Pages deployment `94731a9d`（https://94731a9d.ket2.pages.dev）；生产 https://ket2.pages.dev
- `check:prod`：12/12（线上 v0.1.42、入口一致）
- 生产浏览器冒烟：28/28，0 console error（`tests/results/prod-smoke/smoke-0.1.42.json`）
- 回滚目标：0.1.41 deployment `d9ba0ef4`
- 变更：① 识别关新词以「英文→中文」为主（约 3/4、进入即自动发音），偶尔「中文→英文」做双向练习；② Workbox 运行时缓存 `/content/(images|audio)/`（CacheFirst，图片/音频首次访问后本地缓存，重复访问秒开）——修订 D-083（其"content 不进 Workbox"仅指预缓存）。
