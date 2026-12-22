# Release 0.1.38 — 2026-12-21

- 版本：0.1.38
- 构建：`NODE_OPTIONS= npm run build`；入口 `assets/index-BFu287ky.js` / 样式 `assets/index-CtMm40PE.css`；precache 17 项
- 门禁：`npm run check` 125 文件 / 733 项 全过（rc=0）
- 部署：Cloudflare Pages deployment `c4f47b51`（https://c4f47b51.ket2.pages.dev）；生产 https://ket2.pages.dev
- `check:prod`：12/12（线上 v0.1.38、入口一致、关键静态资源正确、缺失资源 404）
- 生产浏览器冒烟：28/28，0 失败、0 console error（`tests/results/prod-smoke/smoke-0.1.38.json`）
- 回滚目标：0.1.37 deployment `e770429c`
- 变更：平板/手机学习页排版优化——删除右侧写死的「按步完成 / 操作提示」说明栏；左侧三张大统计卡改为顶部一行紧凑状态栏；四关内容垂直居中（safe center）；词卡关平板竖屏单列、横屏两栏；无配图不再显示空占位框
- 备注：本机部署/冒烟时 Node 需 `--dns-result-order=ipv4first`（IPv6 解析无路由会导致 wrangler 报 DNS 失败）
