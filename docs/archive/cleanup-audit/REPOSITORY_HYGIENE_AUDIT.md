# 仓库卫生审计总报告（REPOSITORY HYGIENE AUDIT）

- 项目：小S英语 V3（ket2）
- 审计日期：2026-12-26
- 分支 / 基点：`feat/s3-foundation` @ `3e3791e`（领先 origin 1 提交）
- 审计性质：**只读审计**。未删除、移动、重命名任何文件；未修改任何源代码/配置/文档/词库/媒体；未改动依赖、数据库、Cloudflare/Worker/R2/PWA 配置；未执行 git commit/push/deploy。
- 审计方法：`git status/log/ls-files/check-ignore/grep/hash-object`、`npm ls --depth=0`、`npm run typecheck`（`vue-tsc --noEmit`）、模块可达性分析、导出使用分析、Git blob 哈希重复检测、资源索引与实际文件对照。审计脚本均置于会话临时目录，未进入仓库。

> 说明：本报告及同批 `CLEANUP_CANDIDATES.md`、`CLEANUP_RISK_REPORT.md`、`CLEANUP_EXECUTION_PLAN.md` 是本次审计的交付物（新建文件），不修改任何既有内容。请审阅后再决定是否执行任何清理。

---

## 一、结论摘要（先行）

**项目总体卫生状况良好，不存在需要大动干戈的系统性冗余。** 真正的"垃圾"高度集中在**测试产物**和**内容过程报告**两类历史产物上；源代码层、依赖层、数据层、文档治理层、安全部署层都相当干净。

- 代码层几乎无死代码：190 个 `src` 模块中 185 个从入口可达；30 个页面 100% 注册、16 个组件 100% 被引用；`vue-tsc` 类型检查**零错误**。
- 依赖层无冗余：18 个直接依赖全部解析成功、无缺失/冲突、无功能重叠；未发现未使用依赖。
- 安全层无泄漏：无真实密钥入库（仅测试假值）；`.gitignore` 覆盖完整；构建产物无调试残留。
- **唯一值得清理的大块**：`tests/results/`（约 **385MB / 2974 个文件 / 130 个时间戳快照**）——历史测试与截图产物被 Git 跟踪且未被 `.gitignore` 忽略。
- 其余为 B 级"疑似无用需核实"（旧版内容媒体目录、`public/content/quiz/` 静态目录、少量零引用导出、`src/modules` 占位、`vite.config` 调试日志）与 D 级"历史保留"（`docs/archive`、`design/preview`、手动工具脚本）。

**明确结论：值得做一次范围很小的清理**——首选仅处理 `tests/results/`（归档并加入 `.gitignore`），收益大、风险极低；其余项目**建议暂不动**，或经负责人逐项核实后再处理。

---

## 二、Git 工作区状态（审计前已记录，未触碰）

存在用户已有未提交改动，审计全程只读，未覆盖、丢弃或重置：

- 已修改（14，均文档）：`.gitignore`、`AGENTS.md`、`BLUEPRINT.md`、`DECISIONS.md`、`DESIGN.md`、`ENGINEERING.md`、`PRODUCT.md`、`README.md`、`TASKS.md`、`content/README.md`、`docs/archive/README.md`、`docs/spec/00-…`、`docs/spec/07-…`、`docs/spec/11-…`。
- 未跟踪（3）：`design/preview/2026-12-26-games/`、`docs/spec/17-游戏模块.md`、`tests/results/prod-smoke/2026-12-26-*.json`。
- 无暂存内容；`.env` / `.env.local` 存在但**未被跟踪**（只有 `.env.example` 入库）。

---

## 三、规模概览

- 跟踪文件总数：**6375**。
- 目录分布（跟踪文件数）：`tests`≈3020（其中 `tests/results` 2974）、`public`≈1743、`content` 677、`assets` 426、`src` 336、`docs` 72、`scripts` 37、`design` 37、`cloudflare` 9，根级配置若干。
- 工作区体积（含未跟踪）：`content` 1018MB、`public` 920MB（其中 `public/content/audio` 606MB、`images` 31MB 均未跟踪）、`delivery` 259MB（未跟踪）、`dist` 104MB（未跟踪）、`vibe_images` 50MB（未跟踪）、`.reasonix` 45MB（未跟踪）、`tests/results` 385MB（**已跟踪**）。

---

## 四、分范围审计结果

