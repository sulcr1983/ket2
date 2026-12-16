# 小S英语 V3 · 工程与运行（活跃）

> **地位**：工程入口与当前状态真源；实现 BLUEPRINT 与 D-070～D-083。Git/测试/门禁/发布细则以 `docs/spec/11-工程运行规范.md` 为准。
>
> **决策**：D-041/D-043/D-056/D-063/D-064/D-066/D-070/D-072/D-074/D-075/D-076/D-077/D-078/D-079/D-080/D-081/D-082/D-083/D-085/D-086/D-087/D-092/D-098/D-099。

---

## 1. 技术栈

- Vue 3 + Vite + Tailwind CSS 4 + Nuxt UI 4（纯 Vite 插件 `@nuxt/ui/vite`）；hash 路由。
- IndexedDB `xiaos3`；Cache Storage；PWA 壳：vite-plugin-pwa 2.0.0 + Workbox 7.4.1（generateSW/prompt，D-083）。
- Cloudflare Pages + 1 Worker（L7/S5）+ R2 内容/备份桶；服务端只存/转发，不计算 FSRS/不判分。
- 同步为普通云存储、不做端到端加密（D-074）；产品文案不得宣称 E2E。
- 不用 Pinia、图表库、CRDT；页面不直写 IDB/FSRS/Cache。

**实际锁定版本**：Vue `3.5.47`、Vite `8.4.1`、`@vitejs/plugin-vue` `6.1.1`、Tailwind CSS `4.3.5`、`@tailwindcss/vite` `4.3.5`、Nuxt UI `4.13.1`、Vue Router `5.6.1`、TypeScript `5.9.3`、Vitest `5.1.2`、ts-fsrs `5.4.2`。TypeScript 7 与 vue-tsc 3.4 不兼容，暂锁 5.9。

**目录（六层 + core，D-065/D-067/D-069/D-075）**：`src/{shell,ui,modules,services,platform,kernel}`；`src/core` 是共享纯函数模块，不是第 7 层；`core` 可 import `kernel` 和纯第三方库（当前 `ts-fsrs`），`services`/`modules` 可 import `core`，`core` 不碰 platform/DOM/IDB。模块 = 1 目录 + 1 行常量注册；不建插件/生命周期。不新增 stores/database/sync 顶层。

### 1.1 技术选型与开源复用（D-098）

**何时必须调研**：新功能/新模块、复杂交互、核心算法、数据处理/导入导出、浏览器兼容、离线/PWA/缓存、性能与安全、内容转换链路。简单低风险修改（文案、样式、已有模式的小改）可免于完整调研；按风险与不确定性判断，不以代码行数为硬性标准。

**检索顺序**：

