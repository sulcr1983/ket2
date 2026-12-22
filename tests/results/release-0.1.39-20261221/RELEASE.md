# Release 0.1.39 — 2026-12-21

- 版本：0.1.39
- 构建：`NODE_OPTIONS= npm run build`；入口 `assets/index-CmcxJBbA.js` / 样式 `assets/index-CtMm40PE.css`；precache 17 项
- 门禁：`npm run check` 125 文件 / 733 项 全过（rc=0）
- 部署：Cloudflare Pages deployment `0910c4bd`（https://0910c4bd.ket2.pages.dev）；生产 https://ket2.pages.dev
- `check:prod`：12/12（线上 v0.1.39、入口一致）
- 生产浏览器冒烟：28/28，0 失败、0 console error（`tests/results/prod-smoke/smoke-0.1.39.json`）
- 回滚目标：0.1.38 deployment `c4f47b51`
- 变更：① 词卡关无配图的词直接隐藏图片区（不显示占位框/兜底图，避免误以为图片没导入；有图正常显示）；② 背单词首页删除侧栏重复的「本关设置」卡，把「更多背词设置」入口并入「本次关卡」卡
- 备注：本机部署/冒烟 Node 需 `--dns-result-order=ipv4first`（IPv6-only 解析间歇导致 wrangler DNS 失败）
