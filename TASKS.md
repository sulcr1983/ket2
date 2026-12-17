# 小S英语 V3 · 可执行任务清单

> **地位**：MVP-1 的唯一执行任务板；不是产品/契约真源。任务范围、验收以 BLUEPRINT、PRODUCT、DECISIONS、docs/spec 为准。已完成任务（T-001～T-181）与证据原文按 `docs/spec/00` §4（D-225）归档在 `docs/archive/TASKS-已完成-2026-12-17.md`。
>
> **当前**：2026-12-17；**0.1.36 已部署生产**（deployment `71806a25-ed1d-46fd-904b-149a9673df56`，入口 `assets/index-D7pNwQZk.js` / 样式 `assets/index-bAYTtZDU.css`，precache 17 项，`npm run check:prod` **12/12**、生产浏览器冒烟 **28/28**（0 console error）、生产实测读课文 1024 网格 3 轨（col-a 576 / col-b 280，课文列表 282×2）与完成页动作可见（y=369）、已读完重读回到第 1 句，服务器端 Worker 生产冒烟 **19/19**（未重部署，测试家庭已清空）；回滚目标 0.1.35 `0564e3ab-56c9-47d3-b7ae-58f73a133a0e`；快照 `tests/results/release-0.1.36-20261218-0005/`）；`npm run check` **124 文件 / 725 项全过**（新增 `card-reading-followup.test.ts` 5 项，见 §2 T-187）；无 `DOING`/`TODO`，阻塞 2 项（见 §2）。**本行是发布状态唯一真源**（D-225），其他文档只引用不抄写。

---

## 0. 使用规范（先读）

- 复选框用 GFM：`- [ ]` 未完成、`- [x]` 已完成；完成项必须写 **完成日期 + 证据**；未运行/未验证不得勾选，skip/unrun 不计通过。
- 状态标签：`DOING`（一次只允许一个）/ `BLOCKED`（必须写原因）/ `DEFERRED` / `P0`–`P2` / `S`·`M`·`L`。
- 每个任务统一格式：标题行 + 依赖 / 依据 / 交付物（可勾选子项）/ 验收 / 证据。
- DoD：范围一致 → 测试通过（`npm run check`）→ 需要时构建通过 → spec/ENGINEERING/TASKS 同步 → 主任务勾选并写日期与证据 → 未验证项标明。
- 已完成任务按阶段移入归档（规则同原 §0.1 与 §4）；`TASKS.md` 只保留总览、阻塞/待办与归档索引；不得另建并行任务清单（D-082）。
- 查询：未完成 `rg '^- \[ \] \*\*T-' TASKS.md`；已完成 `rg '^- \[x\]' docs/archive/TASKS-已完成-2026-12-17.md`。

---

## 1. 状态总览

| 状态 | 数量 | 说明 |
|---|---:|---|
| 已完成 | 141 | T-001～T-181 中全部已勾选任务（含 2026-12-17 补勾的 T-101～T-103 主任务）；原文与证据在 `docs/archive/TASKS-已完成-2026-12-17.md` |
| 待办 | 0 | — |
| 阻塞 | 2 | T-104（仅缺 T-104c 真实双设备验证）、T-106（真机验收待用户执行） |
| 末位验收 | 0 | — |
| 后置 | 0 | — |
| 下一阶段 | 0 | — |

**下一项**：**T-104c 真实双设备验证（需两台真实设备）**；**T-106 真机验收**（`docs/spec/10` §10，需用户执行）；当前无 `DOING`/`TODO`。最近完成 T-187（D-230：词卡页二轮重排 + 读课文流程修复 + 模块首页横屏网格，0.1.36 已发布，证据 `tests/results/release-0.1.36-20261218-0005/`）。

**时间盒**：D-064 目标 2026-12-20 全量 MVP-1（目标非承诺；未达只调日期不砍功能，改期需用户确认）。

**状态口径**（D-092）：完成数与测试数以实测为准；`npm run check` 当前 **121 文件 / 713 项全过**（含 `check:layout` + `check:classes` + `check:inline` + `check:css` + typecheck + test；2026-12-17 实测，见 §2 T-182 / T-183 与归档中 T-180 / T-181 证据）。

