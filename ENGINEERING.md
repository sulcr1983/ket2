# 小S英语 V3 · 工程与运行（活跃）

> **地位**：工程入口与当前状态真源；实现 BLUEPRINT 与 D-070～D-083。Git/测试/门禁/发布细则以 `docs/spec/11-工程运行规范.md` 为准。
>
> **决策**：D-041/D-043/D-056/D-063/D-064/D-066/D-070/D-072/D-074/D-075/D-076/D-077/D-078/D-079/D-080/D-081/D-082/D-083/D-085/D-086/D-087/D-092/D-098/D-099。

---

## 1. 技术栈

- Vue 3 + Vite + Tailwind CSS 4 + Nuxt UI 4（纯 Vite 插件 `@nuxt/ui/vite`）；hash 路由。
- IndexedDB `xiaos3`；Cache Storage；PWA 壳：vite-plugin-pwa 2.0.0 + Workbox（generateSW，`registerType: 'autoUpdate'`；D-083 经 D-162/D-224 修订）。
- Cloudflare Pages + 1 Worker（L7/S5）+ R2 内容/备份桶；服务端只存/转发，不计算 FSRS/不判分。
- 同步为普通云存储、不做端到端加密（D-074）；产品文案不得宣称 E2E。
- 不用 Pinia、CRDT；除统计页 `chart.js@4` 受控例外（D-246，按需注册、仅统计页）外不用图表库；页面不直写 IDB/FSRS/Cache。

**实际锁定版本**：Vue `3.5.47`、Vite `8.4.1`、`@vitejs/plugin-vue` `6.1.1`、Tailwind CSS `4.3.5`、`@tailwindcss/vite` `4.3.5`、Nuxt UI `4.13.1`、Vue Router `5.6.1`、`@tanstack/vue-virtual` `3.14.1`（虚拟滚动）、TypeScript `5.9.3`、Vitest `5.1.2`、ts-fsrs `5.4.2`。TypeScript 7 与 vue-tsc 3.4 不兼容，暂锁 5.9。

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
DECISIONS.md         决策入口（D-001～D-313）
DESIGN.md            架构/数据契约
ENGINEERING.md       本文件：工程入口
docs/spec/           00-目录约定 / 01-背词 … 10-UI与验收 / 11-工程运行 / 12-前端UI设计 / 13-AI上下文与规则审计 / 14-UI设计规范 / 15-服务层UI契约 / 16-基础词汇知识库 / 17-游戏模块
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
NODE_OPTIONS= npm run build          # 本机必须清空 NODE_OPTIONS；链含 sync→vite build→prepare-pool-gz（dist 池转 .json.gz，见 D-244）→prune-audio-core（只预存核心词音频）
npm run typecheck
npm test                             # 生产测试（当前 152 文件 / 932 项，见 TASKS.md 顶部）
npm run test:affected                # 只跑受影响测试（本地内循环，不替代收尾全量；D-231）
npm run check:layout                 # 目录/命名/白名单/脚本标记检查
npm run check:static                 # version/layout/classes/inline/css（check 的第一路；D-232）
npm run check                        # 7 步：check:static / typecheck / test 三路并行（D-231 / D-232）
npm run check:browser                # 浏览器五门（需先 npm run dev；不在 check 链内，D-231）
npm run check:prod                   # 生产冒烟（发布门禁，scripts/check-prod.mjs）
node scripts/check-pages.mjs --page card --device 1024   # 浏览器门禁定向（D-232；font-lg 同）
node scripts/deep-click.mjs --base <preview-url>          # 线上深度点击冒烟：四模块一路点到底 + 词库/词汇表/详情页/各按钮（D-244）
node scripts/prepare-pool-gz.mjs                          # 手动重跑池 gz 化（build 已自动含）；核心口径纯函数见 scripts/lib/audio-core-policy.mjs（已单测）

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

- 生产测试：`src/**/*.test.ts` 直接 import 生产代码；当前 **152 文件 / 932 项全过**（2026-12-27 实测，状态以 `TASKS.md` 顶部为准）。
- 参考模型：`cd tests && npm test`，83/82/1；`tests/helpers` 冻结为 oracle（D-066）。
- FSRS 期望值：`tests/fixtures/fsrs/expected-cards.json` 只读；生成脚本只在决策/版本变更时运行（D-067）。
- 测试层、夹具清单、未运行项、证据规则：见 `docs/spec/11-工程运行规范.md` §2。

---

## 5. 门禁入口

- 自动门禁（D-066，表述经 D-080 / D-231 修正）：`npm run check` 7 步 = `check:version` + 目录检查 + `check:classes` + `check:inline` + `check:css` + typecheck + 生产测试；目录检查含顶层白名单、命名、front matter、脚本标记、密钥文件/生成物/备份工件禁止路径。
- 浏览器门禁 `npm run check:browser`（pages / font-lg / ui / layout3 / portrait-density）**不在 `npm run check` 链内**，需先 `npm run dev`；按触发分级执行（D-231，`docs/spec/11` §3.6）：A 级每次必跑 `npm run check`；B 级按变更范围定向或跳过并注明未运行；C 级（发布前 / 布局结构 / 断点 / 令牌 / 新页面）五项全量。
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

**当前**（2026-12-17，D-225 对齐）：版本、deployment、门禁与冒烟结果以根 `TASKS.md` 顶部「当前」一行为唯一真源（版本、deployment、测试数与冒烟结果以 `TASKS.md` 顶部为准，本文不抄写以免过期）；工程命令见 §3–§7；S3-2～S3-11 等阶段记录见 `docs/archive/阶段进度记录-2026-12-17.md`。

---

## 9. 已完成阶段记录（归档）

S3-2～S3-11 各纵切、内容清洗与媒体管线等阶段记录已整体移入 `docs/archive/阶段进度记录-2026-12-17.md`（D-225，原文未改）。当前版本/门禁/发布状态以根 `TASKS.md` 顶部为唯一真源；已完成任务与证据见 `docs/archive/TASKS-已完成-2026-12-17.md`。
