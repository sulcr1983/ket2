# Release 0.1.56 — 2026-12-23（横屏信息栏修复 + 单词详情提速与「接下一个」）

- 版本：0.1.56（`package.json` 与 `src/shell/changelog.ts` 顶部一致，changelog 57 条）
- 构建：`NODE_OPTIONS= npm run deploy`（内置 check-release → check → build → wrangler pages deploy）；入口 `assets/index-CdBkYohq.js` / 样式 `assets/index-BMQypkdH.css`；precache 17 项（2084.31 KiB）；上传 6 文件（4884 已存在）
- 门禁：`npm run check` **137 文件 / 807 项全过**；`npm run check:release` 通过；`check:version` v0.1.56（changelog 57 条）；`check:layout` 5996 paths OK；`check:css` 0 债（1176 声明块）
- 部署：Cloudflare Pages deployment `b62974ea-ed90-42f1-a754-3af035f511ab`（https://b62974ea.ket2.pages.dev）；生产 https://ket2.pages.dev（main）；经 Clash 代理（`HTTPS_PROXY=http://127.0.0.1:7897`）完成
- `check:prod`：**14/14**（线上入口一致、版本 v0.1.56、更新记录 v0.1.56 · 57 条、音频走 R2 域 `ket2-audio.supersu.ccwu.cc` 200）
- 生产浏览器冒烟：**28/28，0 console error**（`smoke.json`）
- 回滚目标：上一生产 deployment `2be7c4e6-3a18-4492-b374-fedb455154d3`（0.1.54）
- 变更（D-256 修订 / D-260）：
  1. **平板横屏背词四关修复**：把 D-256 原先「一行 learn-status 硬塞 220px 左栏」的误改换成真正的「本轮信息栏」`learn-rail`（本轮 / 已完成 / 已跳过 / 今日新词 竖排 4 项）；手机与竖屏不变（仍用顶部一行 learn-status）。
  2. **单词详情提速**：`listVocabulary` 新增 `eid` 定点选项，`WordDetailPage` 从词卡关进入时只读当前这个词，不再全量扫词库。
  3. **详情底部「接下一个」**：从词卡关进入详情时，底部「加入复习」同一行多一个「接下一个」，点击回到学习流并自动进入下一关 / 下一个单词（`CardPage` 的 `autoNext`）；从词汇表 / 查词进入不显示。
  4. **check-prod 音频检查**：0.1.54 音频迁 R2 后遗留的站内音频路径 404 → `scripts/check-prod.mjs` 改按 `VITE_AUDIO_BASE` 拼音频 URL（缺省回退站内）。
- 已知未运行 / 未验证：T-104c 真实双设备同步、T-106 真机验收；Worker 未启用。