---

## 2. 待办与阻塞（阻塞 2 项；含本轮新增已完成 T-182 / T-183 / T-184 / T-185 / T-186 / T-187）

- [x] **T-182 Worker 数据持久性 / 保存鲁棒性测试** — DONE 2026-12-17（用户直接要求；不改生产逻辑）
  - 依据：spec 08 §4.8/§5/§6；D-207；本轮仅补测试与测试替身，不涉及契约/范围变更（无需新 D-xxx）。
  - 交付物：
    - [x] `cloudflare/worker/src/robustness.test.ts`（13 项）：重启后令牌/同步/备份可读、head 损坏受控 500 且家庭隔离、分片缺口不跳读、并发 412 后孤儿分片不可见且重传覆盖、去重跨重启、大备份按字节恢复且只留两份、备份索引损坏自恢复、快照丢失明确 404、家庭隔离、畸形/超限请求零写入、R2 限速 503+Retry-After 且 head 不变、1200 对象跨分页删净、绑定码/撤销跨重启生效。
    - [x] `cloudflare/worker/src/fake-r2.ts`：`list` 游标由数字偏移改为「上一页末 key」（贴近真实 R2 不透明游标；删除前页后剩余 key 前移不再跳读）。仅测试替身，不进部署包。
  - 验收：`npx vitest run cloudflare/worker/src` **3 文件 / 30 项全过**；`npm run check` **120 文件 / 707 项全过**（较修改前 694 项 +13）。
  - 证据：本轮终端实测（2026-12-17 16:50–16:52）；diff 仅 `fake-r2.ts` + 新增 `robustness.test.ts` + 测试计数文档同步。随 0.1.32 发布复跑生产 Worker 冒烟 **19/19**（见 T-183 发布记录）；Worker 生产源码未改、未重部署。

- [x] **T-183 词库商店四模块分区** — DONE 2026-12-17（用户选择「商店内四分区」；D-226）
  - 依据：`docs/spec/12` §4.3、`docs/spec/15` §11.4；D-100 / D-101 / D-215 / D-222 / D-226。
  - 交付物：
    - [x] `PacksPage.vue` 顶部四分区入口「背单词 / 真题 / 读课文 / 口语」，各带独立功能说明；section 为页内 ref（重进恢复默认），分区过滤词包 / 模块包并各自分组；模块分区隐藏当前词包详情栏；筛选 / 安装 / 排序逻辑不变。
    - [x] `components.css` 新增 `.section-switch*` 语义令牌样式（4 列，窄屏 2 列，命中 ≥44px）。
    - [x] `src/ui/pages/packs-four-sections.test.ts`（6 项）：四分区定义与文案、页内状态、分区过滤与分组、tablist 语义、详情栏门控、spec 同步。
    - [x] 决策 D-226；spec 12 §4.3 / spec 15 §11.4 同步。
  - 验收：`npm run check` **121 文件 / 713 项全过**（check:classes / check:css 0 违规）；定向 4 文件 25 项全过。不改路由 / 底栏 / store-source 契约 / 安装链路。
  - 证据：本轮终端实测（2026-12-17 17:03–17:05）；用户经选择确认采用「商店内四分区」而非独立商店页。
  - 发布（2026-12-17，用户授权「部署和服务器端冒烟测试」）：版本 `0.1.32`（`package.json` + `changelog.ts` 顶部条目）；`NODE_OPTIONS= npm run build` 入口 `assets/index-BFxH4PQ6.js` / 样式 `assets/index-jtcVOPhL.css`，precache 17 项；Cloudflare Pages 部署 deployment `1e735a2d-834d-4242-9c10-65d5023dee83`（https://1e735a2d.ket2.pages.dev，生产 https://ket2.pages.dev，source `136cfa2`）；`npm run check:prod` **12/12**（线上 v0.1.32、入口一致）；生产浏览器冒烟 **28/28**（0 console error、三档无溢出）；生产商店四分区真实浏览器核验 **11/11**（四入口 + 逐个切换 + 375 无溢出 + 0 console error，截图 `prod-store-1024.png` / `prod-store-exam-1024.png` / `prod-store-375.png`）；回滚目标 0.1.31 `e4313f44-08fa-46f6-8ec7-9e3ff4c0bc8e`；快照 `tests/results/release-0.1.32-20261217-1715/`。
  - 服务器端冒烟（同批）：Worker 生产源码本轮未改、未重部署；对 `https://ket2-cloud.tizifree.ccwu.cc` 复跑完整生命周期 **19/19**（健康检查 / CORS / 创建 / 推送 / 拉取 / 幂等去重 / 412 / 绑定第二设备 / 绑定码一次性 / 第二设备拉取 / 备份上传-概况-恢复 / 设备列表 / 撤销 / 被撤销 401 / 删除二次确认 / 删除云端数据 4 对象 / 删除后 401）；测试家庭已删除，R2 无残留。证据 `worker-prod-smoke.{mjs,json,txt}`。