### 4.1 文件与目录
- 未发现 `.log/.tmp/.bak/.orig/.swp/.DS_Store/~` 等可疑残留被跟踪（0 个）。
- **主要问题**：`tests/results/` 被跟踪且体量大（见 CC-01）。其上级目录由 `check-pages.mjs`、`ui-gap-audit.mjs`、`prod-smoke.mjs` 等脚本按**带时间戳的新目录**持续产出，历史快照可再生、可归档。
- `content/reports/` 123 个带日期过程 JSON（6MB）：既有脚本**输出**默认落点，也有少数（`convert-2026.12.5.1.json`、`word-audio-coverage.json`、`media-index-*`）被当作**输入**读取——不能整体删除（见 CC-02）。
- 根目录游离目录 `dist/delivery/vibe_images/.reasonix/.workbuddy/.wrangler` 均**未被跟踪**（`.gitignore` 已覆盖），属本地产物，不影响仓库，只占磁盘。
- 重复内容：Git blob 哈希检测到 **506 组**内容完全相同的文件；其中 **393 组完全位于 `tests/results/` 内**（产物内重复），其余 113 组主要是媒体版本副本（见第四节 4.4）。
- 目录组织：`src` 分层清晰（shell/ui/modules/services/platform/kernel/core），无混乱。

### 4.2 前端代码
- 页面 30 个 → 全部在 `src/shell/router.ts` 注册；组件 16 个 → 全部被 `import` 使用。
- 模块可达性：190 个 `src` 模块中 **185 从入口 `main.ts` 可达**；5 个"不可达"里 3 个是 `*.worker.ts`（通过 `new Worker(new URL('./x.worker.ts', import.meta.url))` 动态加载，**仍在用**），仅 `src/modules/registry.ts` 与 `src/modules/words/index.ts` 为真孤儿（见 CC-05）。
- 零引用运行时导出 16 个（如 `appToast` 的 `toastOk/toastInfo/toastWarn/toastError`、`read.ts` 的 `getPackEntries/getCard`、`APP_NAME`、`SYNC_KINDS`、`entryForEid`、`shuffleQids` 等），见 CC-06/07/08。
- TODO/FIXME：`src` 内**无真实 TODO/FIXME**（2 处 `XXXX` 是 UI 文案占位符）。
- `console`/`debugger`：`src` 内仅 4 处（`pwa.ts` 2 处、`StatsDayDetail.vue`、`SpellPage.vue`，均为合理错误处理/告警）；另 `vite.config.ts:108` 有 1 处调试 `console.log`（不进入产物，见 CC-09）。
- 类型检查：`npm run typecheck`（`vue-tsc --noEmit`）**退出码 0，零错误**。

### 4.3 依赖与构建
- 18 个直接依赖 `npm ls --depth=0` 全部解析成功，无缺失/invalid/peer 冲突 → `package-lock.json` 与 `package.json` 一致。
- 运行时依赖均有真实使用：`chart.js`(StatsChart)、`@tanstack/vue-virtual`(VocabPage)、`@nuxt/ui`(main + styles.css)、`tailwindcss`(styles.css `@import`)、`ts-fsrs`(core)、`vue`/`vue-router`；`@iconify-json/ph` 经 `@nuxt/ui` 图标机制间接使用。
- 未发现功能重叠或冗余依赖；未发现"未使用依赖"。
- 脚本：`package.json` 引用的构建脚本均存在（`build-module-catalogs.mjs`、`build-pack-catalog.mjs` 位于 `content/scripts/`）；有 12 个 `scripts/*.mjs` 未在 `package.json` 注册（`prod-smoke`、`ui-gap-audit`、`set-r2-cors`、`upload-audio-r2`、`verify-t063-*` 等），均为手动运维/验证工具，保留合理（D 级）。
- 构建/部署链（`build`：release 检查→生成 changelog/catalog→同步静态→vite build→pool gz→prune audio；`deploy`：check+build+wrangler）各环节用途明确；`vite/vitest/tsconfig` 无冲突（`vitest.include` 已含 `cloudflare/worker`）。

### 4.4 词库与媒体资源
- 大量重复来自**版本化内容包**与**源素材**：`assets/legacy/img/*`（源）+ `public/content/packs/*/media` 与 `public/content/quiz/*/media` 的多版本副本（如 `2026.12.14.1` 与 `2026.12.24.1` 并存）。这属设计/版本不可变策略，多为 **C/D 级**，不宜贸然删除。
- **孤立风险**：`public/content/quiz/` 静态目录运行时**不被 fetch**（`quiz-source.ts` 的 `QUIZ_PACK_SOURCES` 全部指向 `/content/packs/*/2026.12.24.1`；源码对 `/content/quiz` 静态路径零引用）——疑似历史构建输出（CC-03，B 级）。`packs/ket-reading-2026/2026.12.14.1` 旧版目录在非测试源码中仅见注释提及（CC-04，B 级）。
- 本地大媒体 `public/content/images` 31MB、`public/content/audio` 606MB、`content/source/audio` 687MB **均未被跟踪**（`.gitignore` 覆盖），不占仓库。
- 媒体索引：`media-index.json`（2.5MB，poolVer `2026.12.22.6`）；`image` 部分指向本地 `/content/images/`（820 条）与远程 R2 `*.webp`，`wordAudio` 24078 条全部指向 R2；属运行时分发设计，非仓库冗余。

