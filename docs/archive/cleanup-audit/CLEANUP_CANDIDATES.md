# 待清理项目清单（CLEANUP CANDIDATES）

> 只读审计产出。所有条目**尚未执行任何操作**，仅提出建议。每项按 7 字段记录：路径 / 当前用途 / 判断依据 / 引用情况 / 删除或调整影响 / 建议处理 / 风险等级。

风险等级：**A** 确定无用可安全清理；**B** 高度疑似无用需核实；**C** 仍在用不应清理；**D** 历史资料应保留/归档；**E** 无法确认暂不动。

---

## A 级 · 确定无用，可安全清理

### CC-01　`tests/results/**`（历史测试/截图产物）
1. **路径**：`tests/results/`，约 **2974 个跟踪文件 / 385MB**，含 130 个时间戳快照目录，其中 `tests/results/screenshots/` 1960 张 PNG（251MB）。
2. **当前用途**：`check-pages.mjs`、`check-prod.mjs`、`ui-gap-audit.mjs`、`ui-gap-compare.mjs`、`prod-smoke.mjs`、`e2e-adversarial.mjs`、`verify-t063/t138-browser.mjs`、`tests/browser/*` 等脚本的**输出落点**（每次运行生成一个带时间戳的新目录）。
3. **判断依据**：内容为历史运行快照（PNG/JSON/log/txt），文件名均带版本或日期（如 `release-0.1.x-*`、`ui-gap-20261210`、`prod-audit-2026-12-10`）。工具本身只需要该**目录存在**来写新结果，不需要历史子目录。
4. **引用情况**：脚本以"写新目录"方式使用，不读取历史快照；源码/构建不依赖其中的具体文件。重复检测显示 393 组内容完全相同的文件位于此目录内（产物内重复）。
5. **删除或调整影响**：删除历史子目录**不影响**任何脚本运行、构建或应用功能。唯一"损失"是历史验证截图/日志留档（如需，可先归档到 `delivery/` 或 R2，再删）。
6. **建议处理**：将历史快照**归档**（保留最近 1–2 次发布快照，其余压缩归档）后从 Git 移除，并在 `.gitignore` 增加 `tests/results/`（保留 `.gitkeep` 或保留目录）。不要在无归档情况下直接删。
7. **风险等级**：**A**（产物可再生、无引用；仅需注意归档留档与 `.gitignore` 配套）。

### CC-09　`vite.config.ts:108` 调试 `console.log`
1. **路径**：`vite.config.ts` 第 108 行 `console.log('[VITE-CONFIG] uiTheme.button 传入了吗 =', …)`。
2. **当前用途**：开发期临时调试打印 uiTheme。
3. **判断依据**：明显的临时调试语句，每次构建/dev 启动打印，无业务价值；`vite.config` 不打包进产物，故不泄漏到 `dist`。
4. **引用情况**：无任何代码依赖该输出。
5. **删除或调整影响**：无影响（构建行为不变）。
6. **建议处理**：删除该行。
7. **风险等级**：**A**。

---

## B 级 · 高度疑似无用，需进一步核实

### CC-02　`content/reports/*` 历史过程报告
1. **路径**：`content/reports/`，123 个带日期 JSON/HTML（约 6MB），如 `convert-2026.12.10.1.json`、`media-index-2026.12.22.4.json`、`v1-packs-build-*`、`teach-packs-build-*`、`examples-tatoeba-*`。
2. **当前用途**：内容管线（`content/scripts/*.mjs`）的转换/构建/审计**输出报告**；少数被后续脚本当作**输入**读取（`convert-2026.12.5.1.json`、`word-audio-coverage.json`、`media-index-*` 等）。
3. **判断依据**：多数为一次性运行产物（带日期/流水号），但存在"既是输出又被读取"的混合用途文件。
4. **引用情况**：`content/scripts` 中多处 `arg('report','content/reports/…')` 默认输出路径 + 少量 `readJson('content/reports/…')` 输入读取。需逐文件确认哪些是"仅输出"。
5. **删除或调整影响**：误删被读取的输入文件会导致相应内容脚本失败；删除纯输出报告无影响。
6. **建议处理**：先区分"输入基线"（保留）与"历史输出"（归档），不可整体删除。建议内容负责人运行依赖核对后再归档历史输出。
7. **风险等级**：**B**。