- [x] **T-184 Liquid Glass 视觉材质升级** — DONE 2026-12-17（用户选定 Liquid Glass 方向并授权全流程；D-227）
  - 依据：`docs/spec/14` §2.5 / §2.10 / §2.13 / §3.3 / §3.11 / §6 / §9；D-227；调研 `delivery/research/2026-12-17-立体感-玻璃拟态-SVG调研.md`；可切换原型 `design/preview/2026-12-17-depth/index.html`（单文件自包含）。
  - 交付物：
    - [x] 规范：spec14 新增 **§2.13 Liquid Glass 材质系统**（环境层 / 静态玻璃卡 / 实时玻璃外壳 / Do-Don't）+ §2.5 玻璃令牌与 8 类组件配方表；修订 §2.5（`--shadow-card/float` 重定值 + `--hero-scrim-*`/`--ambient-bg`）、§2.10（白色高光边、tint 允许外阴影、tileicon/tabbar/rail 行）、§3.3（D-152 材质条款由 Liquid Glass 取代）、§3.11（悬浮玻璃底栏/玻璃 rail）、§6（玻璃对比、减少透明降级、性能边界）、§9（材质合规项）；spec12 §4.3 / spec15 §11.4 同步紧凑分段；决策 D-227。
    - [x] 令牌 `src/ui/tokens.css`：`--shadow-card/float` 重定值；新增 `--glass-fill[-mint/sky/amber/violet/coral]`、`--glass-gloss[-dark]`、`--glass-border[-strong]`、`--glass-highlight`、`--glass-shade`、`--glass-blur[-nav]`、`--glass-fill-nav`、`--shadow-tint-*`、`--hero-scrim-*`、`--ambient-bg`、`--glass-tab-on-bg`。
    - [x] 组件 `src/ui/components.css`：`.app` 静态极光环境层；`.card` 玻璃配方（gloss+填充多层、1px 白色高光边、上高光/下暗边、落地阴影）；tint 卡同色玻璃渐变 + 同色轻外阴影；`.card--primary` 深色玻璃；`.card--current` 保留主色描边 + 玻璃阴影；`.btn--primary/secondary` 内高光与双层阴影；`.tileicon` 玻璃边 + 内暗边；`.tabbar` 悬浮玻璃胶囊（高度仍 64px、下外边距含 safe-area）；`.rail` / `.lightbar` / `.sheet__panel` 实时玻璃；`.segmented` 玻璃凹槽；全部 hero 换 `--hero-scrim-*` 露出 3D；`prefers-reduced-transparency` 与 `@supports not (backdrop-filter)` 实底降级；内容卡无实时 blur。
    - [x] 商店四分区入口改**紧凑玻璃分段**（4 等宽一行 52px、图标+短名，功能说明移至模块分组头与 `title`）；`PacksPage.vue` 移除按钮内 `<small>`。
    - [x] `scripts/check-ui.mjs` 增加 `--rebaseline`（仅材质属性白名单，默认关闭、普通运行仍严格）；`design/baseline-412.json` 材质属性重定基线 **135 项**（布局 / 尺寸 / 字号 / 字重 / 豁免均未动）。
  - 验收：`npm run check` **121 文件 / 713 项全过**（check:version / layout / classes / inline / css / typecheck / test）；`check:ui`（重定基线后）**0 不符 · 0 不变量失败 · 豁免 35 项未新增**；`check:pages` **160/160**（5 档 × 32 页 0 失败）；`check:font-lg` 160/0；`check:layout3` 通过；`check:portrait-density` 通过；测试页 0 console error。
  - 证据：2026-12-17 18:04–18:33 实测；诊断 `tests/results/depth-audit-20261217/`；视觉证据 `tests/results/liquid-glass-20261217/shots/`（412/1024 的 home / words / packs / stats / me / vocab，紧凑四分区 52px、无横向溢出）。
  - 发布（2026-12-17 18:40–18:55）：版本 0.1.33；Cloudflare Pages deployment `428c2dfb-9ec3-4969-a41a-b4a12e987637`（入口 `assets/index-C7TlZ2iZ.js` / 样式 `assets/index-9qMJ5mKb.css`，precache 17 项）；`npm run check` 121/713、构建、`check:pwa` 通过；`check:prod` **12/12**（线上 v0.1.33、入口与本地一致）；生产浏览器冒烟 **28/28**（0 console error）；Worker 生产源码未改、未重部署，对 `https://ket2-cloud.tizifree.ccwu.cc` 复跑 **19/19**（测试家庭已删除）。回滚目标 0.1.32 `1e735a2d-834d-4242-9c10-65d5023dee83`；证据 `tests/results/release-0.1.33-20261217-1833/`。