### 4.5 数据与存储
- IDB `DB_VERSION = 5`，`STORES` 声明式定义（`reviews/events/quizQuestions/quizSessions/quizResults/readingPassages/readingProgress/speakingScenes/speakingSessions/speakingResults/pet/settings/secrets/backups/sync`），`openDatabase` 的 `onupgradeneeded` 幂等补齐缺失 store，无破坏性迁移。
- 同步/备份模块齐全：`services/sync/{apply,cloud,cloud-backup,engine,family,http-transport,queue,transport}` + `backup.ts`。**本阶段未执行任何数据操作**，仅核对结构。

### 4.6 文档与工程资料
- 分层清晰：`docs/archive` 34（历史只读，D 保留）、`docs/spec` 17（活跃规格）、根级权威文档 7 份（`DECISIONS.md` 1897 行为决策真源）。
- 未发现活跃层重复/过期临时报告；`content/reports` 属内容产物（见 4.1）；`delivery/` 为未跟踪本地审计包。
- `TASKS.md:186` 对已撤销的 `scripts/e2e-user-flow.mjs` 用**删除线**明确标注"未交付（已删除）…按用户要求撤销"——属有记录的历史，非失效引用。

### 4.7 安全与部署
- 密钥扫描：全仓未见真实密钥；唯一命中 `ise-config.test.ts` 的 `appid:'12345678'/apikey:'apikey-value'`，为测试假值。
- `.gitignore` 72 行覆盖 `.env/.env.*/.dev.vars/*.pem/*.key/*.p12/secrets.json/node_modules/dist/*.tsbuildinfo/.wrangler/generated/large-media` 等，合理。
- `cloudflare/worker/wrangler.toml` 无明文 account/token，仅 binding/bucket 名与自定义域；R2 绑定 `BACKUP_BUCKET`/`PACKS_BUCKET`。
- `public/_headers` 缓存策略合理（assets 强缓存、`sw.js`/`changelog.json` no-cache）；PWA `autoUpdate` + Workbox 只预缓存应用壳、媒体 CacheFirst，合理。
- 构建产物 `dist` 未跟踪、无 `VITE-CONFIG` 调试日志、无 `debugger`、无 sourcemap，无调试内容外泄。

---

## 五、健康信号（C 级：仍在用，不应清理）

| 信号 | 结果 |
|---|---|
| `vue-tsc --noEmit` 类型检查 | 退出码 0，零错误 |
| `npm ls --depth=0` | 18 依赖全部解析，无缺失/冲突 |
| 页面/组件/路由 | 30 页面全注册、16 组件全引用 |
| 动态引用核实 | 3 个 `*.worker.ts` 经 `new Worker(new URL(...))` 仍在使用 |
| 密钥泄漏 | 无（仅测试假值） |
| 构建产物调试残留 | 无 |

---

## 六、风险分级汇总

| 等级 | 含义 | 主要条目 |
|---|---|---|
| **A 确定无用可安全清理** | 纯产物/调试残留，可再生 | `tests/results/*` 历史快照（CC-01）、`vite.config.ts:108` 调试日志（CC-09） |
| **B 高度疑似无用需核实** | 需负责人确认引用/策略 | `public/content/quiz/*`（CC-03）、旧版媒体 `2026.12.14.1`（CC-04）、`src/modules/*`（CC-05）、零引用导出（CC-06/07/08）、`content/reports` 历史报告（CC-02） |
| **C 仍在用不应清理** | 已核实使用 | 全部页面/组件/服务、3 个 worker、`showAppToast` 等活函数、媒体索引资源 |
| **D 历史资料应保留/归档** | 有价值历史 | `docs/archive`（34）、`design/preview`、手动工具脚本（12）、`delivery/` |
| **E 无法确认暂不动** | 需更多上下文 | `public/content/images` 本地生成图与 `media-index` 的完整性对应、历史内容版本策略 |

---

## 七、最终结论

1. **项目目前不存在系统性冗余。** 代码、依赖、数据、文档治理、安全部署均健康；唯一的"体量级"问题是被跟踪的测试产物目录。
2. **值得清理的**：`tests/results/`（归档历史快照并在 `.gitignore` 增加忽略项）；`vite.config.ts:108` 一行调试日志。收益明显（仓库减重约 385MB、`.git` 历史不再膨胀、clone/checkout 更快），风险极低。
3. **不完美但不值得动**：`docs/archive`、`design/preview`、手动工具脚本、本地未跟踪大媒体——保留更划算。
4. **潜在风险点（需人工核实，非本轮可动）**：`public/content/quiz/` 静态目录与旧版媒体是否仍被任何部署流程引用；若确认孤立，可在后续内容发布流程中清理以减小部署体积。
5. **推荐最小清理范围**：仅批次 1（`tests/results` 归档 + `.gitignore`）+ 批次 5（`vite.config` 调试日志），详见 `CLEANUP_EXECUTION_PLAN.md`。**本报告到此停止，等待人工审批，不自行开始清理。**

---
附：分项清单见 `CLEANUP_CANDIDATES.md`；依赖与风险见 `CLEANUP_RISK_REPORT.md`；执行计划见 `CLEANUP_EXECUTION_PLAN.md`。