### CC-03　`public/content/quiz/**` 静态目录
1. **路径**：`public/content/quiz/`，4 个包（`a2-mocktest`、`a2key-2022-sample`、`cloze-passages-a2`、`ket-reading-2026`，ket-reading-2026 含 `2026.12.14.1` 与 `2026.12.24.1`，共 164 文件）。
2. **当前用途**：历史 `build-quiz-pack.mjs`（默认 `--out=public/content/quiz`）的输出；曾作为真题包下载源。
3. **判断依据**：`src/services/content/quiz-source.ts` 的 `QUIZ_PACK_SOURCES` 当前**全部指向 `/content/packs/*/2026.12.24.1`**；源码对 `/content/quiz` 静态路径**零引用**（`grep` 仅命中 `import '…/services/content/quiz'` 模块与测试 mock 字符串）。
4. **引用情况**：运行时无 fetch；测试 `quiz.test.ts` 用 `2026.12.14.1` 仅作 mock 字符串（伪 fetch 返回内存 bytes），**不读真实文件**。
5. **删除或调整影响**：若确认真题安装流程已完全走 `/content/packs/`，则删除不影响运行时；但会改变已部署站点上的静态文件（需谨慎，属"发布内容"）。
6. **建议处理**：**先核实**真题安装链路确实不再使用此目录（检查部署产物、catalog、历史客户端缓存策略），确认后再在内容发布流程中清理；本轮不动。
7. **风险等级**：**B**。

### CC-04　旧版内容媒体目录 `2026.12.14.1`
1. **路径**：`public/content/packs/ket-reading-2026/2026.12.14.1/**` 与 `public/content/quiz/ket-reading-2026/2026.12.14.1/**`（多版本并存中的旧版本）。
2. **当前用途**：上一版真题包（媒体 + 内容）快照。
3. **判断依据**：当前 `QUIZ_PACK_SOURCES`/`quiz-source.ts` 指向 `2026.12.24.1`；非测试源码中 `2026.12.14.1` 仅出现在注释。
4. **引用情况**：运行时无引用；测试仅字符串 mock。注意项目有"内容版本发布后不可变、旧版本保留"的策略取向，且可能与已安装旧客户端的按版本读题相关。
5. **删除或调整影响**：可能影响极少数仍停留在旧版本客户端的按版本读题/媒体回退（IDB 里按 `packId@version` 存题）；减小部署体积。
6. **建议处理**：作为**部署体积优化候选**提交内容负责人评估（结合"是否允许下线旧版本"的产品策略），本轮不动。
7. **风险等级**：**B**（偏 E，取决于版本下线策略）。

### CC-05　`src/modules/registry.ts` 与 `src/modules/words/index.ts`
1. **路径**：`src/modules/registry.ts`（`MODULE_REGISTRY`、`ModuleId`）、`src/modules/words/index.ts`（`WORDS_MODULE_ID`）。
2. **当前用途**：架构层 `modules` 的极简占位常量（模块注册表/ID）。
3. **判断依据**：全仓 `grep` 生产代码对二者**零引用**；仅 `delivery/`、`docs/archive` 等文档提及；可达性分析判定为真孤儿。
4. **引用情况**：无生产引用、无测试引用。
5. **删除或调整影响**：无功能影响；但 `modules` 是 `AGENTS.md` 声明的正式架构层，删除会使该层"空壳"，可能影响后续按架构扩展（exam/speaking/reading 未来要在此注册）。
6. **建议处理**：作为**架构占位**保留或经架构决策（D-xxx）后处理；若保留可在文件头注释说明"预留给多模块注册"。**不建议**在无决策情况下删除。
7. **风险等级**：**B**（架构相关，需人工判断）。

### CC-06　`appToast` 的 `toastOk/toastInfo/toastWarn/toastError`
1. **路径**：`src/ui/composables/appToast.ts` 末尾 4 个便捷函数。
2. **当前用途**：本应作为 `showAppToast` 的语义化快捷封装。
3. **判断依据**：全仓（含测试）对四者**零调用**；实际页面统一用 `showAppToast(text, tone)`；模块本身（`useAppToast`/`showAppToast`/`dismissAppToast`）在使用。
4. **引用情况**：无。
5. **删除或调整影响**：无功能影响（导出死代码，tree-shaking 后本就可能不进包）。
6. **建议处理**：删除这 4 个导出，或保留作为公共 API（若团队约定）。低优先。
7. **风险等级**：**B**（偏 A，纯死导出）。

