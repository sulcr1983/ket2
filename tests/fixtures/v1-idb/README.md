# IndexedDB 样例（R0 / T0.2，2026-12-02）

给 v1→v2 迁移与回归测试用的真实数据样本。**不是手搓 JSON**：每份都在线上站里由应用自身
`store.js`（`saveAnswer` / `saveChallenge` / `bumpWordDay` / `setKV`）、`srs.js`（`grade`）、`pet.js`
（`advanceDays` / `settleChallenge` / `advanceQuest`）写入，再调 `exportAll()` 导出。

| 文件 | 体积 | 内容 | 用途 |
|---|---|---|---|
| `empty.json` | 349 B | 全新安装态：仅 `studyDaysLegacy` 迁移标记，0 事件、0 设置 | 验证「空库→装包→首答」路径 |
| `mid.json` | 57 KB | 12 天、65 张词卡、151 条事件、宠物三项、1 个词单、口试指针 | 日常一两周的典型态 |
| `full.json` | 519 KB | 64 天、363 张词卡、1865 条事件、3 个词单、课文/口语/写作/模拟考事件、宠物、儿童反馈、逐包叠层 | 迁移性能与边界（接近真实上限） |

**可导入验证**：`verify/*.roundtrip.json` 是把每份样例 `importAll()` 到全新 context 后再 `exportAll()` 的结果；
与源文件逐字段相等（除 `exportedAt`）。`report.json` 记录每份的 `backupSummary` 与回灌返回值。

复现：`node diagnostics/idb-samples.cjs`（Playwright + 本机 Chrome，改数据形状前先重跑比对）。
口径：`schemaVersion=1`，词卡键 `w:<packId>:<slug>`，宠物键 `pet:lumi|skills|quest`，词单 id 前缀 `uw_`。
