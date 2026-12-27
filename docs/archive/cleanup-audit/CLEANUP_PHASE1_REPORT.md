# Cleanup Phase 1 清理报告

- 执行日期：2026-12-26
- 分支：`feat/s3-foundation`（已提交 `dedc187` 并 push 到 origin，未部署）
- 执行范围：CC-01、CC-14、CC-09、CC-06、CC-07、CC-08（CC-05 及 CC-02/03/04 冻结未动）
- 原则：宁可少删，不可误删；先核实引用、先归档验证、再解除跟踪。

---

## 1. 实际清理内容

| CC | 文件路径 | 删除 / 调整内容 | 核实结论 |
|---|---|---|---|
| **CC-01** | `tests/results/**` | 2326 个被 Git 跟踪的历史测试产物（264.59 MB）**归档后从索引解除跟踪**（`git rm --cached`，保留工作区文件）；保留 648 个 A/B 组文件继续跟踪 | 脚本按时间戳新目录写入，历史快照可再生；保留最近完整快照与生产/验收证据 |
| **CC-14** | `.gitignore` | 追加 `tests/results/`（行 74–76，含注释）；用户既有规则原样保留 | 仅新增该规则 |
| **CC-09** | `vite.config.ts` | 删除 1 行调试 `console.log('[VITE-CONFIG] …')` 及相邻空行；`defineConfig` 等其余配置不变 | 无业务影响 |
| **CC-06** | `src/ui/composables/appToast.ts` | 删除 4 个零引用便捷函数 `toastOk`/`toastInfo`/`toastWarn`/`toastError`；保留 `showAppToast`/`useAppToast`/`dismissAppToast` | 全仓（含测试）零调用 |
| **CC-07** | `src/services/content/read.ts` | 删除零引用函数 `getPackEntries`、`getCard`；保留 `getInstalledPack`/`getEntry`/`packMetaOf`/`getPackMeta`/`getPoolMeta` | 测试里的 `getCard` 来自独立的 `tests/helpers/idb.mjs`，非此文件 |
| **CC-08** | 9 个文件（见下） | 删除清单内 9 个零引用导出 | 生产/测试/脚本/构建配置均无引用；非公共 API 契约 |

**CC-08 逐项（删除的零引用导出 → 所在文件）**
- `entryForEid` → `src/core/pack.ts`
- `shuffleQids` → `src/core/quiz.ts`
- `READING_WORD_STATES` → `src/core/reading-word-status.ts`（类型 `ReadingWordState` 保留）
- `SYNC_KINDS` → `src/core/sync-merge.ts`（类型 `SyncKind` 保留；worker 内的 `SYNC_KINDS` 是另一处局部 const，未动）
- `APP_NAME` → `src/kernel/constants.ts`（`DB_NAME` 保留）
- `resetReadingCatalogCache` → `src/services/content/reading-source.ts`
- `resetSpeakingCatalogCache` → `src/services/content/speaking-source.ts`
- `hideUpdateNotice` → `src/ui/composables/updateNotice.ts`
- `isAudioUnlocked` → `src/ui/composables/useAudioUnlock.ts`

> 核实手段：全仓 `grep`（生产/测试/脚本/cloudflare/content-scripts/构建配置）+ 动态/字符串/反射排查 + `typecheck`/`test`/`build` 三重兜底。
> **冻结未动**：CC-05（`src/modules/**`）、CC-02（`content/reports/**`）、CC-03（`public/content/quiz/**`）、CC-04（`2026.12.14.1` 历史版本）及 C/D/E 级资产。

---

## 2. 归档情况

