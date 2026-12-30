# AGENTS.md

## 项目简介

小S英语 V3（ket2）：家庭自用、本地优先的英语学习 PWA；Vue 3 + Vite + IndexedDB + Cloudflare。目标是把既定范围做完整、做稳定、体验达标、易于维护，不追求商业化或过度工程化。`ket`（V1/V2）只读，当前开发以 V3 为准。

## 一、工作原则

1. **先理解，再实施**：开工前写清目标、假设、成功标准和影响面；明确任务直接做完，只有涉及范围/契约/架构的岔路或不可逆操作才请用户拍板。
2. **开源方案优先**：新功能、复杂交互、核心算法、数据处理、浏览器兼容/离线缓存等任务，先查项目现状 → 官方文档 → npm/GitHub 成熟方案；按「A 直接复用 → B 提取核心适配 → C 参考实现自研 → D 调查后自研」选择，评估维护状态、兼容性、依赖成本与许可证。复杂功能编码前给出真实链接、源码/文档依据、维护状态与选择理由；简单低风险修改可免于完整调研。无法联网核实必须标「未核实」，不得编造项目、链接或维护状态。新增依赖或公共抽象先走 D-xxx；细则见 `ENGINEERING.md` §1.1。
3. **保持简单**：既定范围不砍，但实现从简；不加未要求的功能、抽象、依赖或架构层次；不为“最佳实践”过度设计，也不为减少代码牺牲功能与可靠性。实现复杂度威胁范围时，先报告并给选项，不自行做功能减法。
4. **精准修改**：只改与目标直接相关的文件；不顺手重构、不改相邻代码、不扩大 diff。根因需要扩大范围时先说明；相邻问题只记录并报告，另行处理。
5. **独立判断**：不机械执行用户描述的技术方案；同契约内更简单/更安全的实现可直接采用并注明；会改变范围/契约/架构的，给 2–3 个选项 + 推荐，由用户拍板。不迎合、不掩盖问题。
6. **任务清单驱动**：开工前读根 `TASKS.md`，一次只做一个 `T-xxx`；没有验收标准不开工；完成后必须更新任务状态、证据与下一任务；禁止另建并行任务清单。`TASKS.md` 使用 GFM 复选框（`- [ ]` / `- [x]`），完成项必须勾选并写日期 + 证据。

## 二、项目资料与优先级

先读 `README.md` 和项目现状，再按任务查阅：

- `TASKS.md`：唯一执行任务清单；先看当前 `T-xxx` 与验收。
- `ENGINEERING.md`：工程规范、命令、门禁、测试与 Git。
- `PRODUCT.md` / `DESIGN.md` / `BLUEPRINT.md` / `DECISIONS.md`：范围、架构、路线、决策。
- `docs/spec/NN-*.md`：对应分册；Skills（如存在）：特定任务流程。
- `docs/archive/`：只读历史，不作真源；有效内容升入活跃层，不直接改归档。

冲突优先级以 `ENGINEERING.md` §2 为唯一真源（D-080）；新需求先追加 D-xxx。文档与代码不一致时先报告，不擅自按一方改另一方。

## 三、工程与架构硬约束

- 依赖只向下：shell → ui → modules → services → platform → kernel；模块间禁止 import；页面不直写 IDB/FSRS/Cache。
- `src/core` 只 import `kernel` 与 `ts-fsrs`，不碰 DOM/IDB/网络；`platform` 不 import `core`。
- 学习写入只经 learning 服务，card+review 同事务；内容安装只写 packs/entries/meta.pool；服务端只存/转发，不计算 FSRS、不判分。
- 不新增 `stores/database/sync` 等顶层目录；新增根文件/目录先加 D-xxx，并更新 `docs/spec/00` 与 `docs/layout.manifest.json`。
- 生成物不手改（`content/pool/`、`public/content/pool/`、`public/content/packs/`、`*.d.ts`）；内容版本发布后不可变。
- TypeScript 锁 `5.9.3`（vue-tsc 兼容），不自行升级主版本。
- 重要业务规则、数据结构、接口契约、架构方向的调整：先加 D-xxx，再实施。

## 四、规则与文档治理

- 根指令只放每次任务都需要的约束；领域规则进 `docs/spec/`；任务流程进 Skills；知识资料留 `docs/archive/`。
- 规则分类：A 代码已体现 / B 可自动化 / C 必须人工判断 / D 人类资料 / E 过时重复。A 不重复写；B 交给现有 `npm run check`；C 才写进指令；D 留知识库；E 只建议删除/合并。
- 审计盘点只读：不改原文件、不删文档、不改代码/配置/依赖/测试；实验用临时副本；删除/合并需 D-xxx + 用户确认，先归档再移除。
- 未实际读取不得标“已审计”；未实际运行不得标“已验证”；实验样本不足标“证据不足”。详细审计流程见 `docs/spec/13-AI上下文与规则审计.md`。
- 治理冻结（D-080）：MVP-1 验收前不新增流程/治理类文档或检查器；只允许产品规格与决策增长；解冻需新决策。**唯一例外**：根 `TASKS.md` 为必需执行清单（D-082），不得再建其他任务/流程清单。

## 五、安全与操作边界

