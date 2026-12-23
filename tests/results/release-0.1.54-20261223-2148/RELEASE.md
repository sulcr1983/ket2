# Release 0.1.54 — 2026-12-23（T-205 / T-206 更新记录服务器化与独立页面、检查更新提速、部署更新记录门禁）

- 版本：0.1.54（`package.json` 与 `src/shell/changelog.ts` 顶部一致，changelog 55 条）
- 构建：`NODE_OPTIONS= npm run deploy`（`check:release` → `npm run check` → `NODE_OPTIONS= npm run build` → `wrangler pages deploy`）；入口 `assets/index-rt61hu9Q.js` / 样式 `assets/index-CEqtJcdb.css`；precache 17 项（2081.44 KiB）；上传 4 文件（4886 已存在，dist 4890 文件）；最大池 gz 8,630,224 B（<20MiB）；dist 无 `content/audio`（D-257 R2 分发）、无 `.env`
- 门禁：`check:release` 通过（本地 v0.1.54 > 线上 v0.1.53，0.1.54 更新记录 3 条）；`npm run check` **137 文件 / 807 项全过**；`npm run check:pwa` 通过（17 entries / identity OK）；`check:css` 通过（1174 声明块、裸 px 0、未登记 `!important` 0、跨层覆盖 0、非标准断点 0）
- 部署：Cloudflare Pages deployment `2be7c4e6-3a18-4492-b374-fedb455154d3`（https://2be7c4e6.ket2.pages.dev）；生产 https://ket2.pages.dev（main）
- `check:prod`：**14/14**（线上入口 `assets/index-rt61hu9Q.js` 与本地一致、版本显示 `v0.1.54`、`content/changelog.json` v0.1.54 · 55 条）
- 生产浏览器冒烟：**28/28，0 console error，0 badResponses**（`smoke.json`；首启准备、四关串联、结果/奖励、六项导航、关键路由、三档无横向溢出、静态资源 MIME、PWA manifest+SW）
- 回滚目标：上一生产 deployment `bbb5c589-d0cf-4bb0-a233-ed1b9eec5933`（0.1.53）
- 变更（T-205 / T-206，D-258 / D-259）：
  1. **更新记录独立页面**：新增 `src/ui/pages/ChangelogPage.vue` + `/me/changelog` 路由；`MePage` 的「更新记录」改为跳转；删除旧 `update-log` Sheet/样式。页面包含版本概览、数据来源标注、服务器较新时 `.banner--warn` +「检查更新」、最新版本大卡片、历史版本分页展开；三端布局（手机单列、768 居中摘要单行、1024 横屏侧栏吸顶 + 右侧两段）。
  2. **服务器分发数据**：`src/shell/changelog.ts` 保留真源与离线回退；`scripts/build-changelog-json.mjs` 复用 `scripts/lib/changelog-source.mjs` 生成 `public/content/changelog.json`；`public/_headers` 设 `no-cache, must-revalidate`；`check-version.mjs` 校验 JSON 与 `package.json`/`changelog.ts` 一致；`check-prod.mjs` 线上校验更新记录。
  3. **检查更新提速**：`src/shell/pwa.ts` 手动检查并行拉取线上版本号与 SW probe；版本相同立即 `latest`，较新立即提示「发现新版本，正在下载更新」并等待 SW 接管（15s），失败退回原 SW 判定；`CHECK_TIMEOUT_MS` 2.5s、`REGISTER_TIMEOUT_MS` 1.5s；共享 `src/ui/composables/updateCheck.ts`（设置页与更新记录页共用）。
  4. **部署更新记录门禁**：`scripts/check-release.mjs` + `scripts/lib/release-gate.mjs`；要求本地版本严格高于线上，`APP_CHANGELOG` 顶部条目完整且日期不早于线上；线上不可达 fail-closed；`npm run build` 开头执行门禁；新增 `npm run deploy`；`AGENTS.md` §五、`docs/spec/11` §4.4/§4.8 写明禁止直接 `wrangler pages deploy`。
  5. 本次将 T-205/D-258 补记为 0.1.54（此前线上 0.1.53 已含相关代码但缺版本/更新记录）：`package.json` 0.1.53→0.1.54、`APP_CHANGELOG` 顶部 0.1.54 条目、`public/content/changelog.json` 55 条。
- 已知未运行 / 未验证：
  - 完整 `check-layout3` / `check-ui` / 全量 `check-pages` 本轮未跑（更新记录页五档 5/5 通过，见 `tests/results/changelog-page-audit-2026-12-23.json` 与 `tests/results/screenshots/pages-2026-12-23/`）
  - T-104c 真实双设备同步、T-106 真机验收、音标字形真机复核；Worker/R2 真机验证
