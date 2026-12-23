# Release 0.1.51 — 2026-12-23（KET 阅读题库扩充：a2-mocktest 1048 题，D-255 / T-199）

- 版本：0.1.51（`package.json` 与 `src/shell/changelog.ts` 顶部一致，changelog 52 条）
- 构建：`NODE_OPTIONS= npm run build`；入口 `assets/index-BVnQR56w.js` / 样式 `assets/index-DBNK5Zr1.css`；precache 17 项；`dist` **16,154 文件**（< 20,000）；最大单文件 8,630,224 B（pool `.json.gz`，< 25 MiB 上限）；`find dist -type f -size +24M` = 0；音频剪枝 `coreSize 5278`（`w` keep 5278 / drop 18802，`e2` keep 4210 / drop 1042，`mediaIndexPrunedRefs 19367`）
- 门禁：`npm run check` **133 文件 / 785 项全过**（v0.1.51，含 static/typecheck/test）；`npm run check:pwa` 通过；`npm run check:css` 通过（裸 px 0、未登记 `!important` 0、跨层覆盖 0、非标准断点 0）
- 部署：Cloudflare Pages deployment `fed07b15-b41d-445b-8fef-ae8dcb052c89`（https://fed07b15.ket2.pages.dev）；生产 https://ket2.pages.dev（main）；上传 7 个新文件（16,146 已存在）
- `check:prod`：**12/12**（线上入口 `assets/index-BVnQR56w.js` 与本地一致、版本显示 `v0.1.51`）
- 生产浏览器冒烟：**28/28，0 console error，0 bad response**（`smoke.json`；含 412/768/1024 零横向溢出、PWA manifest/Service Worker 激活、奖励页通过）
- 线上新内容包实测：`https://ket2.pages.dev/content/packs/a2-mocktest/2026.12.23.1/manifest.json` → 200（392 B）；`.../pack.json` → 200（608,102 B）；`https://ket2.pages.dev/content/quiz/a2-mocktest/2026.12.23.1/manifest.json` → 200
- 回滚目标：上一生产 deployment `01bf1120-808d-4f16-b22c-cf895a4fa3ca`（https://01bf1120.ket2.pages.dev，0.1.50）
- 变更（T-199，D-255）：
  1. **新增内容包 `a2-mocktest` / `2026.12.23.1`**：来自开源题库 `ehames/a2-mocktest`（MIT，Copyright (c) 2026 Edgardo Hames）的 A2 Key 阅读 Part 1–5，**1048 道可答题 / 991 个题目对象**：Part 1 131、Part 2 35 套×7=245、Part 3 36 套×5=180、Part 4 47 套×6=282、Part 5 35 篇×6=210；每题带解析，`src`/`sourceUrl` 标注来源，`content/source/NOTICE-a2mocktest.md` 附 MIT 许可原文与署名。
  2. **转换脚本** `content/scripts/build-quiz-source-a2mocktest.mjs`（P4/P5 `(n) ___`→`[[n]]`，带占位符/答案/选项校验）→ `content/source/data/questions-a2mocktest.json`（784,323 B）→ `build-quiz-pack.mjs` → `check-quiz-pack.mjs` **51 项 0 警告**。
  3. **登记** `QUIZ_PACK_SOURCES`（`a2-mocktest` 排在最后），同步 `quiz-source.test.ts` / `store-source.test.ts` / `quiz-new-packs.test.ts`。
  4. **Cloudflare Pages 限制评估（D-244）**：新增仅 4 个文件（`quiz/` 与 `packs/` 各 `pack.json` + `manifest.json`），`pack.json` 608 KB；`dist` 16,150 → 16,154 文件；最大单文件 8.63 MB → **符合 Pages 限制，无需 R2**。
  5. **清理**：另一会话遗留在 `design/preview/2026-12-23-prompt-audit/` 的 30 张审计截图（不在 layout manifest allow 规则内、阻塞 `check:layout`）已原样移动到 `delivery/research/2026-12-23-prompt-audit/`（不删不改、不进 Git）。
- 已知未运行 / 未验证：T-104c 真实双设备同步、T-106 真机验收、`check-ui` 全量视觉门禁无完整通过报告、Worker/R2 未部署。