- `.env` 不提交/打印/导出；`tests/fixtures/v1-idb/` 与真实学习数据只作本地夹具，不得公开或进入发布包。
- 不碰 `ket` 与 V1 Cloudflare；应用 Pages `ket2` 已部署（2026-12-08 用户明确授权）；Worker `ket2-cloud` 已按 T-104b 授权部署（2026-12-15）、R2 `ket2-cloud-backup` 用于同步/备份（`ket2-cloud-packs` 已绑定但暂未使用）；后续真实部署需用户逐次授权。
- **部署门禁（D-259）**：Pages 部署只能走 `NODE_OPTIONS= npm run deploy`（内置 `check-release`：本地版本号必须严格高于线上，且 `src/shell/changelog.ts` 顶部已写该版本的更新记录；`npm run build` 也内置同一门禁）；禁止直接 `npx wrangler pages deploy` 绕过。
- 同步为普通云存储，产品文案不得宣称 E2E。
- **内容使用边界（D-107，2026-12-09 用户明确铁律）**：本项目是家庭自用 PWA，内容仅供家庭内部学习、不对外分发、不商业化；**不以版权顾虑阻塞功能开发**，真题、教材、讲义、词表可直接入库并随内容包发布到本项目自有 Pages；若未来对外分发，需重新评估授权。
- 禁用 `git add -A` 与已发布历史的 force push；分支用 feat/、fix/、docs/、test/、chore/ 前缀；提交 `type(scope): 一句话`。
- 不覆盖用户已有修改，不破坏已发布历史。

## 六、测试与交付

- 改完一处后，先跑 `npm run test:affected`（`vitest run --sinceLastRun`，只跑受本次改动影响的测试）做快速反馈；它仅用于本地迭代，不能当作验收。
- 结束前 `npm run check`（7 步：version/layout/classes/inline/css/typecheck/test）必须完整通过；不得用 `test:affected` 代替全量，不得删测试、跳检查或放宽 manifest 变绿。
- 构建用 `NODE_OPTIONS= npm run build`；真实池冒烟只在改内容/安装链路时运行，不默认跑。
- 生产测试直接 import 生产代码；`tests/fixtures/` 期望值只读，`tests/helpers/` 只是 oracle。
- 没有实际执行的操作不得声称完成；未验证必须说明；skip/unrun 不计 pass。
- 范围按 D-064：不砍既定功能，未达目标只调日期。
- 结束前更新 `TASKS.md`：当前任务状态、证据、下一任务；不得把未运行/未验证任务标 DONE。
- 完成后简要说明：完成了什么、主要改了什么、实际跑了哪些测试及结果、仍存在什么风险。

### 6.1 工具铁律（本机）

- **找本地文件用 `es.exe`（Everything CLI）全路径**：`C:\Users\Administrator\AppData\Local\Microsoft\WindowsApps\es.exe`。禁止用 `ls -R` / `find` / `Get-ChildItem -Recurse` 全盘遍历（Windows 上极易超时）。
  - 找文件：`es.exe read.ts`；限目录：`es.exe read.ts -path "D:\test\ket2\src"`
  - 搜内容：`es.exe -path "D:\test\ket2" content:关键词`（**不是 `-n`**；`-n` 是限制条数，`-r` 只匹配文件名）
  - 找目录：`es.exe services folder:`（**`-d` 不存在**）
  - 项目内精确检索仍优先 Grep 工具。完整坑表见 `ENGINEERING.md` §3.1。
- **PowerShell 一律用 pwsh 7**：`C:\Users\Administrator\AppData\Local\Microsoft\WindowsApps\pwsh.exe`（7.7.0）。系统默认 `powershell.exe` 是 5.1，缺 `??`/三元/`&&`/`-Parallel`。

## 七、多 Agent 并行协作（Codex / Reasonix / ChatGPT 同时参与）

职责划分（越界前先沟通，避免占位冲突）：

- **Codex**：视觉设计、图片与图标、游戏美术与动效、三端布局精修、视觉验收。
- **Reasonix**：业务功能、数据与服务逻辑、缓存、下载、同步、性能、离线能力及功能测试。
- **ChatGPT**：产品方向、架构决策、任务安排、阶段审核。

协作原则（其余沿用 §四 文档治理、§五 安全边界、§六 测试交付，不重复登记）：

1. 开工前先看 Git 状态与其他 Agent 的现有改动（`git status`），在他人改动之上增量工作。
2. 不覆盖、回退、格式化或清理不属于自己的改动（含未跟踪文件、生成物副本）。
3. 共享文件只改本任务相关内容；发现**实际写入冲突**时暂停该文件、其余任务继续，不强行合并。
4. `TASKS.md` / `DECISIONS.md` 等共享文档**增量登记**：写入前重读最新内容，认领未占用编号（`T-xxx` / `D-xxx`）再追加，避免编号冲突与整体覆盖。
5. 临时测试 / 构建 / 基准测量**不得靠还原共享源码来取「旧版本对照」**（会改动他人正在编辑的文件）；需要对照时改用副本、独立 worktree 或可开关的实验开关，测后不残留改动。
6. 各自负责必要的测试与验收，不重复对方已完成且仍有效的工作；全量 `npm run check` 只在自己改动范围内跑，不重复他人已通过的诊断。
7. 普通技术问题自主解决，不额外增加审批流程。
8. 未经授权不 `commit` / `push` / `deploy`，不执行破坏性操作（git 禁令沿用 §五）。

## 八、最终目标

持续维护一个功能完整、运行稳定、体验良好、架构清晰的小S英语；以实际效果为准，不以文档数量、代码数量或架构复杂度衡量工作成果。
