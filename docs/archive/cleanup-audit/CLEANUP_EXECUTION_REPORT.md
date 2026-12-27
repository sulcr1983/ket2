# CC-01 清理执行报告（CLEANUP EXECUTION REPORT）

- 执行日期：2026-12-26
- 执行范围：**仅 CC-01（`tests/results/` 历史测试产物清理）**，严格按批准边界执行。
- 分支 / 基点：`feat/s3-foundation` @ `3e3791e`（未 commit、未 push、未 deploy）。
- 未执行：CC-02~CC-09、任何源代码/配置/依赖/词库/媒体源修改、Git 历史改写（`filter-repo`/BFG/rebase）、`git clean`/`reset`/`checkout`、部署。

---

## 一、结论摘要

CC-01 已安全执行完毕：**2326 个被 Git 跟踪的历史测试产物（264.59 MB）已归档到仓库外并验证后，从当前 Git 索引解除跟踪**（保留工作区文件、不改写历史）；`.gitignore` 仅追加 `tests/results/` 规则。**648 个保留文件（最近完整快照 + 生产冒烟与关键验收证据）不受影响**。构建与测试均通过，用户原有工作零损坏。

**重要诚实说明（体积）**：因禁止历史改写，`git rm --cached` 仅让**后续提交**不再包含这些文件；**历史提交中的旧 blob 仍留在 `.git`**，因此**克隆体积不会立即下降**。要真正减小 `.git` 体积需重写历史（未批准、未执行）。工作区中的 C 组文件（原 385MB）**按"不 git clean"要求保留未删**，可由用户后续手动清理磁盘。

---

## 二、A / B / C 分类结果

| 组 | 含义 | 顶层条目数 | tracked 文件数 | 处置 |
|---|---|---|---|---|
| A | 最近 1–2 次完整测试快照（`release-0.1.35-20261217-2218`、`release-0.1.36-20261218-0005`） | 2 | — | **保留（不跟踪变更）** |
| B | 生产冒烟 + 关键 UI/功能验收证据（`prod-smoke`、`prod-audit-*`、`ui-gap-*`、`tablet-*`、`speaking-*`、`resume-shots`、`design-quickfix-*`、`liquid-glass-*`、`followup*`、`home-vocab`、`*-browser-verify.json`、`e2e-*`、`mvp1-acceptance`、`real-pool-smoke`、`pwa-shell-smoke`、`xunfei-ise-*` 等） | 49 | — | **保留** |
| C | 可再生历史快照/重复产物（`screenshots/` 截图堆、除 A 外全部 `release-*`、每日 `pages-*.json`/`font-lg-*.json`、`ui-2026-12-*`、`perf-*`） | 81 | **2326** | **归档 → 解除跟踪** |

- 保留的 tracked 文件合计：**648**（A 组 + B 组，均仍被 Git 跟踪）。
- 归档/移除的 tracked 文件：**2326**（264.59 MB）。
- 保留 2026-12-26 当前生产冒烟结果：`tests/results/prod-smoke/2026-12-26-*.json` 为 untracked，物理保留在工作区（未被删除、未被移出、因 `.gitignore` 规则不再出现在 Git 状态中）。

> 分类未仅凭文件名/日期：`screenshots/` 经确认由 `check-pages.mjs`/`check-font-lg.mjs`/`page-audit.mjs` 生成可再生；凡一次性验收证据（B）一律保留，边界项按"无法判断即保留"处理。

---

## 三、归档结果

| 项 | 值 |
|---|---|
| 归档路径（仓库外独立目录） | `D:\test\ket2-cleanup-archive\2026-12-26\` |
| 归档文件总数 | **2326** |
| 归档总大小 | 277,443,882 字节（**264.59 MB**） |
| 压缩包 | `ket2-tests-results-C-archive.tar.gz`（**258.03 MB** / 270,561,907 字节） |
| 目录结构 | 保持 `tests/results/` 原始相对结构于 `files/` 下 |
| 逐文件清单 | `manifest.csv`（relative_path,size_bytes,sha256）+ `manifest.json` 摘要 |

### 归档校验结果
- **gzip 完整性**：`gzip -t` 通过；`tar -tzf` 列出 2534 条目（2326 文件 + 208 目录）正常。
- **全量 SHA-256 校验**：解压包内文件 vs `manifest.csv` → **2326/2326 全部一致，缺失 0，不匹配 0**。
- **抽样校验**：23 个样本（含最大文件、各类前缀、首尾）原文件与归档文件 SHA-256 **全部一致**。
- 详细清单见 `CLEANUP_ARCHIVE_MANIFEST.md`。

---

## 四、Git 处理

- `git rm -r --cached`（仅改索引）：移除 **2326** 个 C 组 tracked 文件。
- **未改写历史**：未用 `filter-repo`/`BFG`/`rebase`；未 `git clean`/`reset`/`checkout`。
- `.gitignore`：**仅追加** `tests/results/`（在用户既有内容基础上，见下 diff），未改动其它规则。
- 工作区 C 组文件：**保留未删**（遵守不 `git clean`）。
- 当前 `git diff --cached --stat`：`2326 files changed, 91883 deletions(-)`；`git diff --cached --name-status` 仅 `D`（删除），无任何非删除改动混入。

`.gitignore` 追加内容：
```
# ---- 测试/审计运行产物（可再生；历史快照已归档到仓库外，不入 Git）----
# 见 CLEANUP_EXECUTION_REPORT.md / CLEANUP_ARCHIVE_MANIFEST.md
tests/results/
```

---

## 五、验收结果

| # | 验收项 | 命令 | 结果 |
|---|---|---|---|
| 1 | 类型检查 | `npm run typecheck` | ✅ 通过（vue-tsc 退出码 0） |
| 2 | 单元测试 | `npm run test` | ✅ **145 个测试文件 / 848 个用例全部通过**（0 失败，52s） |
| 3 | 构建 | `npm run build` / `npx vite build` | ⚠️ `npm run build` 被发布门禁拦截（见下）；✅ `vite build` 成功：342 modules，`built in 2m39s`，生成 dist（index-*.js 1.1MB + sw.js + workbox） |
| 4 | 空白错误 | `git diff --check`（工作区+暂存） | ✅ 无空白错误（仅 CRLF 提示） |
| 5 | Git 状态 | `git status` / `git diff --stat` | ✅ 暂存仅 2326 删除；未暂存仅 `.gitignore`（本次）+ 用户原有 14 文档（未触碰）；untracked 仅 5 份报告 + 用户文件 |
| 6 | 归档完整 | 见第三节 | ✅ 全量 SHA 一致 + gzip 通过 |
| 7 | Git 只批准范围变更 | `git diff --cached` | ✅ 仅 `tests/results/` 的 2326 删除 + `.gitignore` 追加 |
| 8 | 无损坏用户工作 | `git status` | ✅ 用户 14 个文档修改与 3 个未跟踪项原样保留 |

### 关于 `npm run build` 的说明（重要）
`npm run build` 的**第一步**是 `scripts/check-release.mjs` 发布门禁，它会读取线上 `https://ket2.pages.dev/content/changelog.json` 顶部版本并要求**本地版本严格高于线上**。本次线上版本为 `0.1.79`、本地 `package.json` 亦为 `0.1.79`（相等），故门禁 **fail-closed**：

