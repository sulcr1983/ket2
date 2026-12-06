# 小S英语 V3 · 工程与运行（活跃）

> **地位**：技术栈、测试、门禁、部署与 Git 的当前真源；详细历史验证见 `docs/archive/技术验证报告.md` 等。
> **决策**：D-041/D-043/D-056/D-063/D-064/D-066。

---

## 1. 技术栈

- Vue 3 + Vite + Tailwind CSS 4 + Nuxt UI 4（纯 Vite 插件 `@nuxt/ui/vite`）；hash 路由。
- IndexedDB `xiaos3`；Cache Storage；PWA（离线壳/更新提示）。
- Cloudflare Pages + 1 Worker（S5）+ R2 内容/备份桶；服务端只存密文，不计算 FSRS/不判分。
- 不用 Pinia、图表库、CRDT；页面不直写 IDB/FSRS/Cache。

**S3 目录（六层，D-065/D-067）**：`src/{shell,ui,modules,services,platform,kernel}`；`src/core` 是共享纯函数模块，不是第 7 层；`core` 只 import `kernel`，`services`/`modules` 可 import `core`，`core` 不碰 platform/DOM/IDB。模块 = 1 目录 + 1 行常量注册；不建插件/生命周期。

---

## 2. 命令与环境

```bash
cd tests && npm test                 # S2.1 参考基线 83: 82 pass / 1 skip / 0 fail；S3 起以 results/summary.json 为准
cd tests && node scripts/real-pool-smoke.mjs
KET_V1_POOL=/path/to/ket/pool/lex/2026.12.5.json node content/scripts/convert-v1-pool.mjs
KET_V1_ROOT=/path/to/ket node tests/scripts/generate-fsrs-fixture.mjs
```

- 本机坑：Vite build 时 `NODE_OPTIONS=` 清空（safe-delete 垫片会 ETIMEDOUT）。
- Playwright 用系统 Chrome 通道（本地缓存浏览器版本可能不匹配）。
- R2 音频键只认下划线 slug。
- 真实池/生成池不进 Git；`content/pool/` 被忽略。

---

## 3. 测试

### 3.1 当前（S2/S2.1 参考模型）

- `tests/helpers/` 是参考实现，不是生产代码；83 项通过证明参考模型自洽与 V1 行为对齐。
- 覆盖：FSRS 9、IDB 7、多标签 3（1 skip）、池 12、迁移 7、同步 15、备份 9、契约 7、内容所有权 2、宠物 7、额度 2、转换 3。
- 结果：`tests/results/summary.json`、`all-tests.txt`；skip 不计 pass。
- 真实证据：fake-indexeddb 真实池冒烟；Chrome 156 IDB/锁/缓存；讯飞 word 4.640765。

### 3.2 S3 起（D-066）

- 纯逻辑写 `src/core`，测试直接 import 生产代码；`tests/helpers` 冻结为 oracle，生产测试绿后归档。
- `tests/fixtures/fsrs/expected-cards.json` 是**冻结**的 FSRS 期望值真源；生成脚本只在决策变更/FSRS 版本升级时手动运行；测试只读 fixture，不重新生成（D-067）。
- 测试层：core 单元 → data 集成（fake-IDB）→ E2E（Playwright 系统 Chrome）。
- 失败不允许删除/跳过；未运行必须标注；skip/unrun 不算通过。

---

## 4. 门禁

### 4.1 自动 4 条（D-066）

1. build + test 通过。
2. 依赖方向（ESLint `no-restricted-imports` 或脚本）：core 只 import kernel；core 不 import platform/services/modules/ui/shell；模块间不 import（D-067）。
3. 密钥扫描：`.env`/token/私钥不进入 tracked 文件。
4. 备份白名单测试：secrets/deviceId/媒体/池/录音/backups 不导出。

### 4.2 人工/发布

- 决策编号、模块注册、事件命名空间、键形状、数据所有权、事务边界、单池/SHA、测试口径按归档门禁清单人工核对；**S3 新增门禁在本文件追加一节**，不依赖归档更新（D-067）；不再宣称全自动。
- 发布前：全量测试、真实池 SHA/gzip、真实浏览器冒烟、备份/恢复、回滚目标、`.env` 未泄露。

---

## 5. 内容发布与 Cloudflare

| 资源 | 当前 |
|---|---|
| Pages | `ket2`（未部署） |
| R2 内容 | `ket2-cloud-packs` |
| R2 备份 | `ket2-cloud-backup` |
| Worker | `ket2-cloud`（计划，S5；未创建/部署） |
| 域名 | Worker 计划 `ket2-cloud.tizifree.ccwu.cc` |

- 池发布：不可变版本 + manifest + SHA；客户端先验整文件 SHA 再解析；单当前池。
- 内容版本不可原地改；改内容升版本。
- 不触碰 V1 `ket`/`ket-cloud` 资源；V1 `.env` 不打印/不导出。
- 应用/Worker 未部署，不创建空部署。

---

## 6. Git 与仓库

- 私有 `sulcr1983/ket2`，`main` 跟踪 `origin/main`；分支 `feat/fix/docs/test/chore/<主题>`。
- 提交 `type(scope): 一句话`；一个提交一件事；禁止 `git add -A` 与 force push 已发布历史。
- `.env`/`.env.*`（`.env.example` 除外）、`node_modules`、构建/缓存、`.wrangler*`、日志、`content/pool/`、`delivery/` 不进 Git。
- `content/registry/identity-registry.json` 必须入库并额外备份；`tests/results` 作为证据保留。
- `content/source/pool/lex/2026.12.5.json` 11.2MB 为复现必需，作为 5MB 规则的明确例外入库；`content/source/packs-v1/` 约 54.7MB、`content/source/teach/` 约 4.6MB 为课程素材，随私有库归档；`content/source/audio/` 295MB 只本地保留，不进 Git（D-068）。
- 真实夹具（`tests/fixtures/v1-idb/`、`available.wav`）仅私有，不公开/不脱敏不得外发（D-062）。
- 不复制 V1/V2 运行时代码；`ket` 只读。

---

## 7. 部署/回滚（未执行）

1. 发布前测试快照存 `tests/results/release-<版本>-<日期>/`。
2. 内容池/PWA 静态资源按版本发布；旧版本保留回滚入口。
3. Cloudflare 只用 `ket2` 资源；V1 资源不动。
4. 恢复/回滚目标明确；失败不删除本地数据。
5. 第一次真实部署前需用户明确授权；当前仅空资源。

---

## 8. 当前阶段与时间盒（D-064 B）

| 日期 | 目标 |
|---|---|
| 2026-12-13 | 文档压缩、`src` 骨架、core 测试、4 条自动门禁、首条纵切 |
| 2026-12-20 | 全量 MVP-1（全部 phase1 功能）在真实浏览器可用（**目标，非承诺**；未达按 D-064 调日期，不砍功能） |
| S5 | 云同步（交替设备）；MVP 用导出/导入换机 |

**当前**：文档已压缩为 5 份；无 `src/`；S2.1 参考测试 83/82/1（S3 起以 `results/summary.json` 为准）；应用/Worker 未部署。