- [x] **T-185 对抗性审计修复：材质下限 / 模块包可见性 / 录音竞态 / 平板统计分区** — DONE 2026-12-17（用户要求审计 + 三项追加反馈；D-228）
  - 依据：`delivery/audit-2026-12-17-liquid-glass.md`；D-152 / D-215 / D-226 / D-227 / D-228；spec14 §2.6.1 / §2.13。
  - 交付物：
    - [x] 材质审计修复：玻璃填充不透明度下限（白 ≥ .62 / tint ≥ .78）、hero 图标按钮模糊令牌化、分段选中项深墨玉玻璃、横屏 `.stats-today` 玻璃化、补登记 `--glass-tab-on-bg`、清理未使用的 `--card-tone-border`。
    - [x] 商店模块包可见性：`PacksPage.vue` 新增 `isExpanded()`，`section-*` 分组默认展开（显式折叠才隐藏），真题 / 读课文 / 口语包可见、可安装、可打开；新增回归断言 `packs-four-sections.test.ts`。
    - [x] 录音竞态：`src/platform/recorder.ts` 所有停止入口共用 `ensureStopped()`（先挂 onstop 再 stop），修复 VAD / 超时自动停止后漏掉 `dataavailable` 导致误报「没有录到声音」；新增 `src/platform/recorder.test.ts` 2 项（自动停止保住录音 + 拒绝权限映射）。
    - [x] 平板统计分区：`patterns.css` ≥768 通栏控制条 + 主/侧两栏、≥1024 主区再分「今日概览 + 2×2 指标」与「趋势/热力」两栏，侧区为掌握度/关注项；768 大字体档日历卡头换行，1024 趋势日期隔项隐藏。
  - 验收：`npm run check` **122 文件 / 716 项全过**（新增 3 项测试）；`check:ui` 0 不符；`check:pages` **160/160**；`check:font-lg` / `check:layout3` / `check:portrait-density` 全过；`check:css` / `check:classes` 通过。
  - 模拟验证（无需真机）：Chrome `--use-fake-device-for-media-stream` + `--use-file-for-fake-audio-capture` 播放合成 WAV，`page.routeWebSocket` 模拟讯飞 ISE；旧代码复现「没有录到声音 / 未评分」，修复后朗读关 **100 分**、口语轮次 **100 分**、内容音频可解码（status 200 / duration 2016ms）；模块包安装→打开实测三模块均读到内容；0 console error。证据 `tests/results/audio-sim-20261217/`、`tests/results/module-pack-sim-20261217/`、`tests/results/tablet-layout-20261217/`。
  - 发布（2026-12-17 20:42–20:49）：版本 0.1.34；Cloudflare Pages deployment `253a7e7c-5c6a-4c0b-b560-782fc4ebbf32`（入口 `assets/index-1awxw5o-.js` / 样式 `assets/index-CYA4EEhT.css`，precache 17 项）；`check:prod` **12/12**（线上 v0.1.34、入口与本地一致）、生产浏览器冒烟 **28/28**；Worker 生产源码未改、未重部署，复跑 **19/19**（测试家庭已删除）。回滚目标 0.1.33 `428c2dfb-9ec3-4969-a41a-b4a12e987637`；证据与模拟脚本归档 `tests/results/release-0.1.34-20261217-2042/`。