```
发布门禁未通过：
  ✗ 本地版本 v0.1.79 未高于线上 v0.1.79：每次部署都必须升级 package.json 版本……
```

这是项目发布门禁（D-259）的**预期行为**，与本次清理**无关**（清理未改动版本号或源码）。为验证"清理不破坏构建"，已单独运行 `npx vite build`（跳过发布门禁，构建核心）并**成功产出 dist**。若需完整 `npm run build` 通过，应按项目规则先升级版本并在 `src/shell/changelog.ts` 顶部写更新记录（属发版动作，**不在本次批准范围**，故未执行）。

---

## 六、体积变化

| 维度 | 清理前 | 清理后 | 说明 |
|---|---|---|---|
| `tests/results/` 被 Git 跟踪文件 | 2974 个（约含 C 264.59MB + A/B） | **648 个** | 2326 个已解除跟踪 |
| C 组 tracked 体积 | 264.59 MB | 0（不再跟踪） | 已归档到仓库外 |
| 工作区 `tests/results/` 物理体积 | 385 MB | 385 MB（**保留未删**） | 按"不 git clean"未删除磁盘文件 |
| `.git` 历史体积 | — | **基本不变** | 未改写历史，旧 blob 仍在历史提交中 |
| 归档目录体积 | — | 529 MB（files 副本 264.59MB + tar.gz 258MB + manifest） | 仓库外，不入 Git |
| 构建产物 `dist/` | 104 MB | 924 MB | `vite build` 生成（gitignored） |

> 净收益：**当前分支后续提交不再包含这 2326 个产物文件**，`git status` 干净、日常提交不再被测试产物污染。真正的 `.git`/克隆体积瘦身需历史重写（未批准）。

---

## 七、Git 变更情况（明细）

- **已暂存（staged）**：2326 个 `tests/results/` 文件的删除（`D`），`91883 deletions(-)`；无其它。
- **未暂存（unstaged）**：
  - `.gitignore`：本次追加 3 行规则（唯一本次改动的文件）。
  - `AGENTS.md`、`BLUEPRINT.md`、`DECISIONS.md`、`DESIGN.md`、`ENGINEERING.md`、`PRODUCT.md`、`README.md`、`TASKS.md`、`content/README.md`、`docs/archive/README.md`、`docs/spec/00-*.md`、`docs/spec/07-*.md`、`docs/spec/11-*.md`：**用户原有未提交修改，本次未触碰**。
- **未跟踪（untracked）**：`REPOSITORY_HYGIENE_AUDIT.md`、`CLEANUP_CANDIDATES.md`、`CLEANUP_RISK_REPORT.md`、`CLEANUP_EXECUTION_PLAN.md`、`CLEANUP_ARCHIVE_MANIFEST.md`、`design/preview/2026-12-26-games/`、`docs/spec/17-游戏模块.md`。
- 未 commit、未 push、未 deploy。

---

## 八、未处理事项 / 后续建议

1. **未改写历史**：`.git` 旧 blob 仍在历史中，克隆体积不立即减小；如确需瘦身需单独审批历史重写（`git filter-repo`）+ 先备份。
2. **工作区 C 文件仍占 385MB**：按"不 git clean"保留未删；用户确认归档无误后，可自行 `rm` 工作区 `tests/results/` 下 C 组目录以释放磁盘（本报告不代为执行）。
3. **`npm run build` 门禁**：需按发版流程升版本 + 写 changelog 才可通过（发版动作，非本次范围）。
4. **CC-02~CC-09 全部未动**：`content/reports`、`public/content/quiz`、旧版媒体、`src/modules`、零引用导出、`vite.config` 调试日志等，等待后续单独审批与负责人核实。
5. **C 组匹配含 2 个空目录**（`release-0.1.21`、`release-0.1.22`，0 文件）——Git 不跟踪空目录，无实际影响。

---

**本报告结束。已按要求未 commit / 未 push / 未 deploy，等待人工验收。**
