# Release 0.1.37 — 2026-12-21

- 版本：0.1.37
- 构建：`NODE_OPTIONS= npm run build`；入口 `assets/index-CoVIvpuJ.js` / 样式 `assets/index-BlCpl8gl.css`；precache 17 项
- 门禁：`npm run check` 125 文件 / 733 项 全过（rc=0）
- 部署：Cloudflare Pages deployment `e770429c`（https://e770429c.ket2.pages.dev）；生产 https://ket2.pages.dev
- `check:prod`：12/12（线上 v0.1.37、入口一致、关键静态资源正确、缺失资源 404）
- 生产浏览器冒烟：28/28，0 失败、0 console error（`tests/results/prod-smoke/smoke-0.1.37.json`）
- 回滚目标：0.1.36 deployment `71806a25-ed1d-46fd-904b-149a9673df56`
- 变更：识别关答对提示音 / 去词图 / 新词中英随机（D-233）；已完成 Part「重学这个 Part」drill 零 FSRS（D-234）；平板 Part 列表整宽单列（D-234）