- [x] **T-186 平板布局与讯飞评分细化（D-229）** — DONE 2026-12-17（用户多轮反馈，按讯飞官方文档 + V1 + 成熟布局方案落地）
  - 依据：讯飞开放平台《语音评测（流式版）》官方文档；V1 `ket/speech.js` / `ket/pron-view.js`；D-229；spec14 §2.6.1。
  - 交付物：
    - [x] 评分明细：`platform/ise.ts` 解析词/音节/音素、四维分、覆盖率、句子分；`read_word` 48195 自动降级并记忆；`core/pronunciation.ts` 分级与纠音建议；`PronDetail.vue` 接入朗读关与课文跟读。
    - [x] 统计页：`StatsPage.vue` 增加 attention / side-stack 包裹，`patterns.css` 改为按行对齐的网格区域（768 两栏 / 1024 十二栏），同行卡片等高、底部对齐。
    - [x] 词卡页：`CardPage.vue` 左右分栏结构（`wordcard__body/main/side`）、多义项内联（排除与主释义重复项）、平板左右分栏 + 2 列义项；手机压缩间距，单释义 375/412/768/1024 一屏看完；词卡 / 朗读页关闭重复步骤提示栏。
    - [x] 词库商店：移除默认右侧详情栏（「强化词」钉位）；横屏 2 列卡片（每列 ~432px，1280 起 3 列），信息排列恢复规整。
    - [x] 模块首页（真题 / 读课文 / 口语）：删除右侧重复说明栏，说明收进顶部「?」弹层；题库 / 课文 / 场景横屏两列（auto-fit minmax(320px)）；真题保留「最近成绩」数据内联、纯说明仅在帮助弹层。
  - 验收：`npm run check` **123 文件 / 720 项全过**（新增 ISE 明细 1 项 + 发音建议 3 项）；浏览器门禁与模拟验证见发布记录。
  - 证据：`tests/results/followup-20261217/shots/`（统计 top/bottom、词卡 375/412/768/1024、商店 1024、模块首页 1024）；模拟脚本与截图归档发布目录。
  - 发布（2026-12-17 22:18–22:27）：版本 0.1.35；Cloudflare Pages deployment `0564e3ab-56c9-47d3-b7ae-58f73a133a0e`（入口 `assets/index-0h6B_kew.js` / 样式 `assets/index-D3a4U0o_.css`，precache 17 项）；`check:prod` **12/12**、生产冒烟 **28/28**、Worker 复跑 **19/19**；生产实测商店 1024 两列 432/432、统计逐行等高对齐、模块首页无侧栏且有「?」帮助；0 溢出 0 console error。回滚目标 0.1.34 `253a7e7c-5c6a-4c0b-b560-782fc4ebbf32`；证据 `tests/results/release-0.1.35-20261217-2218/`。