1. 项目现状：现有代码、依赖、文档，先确认是否已有轮子。
2. 官方文档与规范：[MDN](https://developer.mozilla.org/)、[Vue](https://vuejs.org/)、[Vite](https://vite.dev/)、[Workbox](https://developer.chrome.com/docs/workbox)、[caniuse](https://caniuse.com/)。
3. npm：[npmjs.com](https://www.npmjs.com/)——版本、最近发布、`peerDependencies`、类型、许可证、周下载。
4. GitHub：[github.com](https://github.com/)——源码、issue、release、最后提交、dependents。
5. 成熟产品实现思路：只参考，不直接搬代码。

**接口优先（2026-12-09 实测可用）**：

- npm：用 `npm view <pkg> version time repository license` 或 `https://registry.npmjs.org/<pkg>` 核对；`npmjs.com` 网页可能被 Cloudflare 安全验证拦截，此时 registry API/CLI 仍可用，不据此判定“npm 不可用”。
- GitHub：用 `https://api.github.com/repos/<owner>/<repo>`（`pushed_at`、`stargazers_count`、`license`）、`/releases/latest`、`/commits?per_page=1` 核对；未认证 API 限流约 60 次/小时。
- 两者都不可达时，按本条第 4 项标「未核实」，不凭记忆补全。

不得只看搜索结果标题；复杂功能必须核对实际源码或文档。

**8 项评估**：

| 维度 | 查什么 | 红线/结论 |
|---|---|---|
| 需求匹配 | 核心场景、边界与失败模式 | 需要自己补大量核心逻辑 → 不选 |
| 维护状态 | 最近 release/commit、issue 响应、维护者数量 | 长期无维护且无替代 → 需额外论证 |
| 实际使用 | dependents、生产案例、issue 中的真实使用 | 无真实使用证据 → 不作为首选 |
| 兼容性 | Vue 3.5 / Vite 8 / TS 5.9 / ESM / 目标浏览器 | 依赖旧框架或 CJS-only → 不选 |
| PWA/离线 | 无强制网络、可缓存、体积可控 | 需要常驻服务或大运行时 → 不适配 |
| 依赖成本 | 传递依赖、bundle 体积、tree-shaking | 为小功能引入整套框架 → 不选 |
| 许可证 | MIT/Apache-2.0/BSD 等 | GPL/AGPL/商业限制 → 先 D-xxx 评估 |
| 可维护性 | API 稳定性、可替换性、版本锁定 | 黑盒且难替换 → 谨慎 |

**四级复用**（默认 A → B → C → D）：

| 级别 | 做法 | 适用 |
|---|---|---|
| A 直接复用 | 安装成熟库/官方方案，不改内部 | 需求匹配、维护活跃、成本可接受 |
| B 提取核心适配 | 提取核心代码/算法/数据模型，按本项目架构改写 | 整体过重或耦合高，但核心可靠 |
| C 参考成熟实现自研 | 读源码/文档后自行实现，保留相同行为与边界 | 实现可控但需要定制，或依赖不值得引入 |
| D 调查后自主开发 | 无合适方案时自研 | 必须写明已查候选及不合适原因 |

**调研记录**：

- 简单低风险修改：提交信息或任务证据写 1–3 行选择与理由，不写完整报告。
- 复杂功能：编码前给出五项——候选（名称/真实链接/版本/许可证/检索日期）、对比（满足与不满足）、推荐级别（A–D）、直接复用与需适配的边界、自研理由（仅 C/D）。结论写入 `TASKS.md` 证据；影响契约/依赖/架构的按 D-xxx 追加。
- 完整调研过程放 `delivery/research/<日期>-<主题>.md`（`delivery/` 不进 Git），不新增仓库内流程文档。
- 维护状态必须给出可核对依据（release 日期、最后提交、issue 链接）；无法联网核实必须标「未核实」，禁止编造项目、链接、维护状态或使用案例。

**边界**：

- 不新增检查器/门禁；调研质量靠证据与人工判断，不伪装自动化。
- 不直接搬入整个开源项目；优先提取真正需要的部分。
- 不因 star 数或“开源”增加不必要依赖；不为复用引入与现有架构冲突的框架。
- 研究结论不得推翻已确认设计；发现架构问题单独提建议，走 D-xxx。

---

## 2. 文档与仓库结构

```text
README.md            入口
AGENTS.md            AI 编程基准（原则/硬约束/治理）
TASKS.md             唯一执行任务清单（T-xxx）
BLUEPRINT.md         总蓝图
PRODUCT.md           产品/验收
DECISIONS.md         决策入口（D-001～D-170）
DESIGN.md            架构/数据契约
ENGINEERING.md       本文件：工程入口
docs/spec/           00-目录约定 / 01-背词 … 10-UI与验收 / 11-工程运行 / 12-前端UI设计 / 13-AI上下文与规则审计
docs/layout.manifest.json  目录检查机器规则
scripts/check-layout.mjs   npm run check:layout
docs/archive/        只读历史
content/             源素材/转换/注册表
tests/               参考模型/夹具/结果
src/                 生产代码
```

- 根活跃文档 + BLUEPRINT + `docs/spec/` 分册；归档只读。
- AI 编程先读 `AGENTS.md`，再读 `TASKS.md` 的当前 `T-xxx`；规则/上下文审计按 `docs/spec/13-AI上下文与规则审计.md`（按需加载）。
- 新需求先追加 D-xxx；**文档冲突优先级（唯一真源，D-080）**：README → BLUEPRINT → PRODUCT → DECISIONS → DESIGN → ENGINEERING → docs/spec；仍冲突则停止施工，先补决策。其他文档只引用本条，不复制全链。
- 目录/产出物规则见 `docs/spec/00-目录与产出物约定.md`；`npm run check:layout` 必过。

---

## 3. 命令与环境

```bash
npm install
npm run dev
NODE_OPTIONS= npm run build          # 本机必须清空 NODE_OPTIONS
npm run typecheck
npm test                             # 生产测试（当前 171/171，46 文件）
npm run check:layout                 # 目录/命名/白名单/脚本标记检查
npm run check                        # layout + typecheck + test

cd tests && npm test                 # S2.1 参考基线 83: 82 pass / 1 skip / 0 fail
cd tests && node scripts/real-pool-smoke.mjs
KET_V1_POOL=content/source/pool/lex/2026.12.5.json node content/scripts/convert-v1-pool.mjs
KET_V1_ROOT=/path/to/ket node tests/scripts/generate-fsrs-fixture.mjs
npm run content:catalog             # 重建词库商店目录 public/content/pack-catalog.json
```

- 本机坑：Vite build 时 `NODE_OPTIONS=` 清空（safe-delete 垫片会 ETIMEDOUT）。
- Playwright 用系统 Chrome 通道（本地缓存浏览器版本可能不匹配）。
- R2 音频键只认下划线 slug。
- 真实池/生成池不进 Git；`content/pool/` 被忽略。

### 3.1 工具铁律（本机强制执行）

**搜索本地文件/内容，用 es.exe 全路径，不要用 `ls -R` / `find` / `Get-ChildItem -Recurse` 遍历：**

```bash
ES="C:/Users/Administrator/AppData/Local/Microsoft/WindowsApps/es.exe"

# 1) 按文件名/通配符找位置（最常用，不带路径=全盘）
"$ES" read.ts
"$ES" *.test.ts

# 2) 限定目录：-path 后接目录（绝对或相对均可，相对依赖当前工作目录）
"$ES" read.ts -path "D:\test\ket2\src"
"$ES" read.ts -path "src"          # 已 cd 到项目根时可用

# 3) 按内容搜索：用 ES 语法 content:（-n 不是内容搜索）
"$ES" -path "D:\test\ket2" content:SPELLING_REVEAL_AFTER

# 4) 只搜目录（folder: 过滤器，不是 -d）
"$ES" services folder: -path "D:\test\ket2\src"
"$ES" services -parent "D:\test\ket2\src"

# 5) 限制返回条数（-n = max-results）
"$ES" read.ts -n 5
```

| 坑 | 正确做法 |
|---|---|
| 以为 `-n` 是"按内容搜索" | `-n` 是 `-max-results` 限制条数；内容搜索用 `content:关键词` |
| 以为 `-r` 能搜文件内容 | **`-r` 正则匹配文件名，不是内容**；搜内容只能用 `content:`。实测 `-r "answerText"` 对源码内容返回空 |
| 用 `-d` 找目录 | `-d` 不存在（报 Unknown switch）；只搜目录用 `folder:` 或 `-parent` |
| 搜内容没给 `-path` | 全盘扫，结果混 node_modules/vitest 缓存；**限定 `-path` 并排除** |
| 相对路径报空 | 相对路径按**当前工作目录**解析；Bash 里先 `cd` 到项目，或在工具调用中传绝对路径 |
| 需要正则/上下文/多条件过滤内容 | 换用 Grep 工具（`-C` 上下文、glob、type 都支持，结果更好读） |

实测通过的组合（2026-12-08，es 1.1.0.27）：

| 目的 | 命令 | 结果 |
|---|---|---|
| 找文件 | `es.exe read.ts` | 列出全盘同名文件 |
| 限目录 | `es.exe read.ts -path "D:\test\ket2\src"` | 2 条 |
| 搜内容 | `es.exe -path "D:\test\ket2\src" content:answerText` | 2 条 |
| 找目录 | `es.exe services folder:` | 命中 `src\services` |

- 已安装：Everything CLI `es.exe` v1.1.0.27，索引覆盖本机盘符、毫秒级。
- 优点：不遍历磁盘、不卡死；`find` 在 Windows 大目录上常常跑到超时。
- 例外：项目内精确内容检索仍**优先 Grep 工具**（支持 glob/type 过滤、输出可读、可看上下文）；es.exe 用于**跨目录定位文件**与"这东西在哪"。

**PowerShell 一律用 pwsh 7，不用 Windows PowerShell 5.1：**

```bash
"C:/Users/Administrator/AppData/Local/Microsoft/WindowsApps/pwsh.exe" -NoLogo -NoProfile -Command '<cmd>'
```

- 系统默认 `powershell.exe` 是 **5.1**（`$PSVersionTable.PSVersion` = 5.1.19041），缺 `??`、三元 `?:`、`&&`/`||`、`-Parallel` 等语法。
- pwsh 7 实际版本 **7.7.0**，路径 `C:\Users\Administrator\AppData\Local\Microsoft\WindowsApps\pwsh.exe`。
- 写脚本/一行流前先确认目标 shell 版本；给本项目写的 PS 片段默认按 7 写。
- 禁用：从 Bash 里调 `powershell`/`pwsh` 做绕过（会被安全策略拦截）；Windows 专有能力用 PowerShell 工具。

---

## 4. 测试入口

- 生产测试：`src/**/*.test.ts` 直接 import 生产代码；当前 **46 文件 / 171 项全过**。
- 参考模型：`cd tests && npm test`，83/82/1；`tests/helpers` 冻结为 oracle（D-066）。
- FSRS 期望值：`tests/fixtures/fsrs/expected-cards.json` 只读；生成脚本只在决策/版本变更时运行（D-067）。
- 测试层、夹具清单、未运行项、证据规则：见 `docs/spec/11-工程运行规范.md` §2。

---

## 5. 门禁入口

- 自动门禁（D-066，表述经 D-080 修正）：`npm run check` = 目录检查 + typecheck + 生产测试；目录检查含顶层白名单、命名、front matter、脚本标记、密钥文件/生成物/备份工件禁止路径。
- 依赖方向：**人工门禁 G-02，未自动化**；不得写成自动门禁。
- 备份白名单：行为级（secrets/deviceId/媒体/池/录音不导出）由参考模型 `tests/backup.test.mjs` 与人工 G-09 覆盖，不在 `npm run check` 内。
- 人工/发布：G-01～G-12、开工/阶段/发布门禁见 `docs/spec/11-工程运行规范.md` §3。
- 未验证项不得写成已验证；skip/unrun 不计 pass。

---

## 6. 内容发布与 Cloudflare

| 资源 | 当前 |
|---|---|
| Pages | `ket2`（**已部署** 2026-12-08：https://ket2.pages.dev） |
| R2 内容 | `ket2-cloud-packs`（已建，未使用） |
| R2 备份 | `ket2-cloud-backup`（T-104b 起存同步日志与云端备份） |
| Worker | `ket2-cloud`（**已部署** 2026-12-15：https://ket2-cloud.tizifree.ccwu.cc） |
| 域名 | Worker 自定义域 `ket2-cloud.tizifree.ccwu.cc`（D-208） |

- 池发布：不可变版本 + manifest + SHA；客户端先验整文件 SHA 再解析；单当前池 + 快照回滚。
- 内容版本不可原地改；改内容升版本。
- 不触碰 V1 `ket`/`ket-cloud` 资源；V1 `.env` 不打印/不导出。
- 应用 Pages 已部署（`ket2`，2026-12-08）；Worker `ket2-cloud` 已按 T-104b 授权部署（2026-12-15），不创建空部署。
- 发布/回滚细则见 `docs/spec/11-工程运行规范.md` §4。

---

## 7. Git 与部署

- 私有 `sulcr1983/ket2`；分支 `feat/fix/docs/test/chore/<主题>`；提交 `type(scope): 一句话`；禁止 `git add -A` 与 force push 已发布历史。
- `.env`/密钥/依赖/构建产物/大生成物/`delivery/` 不进 Git；注册表必须入库并额外备份。
- 发布前测试快照、池 SHA、真实池冒烟、回滚目标；第一次真实部署前需用户明确授权。
- Git/发布/回滚细则见 `docs/spec/11-工程运行规范.md` §1/§4。

---

## 8. 当前阶段与时间盒（D-064 B / D-070）

| 日期 | 目标 |
|---|---|
| 2026-12-13 | 文档压缩/总蓝图、`src` 骨架、core 测试、4 条自动门禁、首条纵切（已完成/持续） |
| 2026-12-20 | 全量 MVP-1（内容包优先/Part、任务内增减、全量结果页 + phase1 全部功能）在真实浏览器可用（**目标，非承诺**；范围扩大，未达按 D-064 调日期，不砍功能） |
| L7/S5 | 云同步（普通云存储，D-074）；MVP 用导出/导入换机 |

**当前**（2026-12-08，D-092 对齐）：服务层 S3-2～S3-11 全部完成（纵切、核心契约、底座服务、拼写、续练、结算、识别变体、关卡配置、多 Part 包、下载、更新/卸载/回滚、朗读评测、词音缓存、词汇/错题/收藏、导出/导入、最小统计、任务内增减、PWA 壳、密钥/存储/宠物设置、启动引导、非 UI 验证、内容清洗与词图、媒体索引）；契约收口 T-047、词库商店 T-048、首次部署 T-049 已完成；**T-014/T-015/T-016 已完成**（内容包/Part、四关闭环、导入备份与背词设置）；**下一项 T-017**（离线/真机收尾）。生产测试 **46 文件 / 171 项全过**，S2.1 参考测试 83/82/1；Pages `ket2` 已部署，Worker 未部署。

---

## 9. 第一条纵切（S3-2，已完成）

- **数据**：真实 `ket-core` 82 词 → V3 pack `ket-core@2026.12.6.1`，引用 V3 池 `2026.12.5.1` 的稳定 eid；池 24,079 条。
- **接口**：`services/content/install`（manifest/pack/池 SHA 校验、覆盖检查、单事务、幂等、回滚）+ `services/learning/answer`（首答 card+review 同事务、opId 幂等）+ 识别 `en2zh` 页面。
- **验收结果**：真实安装 cards=0；答一题 cards=1/reviews=1；刷新后同一卡状态恢复；Chrome 412/768/1024 无横向溢出、0 console error。
- **未包含**：内容包优先/Part UI、导出/导入、其他练习模式、drill、错词/结算、结果页、朗读、拼写、真机。下一条练习模式再扩展。

## 10. 核心契约（S3-3，已完成）

- **Pack**：`schemaVersion` 可选正整数；`parts[]` 可选；有 parts 时每个词必须有有效 `partId`，无 parts 时词不得带 `partId`；`partId` 形状 `^[a-z][a-z0-9-]{0,39}$`；pack/manifest `schemaVersion` 默认 1 且必须一致。
- **Part 进度**：`src/core/part.ts` 计算 part 词表/进度/完成；`services/learning/session.ts` 在 new 会话完成时写 `meta.partProgress:<packId>`（`{doneAt?, lastAt}`）。
- **会话**：`src/core/session.ts` 提供 new（仅新词、按 Part/词表、日额度）、review（仅到期、due 排序、软上限+more）、drill、browse；`new/review` 才评分/结算。
- **跳过**：`src/core/rules.ts` + `services/learning/skip.ts`；无确认、不评 FSRS、不计额度、强制入错词本、本任务不再出现；opId 幂等。
- **纠错**：拼写错误累计、5 入、连对 2 出、连错 4 显示答案；均为核心纯函数。
- **结果**：`src/core/result.ts` 汇总完成/正确/跳过/真实用时/薄弱词；跳过不进薄弱词列表。
- **测试**：S3-3 提交时 37/37；含底座/拼写/续练后总计 64/64；新增 pack/part/session/rules/result/skip/session-service/spelling/resume 用例；未接入 UI。
- **未包含**：内容包优先/Part 页面、read 服务、结果页/奖励页、导出/导入、真机。

## 11. 底座服务与 UI 设计输入（S3-4A，已完成）

- **内容目录**：`services/content/catalog.ts`：内容包列表、详情、Part 进度、整体进度、`partProgress` 读取。
- **学习设置**：`services/settings.ts`：`wordPerDay/revLimit/stepOrder/spellMode/autoSpeak/fontSize/currentPackId` 读取/更新/校验。
- **会话装配**：`services/learning/queue.ts`：new（日额度+Part）、review（due+软上限）、drill、browse 的队列计划与条目装配。
- **宠物只读**：`services/pet/read.ts`：宠物状态与开关读取；不结算。
- **UI 设计输入**：`docs/spec/12-前端UI设计.md`（D-078）；生产 UI 待 Stitch 方案确认后实现。
- **测试**：底座提交时 49/49；含后续拼写/续练总计 64/64；未改任何页面。

## 12. 拼写服务（S3-4B，已完成）

- **规范化**：`src/core/spelling.ts`：全角→半角、大小写不敏感、首尾/连续空格归一；接受 `w` + `forms` + `aliases`；不做自动纠错。
- **提交**：`src/services/learning/spelling.ts`：`submitSpelling` 写卡片业务字段 + `words/spelling` 事件；不写 review、不改 FSRS、不占新词额度。
- **错词/连错**：错误累计 5 入、连对 2 出；`sessionErrors` 由会话内存传入，连错 4 显示答案；opId 幂等。
- **测试**：核心 + 服务用例；拼写提交时 56/56；未接 UI。

## 13. 会话续练（S3-4C，已完成）

- **状态**：`src/core/session-state.ts`：`DrillSessionRecord`、48h TTL、config key、剩余项过滤。
- **服务**：`src/services/learning/resume.ts`：保存/读取/清除 `meta.drillSession`；`evaluateResume` 校验过期、配置失配、包/Part、剩余 eid；new 会话按当前额度过滤；`buildResumeSessionPlan` 输出恢复计划。
- **记录**：packId/partId?/kind/items/savedAt/activeMs/config(stepOrder/spellMode)；同一时间只保留一份。
- **测试**：核心 + 服务用例；生产测试总计 64/64；未接 UI。

## 14. 结算与奖励（S3-4D，已完成）

- **规则**：`src/core/reward.ts`：正确率 ≥80% 3 星、≥60% 2 星、其余 1 星；能量 +12/+6/−8 且 0–100；连签按本地自然日，同日不重复、断一天归 1、时钟回拨不重复加。
- **服务**：`src/services/pet/settle.ts`：仅 new/review 且有首答时结算；`pet + events(pet/settlement)` 同事务；opId 幂等；宠物关闭只展示奖励不写 pet；结算失败不影响已落库学习记录。
- **记录**：pet 增 `lastSettlementOpId`；事件 payload 含 kind/stars/energyDelta/accuracy/dayStreak/clockRollback。
- **测试**：核心 + 服务用例 11 项；生产测试总计 75/75；未接 UI。

## 15. 识别变体（S3-4E，已完成）

- **策略**：`src/core/recognition.ts`：new 固定 en2zh；review 每第 2 项 listening，其余按 `card.reps` 奇偶在 en2zh/zh2en 切换；drill 默认 en2zh、可由会话配置指定；browse 默认 en2zh。
- **手动切换**：按 item key 覆盖当前词，下一词回到系统安排；纯内存、不写设置/卡片。
- **降级**：listening 音频不可用时降为 en2zh 并标记 degraded，等待 UI 明示。
- **测试**：5 项；生产测试总计 80/80；未接 UI。

## 16. 关卡三层配置（S3-4F，已完成）

- **层级**：`src/core/gates.ts`：模块开关按 L3 单次 > L2 单库 > L1 全局 > 出厂解析；排序 `stepOrder` 独立，解析时补齐缺项并按开关过滤；识别关不可关闭。
- **设置**：`services/settings.ts` 增 `modulesL1`/`byPack`，保留 `stepOrder`；`getGateConfig`/`updatePackGateModules`/`applyGatePreset`；非法层级与缺识别关拒绝。
- **预设**：全套 / 只识别 / 识别+默写（`GATE_PRESETS`）。
- **测试**：核心 + 设置用例 5 项；生产测试总计 85/85；未接 UI。

## 17. 多 Part 包与首启套装（S3-5A，已完成）

- **内容**：`content/scripts/build-multipart-pack.mjs` 从扁平 V3 包派生多 Part 包；生成 `ket-core-parts@2026.12.7.1`（2 Parts / 82 词 / sha `e88565…`），参数化可重跑、不读 V1 硬编码路径。
- **首启**：`services/content/starter.ts`：空库时从内置路径安装并校验首包；已有已装包时跳过，不覆盖当前池。
- **测试**：首启安装/跳过、多 Part 队列按 Part 取词 3 项；生产测试总计 88/88；未接 UI。

## 18. 内容包下载（S3-5B，已完成）

- **服务**：`services/content/download.ts`：Wi-Fi 自动下载；移动数据/未知网络需确认；`createDownloadQueue` 串行排队；进度回调（pack/pool）；下载前按池大小检查剩余空间。
- **校验与半装**：先校验 manifest/rawBytes/SHA 再解析，最后才调用原子安装；失败不写 packs/指针，可整包重试。
- **测试**：成功/网络门控/空间不足/失败重试/串行队列 5 项；生产测试总计 93/93；未接 UI。

## 19. 内容包更新/卸载/回滚（S3-5C，已完成）

- **检测**：`core/pack.compareVersions` 按数字段比较（缺段为 0）；`services/content/update.ts` 的 `checkPackUpdate` 读取远端 manifest 判断是否有新版本。
- **切换**：`applyPackUpdate` 走安装事务并在同事务内写 `backups.poolSnapshot:<packId>`；失败（含 abort）保留旧池与旧指针；`rollbackPackUpdate` 用快照恢复 entries/pack/meta.pool/指针后删快照。
- **稍后切换**：`downloadPack({deferApply:true})` 把已验证包存 `pendingUpdate:<packId>`；`applyPendingUpdate`/`discardPendingUpdate` 处理。
- **卸载**：`uninstallPack` 只删包记录并清理指向它的 currentPackId；entries/cards/reviews/events 保留，重装恢复。
- **测试**：版本检测、切换+回滚、事务失败保留旧版、卸载保历史、暂存更新 5 项；生产测试总计 99/99；未接 UI。

## 20. 朗读评测（S3-4G，已完成）

- **参考**：V1 已跑通的 `ket/speech.js`（本地 HMAC 签名、`wss://ise-api.xfyun.cn/v2/open-ise`、1280B 分片推流、48195 处理）与讯飞 ISE 官方 WebAPI 文档；不自造协议。
- **解析**：`src/platform/ise.ts`（原 `core/ise.ts` 已合并，platform 不 import core）：read_* 总分/准确度/流畅度/完整度/标准度 → 百分制；跳过 sil/fil 伪词；无 total_score 返回 null。
- **评测**：`src/platform/ise.ts`：本地签名直连、WebSocket 推流、超时/断网/48195/无密钥/短音频均返回明确降级原因，不假造分数。
- **落库**：`services/learning/reading.ts`：仅写 `events(words/read)`；不写 cards/reviews/FSRS，不落原始录音；opId 幂等。
- **测试**：解析/协议 mock/服务 10 项；生产测试总计 109/109；真实讯飞 smoke 未跑（无本机密钥/录音），标未验证。

## 21. 词音缓存与预取（S3-6A，已完成）

- **路径**：沿用 V1 `w/<slug>.mp3` 口径（slug 白名单校验），默认基址 `/content/audio`；不做引用计数。
- **缓存**：`platform/cache.ts` 封装 Cache Storage（`ket2-audio-v1`）；缓存只做可重建内容，不写 IDB/备份。
- **服务**：`services/audio/word-audio.ts`：单字播放取缓存或网络；缺失/失败/离线三态；`prefetchWordAudio`/`prefetchPackWordAudio` 批量预取并汇总。
- **测试**：URL/缓存命中、失败与离线、缺失、预取与重建 4 项；生产测试总计 113/113；真实音频文件未入库，真实播放未验证。

## 22. 词汇/错题/收藏聚合（S3-6B，已完成）

- **词汇表**：`core/mastery.ts` 分桶（未掌握/学习中/已掌握）+ `services/learning/library.ts` 按字母排序、按包过滤、带词条教学字段；“已掌握”阈值仍为 spec 07 未决，MVP-1 暂按 `state=Review`，可传 `masteredMinStability` 收紧。
- **错题本**：由 cards 业务字段聚合（`wrong/wrongCount/wrongStreak/wrongUpdatedAt`），按最近错误倒序；移出不删历史。
- **收藏**：按包独立；`setFavorite` 只写 fav 字段，新建卡不带 FSRS 字段；不改 due/state/reviews。
- **测试**：分桶/筛选、错词移出保留、收藏不改 FSRS 等 5 项；生产测试总计 118/118；未接 UI。

## 23. 导出/导入（S3-6C，已完成）

- **白名单**：`services/backup.ts` 导出 cards/reviews/events/pet/settings/wordDay/partProgress/元信息；不含 secrets/deviceId/媒体/池/包体/录音/backups。
- **恢复**：导入前自动写 `backups.preImport` 快照；合并规则按 D-053（设置采用导入方、cards 取较新、reviews/events 并集、宠物有结算事件则按序重放，否则取较新快照）；另提供完整替换；schema 过新拒绝、事务失败回滚。
- **测试**：白名单隐私、清空后逐字段恢复、合并/宠物重放、新版本拒绝 6 项；生产测试总计 124/124；未接 UI。

## 24. 最小统计（S3-6D，已完成）

- **口径**：`services/stats.ts`：今日新词/复习/正确率只从 `reviews`（ts 索引）计算，drill/browse 不写 review 天然不计；连签取 `pet.dayStreak`；不估算用时。
- **测试**：今日分模式/评分统计、drill/browse 与其他日期排除、空库诚实零值 3 项；生产测试总计 127/127；未接 UI。

## 25. 任务内增减额度（S3-4H，已完成）

- **原语**：`core/session.buildNewQueue` 支持 `exclude`（本任务已跳过/已处理词不回流）；`services/learning/quota.ts` 的 `adjustNewSessionQuota` 持久化 `wordPerDay` 后按剩余额度重建队列。
- **规则**：改大按原顺序补未学词；改小只移除未练词，已学不回收；跳词不计额度且不回流；非法额度拒绝。
- **测试**：增减/顺序/已学保留/非法额度 2 项 + 服务级全链路（装包→首答→结算→统计→导出）2 项；生产测试总计 131/131；未接 UI。

## 26. PWA 应用壳（S3-7A，已完成）

- **依赖**：vite-plugin-pwa 2.0.0 + Workbox 7.4.1（D-083），`generateSW` + `prompt`，不自动 skipWaiting。
- **接入**：`src/shell/pwa.ts` 提供注册与更新句柄；`main.ts` 启动注册；manifest 使用 legacy 192/512 与 maskable 占位图标；图标最终以 Stitch 方案为准。
- **边界**：Workbox 只预缓存应用壳（构建结果 14 项/582.61 KiB）；内容池/包体/词音仍由内容安装/下载与 `ket2-audio-v1` 管理。
- **验证**：typecheck、`NODE_OPTIONS= npm run build`、`npm run check`（140/140）通过；真实 Chrome 冒烟（SW/manifest/断网重载/0 console error）见 `tests/results/pwa-shell-smoke.json`；安装提示/真机更新未验证，更新 UI 入口留给 T-017。

## 27. 密钥、存储与宠物设置（S3-8A，已完成）

- **密钥**：`services/secrets.ts` 只读写 `secrets(k='ise')`；必填校验、trim、可清除；不导出/不同步。
- **存储**：`services/system/storage.ts` 提供 estimate/persisted/persist 与剩余空间判断；内容下载的默认空间检查已改用该服务。
- **宠物设置**：`services/pet/settings.ts` 读写 `settings.pet` 的 `petEnabled/petName`；`getPetView` 改用该服务；不覆盖 `learning` 分区。
- **测试**：3+3+3 项；生产测试总计 140/140；未接 UI。

## 28. 应用启动引导（S3-9A，已完成）

- **服务**：`services/system/bootstrap.ts` 的 `bootstrapApp(db)` 依次执行 deviceId（已有则复用）、首启套装（已装跳过、不覆盖当前池）、persist 请求、storage 汇总。
- **测试**：首启安装/deviceId 稳定/二次跳过、已装包不重装 2 项；生产测试总计 142/142；`main.ts` 接线与失败提示留给 T-014。

## 29. 非 UI 验证与工具（S3-10A，已完成）

- **词音**：`content/scripts/check-word-audio.mjs` 覆盖 82/82 并复制到本地 `public/content/audio`（已 ignore，D-068）；真实 Chrome 解码 3/3 通过（`tests/results/word-audio-playback.json`）。
- **内容审计**：`content/scripts/audit-v3-pool.mjs`：池 24,079、缺义项/缺中文 0、13 组重复词（26 条）；KET 候选 1711/1711、包覆盖 82/82；12,321 合成义项沿用转换报告；报告 `content/reports/pool-audit-2026.12.7.json`。
- **备份**：`serializeBackup/parseBackupJson` 同步校验，非法 JSON/过新版本拒绝。
- **版本**：`services/system/app-info.ts` 读取 package 元数据，供设置页。
- **测试**：新增 2 项，生产测试总计 144/144；未接 UI。

## 30. 内容清洗与引用式教学包（S3-10B，已完成）

- **分离**：V3 包只含 `eid/order`；教学字段全部来自池；`pack-files.test.ts` 强制无内嵌字段、SHA/清单/池覆盖一致。
- **审计**：92 个 V1 包 = 81 词包 + 11 题目包；0 缺文件/0 SHA 错；`px-ket-listen` 有 7 个不规则词形缺池；V1 内嵌正文不直接发布；报告含 13 组重复词明细与 64 个回退词复核清单。
- **生成**：13 个 V2 教学包 → `ket-core`/`ket-1500`/`pet-b1`/`sight-*`/`yle-*` 等 @2026.12.7.1，合计 9,651 词；6 包含 64 个回退义项待人工复核。
- **测试**：pack-files 1 项；生产测试总计 145/145；未接 UI。

## 31. 全量词包与媒体资产清洗（S3-10C，已完成）

- **词包**：69 个 V1 词包转纯 eid 引用包；加 12 个教学层规范包共 81 个词包；11 个非词包（题目/课文/口语/写作）保留源档案；83 包/84 版本全部通过 `pack-files` 引用校验。
- **媒体映射**：词音 3,704/24,079、例句音 3,630、词图 240；教学层词音≈100%，词图部分覆盖；q 221、s 235、passage 2,651 与 speaking/writing 图已盘点。
- **清洗副本**：240 张词图复制到本地 `public/content/images`（ignore，不进 Git）；音频保留本地源，发布时走静态/R2。
- **报告**：`content/reports/media-assets-audit-2026.12.7.json`、`content/reports/v1-packs-build-2026.12.7.json`；测试 145/145。

## 32. 中文语义补全与开源词图（S3-10D，已完成）

- **语义**：12,321 回退义项补 pos 11,049、kidZh 12,321、示例 3；ECDICT（MIT，仅中文）补 `zhMore` 3,896；仍单义 412；13 组重复词形改为唯一展示（bigger（比较级）/ centre / center / make / made 等）。
- **池**：验证版池原地重建（未发布），SHA `46a58111…`、gzip 3.72MB；全部 83 包/84 版本同步新 poolRef 并通过 pack-files 校验。正式发布仍需新版本号与发布门禁。
- **词图**：OpenMoji（CC BY-SA 4.0）只按注释精确匹配，命中 572、补 512；本地词图 752（240 原生 + 512 OpenMoji）；歧义标签未采用。
- **声明/报告**：`content/source/NOTICE-ECDICT.md`、`NOTICE-OpenMoji.md`；`pool-zh-clean`、`openmoji-images`、`media-assets-audit` 报告；测试 145/145。

## 33. 词图扩展与逐词媒体映射（S3-10E，已完成）

- **图源**：原生 240；Mulberry 精确 661 + 变体 364；OpenMoji 精确 512 + 头词 275；ARASAAC 部分约 574（缓存 668 词，可续跑）；合计 **2,626** 张，覆盖 24,079 词的 10.9%。
- **逐词映射**：`content/reports/word-media-map-2026.12.7.json`，4,514 个词同时带词音/例句音/词图路径（`/content/audio/...`、`/content/images/w/...`）。
- **教学层覆盖**：KET-1500 80.7%、ket-core 84.1%、YLE 76–87%、Sight 60–80%、PET 54.8%；剩余多为抽象词/高阶词或源库无图。
- **边界**：图片仅本地生成（Git 忽略）；Mulberry/OpenMoji CC BY-SA 4.0，ARASAAC CC BY-NC-SA 4.0（仅家庭自用）；声明见 `content/source/NOTICE-*`。

## 34. 词图质量审查（S3-10F，已完成）

- **复核**：人工逐张核对原生 240 + Mulberry 变体 364；ARASAAC 574 按缓存检索结果检查是否精确关键词命中。
- **清理**：移除 153 张——原生 1（`available` 图文不符）、Mulberry 变体 30、ARASAAC 无精确关键词兜底 122。
- **防回灌**：`content/source/image-blacklist.json`；媒体审计、Mulberry/OpenMoji 补图、ARASAAC 抓取均遵守；ARASAAC 后续只接受精确关键词。
- **结果**：最终 **2,477** 图；KET 73.3%、ket-core 81.7%、YLE 84.4%、PET 51.4%；报告 `content/reports/image-quality-audit-2026.12.7.json`。

## 35. 媒体索引与词音/词图取用（S3-11A，已完成）

- **索引**：`content/scripts/build-media-index.mjs` 生成 `public/content/media-index.json`（schemaVersion 1），4,498 词含媒体路径：词图 2,477、词音 3,704、例句音 3,630。
- **服务**：`services/content/media.ts` 按 eid→slug 返回 `image/wordAudio/exampleAudio`；索引失败时词音回退 `/content/audio/w/<slug>.mp3`，词图不猜扩展名。
- **边界**：媒体本地/部署资源不进 Git；索引是可选资源清单，不进入包正文。
- **测试**：4 项；生产测试总计 149/149；未接 UI。

## 36. ARASAAC 精确续跑（S3-10G，已完成）

- **规则**：严格关键词精确匹配；支持单词/短语别名检索；黑名单跳过；失败不写兜底图。
- **结果**：missing 1,905、exact 734、noExact 1,171；总词图 **3,211**；KET 83.1%、ket-core 85.4%、PET 71.8%、YLE starters 95.7%、Sight-dolch 88.9%；索引/映射 4,500。
- **复核**：72 张抽样人工视检通过；黑名单保留首轮 153 条历史；缓存 2,802 词可续跑。
- **报告**：`content/reports/arasaac-images-2026.12.7.json`。
