# 小S英语 V3 · Git 与仓库规范

> **状态**：已初始化；私有远端 `sulcr1983/ket2`，`main` 已推送。首个提交 `c355b42`（项目基线），后续按本文提交/推送。
> **原则**：仓库只放"可审、可改、可再生"的内容。密钥、依赖、构建产物、大生成物、一次性审计包不进 Git。

---

## 1. 必须进 Git

| 类别 | 路径/文件 | 说明 |
|---|---|---|
| 入口与规范 | `README.md`、`docs/**/*.md`、`docs/assets/*.svg` | 决策/规格/契约/设计/验证/门禁/部署 |
| 测试与参考模型 | `tests/**/*.mjs`、`tests/package.json`、`tests/package-lock.json`、`tests/browser/` | 测试代码、helper、浏览器实验页 |
| 测试夹具 | `tests/fixtures/**`（`full.json` 约 531KB 也保留） | 真实 V1 IDB 样本、FSRS 期望值、池夹具；不得被 `src/` import |
| 关键证据 | `tests/results/**` | 全量测试、浏览器、真实池冒烟、讯飞结果；当次审计依据 |
| 内容管线 | `content/scripts/**`、`content/README.md` | 转换/校验脚本；一次性脚本必须标 `ONE-OFF` |
| **身份注册表** | `content/registry/identity-registry.json` | **不可再生**；丢失会重新生成不同 eid/sid。必须进 Git 或独立备份 |
| 转换报告 | `content/reports/**` | 真实池审计证据（约 765KB） |
| 云资源说明 | `cloudflare/README.md` | 命名/边界；不含密钥 |
| 仓库配置 | `.gitignore`、`.gitattributes`、`.editorconfig`、`.env.example` | `.env.example` 只有变量名，无值 |

---

## 2. 禁止进 Git

| 类别 | 规则 |
|---|---|
| 密钥 | `.env`、`.env.*`（`.env.example` 除外）、`.dev.vars*`、`*.pem`、`*.key`、`*.pfx`、`*.p12`、`secrets.json` |
| 依赖 | `node_modules/`、`tests/node_modules/`、`.pnpm-store/` |
| 构建/缓存 | `dist/`、`build/`、`.vite/`、`coverage/`、`playwright-report/`、`test-results/`、`.nyc_output/`、`*.tsbuildinfo`、`.wrangler*` |
| 日志/临时 | `*.log`、`*.tmp` |
| 大生成物 | `content/pool/**`（真实池 21MB，可重建/单独分发） |
| 阶段交付/一次性审计 | `delivery/**`（审计包不是源码，审计后删除或归档到仓库外） |
| 系统/编辑器 | `.DS_Store`、`Thumbs.db`、`.idea/`、`.vscode/` |

> `.env` 已复制到 `ket2/.env`，仅本机使用；**禁止打印、导出、提交、贴进文档/日志/截图**。生产 Worker 密钥用 `wrangler secret put` 或 Cloudflare 控制台，不写入仓库。

---

## 3. 大文件与生成物

- 单文件超过 **5MB** 不进 Git；确需版本化时放外部对象存储/备份，并在《产出物与目录约定》登记 SHA。
- `content/pool/` 的池/包工件由 `content/scripts/convert-v1-pool.mjs` 重跑生成，Git 只保留脚本、README、注册表与报告。
- 池版本号一旦发布不可原地修改；内容变更升版本并重新生成 SHA。
- 测试结果可以提交；发布前另存 `tests/results/release-<版本>-<日期>/` 快照。旧日志可清理，关键证据不删。
- 禁止把 `ket` 的代码、`stash`、`_deploy`、`_tmp-*` 复制进本仓库；只允许按文档引用只读资产。

---

## 4. 分支与提交

### 4.1 分支

- `main`：可运行、测试绿、文档一致的稳定线；不直接在 `main` 上堆未完成实验。
- 工作分支：`feat/<主题>`、`fix/<主题>`、`docs/<主题>`、`test/<主题>`、`chore/<主题>`。
- 一个分支只做一件事；S3 任务建议一任务一分支，合并前跑门禁。
- **禁止 force push 到 `main`**；已推送历史不改写；合并前先 `git fetch` + 看 diff。

### 4.2 提交信息

格式：

```text
type(scope): 一句话说明

为什么这样做；约束/验证方式（可选）
```

类型：`feat`、`fix`、`docs`、`test`、`refactor`、`chore`、`content`、`release`。

示例：

```text
docs(decision): 冻结单当前池与 D-049 口径
test(pool): 补旧包缺 eid 不阻塞新包的回归
fix(sync): 乱序重放保持 opId 幂等
```

要求：

- 标题不超过 72 字符；不要写"update""fix bug"这类空话。
- 一个提交只做一件事；不把格式化、重构、功能混在一起。
- 提交前看 `git status` 和 `git diff --cached`；**禁止 `git add -A`/`git add .`**，按路径添加。
- 不提交生成物、密钥、`node_modules`、`delivery/`；如果误加，先取消暂存再提交。

---

## 5. 提交前检查（S3 接入脚本前的清单）

- [ ] 改动有决策编号/规格 AC/契约条款依据（G-01）。
- [ ] 全量测试已跑，结果含 pass/fail/skip；skip 未算 pass（G-12）。
- [ ] `git status` 无 `.env`、密钥、`node_modules`、`dist`、`content/pool`、`delivery`。
- [ ] 未把 `tests/`、`content/scripts/`、一次性脚本 import 进 `src/`（G-10）。
- [ ] 新增大文件 < 5MB；`content/registry` 未丢；池 SHA 未变。
- [ ] 文档改动与真源一致；没有在低优先级文档里造新决策。

> 门禁完整清单见《门禁清单.md》G-01～G-12；S3 第一件事之一是把这些检查脚本化。

---

## 6. 发布与标签

- 发布前：测试绿 + 池 SHA/注册表校验 + 真实池冒烟 + 备份/回滚目标明确（见《部署与回滚.md》）。
- 标签：`v<主>.<次>.<修>`，如 `v0.1.0`；标签指向通过门禁的提交，不指向临时实验。
- 发布快照放 `tests/results/release-<版本>-<日期>/` 或 `delivery/`（后者不入 Git）。
- Cloudflare 只用 `ket2` 资源；**不修改 V1 `ket`/`ket-cloud`**；应用/Worker 未部署前不创建发布标签。

---

## 7. 一次性审计包

- 本项目阶段性审计报告是**一次性审计包**，放 `delivery/audit-20261206/`，已被 `.gitignore` 忽略。
- 它不是真源，不进入文档索引的正式基线，不作为后续开发依据；审计结束后由用户决定删除或归档。
- 审计包不得包含 `.env` 内容、密钥、完整池/注册表原文；大文件只给路径/SHA/复现命令。
- 仓库保持私有；外部审计用临时协作者/只读归档，不通过公开仓库分享（D-062）。

---

## 8. 禁止事项

- 不 `git init` 后把 `ket` 作为子目录/子模块混入；`ket` 始终是外部只读目录。
- 不复制 V1/V2 运行时代码、Worker 代码、Cloudflare 配置值。
- 不提交任何真实密钥；一旦泄露，先轮换密钥，再处理历史。
- 不用删除测试/跳过测试来让门禁变绿。