- [x] **T-187 词卡页二轮重排 + 读课文流程修复 + 模块首页横屏网格（D-230）** — DONE 2026-12-17
  - 依据：用户反馈截图自查；D-230；spec 14 §2.6.1。
  - 交付物：
    - [x] 词卡页：`CardPage.vue` 改为 `wordcard__block`（其他义项 / 例句）+ `wordcard__meta`（搭配 / 场景）+ `wordcard__label`；`patterns.css` 卡片吃满学习区（`.learn-col > .card--word`）、内容垂直居中、平板左右两栏、行高全部令牌化。
    - [x] 读课文：已读完篇目重读从第 1 句开始；末句底栏「完成本篇」；完成页「继续下一篇 / 回课文列表」置于结果卡下方；今日阅读 chip 修正。
    - [x] 模块首页：`.content--split.content--module-home` 1024 横屏补 `display: grid` 并收窄列表最小列宽到 240px（col-a 576 / col-b 280，列表 2 列）。
    - [x] 回归测试：`src/ui/pages/card-reading-followup.test.ts`（5 项）。
  - 验收：`npm run check` **124 文件 / 725 项全过**；check:ui / check:pages / check:font-lg / check:layout3 / check:portrait-density 全过；真实浏览器复测词卡四档、读课文完成页与重读、模块首页 1024、口语 / 真题 / 背词流程，0 console error。
  - 证据：`tests/results/followup2-20261217/shots/`、`tests/results/followup2-20261217/`。
  - 发布（2026-12-17 23:55–00:15）：版本 0.1.36；Cloudflare Pages deployment `71806a25-ed1d-46fd-904b-149a9673df56`（入口 `assets/index-D7pNwQZk.js` / 样式 `assets/index-bAYTtZDU.css`，precache 17 项，1846.75 KiB）；`check:prod` **12/12**、生产冒烟 **28/28**、Worker 复跑 **19/19**；生产实测读课文 1024 网格与完成页动作、重读第 1 句；0 溢出 0 console error。回滚目标 0.1.35 `0564e3ab-56c9-47d3-b7ae-58f73a133a0e`；证据 `tests/results/release-0.1.36-20261218-0005/`。

- [ ] **T-104 同步与备份** — BLOCKED · L7（a / b 已完成；c 需真实两台设备，当前无设备可测）
  - 依据：`08-同步与备份.md`；D-074；D-103；D-201；D-207；D-208
  - 开工前置：按 D-098 完成五项调研；D-103 已给出初步结论（C 级自研薄同步层，不引入 Dexie/RxDB/PouchDB/TinyBase/Yjs），开工前补协议细节与双设备测试方案。**已满足**（2026-12-15）：`delivery/research/2026-12-15-同步层调研.md`（候选 8 项 / 对比 / 推荐级别 C / 复用边界 / 自研理由；TinyBase 许可证与 RxDB 当前版本标「未核实」）；协议细节与双设备测试方案落 D-201。
  - 交付物（按序可独立验证）：
    - [x] T-104a 同步协议与本地增量队列（单机/离线可验证，不依赖云端）— DONE 2026-12-15
    - [x] T-104b Worker + R2 条件写部署（用户 2026-12-15 明确授权）— DONE 2026-12-15
    - [ ] T-104c 双设备收敛与冲突重放验证（D-009；真实两台设备交替）
  - 验收：D-009 合并 + 真实双设备；普通云存储文案诚实。
  - 证据（T-104a，2026-12-15）：
    - 决策 D-201：`DECISIONS.md`（记录模型 / 游标队列 / 冲突报告 / 三模块进白名单 / 单写者 / 双设备测试方案）。
    - 纯函数 `src/core/sync-merge.ts`（canonical JSON、opId 并集、D-009 重放、业务字段、pet、wordDay/partProgress、设置差异、阅读进度、不可变记录、包报告）+ `sync-merge.test.ts` 23 项。
    - 存储 `src/platform/idb.ts` DB v5：`sync` 店 + `cards.updatedAt` 索引（v4→v5 升级单测通过）。
    - 服务 `src/services/sync/{transport,queue,apply,engine}.ts` + `queue.test.ts` 8 项 + `engine.test.ts` 7 项（fake IDB + 内存云端：同卡并发复习收敛、乱序到达、重复同步幂等、断网退避重试、租约锁、草稿不同步、设置不自动合并、包不自动安装、secrets 不出本机）。
    - 备份 `src/services/backup.ts` 升 `version 2`（新增 readingProgress / quizSessions / quizResults / speakingSessions / speakingResults，只含终态会话；version 1 仍可导入）+ 11 项。
    - `npm run check` **98 文件 / 558 项全过**；`NODE_OPTIONS= npm run build` 通过（precache 84 项）。
    - 未运行 / 未覆盖：`npm run check:browser`（本轮无 UI 改动）；真实双设备与 Worker/R2 归 T-104b / T-104c；T-104b 需用户明确授权后才部署。
  - 证据（T-104b，2026-12-15）：
    - 决策：D-207（Worker + R2 布局 / 鉴权 / 去重窗口 / 412 / 接口 / 限额 / 部署）+ D-208（自定义域 `ket2-cloud.tizifree.ccwu.cc`；`workers.dev` 在本机网络 DNS 污染不可达）。
    - Worker：`cloudflare/worker/src/{index,store,canonical}.ts` + `wrangler.toml`；单测 13 项（内存假 R2，含条件写语义）+ 客户端 ↔ Worker 端到端 4 项（`integration.test.ts`），已并入 `npm run check`。
    - 客户端：`http-transport.ts`（412 / 401 映射）、`family.ts`、`cloud-backup.ts`、`cloud.ts`（先拉后推、有界多轮、自动备份）、引擎 `hasMore` 分页与 `SyncAuthError`、设置页「云同步」卡片（`CloudSyncCard.vue`）、启动与联网后后台同步；单测 16 项 + 接线测试 5 项。
    - 本地 `wrangler dev` 冒烟 **19/19**；生产 `https://ket2-cloud.tizifree.ccwu.cc` 冒烟 **19/19**（Version `dc4ea3e8-af3d-4dcc-b978-fe6782355b53`）；双浏览器 profile 冒烟 **12/12**（创建 → 绑定 → 互相同步 → 撤销 → 删除云端数据；仅预期的 401 ×2）。
    - 证据 `tests/results/worker-t104b-2026-12-15/`（生产冒烟输出、双 profile 报告与 5 张截图）。
    - R2 `ket2-cloud-backup` 冒烟后已清空（0 对象）；Worker 只绑定两个 R2 桶，无明文变量 / 密钥（已查脚本设置）。
    - 未验证：`workers.dev` 备用地址（本机网络不可达）；真实两台设备长期交替（T-104c）；`wrangler rollback` 未演练。

