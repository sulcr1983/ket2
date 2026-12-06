# 小S英语 V3 · 工程与运行（活跃）

> **地位**：技术栈、测试、门禁、部署与 Git 的当前真源；详细历史验证见 `docs/archive/技术验证报告.md` 等。
> **决策**：D-041/D-043/D-056/D-063/D-064/D-066。

---

## 1. 技术栈

- Vue 3 + Vite + Tailwind CSS 4 + Nuxt UI 4（纯 Vite 插件 `@nuxt/ui/vite`）；hash 路由。
- IndexedDB `xiaos3`；Cache Storage；PWA（离线壳/更新提示）。
- Cloudflare Pages + 1 Worker（S5）+ R2 内容/备份桶；服务端只存密文，不计算 FSRS/不判分。
- 不用 Pinia、图表库、CRDT；页面不直写 IDB/FSRS/Cache。

**实际锁定版本**：Vue `3.5.47`、Vite `8.4.1`、`@vitejs/plugin-vue` `6.1.1`、Tailwind CSS `4.3.5`、`@tailwindcss/vite` `4.3.5`、Nuxt UI `4.13.1`、Vue Router `5.6.1`、TypeScript `5.9.3`、Vitest `5.1.2`、ts-fsrs `5.4.2`。TypeScript 7 与 vue-tsc 3.4 不兼容，暂锁 5.9。

**S3 目录（六层，D-065/D-067/D-069）**：`src/{shell,ui,modules,services,platform,kernel}`；`src/core` 是共享纯函数模块，不是第 7 层；`core` 可 import `kernel` 和纯第三方库（当前 `ts-fsrs`），`services`/`modules` 可 import `core`，`core` 不碰 platform/DOM/IDB。模块 = 1 目录 + 1 行常量注册；不建插件/生命周期。

---

## 2. 命令与环境

```bash
npm install
npm run dev
NODE_OPTIONS= npm run build          # 本机必须清空 NODE_OPTIONS
npm run typecheck
npm test                             # 生产测试（当前 5/5）
cd tests && npm test                 # S2.1 参考基线 83: 82 pass / 1 skip / 0 fail
cd tests && node scripts/real-pool-smoke.mjs
KET_V1_POOL=content/source/pool/lex/2026.12.5.json node content/scripts/convert-v1-pool.mjs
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

### 3.3 当前生产骨架证据

- `src/core/fsrs.test.ts`：3 项，直接 import `src/core/fsrs.ts`；V1 oracle 13 步 + 真实样本 Good/Again 全部匹配。
- `src/platform/idb.test.ts`：2 项，直接 import `src/platform/idb.ts`；10 个店/index 创建与 put/get/count 通过。
- `src/services/content/install.test.ts`：5 项真实 `ket-core` + 24,079 池安装、manifest SHA、重复安装、缺 eid 拒绝、安装中断回滚。
- `src/services/learning/answer.test.ts`：3 项首答 card/review 同事务、重复 opId 幂等、关闭/重开 DB 恢复。
- `npm test`：**13/13**；`npm run typecheck` 通过；`NODE_OPTIONS= npm run build` 通过。
- Chrome 156 系统浏览器：真实安装 24,079 条池 + `ket-core` 82 词；答 `available` 后 cards=1/reviews=1；刷新恢复同卡；0 console error；截图在 `tests/results/s3-2-*.png`，证据在 `tests/results/s3-2-browser.json`。
- 这不是 MVP 验收；只是 S3-2 第一条纵切。

---

## 4. 门禁

### 4.1 自动 4 条（D-066）

1. build + test 通过。
2. 依赖方向（ESLint `no-restricted-imports` 或脚本）：core 可 import kernel/纯第三方库；core 不 import platform/services/modules/ui/shell；模块间不 import（D-067/D-069）。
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

**当前**：文档已压缩；S3-2 第一条真实纵切已完成；生产测试 13/13，S2.1 参考测试 83/82/1；其余 MVP 功能未接入；应用/Worker 未部署。

---

## 9. 第一条纵切（S3-2，已完成）

- **数据**：真实 `ket-core` 82 词 → V3 pack `ket-core@2026.12.6.1`，引用 V3 池 `2026.12.5.1` 的稳定 eid；池 24,079 条。
- **接口**：`services/content/install`（manifest/pack/池 SHA 校验、覆盖检查、单事务、幂等、回滚）+ `services/learning/answer`（首答 card+review 同事务、opId 幂等）+ 识别 `en2zh` 页面。
- **验收结果**：真实安装 cards=0；答一题 cards=1/reviews=1；刷新后同一卡状态恢复；Chrome 412/768/1024 无横向溢出、0 console error。
- **未包含**：导出/导入、其他练习模式、错词/结算、朗读、拼写、真机。下一条练习模式再扩展。
