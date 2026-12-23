# Release 0.1.53 — 2026-12-23（T-201 / T-202 词库商店筛选压缩 + Part 列表进度去重）

- 版本：0.1.53（`package.json` 与 `src/shell/changelog.ts` 顶部一致，changelog 54 条）
- 构建：`NODE_OPTIONS= npm run build`（隔离 worktree，仅 HEAD + 本次改动）；入口 `assets/index-DAX7Pgyx.js` / 样式 `assets/index-AM5eLIk8.css`；precache 17 项（2071.49 KiB）；上传 4 文件（16149 已存在）；dist 16154 文件（<20000）；最大池 gz 8,630,224 B（<20MiB）；无 >24MiB 文件；dist 无 `.env`
- 门禁：`npm run check` **134 文件 / 790 项全过**；`npm run check:pwa` 通过；`npm run check:css` 通过（声明块 1153、裸 px 0、未登记 `!important` 0、跨层覆盖 0、非标准断点 0）
- 实测（隔离构建 + `vite preview` 5199 + 持久化夹具 profile）：
  - 词库商店 412×915 首屏 `.pack-card` **5 张**（目标 ≥2）、768×1024 **8 张**（目标 ≥4）；排序 toggle「默认排序」44px、默认不渲染菜单、点开 3 项（aria-pressed true/false/false）、选「名称」后菜单收起且文案变「名称」
  - Part 列表 412：进度百分比仅 `49%`（Part 1）/ `0%`（Part 2）各属对应 Part 卡、无「整体进度」卡、`topbar__sub` = 「强化词 · KET Part1 必背核心词 · 多 Part · 已学 20/82 词」、「接下来学」chip 数 0 且有「查看词表」
- 部署：Cloudflare Pages deployment `ed8d5a94-0d35-45a9-92c5-d6f5697eb5d2`（https://ed8d5a94.ket2.pages.dev）；生产 https://ket2.pages.dev（main）
- `check:prod`：**12/12**（线上入口 `assets/index-DAX7Pgyx.js` 与本地一致、版本显示 `v0.1.53`）
- 生产浏览器冒烟：**28/28，0 console error**（`smoke.json`；四关串联、结果页、六项导航、关键路由、三档无横向溢出、静态资源 MIME、PWA manifest+SW）
- 回滚目标：上一生产 deployment `95695e0a-41f1-45db-a382-86f5bd91b9ab`（0.1.52）
- 变更（T-201 / T-202）：
  1. `PacksPage.vue`：首屏 4 层筛选（分区切换 → 搜索 → 全部/已安装/未安装 → 排序 chips）→ 搜索 + 单一「排序」按钮合成 `.pack-toolbar` 一行；点开 `v-if` 下拉 `.pack-sort__menu`（默认排序 / 名称 / 最近更新，`aria-pressed`），选后收起；保留 `sort` ref、`section-switch`、`segmented`、`SORTS`、数据源与路由。
  2. `patterns.css`：新增 `.pack-toolbar`（grid `minmax(0,1fr) auto`）、`.pack-sort__menu` 绝对定位下拉（全令牌、无裸 px、无跨层覆盖）。
  3. `PartsPage.vue`：删「整体进度」卡并入 `topbar__sub`；「接下来学」去进度条 / 已学计数 / 8 个词 chip，改摘要（`focusGapText`）+「查看词表」按钮（跳词汇表）；删 `overallPct` / `focusPct` / `preview` / `loadPreview` / `getEntry` 死代码；保留重学按钮、`parts-grid--restart`、`part-item`。
- 已知未运行 / 未验证：
  - 浏览器门禁 `check-layout3` / `check-ui` / `check-pages` 本轮**未运行**（本地 dev server 不稳定）；首屏与 Part 进度由隔离构建 + `vite preview` 实测覆盖。
  - T-104c 真实双设备同步、T-106 真机验收、音标字形真机复核；Worker/R2 未部署。
  - 并发说明：发布时主工作区另有未提交的在途改动（音频迁 R2 相关，未纳入/未触碰）；本版本在隔离 worktree 上仅含 0.1.52 + 本次 6 个文件改动构建。