- [ ] **T-106 UI 精修与最终审计** — BLOCKED · L9/L10
  - 依据：BLUEPRINT §11；`10-UI与验收.md`
  - 阻塞原因：真机项（iPhone/iPad/Android 安装、Safari 离线、persist 授权、iOS 7 天、讯飞真实录音）需人工在设备上执行，当前无法自动完成。
  - 已完成（2026-12-09）：
    - [x] 三档响应式重跑：17 页 × 3 档 = 51 组合，0 横向溢出、0 console error、0 空页面、主要按钮均 ≥44px。
    - [x] 离线壳：停服务后 reload 与 5 条路由均可用，识别关能出真题。
    - [x] 多标签：新标签同源数据一致（池 24,079 / 2 包），0 console error。
    - [x] 返回连续性：商店滚动 400 → 进详情 → 返回后恢复 400。
    - [x] 生产 0.1.1 冒烟 9/9（`tests/results/release-0.1.1-20261209-1221/smoke.json`）：四关走到结果页、三档 0 溢出、SW 接管、0 console error。
    - [x] 证据 `tests/results/t106-audit-2026-12-09.json`；真机清单 `docs/spec/10` §10。
  - 待执行：`docs/spec/10` §10 真机清单 10.1～10.9，逐项留证。
  - 验收：三档/真机/离线/多标签全通过；最终审计报告。

---

## 3. 已完成归档

- 归档文件：`docs/archive/TASKS-已完成-2026-12-17.md`（D-225）——T-001～T-181 全部 `[x]` 任务、子项与证据原文，按原章节顺序保留：§2 已完成 / §3 MVP-1 待办 / §4 待办与阻塞 / §4.1 当前专项（2026-12-09）/ §4.2 MVP-1 收口（2026-12-13）/ §5 后置任务（含 T-023 发布、T-101～T-103 三模块、T-105、T-168～T-181）/ §5.1 下一阶段（三模块）。
- 归档只读；引用某任务证据时直接写归档路径与任务号。

---

## 4. 阶段复盘

每个阶段结束时：

1. 用 `rg '^- \[x\]' TASKS.md docs/archive/TASKS-已完成-2026-12-17.md` 复核已完成项证据；
2. 用 `rg '^- \[ \] \*\*T-' TASKS.md` 核对未完成/阻塞；
3. 把已完成项移入归档（保留证据，不删除）；新归档文件在 §3 登记；
4. 更新下一阶段的第一项为 `DOING`；
5. 记录测试数、未运行项、风险。
