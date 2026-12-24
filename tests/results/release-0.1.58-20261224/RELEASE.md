# Release 0.1.58 — 2026-12-24（词卡横屏/图标/喇叭 + 去掉重复弹窗 + 词池错配修正）

- 版本：0.1.58（`package.json` 与 `src/shell/changelog.ts` 顶部一致，changelog 59 条）
- 构建：`NODE_OPTIONS= npm run deploy`（内置 check-release → check → build → wrangler pages deploy）；入口 `assets/index-HoutUwhF.js` / 样式 `assets/index-YHFMUs-s.css`；precache 17 项（2092.66 KiB）；上传 173 文件（4717 已存在）
- 门禁：`npm run check` **137 文件 / 807 项全过**；`check:version` v0.1.58（59 条）；`check:ui --page quiz,card` 通过
- 部署：Cloudflare Pages deployment `c899a9dd`（https://c899a9dd.ket2.pages.dev）；生产 https://ket2.pages.dev（main）；经 Clash 代理完成
- `check:prod`：**14/14**（线上入口一致、版本 v0.1.58、更新记录 v0.1.58 · 59 条、R2 音频 200）
- 生产浏览器冒烟：**28/28，0 console error**（`smoke.json`）
- 回滚目标：上一生产 deployment `1fb3b4d3-0370-48d9-bdb7-192d1c273bd0`（0.1.57）
- 变更（D-263 / D-264）：
  1. 平板横屏词卡关：「详情」「听例句」按钮收紧（字号 13px，仍 44px 触控高）；头部改三列网格、不再绝对定位挤爆；右侧栏 `overflow-y: auto` 可滚动。
  2. 词卡侧栏「搭配」「场景」「孩子说」补 SVG 语义图标，分节标题统一 13px 粗体层级。
  3. 识别关大喇叭图标放大（`.audio svg` 22px、`.audio--lg svg` 56px）。
  4. 背单词首页去掉重复的「继续上次/重新开始」弹窗，主按钮直接开始（续练走下方入口）。
  5. 词池错配修正：`e_4deoxuwy`（at the age of）的 `zh`/`senses[0].zh` 由「原因」改为「在…年龄的时候」；源词库 + 词池 + manifest + 83 个 pack 的 poolRef sha 同步更新（pool sha `ca8cc550…`）。
- 已知未运行 / 未验证：T-104c 真实双设备同步、T-106 真机验收；Worker 未启用。