### CC-07　`services/content/read.ts` 的 `getPackEntries` / `getCard`
1. **路径**：`src/services/content/read.ts` 中 `getPackEntries`、`getCard`。
2. **当前用途**：读取包内条目/卡片记录的辅助封装。
3. **判断依据**：同文件其它导出（`getInstalledPack`/`getEntry`/`packMetaOf`/`getPackMeta`/`getPoolMeta`）均在用；仅这两个函数全仓零引用。
4. **引用情况**：无。
5. **删除或调整影响**：无功能影响。
6. **建议处理**：删除这两个函数（保守起见先确认非未来 API）。
7. **风险等级**：**B**（偏 A）。

### CC-08　其它零引用运行时导出（合并项）
1. **路径/符号**：`core/pack.ts:entryForEid`、`core/quiz.ts:shuffleQids`、`core/reading-word-status.ts:READING_WORD_STATES`、`core/sync-merge.ts:SYNC_KINDS`、`kernel/constants.ts:APP_NAME`、`services/content/reading-source.ts:resetReadingCatalogCache`、`services/content/speaking-source.ts:resetSpeakingCatalogCache`、`ui/composables/updateNotice.ts:hideUpdateNotice`、`ui/composables/useAudioUnlock.ts:isAudioUnlocked`。
2. **当前用途**：各模块导出的工具/常量；部分可能为"预留 API"或历史遗留。
3. **判断依据**：生产代码与测试均零引用（启发式文本匹配，已抽查确认 `APP_NAME/SYNC_KINDS/entryForEid/shuffleQids/READING_WORD_STATES/hideUpdateNotice/isAudioUnlocked` 除定义外无出现）。
4. **引用情况**：无。
5. **删除或调整影响**：通常无功能影响；但个别为语义化常量，删除前应确认无对外契约含义。
6. **建议处理**：逐项确认后清理；低优先，可合并到一次"死导出清理"。
7. **风险等级**：**B**（偏 A）。

---

## C 级 · 仍在用，不应清理（示例，非清理对象）

- 所有页面（30）/组件（16）/路由、`services/**` 绝大多数、3 个 `*.worker.ts`（动态 `new Worker(new URL(...))`）、`showAppToast`/`useAppToast`/`dismissAppToast`、`chart.js`/`@tanstack/vue-virtual`/`@nuxt/ui`/`tailwindcss`/`ts-fsrs` 等依赖。
- `media-index.json` 引用的本地/R2 媒体资源（运行时分发用）。
- **不要动**。

---

## D 级 · 历史资料，应保留或归档（非清理对象）

- `docs/archive/**`（34 份历史决策/审计/规格归档）。
- `design/preview/**`（4 个日期版历史原型）、`design/*.json`（baseline/exemptions）。
- 12 个未注册 `scripts/*.mjs` 手动运维/验证工具（`prod-smoke`、`ui-gap-audit`、`set-r2-cors`、`upload-audio-r2`、`verify-t063-*` 等）。
- `delivery/**`（未跟踪的本地审计/交付包，259MB）。
- **建议保留**。

---

## E 级 · 无法确认，暂不动（非清理对象）

- `public/content/images/**`（本地生成 3211 张 svg，未跟踪）与 `media-index.json` 中 820 条本地引用 / 远程 R2 引用的完整对应关系——需在真实构建/发布环境核对生成完整性，本地样本不足，标"证据不足"。
- 历史内容版本下线策略（CC-04）——取决于产品策略。

---

## 配置改进建议（非删除）

- **CC-14**：`.gitignore` 目前**未忽略** `tests/results/`（只忽略了 Playwright 的 `test-results/`）。建议增加 `tests/results/`（同时保留目录/`.gitkeep`），与 CC-01 配套。风险等级 **A**（配置变更，不删数据，但需与归档同步执行）。
- 已 gitignore 的生成物（`auto-imports.d.ts`、`components.d.ts`、`*.tsbuildinfo`、`dist/`、`public/content/pool/`、`public/content/images/` 等）**无需处理**（C 级，勿手动删除，重新生成即可）。
