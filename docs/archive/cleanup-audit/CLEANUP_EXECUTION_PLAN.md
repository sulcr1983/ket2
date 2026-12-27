# 清理执行计划（CLEANUP EXECUTION PLAN）

> **本文件只是计划，本轮审计不执行任何一项。** 所有批次需人工审批后，在**独立干净分支**上逐批执行、逐批验证、逐批回滚点。

前置共识：
- 当前工作区已有 14 个已修改文档 + 3 个未跟踪项（用户改动）。**任何清理都不在当前脏工作区直接做**，应 `git switch -c chore/hygiene-<date>` 从干净基点开分支（或先由用户处理/提交其改动）。
- 每批结束必须 `npm run check`（version/layout/classes/inline/css/typecheck/test 全绿）+ `NODE_OPTIONS= npm run build` 冒烟。
- 禁止 `git add -A`；按路径显式 `git add`；提交信息 `chore(hygiene): …`。

---

## 批次 1（推荐执行）· 归档并忽略 `tests/results/`

**目标**：仓库减重约 385MB、`.git` 不再随测试产物膨胀；脚本功能不变。

**步骤（描述，不执行）**：
1. 归档：将 `tests/results/` 历史快照压缩留档到 `delivery/` 或 R2（建议保留最近 1–2 次发布快照）。
2. 取消跟踪：`git rm -r --cached tests/results`（**保留工作区文件**，仅移出索引）。
3. 忽略：在 `.gitignore` 增加：
   ```
   # 测试/审计运行产物（可再生；归档到 delivery/R2，不入 Git）
   tests/results/
   !tests/results/.gitkeep
   ```
   并放入 `tests/results/.gitkeep`。
4. 显式提交：`git add .gitignore tests/results/.gitkeep`（`git rm --cached` 的删除已在索引中）。
5. 如确需**彻底**减小 `.git` 体积（重写历史移除旧 blob）：**单独审批**、先 `git bundle`/镜像备份、用 `git filter-repo`，属不可逆操作，本计划不默认包含。

**验证**：`npm run check` 全绿；抽查 `check-pages.mjs`/`ui-gap-audit.mjs` 能正常写入新结果目录；`git status` 干净。

**回滚**：批次提交前 `git reset` 即可；归档文件保留可随时拷回。

**风险**：低（A）。**收益**：高。**建议**：作为首选、唯一"确定要做"的批次。

---

## 批次 2（需核实）· `content/reports/` 输入/输出分离

**步骤**：
1. 静态分析所有 `content/scripts/*.mjs` 中对 `content/reports/…` 的 `readJson`（输入）引用，列出"必须保留"的基线文件清单。
2. 其余"仅输出"的历史报告归档到 `delivery/`。
3. 保留被读取的输入基线；不要删除。

**验证**：逐一运行相关内容脚本（`build-media-index.mjs`、`audit-*.mjs`、`build-*-pack*.mjs` 的 dry-run）确认无"输入缺失"报错。

**回滚**：归档拷回。
**风险**：中（B）。**收益**：中（仅 6MB，主要是整洁度）。

---

## 批次 3（需核实 + 内容负责人拍板）· 内容发布体积优化（CC-03 / CC-04）

**步骤**：
1. 确认真题安装链路已完全指向 `/content/packs/`，`/content/quiz/` 是否仍有任何部署/客户端引用。
2. 确认产品策略是否允许下线旧版本内容 `2026.12.14.1`（涉及已安装旧客户端的按版本读题）。
3. 确认后，在**内容发布流程**（不是直接手删）中移除孤立旧版本与 `public/content/quiz/`，重新生成 catalog，走 `npm run deploy` 门禁。

**验证**：`npm run check` + `NODE_OPTIONS= npm run build` + 生产真题安装/打开冒烟（旧版本客户端场景）。

**回滚**：内容版本可重新生成；但若已发布则需再次部署。
**风险**：中（B/E，取决于策略）。**收益**：中（减小部署/同步体积）。**前提**：内容负责人明确同意。

---

## 批次 4（需架构判断）· `src/modules/*` 占位与零引用导出

**步骤**：
1. **先决**：`npm run check` 通过（确保无隐藏引用）。
2. 死导出（CC-06/07/08）：删除 16 个零引用运行时导出，改完 `npm run typecheck` + `npm run test` 全绿。
3. `src/modules/*`（CC-05）：**不建议删除**，除非有新 D-xxx 决策明确取消该架构层；建议改为文件头注释说明"预留"。

**验证**：`npm run check`。
**回滚**：git revert。
**风险**：低-中（死导出低；modules 架构相关中）。**收益**：低（代码整洁度，产物基本不变，tree-shaking 已处理）。

---

## 批次 5（推荐执行，可与批次 1 合并）· 移除调试日志

**步骤**：删除 `vite.config.ts:108` 的 `console.log('[VITE-CONFIG] …')`。

**验证**：`NODE_OPTIONS= npm run build` 成功；dev 启动无异常。
**回滚**：git revert。
**风险**：低（A）。**收益**：低（整洁度）。

---

## 批次 6（可选，本地磁盘，不入库）· 清理未跟踪本地产物

**对象**：`dist/`(104MB)、`delivery/`(259MB，若已归档则可清)、`vibe_images/`(50MB)、`.reasonix/`(45MB)、`.wrangler/`。
**说明**：这些**本就不在 Git**，清理只释放本地磁盘，不影响仓库；但删除后**不可从 Git 恢复**，需先确认可重新生成/已备份。**非必要不清理**，尤其 `delivery/`（归档用）。

---

## 审批与门禁

| 批次 | 是否推荐本轮后执行 | 需谁拍板 |
|---|---|---|
| 批次 1（tests/results 归档+ignore） | ✅ 推荐 | 用户 |
| 批次 5（vite 调试日志） | ✅ 推荐（可与 1 合并） | 用户 |
| 批次 4（死导出） | ⭕ 可选 | 用户（modules 需架构决策） |
| 批次 2（content/reports） | ⏸ 需核实 | 内容负责人 |
| 批次 3（内容旧版/quiz 目录） | ⏸ 需核实+策略 | 内容负责人 + 用户 |
| 批次 6（本地磁盘） | ⏸ 可选 | 用户 |

**推荐最小清理范围**：**批次 1 + 批次 5**。收益最大、风险最低、可逆、不触碰任何运行时行为。

**执行纪律**：一次一批；每批独立分支/独立提交；每批跑 `npm run check`；不 `git add -A`；不 force push；不重写已发布历史（除单独审批的历史瘦身）。

---

## 本轮状态

✅ 审计完成，报告已产出（`REPOSITORY_HYGIENE_AUDIT.md`、`CLEANUP_CANDIDATES.md`、`CLEANUP_RISK_REPORT.md`、`CLEANUP_EXECUTION_PLAN.md`）。
⏸ **停止，等待人工审批。未执行任何清理操作。**