| 项 | 值 |
|---|---|
| 归档内容 | CC-01 的 C 组 2326 个历史测试产物文件（保持 `tests/results/` 原始相对结构） |
| 归档位置 | `D:\test\ket2-cleanup-archive\2026-12-26\`（仓库外独立目录，不入 Git） |
| 压缩前（files/ 副本） | 264.59 MB（277,443,882 字节） |
| 压缩后（tar.gz） | 258.03 MB（270,561,907 字节） |
| 归档目录合计 | 约 529 MB（副本 + tar.gz + manifest） |
| 逐文件清单 | `manifest.csv`（relative_path,size_bytes,sha256）+ `manifest.json` |
| 完整性校验 | `gzip -t` 通过；解压包内文件 vs manifest **全量 SHA-256 2326/2326 一致（0 缺失/0 不匹配）**；抽样 23 个全部一致 |

**保留的快照（仍在 Git 中跟踪，648 个文件）**
- A（最近完整测试快照）：`release-0.1.35-20261217-2218`、`release-0.1.36-20261218-0005`
- B（生产冒烟与关键验收证据）：`prod-smoke`、`prod-audit-*`、`ui-gap-*`、`tablet-*`、`speaking-*`、`resume-shots`、`design-quickfix-*`、`liquid-glass-*`、`followup*`、`home-vocab`、`*-browser-verify.json`、`e2e-*`、`mvp1-acceptance`、`real-pool-smoke`、`pwa-shell-smoke`、`xunfei-ise-*` 等 49 个条目

---

## 3. Git 变化

| 类别 | 内容 |
|---|---|
| **停止跟踪** | 2326 个 `tests/results/` 文件（`git rm --cached`，暂存区 2326 条 `D`，`91883 deletions`）。仅移除当前索引，**未改写历史**（未 `filter-repo`/BFG/rebase）。 |
| **新增规则** | `.gitignore` 追加 `tests/results/`（第 74–76 行），未来测试产物不再进入 Git。 |
| **保留跟踪** | `tests/results/` 下 A/B 组 648 个文件继续跟踪；因保留文件与用户文件，`.git` 历史旧 blob 仍存在（克隆体积不立即下降）。 |
| **本次源码改动（未暂存，待审）** | 12 个文件：`vite.config.ts` + `src/core/{pack,quiz,reading-word-status,sync-merge}.ts` + `src/kernel/constants.ts` + `src/services/content/{read,reading-source,speaking-source}.ts` + `src/ui/composables/{appToast,updateNotice,useAudioUnlock}.ts`（仅删死代码/调试行）。 |
| **原有未提交修改保持不变** | 用户的 14 个文档修改（`AGENTS/BLUEPRINT/DECISIONS/DESIGN/ENGINEERING/PRODUCT/README/TASKS/content/README/docs/archive/README/docs/spec/00,07,11`）**未被覆盖、丢弃或修改**；`.gitignore` 仅在其既有内容后追加。 |
| **已执行** | 已本地提交 `dedc187` 并 push 到 `origin/feat/s3-foundation`（普通推送、非 force、未改写历史）；未部署、未 `reset`/`checkout`/`clean`。 |

---

## 4. 空间变化

| 维度 | 清理前 | 清理后 | 变化 |
|---|---|---|---|
| Git 跟踪文件总数 | 6375 | **4049** | −2326 |
| `tests/results/` 跟踪文件 | 2974 | **648** | −2326（A/B 保留） |
| `tests/results/` 跟踪体积（C 组） | 264.59 MB | 0（不再跟踪） | −264.59 MB（转入归档） |
| `tests/results/` 工作区物理占用 | 385 MB | 385 MB | 不变（按"不 git clean"保留未删） |
| 归档目录（仓库外） | — | 529 MB | 新增（副本 264.59 + tar 258 + manifest） |
| `.git` 历史体积 | — | 基本不变 | 未改写历史，旧 blob 仍在 |

---

## 验证汇总

| 检查 | 命令 | 结果 |
|---|---|---|
| 类型检查 | `npm run typecheck` | ✅ 0 错 |
| 单元测试 | `npm run test` | ✅ 145 文件 / 848 用例全过 |
| 生产构建 | `npx vite build`（`npm run build` 仅被 `check-release` 发版门禁拦，与清理无关） | ✅ 342 modules，dist 生成 |
| 空白错误 | `git diff --check`（工作区+暂存） | ✅ 干净 |
| 测试目录写入 | 实测 `tests/results` 建目录+写文件 | ✅ 通过（脚本含 `mkdirSync{recursive}`） |
| 跟踪/忽略 | `git ls-files` / `git check-ignore` | ✅ 648 仍跟踪；`tests/results/` 忽略生效 |

**结论**：第一批（CC-01/CC-14/CC-09）与第二批（CC-06/CC-07/CC-08）已按最小、可核查范围完成；CC-05 与 CC-02/03/04 及 C/D/E 级资产全部冻结未动。

---

## 5. 瘦身落地（本地提交 + 工作区清理）

按用户确认的三项决策执行（**不重写历史 · 本地提交一次 · 删除已归档工作区 C 组**）：

| 项 | 结果 |
|---|---|
| 本地提交 | `dedc187` `chore(hygiene): 归档解除跟踪 tests/results 历史产物，移除零引用导出与调试日志`；**2339 files changed**（2326 tests/results 删除 + 12 源码 + .gitignore），`91951 deletions(-)`；已 push 到 origin/feat/s3-foundation（经 Clash 代理 127.0.0.1:7897，eb9c5e2..dedc187）；未部署 |
| 提交范围核对 | 提交内非 `tests/results` 文件仅 13 个：`.gitignore` + 12 个源码文件；**未包含**用户 14 个文档 WIP（仍为未暂存修改，原样保留） |
| 工作区 C 组删除 | 删除 2326 个已归档文件、释放 **264.59 MB**、清理 198 个空目录；`tests/results` 工作区 **385MB → 约 115MB** |
| 未跟踪残留 | 各 `release-*` 等目录内的少量 untracked 运行产物（未归档，按“宁可少删”保留）+ `prod-smoke/2026-12-26` 冒烟（保留）；均被 `gitignore`，不入 Git |
| 历史 | 按选择**不重写历史**，`.git` 历史体积不变；真正瘦身 `.git` 需后续在干净仓库做历史重写（本次不做） |

**最终体积**：Git 跟踪文件 6375 → 4049；`tests/results` 跟踪 2974 → 648、工作区 385MB → 约 115MB；归档 529MB（仓库外，可恢复）；`.git` 历史不变。**已提交并 push 到 origin/feat/s3-foundation（`dedc187`），未部署，等待人工验收。**
