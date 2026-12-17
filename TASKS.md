# 小S英语 V3 · 可执行任务清单

> **地位**：MVP-1 的唯一执行任务板；不是产品/契约真源。任务范围、验收以 BLUEPRINT、PRODUCT、DECISIONS、docs/spec 为准。
>
> **当前**：2026-12-17；**0.1.31 已部署生产**（deployment `e4313f44-08fa-46f6-8ec7-9e3ff4c0bc8e`，入口 `assets/index-GdGfsjhQ.js` / 样式 `assets/index-CvhM4M3I.css`，precache 17 项，`npm run check:prod` **12/12**、生产浏览器冒烟 **28/28**；旧 0.1.30 客户端实测 5.9 秒静默更新）；`npm run check` **119 文件 / 694 项全过**；T-180（D-222/D-223：UX 审计手机+平板修复）与 T-181（D-224：官方 PWA 更新机制 + 单包/缓存头 + 0.1.31 发布）已完成；**0.1.30 已部署生产**（deployment `85a11393-60b5-4ae0-954f-5af4d137e9cc`，入口 `assets/index-BNzTa5Ba.js` / 样式 `assets/index-Bc-XqvGK.css`，`npm run check:prod` **12/12**、生产浏览器冒烟 **28/28**）；T-179（D-221：识别关答对不显示提示直接下一关）已完成并随 0.1.30 上线；发布快照 `tests/results/release-0.1.30-20261217-0009/`，回滚目标 `715611f9-d5f4-4c74-a936-561acf49ed84`（0.1.29，入口 `assets/index-CsqGPFIZ.js`）；**T-169 生产性能排查、T-170（D-211）、T-171 性能收口（D-212：虚拟滚动 + 词表/首启/池解析 Worker 化 + entries 缓存）、T-172（D-213：消除 `.content` 上 `:has()` 结构选择器）均已完成并上线**；0.1.26 性能复测见 `tests/results/perf-2026-12-16-0126/`，0.1.27 滚动复测见快照目录；T-149～T-179 改动**已部署并推送**（分支 `feat/s3-foundation`）；**T-104b Worker + R2 已部署（D-207 / D-208）**、**T-105（D-209）**、**T-168（D-210）**完成；**T-104c 真实双设备验证与 T-106 真机验收均 BLOCKED**（需真实设备）；**后续：T-104c（需两台设备）、T-106 真机项；4× CPU 下大跨度扫动（8000/20000px）仍受虚拟行创建/重绘限制（13.8–19.2fps），1× 全量扫动 50.2fps、2000px @4× 45.2fps（D-213 已记录）**。**T-180（D-222 / D-223：UX 交互审计手机 + 平板修复）已完成**（已随 0.1.31 上线）；历史发布记录见各任务证据；状态口径依据 D-092。

---

## 0. 使用规范（先读）

### 0.1 复选框

本文件使用 GitHub Flavored Markdown 任务列表：

- `- [ ]` 未完成
- `- [x]` 已完成
- 不使用 `[-]`、`[~]` 等非标准写法；状态用文字标签补充。
- 完成项必须写 **完成日期 + 证据**；没有证据不得勾选。
- 已完成项保留勾选，不删除；阶段结束后可移到“已完成归档”，但仍保留证据。

### 0.2 状态标签

| 标签 | 含义 |
|---|---|
| `DOING` | 当前唯一正在做的任务 |
| `BLOCKED` | 被外部依赖阻塞，必须写原因 |
| `DEFERRED` | 明确后置，不删除 |
| `P0/P1` | 优先级 |
| `S/M/L` | 工作量小/中/大 |

### 0.3 任务写法

每个任务统一格式：

```md
- [ ] **T-xxx 标题** — TODO · P0 · M · L4 / Sx
  - 依赖：
  - 依据：spec/decision
  - 交付物：
    - [ ] 可勾选子项
  - 验收：
  - 证据：命令/结果/路径
```

规则：

1. 一次只允许一个 `DOING`；开工时把任务行改为 `DOING`。
2. 子项可边做边勾选；主任务完成后才勾选主复选框。
3. 完成后写日期与证据，并把“当前下一项”更新到顶部。
4. 阻塞时保留 `- [ ]`，标 `BLOCKED` + 原因；不得假装完成。
5. 未运行/未验证不得勾选；skip/unrun 不计通过。
6. 查询未完成项：`rg '^- \[ \] \*\*T-' TASKS.md`；已完成：`rg '^- \[x\]' TASKS.md`。

### 0.4 完成定义（DoD）

每个任务必须同时满足：

1. 代码/文档与任务范围一致，没有顺手扩大；
2. 相关测试新增/更新，`npm run check` 通过；
3. 需要构建时 `NODE_OPTIONS= npm run build` 通过；
4. spec/ENGINEERING/TASKS 状态同步；
5. 主任务勾选 `[x]`，写完成日期 + 证据；
6. 未运行/未验证项标明，不写成已通过。

---

## 1. 状态总览

| 状态 | 数量 | 任务 |
|---|---:|---|
| 已完成 | 141 | T-001～T-148 中已勾选项 + T-149～T-181 中已勾选项 + T-023（编号唯一化见 D-172；T-104a/T-104b、T-105、T-168～T-181 见下；T-101～T-103 主任务已随子任务完成补勾，2026-12-17） |
| 待办 | 0 | — |
| 阻塞 | 2 | T-104（T-104c 真实双设备）、T-106（真机待执行） |
| 末位验收 | 0 | — |
| 后置 | 0 | — |
| 下一阶段 | 0 | — |

**下一项**：**T-104c 真实双设备验证（需两台真实设备）**；T-106 真机验收（`docs/spec/10` §10，需用户执行）；当前无 `DOING`/`TODO`。**T-181 已完成并上线**（2026-12-17，D-224：PWA 更新改用官方 `virtual:pwa-register` + 官方周期检查片段、安全页 400ms 静默刷新、单包构建 88→17 条预缓存、`public/_headers` immutable 资源缓存；0.1.31 已部署，`check:prod` 12/12、生产冒烟 28/28、旧 0.1.30 客户端 5.9 秒静默更新、0 console error；快照 `tests/results/release-0.1.31-20261217-1238/`）。**T-180 已完成**（2026-12-17，D-222 / D-223：UX 交互审计手机 + 平板问题修复——工程术语清除、阅读逐词热区 ≥44px、口语唯一主操作、模块页卸载入口带文字、词汇表字母折叠、商店状态词统一/标题不截断；平板统计洞察单列 / 词汇表列宽 / 商店横屏空列 / 学习页拉伸 / 宠物卡与品牌卡；`npm run check` **119 文件 / 694 项全过**、`check:browser` 五项全过、0 console error；未升版本、未部署）。**0.1.30 已发布生产**（2026-12-17，D-221：识别关答对不显示正确提示、直接进入下一关；deployment `85a11393-60b5-4ae0-954f-5af4d137e9cc`，入口 `assets/index-BNzTa5Ba.js`，`check:prod` 12/12、生产浏览器冒烟 28/28，快照 `tests/results/release-0.1.30-20261217-0009/`，回滚目标 `715611f9-d5f4-4c74-a936-561acf49ed84`）。**0.1.29 已发布生产**（2026-12-16，D-220：T-176/T-177 设计系统快改 + T-178 剩余技术债；deployment `715611f9-d5f4-4c74-a936-561acf49ed84`，入口 `assets/index-CsqGPFIZ.js`，`check:prod` 12/12、生产浏览器冒烟 28/28，快照 `tests/results/release-0.1.29-20261216-2320/`，回滚目标 `7ba06746-2d81-4561-b19c-184e50feda93`）。**T-178 已完成**（2026-12-16，D-219：favicon 品牌色对齐 + AC-T05 一年期明细日志清理；`npm run check` 118 文件 / 683 项全过）。**T-177 已完成**（2026-12-16，D-218：设计系统快改推广到其余页面——错误态 `role="alert"`、动态反馈分色与 `role="status"/"alert"`、切换控件 `aria-pressed` / `aria-expanded`、共享组件反馈语义；`npm run check` 117 文件 / 680 项全过、`check:browser` 五项全绿、headed 冒烟 412/768 两视口通过 0 console error，证据 `tests/results/design-quickfix-pages-20261216/`）。**T-176 已完成**（2026-12-16，D-217：设计系统体检 + 快改样板——列表页 `VocabPage` / 设置页 `MePage` + hover 状态矩阵 / `.list-summary` / `.banner--stack`；`npm run check` 116 文件 / 674 项全过、`check:browser` 五项全绿、headed 冒烟两视口通过 0 console error，快照 `tests/results/design-quickfix-20261216/`；未升级版本号、未部署；其余页面待按样板另开任务推广）。**T-175 已完成并上线**（2026-12-16，D-215：词库商店新增「专项练习」分组，纳入真题 / 读课文 / 口语三个模块内容包；讯飞服务粘贴识别支持多种格式并提供手动填写兜底；`npm run check` 115 文件 / 670 项全过、headed 冒烟 17/17 通过、0 console error；已随 0.1.28 部署生产，`check:prod` 12/12、生产冒烟 28/28、线上功能冒烟 6/6，快照 `tests/results/release-0.1.28-20261216-2023/`）。**T-173 / T-174 已完成**（2026-12-16，D-214：UI/UX/PWA 评审 16 项修复，未部署；`npm run check` 113 文件/662 项、`check:browser` 五项、headed 冒烟 0 失败，证据 `tests/results/ux-review-2026-12-16.json`）。**0.1.27 已发布**（2026-12-16：deployment `29419413-5e13-472f-92e1-e05b80a76add`，生产入口 `assets/index-AMcoBPy7.js`，`check:prod` 12/12、生产浏览器冒烟 28/28，详见 T-023）。**T-105 已完成**（统计/奖励扩展 D-209：四模块 Tab 全开 + 学习日历 + 每日详情 + 宠物门槛式解锁 + 真题/口语结算；`npm run check` 111 文件 643 项、`check:browser` 五项全绿，2026-12-16 复跑）。**T-168 已完成**（2026-12-16 用户要求：首页去掉「Part 进度」卡，首页不承担背单词功能，D-210；`check:browser` 五项全绿）。**T-167 已完成**（用户 2026-12-15 四项反馈：Part 进度解释 D-202 / 中文→英文作答前去音频 D-203 / 首启自动准备 D-204 / 平板横竖屏审计与 Part 列表重设计 D-205）。**T-104a 已完成**（D-201：记录模型 + 游标队列 + 冲突报告 + 三模块进白名单）。**T-104b 已完成**（D-207 / D-208：Worker `ket2-cloud` + R2 条件写部署，自定义域 `ket2-cloud.tizifree.ccwu.cc`）。**T-158～T-161 已完成**（口语内容管线 / 服务层 / 页面 / 门禁，六项导航全部上线）。**T-166 已完成**（首页「词库」区重设计，D-197）。

**时间盒**：D-064 目标 2026-12-20 全量 MVP-1（目标非承诺；未达只调日期不砍功能，改期需用户确认）。

**状态口径**（D-092）：完成数与测试数以实测为准；`npm run check` 当前 **119 文件 / 694 项全过**（含 `check:layout` + `check:classes` + `check:inline` + `check:css` + typecheck + test；2026-12-17 实测，见 T-180 / T-181 证据）。

---

## 2. 已完成（勾选）

- [x] **T-001 文档基线、AGENTS、目录契约与检查器** — DONE 2026-12-07
  - 证据：BLUEPRINT/spec 00–13、AGENTS、`npm run check:layout` 通过。
- [x] **T-002 S3-2 真实池安装 + 首答纵切** — DONE 2026-12-06
  - 证据：24,079 池 + 82 词；card/review 同事务；刷新恢复；`tests/results/s3-2-*`。
- [x] **T-003 S3-3 核心契约：Pack Part/队列/跳过/结果** — DONE 2026-12-07
  - 证据：Part/schemaVersion、new/review/drill/browse、跳过/4 连错、结果；37 项测试。
- [x] **T-004 S3-4A 底座服务** — DONE 2026-12-07
  - 证据：内容目录/Part 进度、设置、队列装配、宠物只读；49 项测试。
- [x] **T-005 S3-4B 拼写服务** — DONE 2026-12-07
  - 证据：规范化/forms/aliases、5 入 2 出、4 连错、事件、幂等、不写 FSRS；56 项测试。
- [x] **T-006 S3-4C 会话续练与任务额度** — DONE 2026-12-07
  - 证据：`drillSession` 保存/恢复/48h/配置/额度/activeMs/resume plan；64 项测试。
- [x] **T-007 S3-4D 结算/奖励服务** — DONE 2026-12-07
  - 证据：`core/reward.ts` + `services/pet/settle.ts`；pet+events 同事务、opId 幂等、宠物开关/时钟回拨/能量 0–100；75/75 测试；`npm run check` 通过。
- [x] **T-019 识别三变体与变体切换服务** — DONE 2026-12-07
  - 证据：`core/recognition.ts`；new/review/drill 确定性变体策略、单词临时覆盖不落库、listening 音频降级；80/80 测试；`npm run check` 通过。
- [x] **T-020 关卡三层配置与预设** — DONE 2026-12-07
  - 证据：`core/gates.ts` + `services/settings.ts`（modulesL1/byPack/stepOrder 解析、预设、识别关锁定、非法拒绝）；85/85 测试；`npm run check` 通过。
- [x] **T-008 多 Part 内容包与首启套装** — DONE 2026-12-07
  - 证据：`ket-core-parts@2026.12.7.1`（2 Parts/82 词，sha `e88565…`，生成脚本 `content/scripts/build-multipart-pack.mjs`）；`services/content/starter.ts` 首启自动安装且不覆盖已装包；88/88 测试；`npm run check` 通过。
- [x] **T-021 内容包下载** — DONE 2026-12-07
  - 证据：`services/content/download.ts`；Wi-Fi/移动数据确认、串行队列、进度、空间不足、SHA/count 校验、半装不写指针、失败可整包重试；93/93 测试；`npm run check` 通过。
- [x] **T-009 内容包更新/卸载/回滚** — DONE 2026-12-07
  - 证据：`services/content/update.ts` + install 快照；版本检测、暂存/立即切换、旧池快照回滚、失败保留旧版、卸载只删包记录且历史保留；99/99 测试；`npm run check` 通过。
- [x] **T-010 朗读/讯飞服务** — DONE 2026-12-07
  - 证据：`core/ise.ts` + `platform/ise.ts`（参考 V1 `speech.js` 与讯飞官方 WebAPI）+ `services/learning/reading.ts`；签名/推流/48195/无密钥降级、只写 `words/read`、不假造分数、不改 FSRS；10 项测试，总计 109/109，`npm run check` 通过。真实讯飞 smoke **已跑**：生产 `evaluateWord` 对 `available.wav` 得分 93（`tests/results/xunfei-ise-v3.json`，1.35s）。
- [x] **T-011 音频与词音预取** — DONE 2026-12-07
  - 证据：`platform/cache.ts` + `services/audio/word-audio.ts`；V1 兼容 `w/<slug>.mp3`、Cache Storage 可重建、缺失/失败/离线三态、预取不做引用计数、不写学习数据；4 项测试，总计 113/113，`npm run check` 通过。真实音频文件未进仓库，真实播放**未验证**。
- [x] **T-022 词汇表/错题本/收藏聚合服务** — DONE 2026-12-07
  - 证据：`core/mastery.ts` + `services/learning/library.ts`；词汇表筛选/错题本按时间排序/收藏读写；移出后 wrongCount 保留；收藏不改 FSRS；5 项测试，总计 118/118，`npm run check` 通过。“已掌握”阈值仍为 spec 07 未决，暂按 state=Review 并开放 stability 阈值参数。
- [x] **T-012 导出/导入** — DONE 2026-12-07
  - 证据：`services/backup.ts` + `core/pet-replay.ts`；白名单导出、导入前自动快照、合并（cards 较新/日志并集/设置导入方/宠物事件重放）与完整替换、schema 过新拒绝；6 项测试，总计 124/124，`npm run check` 通过。
- [x] **T-013 最小统计** — DONE 2026-12-07
  - 证据：`services/stats.ts`；今日新词/复习/正确率以 review 事实为准（ts 索引）、连签取 pet.dayStreak、drill/browse 不计入、不用时估算；3 项测试，总计 127/127，`npm run check` 通过。
- [x] **T-024 任务内增减额度** — DONE 2026-12-07
  - 证据：`services/learning/quota.ts` + `core/session.ts` exclude；改大按序补词、改小只移除未练、已学不回收、跳词不回流；服务级全链路测试 2 项；总计 131/131，`npm run check` 通过。
- [x] **T-025 PWA 应用壳与更新机制** — DONE 2026-12-07
  - 证据：`vite-plugin-pwa@2.0.0` + Workbox 7.4.1（D-083）；generateSW/prompt、`src/shell/pwa.ts` 更新句柄、manifest 与 legacy 192/512/maskable 图标；`dist/sw.js` 预缓存 14 项/582.61 KiB（仅壳）；真实 Chrome 冒烟通过（SW 激活、manifest、断网重载、0 console error，`tests/results/pwa-shell-smoke.json`）；typecheck、`NODE_OPTIONS= npm run build`、`npm run check`（140/140）通过。安装提示/真机更新**未验证**，更新 UI 入口留给 T-017。
- [x] **T-026 讯飞密钥服务** — DONE 2026-12-07
  - 证据：`services/secrets.ts`；只读写 `secrets(k='ise')`、必填校验与 trim、可清除；不在导出/同步白名单；3 项测试。
- [x] **T-027 存储持久化与配额服务** — DONE 2026-12-07
  - 证据：`services/system/storage.ts`；estimate/persisted/persist、剩余空间判断；下载服务默认空间检查已接线；3 项测试。
- [x] **T-028 宠物设置服务** — DONE 2026-12-07
  - 证据：`services/pet/settings.ts`；`settings.pet` 的 petEnabled/petName 读写、trim/清除、分区隔离；`getPetView` 改用该服务；3 项测试。
- [x] **T-029 应用启动引导服务** — DONE 2026-12-07
  - 证据：`services/system/bootstrap.ts`；稳定 deviceId + 首启套装（已装跳过）+ persist/estimate 汇总；2 项测试，总计 142/142；`main.ts` 接线留给 T-014。
- [x] **T-030 真实词音覆盖与解码验证** — DONE 2026-12-07
  - 证据：`content/scripts/check-word-audio.mjs` 覆盖 82/82 并复制到本地 `public/content/audio`（已 ignore，D-068）；真实 Chrome 解码 3/3 通过（1.37–1.87s，`tests/results/word-audio-playback.json`）。
- [x] **T-031 内容质量与 KET 候选覆盖报告** — DONE 2026-12-07
  - 证据：`content/scripts/audit-v3-pool.mjs`；池 24,079、缺义项/缺中文 0、13 组重复词（26 条）；KET 候选 1711/1711、包覆盖 82/82；12,321 合成义项沿用转换报告；报告 `content/reports/pool-audit-2026.12.7.json`。官方 A2 校表仍未做。
- [x] **T-032 备份文本助手** — DONE 2026-12-07
  - 证据：`serializeBackup/parseBackupJson`（同步校验、非法 JSON/过新版本拒绝）；+1 测试。
- [x] **T-033 版本信息数据源** — DONE 2026-12-07
  - 证据：`services/system/app-info.ts` 读取 package 元数据，供设置页；+1 测试；总计 144/144。
- [x] **T-034 V2 教学层转 V3 引用包** — DONE 2026-12-07
  - 证据：`build-teach-packs.mjs` 生成 13 包（ket-1500 / ket-core / pet-b1 / sight / yle 等，合计 9,651 词 @2026.12.7.1）；pack 仅含 eid/order，教学字段全部来自池；`pack-files.test.ts` 校验 14+ 包的 SHA/清单/池覆盖/无内嵌字段；145/145。
- [x] **T-035 内容源清洗审计** — DONE 2026-12-07
  - 证据：`audit-content-sources.mjs` 审计 92 个 V1 包（81 词包 + 11 题目包）与 13 个 V2 教学包；0 缺文件/0 SHA 错；`px-ket-listen` 7 个不规则词形缺池；V1 内嵌正文不属 V3 引用格式；报告 `content/reports/content-sources-audit-2026.12.7.json`，含 13 组重复词明细与 6 包 64 个回退词待复核清单。
- [x] **T-036 V1 全部词包清洗为引用包** — DONE 2026-12-07
  - 证据：`build-v1-packs.mjs` 将 69 个 V1 词包转为纯 eid 引用包（+12 个教学层规范包 = 81 个词包）；11 个非词包（题目/课文/口语/写作）保留源档案；83 包/84 版本全部通过 `pack-files` 引用校验；报告 `content/reports/v1-packs-build-2026.12.7.json`。
- [x] **T-037 音频/图片资产映射审计** — DONE 2026-12-07
  - 证据：`audit-media-assets.mjs`；词音 3,704、例句音 3,630、词图 240（教学层词音≈100%，词图部分覆盖）；q 221、s 235、passage 2,651 及 speaking/writing 图已盘点；240 张词图清洗到本地 `public/content/images`（已 ignore）；报告 `content/reports/media-assets-audit-2026.12.7.json`。
- [x] **T-038 中文语义层补全** — DONE 2026-12-07
  - 证据：`clean-pool-zh.mjs`；12,321 回退义项补 pos 11,049、kidZh 12,321、示例 3；ECDICT（MIT，仅中文）补 `zhMore` 3,896；仍单义 412；13 组重复词形全部修正为唯一展示；`big_bigger` 中文按 `bigger` 修正；验证版池原地重建（未发布，SHA `0b5f8cde…`，gzip 3.72MB），全部 83 包同步新 poolRef；报告 `content/reports/pool-zh-clean-2026.12.5.1.json`。
- [x] **T-039 开源词图补全（OpenMoji）** — DONE 2026-12-07
  - 证据：`enrich-word-images.mjs`；OpenMoji（CC BY-SA 4.0）精确匹配补 512 张、头词匹配补 275 张；歧义标签未采用；来源声明 `content/source/NOTICE-OpenMoji.md`；报告 `content/reports/openmoji-images-2026.12.7.json`。
- [x] **T-040 词图扩展与逐词映射** — DONE 2026-12-07
  - 证据：Mulberry（CC BY-SA 4.0）精确 661 + 变体 364；ARASAAC（CC BY-NC-SA 4.0，家庭自用）部分补量约 574（缓存 668 词可续）；加原生 240、OpenMoji 787，扩展后 2,626（质检前）；经 T-041 清理后最终 **2,477**；逐词映射 `content/reports/word-media-map-2026.12.7.json`（4,498 词有媒体）；最终 KET 73.3%、ket-core 81.7%、YLE 84.4%、PET 51.4%；来源声明 `NOTICE-Mulberry/ARASAAC`；报告 `media-assets-audit-2026.12.7.json`。
- [x] **T-041 词图错图审查与黑名单** — DONE 2026-12-07
  - 证据：逐张复核原生 240 + Mulberry 变体 364；ARASAAC 按缓存精确关键词复核 574；移除 153 张（原生 1、Mulberry 变体 30、ARASAAC 无精确关键词兜底 122）；黑名单 `content/source/image-blacklist.json`；审计/补图脚本已接入（ARASAAC 后续只收精确关键词）；报告 `content/reports/image-quality-audit-2026.12.7.json`。
- [x] **T-042 UI 设计规范与令牌单源** — DONE 2026-12-07
  - 依据：D-085（方向冻结）、D-086（令牌单源与零硬编码）；`docs/spec/12` §2.1 指向 14。
  - 交付：`docs/spec/14-UI设计规范.md`（令牌三层、组件变体与状态、插画尺寸档、7 页已定稿 + 7 类待补页面规格、响应式、可访问性、落地映射、扩展协议与禁止清单、验收清单）。
  - 证据：原型 `delivery/ai-20261207/proposals/jade-v3.*` 实测：正文 16px、主按钮 52px、选项 62px、触控 ≥44px、7 页无横向溢出、插画零遮挡、18 张插画全加载、0 console error、对比度全部 ≥4.5:1（记录在 spec 14 §6）；`npm run check:layout` 通过。
  - 未做：其余页面（词卡/朗读/拼写/奖励/状态稿/内容包详情/Part 列表）只出设计规格，未出原型与实现。
- [x] **T-043 首页四模块锁定橱窗** — DONE 2026-12-07
  - 依据：D-087；`docs/spec/12` §3.1/§4.1/§10；`docs/spec/14` §3.12/§4.1。
  - 交付：PRODUCT §2.2、BLUEPRINT §2.1、spec 10 §2.2、spec 12、spec 14 口径同步为「锁定橱窗」；首页在背单词下方增加真题/读课文/口语三个锁定入口（虚线描边、灰度图标、明示「即将开放」、不可点/不可聚焦/无跳转）。
  - 证据：`delivery/ai-20261207/proposals/jade-v3.html`；浏览器实测：3 个锁定卡均为 `div`（非 button、无 `data-nav`、不可聚焦）、3 个锁图标渲染、21 张图全部加载、无横向溢出、0 console error；`npm run check:layout` 通过。
  - 未做：三档截图未取（内置浏览器面板不可见）；锁定入口尚未进生产代码。
- [x] **T-044 UI 原型补齐、素材重做与自测体系** — DONE 2026-12-07
  - 依据：`docs/spec/12` §4.13/§4.14/§5.1；`docs/spec/14` §2.9/§2.10/§3.13。
  - 交付：原型扩到 **18 页**（补词汇表、错题本、欢迎页、学习说明）；素材全部重做为统一 3D 柔光风格（24 张 + Logo 重绘）；宠物呼吸动效（CSS，奖励页静止）；Playwright 自测体系。
  - 证据：`delivery/ai-20261207/`：`shot.mjs`（54 组合 0 error/0 溢出/0 破图）、`diag.mjs`（48→54 组合，仅开关误报，热区实测 44px）、`fontlg.mjs`（大字体 × 三档 24 组合，主操作 0 截断、插画 0 描边）、`interact.mjs`（词汇表/错题本/拼写/朗读回归通过）；诊断报告与测试文档同目录。
  - 未做：生产代码未接入；素材仍为 PNG（进生产前转 WebP + 多规格）；`assets/generated/` 归档待做。
- [x] **T-144 媒体索引与词音/词图取用服务** — DONE 2026-12-07（原编号 T-044，与 UI 原型任务重号，D-172 重编）
  - 证据：`build-media-index.mjs` → `public/content/media-index.json`（4,498 词；词图 2,477、词音 3,704、例句音 3,630）；`services/content/media.ts` 按 eid→slug 取路径，索引失败回退词音约定、词图不猜扩展名；4 项测试，总计 149/149；`npm run check` 通过。
- [x] **T-045 ARASAAC 精确续跑** — DONE 2026-12-07
  - 证据：严格 exact + 别名/短语检索；missing 1,905、exact 734、noExact 1,171；总词图 **3,211**；KET 83.1%、ket-core 85.4%、PET 71.8%、YLE starters 95.7%、Sight-dolch 88.9%；索引/映射 4,500；72 张抽样人工视检通过；缓存 2,802 词可续；报告 `content/reports/arasaac-images-2026.12.7.json`。
- [x] **T-046 原型全量质检（ui-ux-pro-max）与布局/可访问性修复** — DONE 2026-12-07
  - 依据：`docs/spec/12` §4/§5；`docs/spec/14` §2–§6；ui-ux-pro-max 预交付清单（触控、对比度、焦点、按压反馈、reduced-motion）。
  - 交付：31 页 × 3 设备全部可切换可交互；新增 `delivery/ai-20261207/uupm-audit.mjs`（像素级对比度采样、44px 触控、焦点环、按压态、alt/aria、字号/行高、动效降级）；修复底栏不贴底、`contentcontent` 拼写、首页/统计内容不填充、词汇表拆词、Part 卡缩成窄条、词库分组标题格错位、hero meta 被上浮卡片压盖、开关命中区 30→44px、禁用/加载态对比度、全局按压反馈与 `:focus-visible`。
  - 证据：`uupm-audit.mjs` 93 组合 0 问题；`shot.mjs` 93 组合 0 console error/0 横向溢出/0 破图；`layout-qa.mjs` 仅长列表“需滚动”、短页已居中/撑满；`audit-buttons.mjs` 275 按钮 0 死链；`flow.mjs` 识别→词卡→朗读→拼写→结果→奖励→Part 全链路通过；`fontlg.mjs` 24 组合 0 问题；`diag.mjs` 93 行 0 问题。
  - 对照：22:16 快照（编辑器历史还原）仍存在词汇表拆词、Part 卡窄条、首页被底栏截断、开关 30px 命中区等问题，未回滚。

- [x] **T-047 服务层 UI 就绪收口（契约 + 缺口补齐）** — DONE 2026-12-08
  - 依据：`docs/spec/14-UI设计规范.md`、`AGENTS.md`；为 T-014～T-017 提供可调用服务面。
  - 交付：
    - [x] 新增 `docs/spec/15-服务层UI契约.md`：queue/answer/skip/resume/spelling/session/quota + content（read/catalog/download/install/update/storage）+ library/reading/audio/media/settings/pet/stats/backup/secrets/bootstrap；含错误码表、页面→函数速查表、内部函数禁调清单。
    - [x] `read.ts` 新增 `getPackMeta`/`packMetaOf`（词数 / Part 数 / 各 Part 词数 / 未归属词数）。
    - [x] `catalog.ts` 新增 `getCurrentPack`/`setCurrentPack`；`summarizePack` 改走 `packMetaOf`，内容规模与 meta 单一真源。
    - [x] `spelling.ts` 新增 `answerText`：连错 4 次返回标准答案原文，幂等回放也带回。
  - 验收：`npm run check` 通过；`NODE_OPTIONS= npm run build` 通过；契约 81 个公开导出 100% 覆盖（逐个核对源码存在性 + 反向查漏）。
  - 证据：`npx vitest run` → 45 文件 / **159 测试全过**（新增 `read.test.ts` 3 项、spelling +3 项、catalog +3 项）；`git diff --stat` 仅服务层 + 文档，零 `src/ui/**`、零 `router.ts`。
  - 未做：UI 页面实现（属 T-014～T-017，前端会话负责）。

- [x] **T-048 词库商店服务：在线目录 + 本地合并** — DONE 2026-12-08
  - 依据：前端会话反馈「`listPacks` 只返回已安装包，商店只能看到 1 个，实际有 83 个」；`docs/spec/15` §6.3.1。
  - 交付：
    - [x] `content/scripts/build-pack-catalog.mjs` → `public/content/pack-catalog.json`（扫 `public/content/packs/<id>/<version>/manifest.json`，每包取最高版本，坏包进 `skippedDetail` 不静默丢弃）。
    - [x] `src/services/content/catalog-source.ts`：`listAvailablePacks(db, { loadCatalog? })`、`loadPackCatalogFromPublic()`、`resetPackCatalogCache()`。
    - [x] 合并规则：目录有本地无=`available`；版本相同=`installed`；目录更新=`needsUpdate`；本地独有仍列出=`installed`（可卸载）。
    - [x] 目录拉取失败降级为只返回本地包，页面不空白。
    - [x] `npm run content:catalog` 命令登记（package.json）。
  - 验收：`npm run check` 通过；真实目录端到端验证。
  - 证据：真实产物 **83 包 / 125,772 词 / 0 跳过 / 1 个带 Part**；`catalog-source.test.ts` 8 项；总测试 **46 文件 / 167 项全过**；baseUrl 抽查 3 个 manifest 均真实存在。

- [x] **T-049 首次部署 Cloudflare Pages（ket2）** — DONE 2026-12-08
  - 依据：AGENTS §五（首次真实部署需授权，用户 2026-12-08 明确授权）；`.env` 凭据（`PAGES_PROJECT=ket2`、Account ID 匹配）。
  - 交付：
    - [x] 部署 `ket2` Pages 项目（用户明确"是 ket2 不是 ket"，`ket` 项目零改动）。
    - [x] 静态资源全量上线：83 包 / 词池 24,079 词 / 3,211 图 / 8,939 音频（w 3706 + e2 5230 + e 3）/ 商店目录 / 媒体索引。
    - [x] 新增 `public/404.html`：修掉"未匹配路径兜底 index.html + 200"（否则缺音频会被当成功缓存）。
    - [x] `getWordAudio` 增加 content-type 校验：HTML 兜底 → `missing`；404 → `missing`；5xx → `failed`；坏缓存自动清除重取。
  - 验收：`npm run check` 46 文件 / 170 项全过；`NODE_OPTIONS= npm run build` 通过（12,387 文件 / 194MB，< Pages 20,000 文件限制）。
  - 证据：
    - 生产域名 https://ket2.pages.dev 首页 200、JS `application/javascript`、`pack-catalog.json` 83 包。
    - 缺资源返回 **404**（不再 200+HTML）；`/content/audio/w/book.mp3` 200 + `audio/mpeg` + MP3 魔数 `fff3`。
    - 抽样 12 个词音 + 5 个例句音全部 200 + `audio/mpeg`。
    - **决定性验证**：media-index 引用 10,545 个资源，`dist` 缺失 **0**。
    - 覆盖率：ket-core-parts（MVP-1 默认包）词音 **82/82 100%**、词图 70/82；全局词音 3,704/24,079（15.4%）、词图 3,211（13.3%）。
  - 未做：R2 音频/CDN 分流（当前全量走 Pages）；自定义域名；Worker/同步服务。回滚：Pages 保留历史部署，可在 Dashboard 一键回退。

---

- [x] **T-014 UI 对接 A：内容包/Part** — DONE 2026-12-08
  - 依据：PRODUCT §2.2/§3.1；D-073/D-087；`10-UI与验收.md`；`docs/spec/14`；服务契约 `docs/spec/15` §6。
  - 交付：应用外壳/底栏（首页/背单词/统计）；首页四模块锁定橱窗；背词模块首页；词库商店（83 包在线目录）、内容包详情、Part 列表、无 Part 路径走 guide；统计最小页；我的/设置。
  - 证据：页面提交 `4b57714`（六页落地）、`f87e18e`（外壳/路由/首页）、`31abd23`（商店接入 83 包）、`1404c14`（素材与 hero 修复）；`npm run check` 46 文件 / 170 项全过；`NODE_OPTIONS= npm run build` 通过；线上 https://ket2.pages.dev 首页 200、`pack-catalog.json` 200（实测）。
  - 未做（转 T-015/T-016 跟踪）：Part 列表→「开始本 Part」仍落静态 guide 页；词汇表/错题本入口可达但页面为空壳。

- [x] **T-050 执行基线状态对齐（D-092）** — DONE 2026-12-08
  - 依据：D-092；AGENTS §一.6（任务清单驱动、证据必须实跑）；D-082。
  - 交付：`D-092` 决策条目；`TASKS.md` 顶部/总览/T-014 状态；`README.md`/`ENGINEERING.md`/`PRODUCT.md` 测试数与部署状态。
  - 验收：文档测试数与 `npm run check` 实测一致；不新增/删除任务；不改 `src/**`。
  - 证据：`npm run check` → 46 文件 / 170 项全过；`NODE_OPTIONS= npm run build` → 构建通过；四关代码已以 `3bebdb7 feat(ui)` 固化。

- [x] **T-051 四关闭环实测与缺陷修复** — DONE 2026-12-08
  - 依据：T-015 验收「四关可走到结果页 + 浏览器证据」；AGENTS §六「未实际执行不得声称完成」。
  - 交付（实测发现并修复的真实缺陷）：
    - [x] `GuidePage` 由空壳改为「学习说明 + 开始学习」（spec 12 §5.1 / spec 02.2）——此前 Part 路径落到「待实现」死路
    - [x] `ReadPage` 补 `app.boot()`——刷新后 `db` 为空导致会话不建立（实测朗读关卡死）
    - [x] `SpellPage` 补 `catch` 与可见错误提示——此前异常被 `finally` 吞掉，用户只看到「点了没反应」
    - [x] `WordsPage.continueLast()` 带回 `kind/part`——此前续练丢失参数导致队列重建
  - 证据：浏览器实测全链路通过（见 T-015 证据项）；`npm run check` 46 文件 / 170 项全过。

- [x] **T-052 原型组件层落地与三档响应式修复** — DONE 2026-12-08
  - 依据：spec 14 §6（三档 + 容器查询）、§8.2 第 9–12 条（新闸门）、§9（三档实测）；D-085/D-086；原型 `jade-v3.html` / `jade-v3.css`。
  - 问题：生产样式仅 382 行、原型组件层 3474 行；页面各自 `<style scoped>` 重写，导致 ① 三档响应式全部失效（`container-type` 锚点被误删）② 类名自造（`stem-card`/`hint`/`chip--plain`/`tabbar__item`/`hero__bar` 等）。
  - 交付：
    - [x] `src/ui/components.css`：原型组件层落地（剔除 `.screen`/`.device` 演示外壳；tokens 变量 100% 覆盖已验证）
    - [x] `.app` 补 `container-type: size` + `container-name: app` + `height: 100dvh`（容器查询与 orientation 生效前提）
    - [x] 外壳自身切 row 改用 `@media`（CSS 规范：元素不能查询自身容器）
    - [x] `App.vue`/`AppTabbar` 改原型结构：`.app > .rail + .app__body > .tab`；横屏 88px 左侧图标栏
    - [x] `LearnShell` 去 scoped + 补 `learn-rail`（横屏本轮信息栏）
    - [x] `QuizPage`/`ResultPage`/`RewardPage` 去 scoped，改用 `card--stem`/`opts`/`result-stats`/`weak-row`/`checkbox` 等原型类
    - [x] spec 14 §6 补断点对照表与 mobile-first；§8.2 增四条闸门；§9 补三条验收
    - [x] 修结果页 drill 只练本次词表（`SessionOutcome.eids`）；QuizPage 读 `eids`
  - 证据（浏览器实测，2026-12-08）：
    - 412×915：单列、rail 隐藏、tabbar 显示、无横向溢出
    - 768×1024：选项 2 列（359px×2）、无溢出
    - 1024×768：左侧 88px 导航 + 内容 936px；学习页左侧本轮信息栏（15 词/0 已完成/0 已跳过）+ 右侧 2×2 选项
    - 四关串联（识别→词卡→朗读→拼写）通过
    - `npm run check` 46 文件 / 170 项全过；`NODE_OPTIONS= npm run build` 通过
  - **未完成（下一批）**：仍用 scoped 自造样式的页面 —— `HomePage`、`WordsPage`、`PacksPage`、`PackPage`、`PartsPage`、`StatsPage`、`MePage`、`CardPage`、`SpellPage`、`ReadPage`、`VocabPage`、`WrongbookPage`、`GuidePage`、`StartPage`。需按 §8.2 第 9–12 条逐个迁移。

- [x] **T-053 页面批量迁移到原型组件层（第一批 9 页）** — DONE 2026-12-08
  - 依据：spec 14 §8.2 第 9–12 条（禁 scoped 重写 / 必须对照原型 / 必须三档实测 / 禁自造类名）；D-085/D-086。
  - 交付（每页去 `<style scoped>`、改原型类名、三档实测）：
    - [x] `HomePage`：`hero--home` / `topbar--brand` / `mod-main` / `mods-locked` / `card list list--compact` / `pet-card`
    - [x] `WordsPage`：`hero--words` / `card--float` / `card--row card--amber` / `card--row card--current` / `stats card--tile`
    - [x] `StatsPage`：`hero--stats` / `stats` + `card--sky\|amber\|violet\|tint` / `card--tint stats-future` / `card--row`
    - [x] `PacksPage`：`hero--store` / `search` / `segmented--full` / `chip--outline` / `packs packs--master` / `col-b--detail`
    - [x] `PartsPage`：`lightbar` / `content--center` / `parts-grid` / `card--row card--current` / `part__theme` / `part__pct`
    - [x] `MePage`：`hero--settings` / `card--tint` / `card list list__item` / `chip--outline is-on` / `brand__logo--lg`
    - [x] `CardPage`：`card--stem card--stem-photo stack` / `stem__word` / `stem__ph` / `stem__zh` / `scene` / `ex__en`
    - [x] `SpellPage`：`slot-row` / `slot.is-filled` / `tile.is-used` / `input--lg` / `banner--error`
    - [x] `ReadPage`：`mic` / `mic.is-recording` / `mic__state` / `mic__timer` / `wave` / `card--tint` 评分与未评分
  - 组件层修复（随迁移发现）：
    - [x] 11 处 hero 背景图指向不存在的 `assets/gen/*.png` → 存在的改正确路径，无图的只保留渐变
    - [x] `.card--tile .ill` 固定 64px；`.packs` 基础布局 + 平板 2 列；`.col-b--detail` 横屏显示
    - [x] 横屏 `content--split` 两栏、学习页 `learn-rail` 显示（原型未完成项，按 spec 14 §6 补齐）
    - [x] 去掉 emoji（🔊🎤✅⚠️）→ Phosphor
  - 文档冲突处理：原型 Part 卡显示「41 词」，与 PRODUCT §2.3 / spec 12 §4.5 / spec 14 §3.12 三处「不显示总词数」冲突 → 按 D-080 以文档为准，不显示词数。
  - 证据：9 页各三档实测（412 单列 / 768 无溢出 + 列表 2 列 / 1024 左侧 88px 导航 + 内容两栏或单列居中），三档均无横向溢出；`npm run check` 46 文件 / 170 项全过；`build` 通过。
  - **下一批（待迁移 5 页）**：`PackPage`、`VocabPage`、`WrongbookPage`、`GuidePage`、`StartPage`（最后一个是早期冒烟页，可评估删除）。

- [x] **T-054 词汇表/错题本落地 + Guide/Pack 迁移（第二批 4 页）** — DONE 2026-12-08
  - 依据：spec 05 §1/§2（词汇与错题）、spec 14 §8.2 第 9–12 条；契约 §7（listVocabulary / listWrongBook / setFavorite）。
  - 交付：
    - [x] **`VocabPage`（空壳 → 可用）**：原型 `lightbar` / `search` / `chip--outline` 筛选 / `vlist vlist-grid`；数据 `listVocabulary`；筛选未掌握/学习中/已掌握 + 搜索 + 详情展开（音标/释义/英文解释/错误次数）+ 收藏 `setFavorite`。
    - [x] **`WrongbookPage`（空壳 → 可用）**：原型 `lightbar` / `content--vcenter` / `banner` / 排序 chips / `全部重刷` / `section-title` / `card list list--grid`；数据 `listWrongBook`；按最近错误/错误次数排序；全部重刷与单条重刷走 `drill`（`kind=drill&eids`）。
    - [x] `GuidePage`：4 关说明卡（识别/词卡/朗读/拼写）+ 开始按钮，按原型 `card card--row` + `ill--mini`。
    - [x] `PackPage`：封面卡 / 整体进度 / Part 列表（`card--current`）/ 版本 details / 继续学习 / 卸载二次确认；修复 Part 点击未带 `part` 参数。
  - 证据（浏览器实测）：
    - 词汇表 82 词 2 列；筛选「已掌握」→ 8 词；详情展开显示英文解释；收藏 → 取消收藏切换成功
    - 错题本 18 词（跳过强制入本，`错 0 次`符合「跳过不加 wrongCount」口径）；全部重刷 → drill 18 词
    - Guide/Pack 三档：412 单列、768 无溢出、1024 两栏（Pack 471+409）
    - `npm run check` 46 文件 / 170 项全过
  - **剩余（仅样式迁移）**：`StartPage.vue` 是早期冒烟页，已不在路由表；是否删除需 D-xxx + 用户确认。

- [x] **T-055 生产部署与讯飞链路验证** — DONE 2026-12-08
  - 依据：用户 2026-12-08 授权「你部署到pwa，我去实测」「讯飞的api在.env文件里面你自己可以测试」。
  - 交付：
    - [x] 删除 `StartPage.vue`（D-093，用户确认）
    - [x] `NODE_OPTIONS= npm run build` → `✓ built in 36.20s`
    - [x] 部署 Cloudflare Pages 生产分支（`--branch=main`）→ `https://ket2.pages.dev` 已指向新版本（`index-Bkwspo7u.js`，与本地 dist 一致）
    - [x] 线上资源复验：`pack-catalog.json` 200、`ket-core-parts/manifest.json` 200
    - [x] 讯飞真实评测 smoke（`tests/scripts/xunfei-ise-real.mjs`，密钥从 .env 读取不打印）→ `ok: true`，原始分 4.64（×20 ≈ 93，与 T-010 一致），XML 3078B
  - 证据：见上；部署 URL `https://db479034.ket2.pages.dev`（生产）、preview `https://feat-s3-foundation.ket2.pages.dev`。
  - 未验证：真机麦克风 / Safari / PWA 安装提示（需用户实测）。

- [x] **T-056 首次下载引导 + 讯飞密钥页 + 部署后冒烟规范** — DONE 2026-12-08
  - 依据：用户需求「首次访问要有按钮说明这是 App、要下载离线资源、有进度条」「朗读关需要讯飞密钥录入 UI」「部署后必须冒烟回归」；spec 11 §4.7（新）、契约 §9.1.2、D-040。
  - 交付：
    - [x] **首启引导**：`bootstrapApp` 支持 `installStarter: false`；`useApp` 暴露 `starterNeeded`；首页空包态改为「欢迎使用小S英语 · 先下载一次离线学习资源（82 词 · 约 3.5MB）」+「下载离线资源」按钮 + **真实字节进度条**（`fetchBytes` 可选 `onProgress` → `installPackFromUrl` 透传）；下载完成自动进首页。
    - [x] **讯飞密钥页** `XunfeiPage`：粘贴整段配置自动识别 AppID/APIKey/APISecret、脱敏显示、保存到 `secrets`（本机、不导出）、静音 PCM 探连通性；`MePage` 加「讯飞服务」入口；路由 `/me/xunfei`。
    - [x] **修复线上 404**：页面用字符串路径 `/assets/generated/*`，Vite 只处理 `import`，build 不复制 → 新增 `scripts/sync-public-assets.mjs`，`npm run build` 前自动同步到 `public/assets/generated`（`.gitignore` 忽略该副本）。
    - [x] **spec 11 §4.7「部署后冒烟与回归（强制）」**：指纹一致性 + 9 项浏览器冒烟清单 + 失败回滚 + 记录要求。
  - 证据（线上 `https://ket2.pages.dev`，2026-12-08 实测）：
    - 指纹 `index-TVS3zFs7.js` 与本地 dist 一致
    - 欢迎引导显示 → 点击下载 → 进度 → 自动进首页
    - 锁定图 `exam-44`/`reading-44`/`speaking-44` 3/3 返回 200 且 `naturalWidth>0`
    - 讯飞页 `/me/xunfei` 可达（textarea + 三段识别 + 保存按钮）
    - 三档：768 无溢出、1024 无溢出 + 左侧导航显示
    - **console 0 error / 0 404**
    - `npm run check` 46 文件 / 170 项全过
  - 未验证：真实麦克风录音链路（需用户在真机/浏览器授权后实测）；讯飞真实密钥在浏览器端的保存与评分（已用 Node smoke 验证密钥有效）。

- [x] **T-057 首启只装基础词池，不再自动装默认包（D-094）** — DONE 2026-12-08
  - 依据：用户澄清产品心智「词库商店与底层学习引擎分离——先下载 24,079 词基础词池，再去商店选词库」；D-094（修订 D-073 首启默认行为）。
  - 交付：
    - [x] `installPoolFromUrl()`（`services/content/install.ts`）：只写 `entries` + `meta.pool`，不写 `packs`/`settings`；校验 rawBytes/sha256；透传 `FetchProgress`。
    - [x] `getPoolMeta()`（`services/content/read.ts`）：页面经服务读池状态，不直写 IDB。
    - [x] `useApp`：暴露 `pool`/`poolReady`；`starterNeeded` 语义改为「池未装」；`reloadCurrent` 同步刷新池。
    - [x] `HomePage` 两段引导：无池→「基础词池 24,079 词 · 约 3.5MB（压缩后）」+ 真实进度；池就绪无包→「词池已就绪 · 去词库商店」。
    - [x] `PacksPage` 修复：装包后 `reloadCurrent()`，首页从「词池已就绪」切到背单词主卡。
  - 证据（本地 + 线上，2026-12-08 实测）：
    - 空库→下载池→「词池已就绪」→商店装「北师大版高中必修二」→首页显示 243 词 + 「开始学习」
    - 线上 `index-jrNiJDeY.js` 与本地 dist 一致；`/content/pool/2026.12.5.1.json` 200
    - 线上首页文案「基础词池 24,079 词」正确；装包→首页更新正常
    - console 0 error / 0 404
    - `npm run check` 46 文件 / 170 项全过（提交 `9770e18` 后复跑）
  - 说明：`bootstrapApp` 默认 `installStarter: true` 不变（既有 T-008 测试不受影响）；仅 `useApp.boot()` 显式传 `false`。
  - 未验证：移动数据下「先询问」策略、磁盘空间不足提示在真机的表现（服务层已有门禁，未真机触发）。

- [x] **T-015 UI 对接 B：四关会话** — DONE 2026-12-08（浏览器闭环）
  - 依据：PRODUCT §3.2/§3.4；`01-背词.md` §3.4/§5；D-071/D-072；`docs/spec/14` §4.2；`docs/spec/15` §5.1/§8.1/§9.2/§11.3。
  - 交付：四关串联闭环——`LearnShell.vue`、`useLearningSession.ts`（模块级单例 + `advance()` 按 stepOrder 推进）、识别/词卡/朗读/拼写四页、`ResultPage`（结算+薄弱词+专项重练）、`RewardPage`（星级/能量/连签，无动画不自动跳转）、`platform/recorder.ts`（复用 V1 `speech.js` 的 `blobToPcm16k` 与 VAD，补 Safari `audio/mp4`）。
  - 验收：四关按配置/顺序；跳过无确认；拼写错误反馈；朗读降级明示；四关可走到结果页；`npm run check` + 浏览器证据。
  - 证据：`npm run check` 46 文件 / 170 项全过（2026-12-08）；`NODE_OPTIONS= npm run build` 通过；浏览器实跑 @ localhost:5199 全链路通过（结果页完成 1 / 正确率 100% / 跳过 10 / 用时 13 秒；奖励页能量 +12、宠物能量 12、连签 1 天）。
  - 未验证（转 T-018 跟踪）：真机麦克风 / 讯飞真实录音链路（D-067 §3 已知未验证项）。

- [x] **T-107 开源方案优先研究机制（D-098）** — DONE 2026-12-09
  - 依赖：无。
  - 依据：D-098；AGENTS §一.2；ENGINEERING §1.1。
  - 交付：
    - [x] `AGENTS.md` §一.2 改为可执行原则：A→B→C→D 复用顺序、复杂功能五项结论、简单低风险任务豁免、联网核实诚实要求。
    - [x] `ENGINEERING.md` 新增 §1.1「技术选型与开源复用」：触发条件、检索顺序、8 项评估表、四级复用表、调研记录分级、边界。
    - [x] `DECISIONS.md` 追加 D-098，同步头部日期/总数；`README.md` 决策范围与 `ENGINEERING.md` 头部决策索引同步。
    - [x] `TASKS.md` 登记 T-107，更新顶部当前状态与状态总览。
  - 验收：五个文件口径一致；不新增文件、检查器或依赖；不改变产品范围、架构分层与 D-080 冻结状态。
  - 证据（2026-12-09 实测）：
    - `npm run check:layout` → `layout check: OK`（1464 paths；仅 `auto-imports.d.ts` / `components.d.ts` 两条已忽略生成物 WARN）。
    - `npm run check` → `58 passed (58)` / `233 passed (233)`，layout + typecheck + test 全过。
    - `git status --short` 仅 5 个 `M` 文件（AGENTS/ENGINEERING/DECISIONS/TASKS/README）；无新增文件；`package.json` 未改，无新增依赖或检查器。
    - 2026-12-09 复测：`registry.npmjs.org` API 200（`vue@3.5.47`）、`api.github.com` 200（`vuejs/core`，`pushed_at` 2026-12-09T03:49:33Z）；`npmjs.com` 网页仍被 Cloudflare 安全验证拦截，§1.1 已补充 registry API/CLI 与 GitHub API 的核对方式。
    - 2026-12-09 接口实测：`npm view vue version license repository.url time.modified` 成功（3.5.47 / MIT / 2026-12-04）；GitHub `releases/latest` 200（v3.5.47）、`commits?per_page=1` 200。

## 3. MVP-1 待办（按执行顺序）

- [x] **T-018 MVP-1 验收** — DONE 2026-12-08（浏览器矩阵）
  - 依赖：T-014～T-017（均已满足）
  - 依据：PRODUCT §6/§7；`10-UI与验收.md` §6–§9；D-064
  - 交付物：
    - [x] 真实浏览器（Chrome 156 headless，全新 profile）全链路与规则专项
    - [x] 三档截图对应的布局量测（18 路由 × 412/768/1024 = 54 组合）
    - [x] 测试快照：`npm run check` 46 文件 / 171 项全过
    - [x] 验收矩阵：`tests/results/mvp1-acceptance-2026-12-08.json`
    - [ ] 真机项（未验证，见下）
  - 验收：真实证据齐全；skip/unrun 不计 pass；未验证不写成已通过。
  - 证据：
    - 首启 → 装池 24,079 → 商店装 `ket-core-parts`（82 词 / 2 Part）→ 识别 → 词卡 → 朗读 → 拼写 → 结果（完成 1 / 100% / 跳过 11 / 1:52）→ 奖励（+3 星 / 能量 +12 / 无动画不自动跳转）。
    - 跳过强制入错题本（16 词，`错 0 次`）；全部重刷走 drill（16 词）；drill 前后 reviews 5→5、cards 18→18。
    - 词汇表 82 词 / 已掌握 4；收藏写入 `cards.fav=true`。
    - 导出 14,402B（18 卡 / 5 复习 / 27 事件，无 secrets/deviceId）；导入无异常、合并幂等、生成 `preImport` 快照。
    - PWA：SW activated、离线 reload 可用、更新提示→立即更新生效；三档 54 组合 0 溢出 / 0 console error / 0 空白页。
  - 本轮修复的缺陷（均由验收暴露）：
    - `SpellPage`：`@primary="revealed ? goNext : submit"` 编译后只求值不调用 → 字母块模式提交无反应；改具名 `onPrimary`。
    - `useLearningSession.answer()`：drill 也写首答 → 违反 D-072；改为仅 new/review 写 card+review。
    - `MePage`：深层 `ref` 使备份文档变 Proxy → IDB put 报 `could not be cloned`；改 `shallowRef`。
    - `vite.config.ts`：Workbox 预缓存含 `content/**`（3352 条 / 28MB）→ 按 D-083 收窄为壳（142 条 / 3.8MB）。
  - 未验证（PRODUCT §8，需真机/用户环境）：
    - 真机麦克风与讯飞真实录音评分；PWA 安装提示；真机三档与 Safari；真实飞行模式断网与 iOS 7 天清理。

- [x] **T-058 PWA 更新模块增强（自动更新 / 更新记录 / 手动更新）** — DONE 2026-12-08
  - 依据：用户 2026-12-08 需求；spec 10 §4.1/§4.3；D-083（prompt + 安全时机切换）。
  - 交付：
    - [x] 后台定期检查：`onRegisteredSW` 每 30 分钟检查，页面回到前台时再检查（5 分钟节流）。
    - [x] 自动下载：`registerType='prompt'` 下新 SW 自动 install（不阻塞页面）。
    - [x] 安全时机自动切换：顶层 tab（首页/背单词/统计）且可见时，15 秒倒计时后自动 `skipWaiting` + reload；学习四关与其他页面只提示。
    - [x] 设置 → 更新：当前版本、检查更新、发现新版本时「立即更新」、更新记录（`src/shell/changelog.ts`）。
    - [x] 版本号 `0.1.0`（package.json / package-lock.json）。
  - 证据（真实 Chrome 156）：
    - 无新版本时「检查更新」约 1.3s 返回「已是最新版本」。
    - 制造新版本后，首页出现「发现新版本，15 秒后自动更新」，倒计时结束自动 reload 并生效（`controller=true`）。
    - 倒计时内点「稍后」：横幅消失，16 秒后仍未自动切换。
    - 设置页渲染 v0.1.0 与更新记录条目。
    - 生产 https://ket2.pages.dev（部署 `021f9d9f`）：SW `activated`、预缓存 136 条且含 `/`；CDP 离线 reload 后页面完整渲染（`controller=true`）。
  - 生产修复：Cloudflare Pages 对 `/index.html`、`/404.html` 返回 308，Workbox 拒绝缓存重定向响应导致 SW 安装失败；改为预缓存根路径 `/`（Pages 对 `/` 返回 200）并 `navigateFallback: '/'`。
  - 未验证：真机 PWA 安装提示与更新、iOS Safari 后台检查频率。

- [x] **T-059 讲义包 Part 还原（D-095）** — DONE 2026-12-08
  - 依据：用户反馈两个培训机构讲义包「之前分好了 Part，现在没了」；D-095。
  - 交付：
    - [x] `PackPart.eids`：Part 可自带成员列表，允许一词多 Part；`words` 仍 eid 唯一，评分共用一张卡。
    - [x] `partWords` / `partProgress` / `packMetaOf` 适配 eids 模式，旧包规则不变。
    - [x] `build-teach-packs.mjs` 从 V1 源包 `kinds` 还原 Part：听力按 TestN PartM、阅读按 TestN · Pxx，未匹配词进「补充词汇」。
    - [x] 新内容版本 `2026.12.8.1`；`pack-catalog.json` 重建（3 个带 Part 的包）。
  - 证据：
    - 听力 904 词 / 27 Part（Test1 Part2…Test6 Part5 + 补充词汇 330）；阅读 646 词 / 25 Part（Test1 P12-13… + 补充词汇 175）。
    - 生产 https://ket2.pages.dev：商店显示「904 词 · 27 个 Part」；详情页 Part 列表完整；进入 Test1 Part2 队列 6 词。
    - `npm run check` 46 文件 / **174 项**全过；`NODE_OPTIONS= npm run build` 通过。
  - 未验证：真机。

- [x] **T-060 删除学习说明页、首页关卡选择、词卡补全（D-096）** — DONE 2026-12-08
  - 依据：D-096；用户明确要求。
  - 交付：
    - [x] 删除 `GuidePage` 与 `/guide` 路由：Part 与包详情直接进识别关。
    - [x] 背词首页「本次关卡」：识别固定，词卡/朗读/拼写可关；关闭项以 `skip` 传给四关并逐页透传。
    - [x] 词卡：真实词图（缺失占位）、词音/例句音、儿童白话、义项（含儿童解释）、常用搭配、使用场景、英文释义。
  - 证据：
    - 生产：Part 点击直达 `quiz?kind=new&part=test1-part2`；关闭朗读后 `skip=reading` 保留到拼写关。
    - 词卡显示 `/content/images/w/bridge.png` 与完整释义；`/content/audio/w/bridge.mp3` 返回 200。
    - `npm run check` 46 文件 / 174 项；构建并部署 `b34400ee`。
  - 未验证：真机音频播放与视觉走查。

- [x] **T-061 生产全量页面/按钮 E2E 巡检** — DONE 2026-12-08
  - 依据：用户要求「服务器端全量 e2e，每个按钮点一次，检查功能缺失与流程可用」。
  - 交付：CDP 脚本遍历 17 条路由、点击 170 个按钮；报告 `tests/results/e2e-2026-12-08.json`。
  - 证据：0 console error；抽样复核筛选（已掌握空态）、排序（is-on 切换）、关卡 chips、音频资源均正常。
  - 未覆盖：每页仅前 12 个按钮；卸载/导入/导出/立即更新未执行；视觉一致性需人工对照原型。

- [x] **T-062 PWA 预缓存壳层修复与回归检查** — DONE 2026-12-09
  - 依据：D-083 §3（Workbox 只预缓存应用壳）、`docs/spec/10-UI与验收.md` §4.1。
  - 来源：用户反馈线上「非常慢」；现场排查发现旧 `dist/sw.js` 预缓存 138 条，其中 82 条为 `assets/generated/**` 插画，超出应用壳范围。
  - 交付：
    - [x] `vite.config.ts` 的 `workbox.globPatterns` 收窄为 `assets/**/*.{js,css}` + favicon/manifest/icons，不再把 `assets/generated/**` 纳入 Workbox。
    - [x] 新增 `scripts/check-pwa-shell.mjs` 与 `npm run check:pwa`，检查 `dist/sw.js` 不含 `assets/generated/`、`/content/pool/`、`/content/packs/`、`/content/audio/`，且预缓存条目数小于 80。
  - 证据：
    - 修复前 `npm run check:pwa` 如实失败：entries=138、generatedEntries=82、forbiddenHits=[`assets/generated/`]。
    - 修复后 `npm run check`：46 文件 / 174 项全过。
    - 修复后 `NODE_OPTIONS= npm run build` 通过；PWA precache **48 entries / 934.67 KiB**。
    - 修复后 `npm run check:pwa`：`ok=true`、entries=48、forbiddenHits=[]、generatedEntries=[]、hasRoot=true。
    - 词库目录复核：本地与线上 `/content/pack-catalog.json` 均为 83 包；`px-ket-listen@2026.12.8.1` 27 Part、`px-ket-read@2026.12.8.1` 25 Part、`ket-core-parts@2026.12.7.1` 2 Part；搜索“培训机构”线上实测正确显示 27/25 Part。未改动内容包或词池。
  - 部署：2026-12-09 用户明确授权后按 `docs/spec/11` §4.4 部署到 Cloudflare Pages `ket2` / `main`；deployment `689863f9`，生产 `https://ket2.pages.dev`。
  - 部署证据：发布快照 `tests/results/release-0.1.0-T062-20261209-0954/`；本地/生产/预览首页均引用 `assets/index-D5C_16S5.js`；线上 `sw.js` 预缓存 48 条且 `assets/generated` 命中 0；生产浏览器冒烟 18/18 通过，0 console/page/request error。
  - 复测确认：线上搜索“培训机构”正确显示 27/25 个 Part；manifest 可读、插画 HTTP 200、三档无横向溢出。
  - 未验证：真机 PWA 安装/更新速度未复测；新 profile 中 SW active 接管状态与用户端旧 SW 切换时点未验证；真实讯飞评分不属于本次发布验证。
  - 关联：D-083、T-017、T-025、T-061。

- [x] **T-063 内容包更新 UI 与首页词库模块视觉修复** — DONE 2026-12-09
  - 依据：`docs/spec/06-内容包与Part.md` §3.2/§3.3/§6.1、`docs/spec/12-前端UI设计.md` §4.1/§4.3/§4.4/§4.17、`docs/spec/15-服务层UI契约.md` §6.4、`docs/spec/14-UI设计规范.md` §1/§3 组件令牌。
  - 来源：用户反馈“词库包没有按钮，系统点击手动更新也没反应”，并指出首页词库模块观感不适配整体设计；现场确认 `needsUpdate` 仅显示徽标，页面未接 `downloadPack(deferApply)` / `applyPendingUpdate` / `discardPendingUpdate`。
  - 交付：
    - [x] `PacksPage` 已安装有新版本包增加“更新 → 立即更新 / 稍后”操作，并展示可见提示。
    - [x] `PackPage` 详情页增加“有新版本 / 下载更新 / 立即更新 / 稍后”状态与操作，保留切换前快照说明。
    - [x] 首页“词库”模块由三条普通列表改为主入口卡 + 词汇表/错题本两张彩色卡，复用已登记 `card--tile card--sky/card--violet` 等组件类。
    - [x] 新增 `pack-update-ui.test.ts` 与 `home-library-visual.test.ts` 回归测试；新增 `scripts/verify-t063-tests.mjs`、`scripts/verify-t063-browser.mjs` 验证脚本。
  - 证据：
    - `npm run check`：48 文件 / 180 项全过（layout + typecheck + test）。
    - `scripts/verify-t063-tests.mjs`：5 项汇总断言全通过。
    - 有头浏览器本地生产构建复测 `tests/results/t063-browser-verify.json`：6/6 通过，0 console error；首页词库主入口/彩色卡、商店“更新”、点击后“立即更新/稍后”、详情页更新入口均通过。
    - 复测说明：为稳定进入 `needsUpdate` UI 状态，浏览器脚本在隔离 profile 中把本地包版本模拟为旧版并整页刷新；未修改线上内容或用户数据。
  - 部署：2026-12-09 用户明确授权后按 `docs/spec/11` §4.4 部署到 Cloudflare Pages `ket2` / `main`；deployment `a08de16a`，生产 `https://ket2.pages.dev`。
  - 部署证据：发布快照 `tests/results/release-0.1.0-T063-T064-20261209-1049/`；本地/生产/预览首页均为 `assets/index-B-QOKCzf.js`；生产浏览器冒烟 19/19 通过、0 console error，含首页词库新卡片、商店“更新→立即更新/稍后”。
  - 未验证：真机视觉走查未做；拼写字母块错乱另立 T-064 修复。
  - 关联：D-083、D-089、T-014、T-021、T-062、T-064。

- [x] **T-064 拼写字母块错乱修复** — DONE 2026-12-09
  - 依据：`docs/spec/01-背词.md` §3.5（tiles 乱序字母块；重复字母每块独立；支持退格；看一眼只提示不改变评分）。
  - 来源：用户截图反馈“字母块完全拼不出、错乱”；现场定位在 `SpellPage.vue` 内联的自制乱序（`seed + i * 13` 取模）与索引绑定，服务层 `submitSpelling` 只做判定，不负责生成块。
  - 交付：
    - [x] 新增 `src/core/spelling-tiles.ts` 纯函数：目标词每个字符独立成块（含重复字母），干扰块只追加不替换，使用确定性 Fisher-Yates（mulberry32 种子）打乱；`canSpellWord` 用 multiset 计数校验可拼性。未新增第三方依赖（项目规则要求新依赖先走 D-xxx，10 行标准算法不值得引入依赖）。
    - [x] `SpellPage.vue` 改用 `buildSpellingTiles`，移除旧内联乱序逻辑。
    - [x] tile 模式提交条件收紧为“填满答案长度”，避免未拼完就提交；键盘模式保持原语义。
    - [x] 新增 `src/core/spelling-tiles.test.ts`（6 项）与 `src/ui/pages/spelling-tile-wiring.test.ts`（4 项）。
  - 证据：
    - `npx vitest run src/core/spelling-tiles.test.ts src/ui/pages/spelling-tile-wiring.test.ts`：2 文件 / 10 项全过。
    - `npm run check`：50 文件 / 190 项全过（layout + typecheck + test）。
    - 有头 Chrome 本地生产构建复测 `tests/results/t064-browser-verify.json`：9/9 通过、0 console error；目标词 `project`，字母块 `[l,r,p,c,i,t,e,j,o]`，逐字符点击后槽位拼接为 `project`，提交后推进到下一词。
  - 部署：随 T-063 同批部署到 Cloudflare Pages `ket2` / `main`；deployment `a08de16a`，生产 `https://ket2.pages.dev`，生产指纹 `assets/index-B-QOKCzf.js`。
  - 部署证据：生产域名有头 Chrome 冒烟 19/19 通过、0 console error（`tests/results/release-0.1.0-T063-T064-20261209-1049/prod-smoke.json`）；拼写关目标词 `project`，字母块 `[l,r,p,c,i,t,e,j,o]`，逐字符点击后槽位拼接为 `project`，提交后推进到下一词。
  - 未验证：真机触控走查未做；真实讯飞朗读不属于本任务。
  - 关联：`docs/spec/01` §3.5、T-005、T-063。

- [x] **T-065 UI 打磨第一批：状态块、返回连续性、意图驱动与危险操作 Sheet** — DONE 2026-12-09
  - 依据：D-097；`docs/spec/12` §4.6/§4.16/§4.17/§4.18；`docs/spec/14` §3.9/§3.10/§6；`docs/spec/15` §1.4。
  - 来源：用户要求按九条 UI 标准优化；评估后拆两批，**只做第一批**（边缘态、返回连续性、上下文感知、意图驱动、自解释、卸载 Sheet）。第二批（学习四关键盘、全局 Toast 撤销、乐观更新回滚、渐进式披露改版）经用户确认不做。
  - 交付：
    - [x] 全局底座：`App.vue` 接 `.offline-bar`（`navigator.onLine` + `online`/`offline`，断网显示「现在离线，已下载的内容可以继续学。」）；`components.css` 增 `.offline-bar.is-on`，**未使用全局 `data-state`**。
    - [x] `useBackNav`：`resolveBackTarget` 纯函数 + `history.state.back` 判定；有应用内历史走 `router.back()`，否则回落声明目标。四个页面去掉写死的 `back()`。
    - [x] 滚动连续性：`installScrollRestoration` 在 `beforeEach` 存 `.content` 的 `scrollTop`、`afterEach` + `nextTick` 恢复；白名单 10 个页面，**学习四关与 result/reward 排除**；恢复用 3s 时间预算逐帧重试（列表页要 2–3s 才撑开内容）。
    - [x] `useSheet` + `SheetShell.vue`：Esc 关闭（捕获阶段阻止冒泡）、焦点移入面板并在关闭后归位、`role="dialog"` + `aria-modal`、点遮罩关闭。
    - [x] 状态块统一：11 个页面加载态改为 `.skeleton` + 一句说明 + `role="status"`/`aria-live`/`aria-busy`；四关空态按契约 §1.4 区分 new/review/drill，均给插画 + 解释 + 下一步。
    - [x] 意图驱动：`wordsCta` 使主 CTA 在「额度用完且有到期词」时切「去复习」；到期数复用只读 `buildReviewSessionPlan`（未新增服务层接口，失败回落「稍后可见」）。`resultNextHint` 保证提示与真实渲染的按钮一致（未结算不提示「看收获」）。
    - [x] 自解释：跳过按钮 `aria-describedby` 关联后果说明；薄弱度、额度、多 Part 补人话解释；新增 `.sr-only` 并登记进 spec 14 §6。
    - [x] 筛选口径：`PacksPage` 搜索/tab/排序保持页面内 ref（每次进入恢复默认，spec 12 §4.3）；`VocabPage` 用 `vocabFilters` 单例保持筛选，与滚动位置一致。
    - [x] 卸载改 `SheetShell` 确认，写明「只删词库文件、学习记录保留、可重新安装恢复」；导入「完整替换」确认与跳过无确认**保持不变**。
  - 证据：
    - `npm run check`：**58 文件 / 233 项全过**（layout + typecheck + test；基线 50/190，新增 8 文件 43 项）。
    - 新增测试：`useBackNav`(8)、`useSheet`(2)、`sessionEmpty`(9)、`wordsCta`(6)、`resultNextHint`(4)、`vocabFilters`(3)、`filter-reset-policy`(4)、`confirm-policy`(6)，并扩充 `pack-update-ui`(+1)。
    - `NODE_OPTIONS= npm run build` 通过；PWA precache 48 entries / 950.36 KiB。
    - 三档浏览器实测 **15/15 通过**（有头 Chrome，412×915 / 768×1024 / 1024×768）：9 个路由三档均无横向溢出、离线条断网出现/恢复消失、卸载 Sheet 打开并含 dialog 语义、Esc 关闭且焦点回到触发按钮、从「我的」进商店返回回到「我的」、商店返回恢复滚动位置 523→523、全程 0 console error。
  - 说明：滚动恢复两次失败经排查为测试手法问题——Playwright `locator.click()` 会先 `scrollIntoView` 把页面滚回顶部；改用原生 `element.click()` 后精确恢复。非产品缺陷，已写入测试脚本注释。
  - 部署：2026-12-09 部署到 Cloudflare Pages `ket2` / `main`；deployment `a65f4d04`，生产 `https://ket2.pages.dev`，生产指纹 `assets/index-DBaslrYs.js`（与本地 dist 一致）。
  - 部署证据：发布快照 `tests/results/release-0.1.0-T065-20261209/`（`release.json` + `prod-smoke.json` + 三档截图）。
  - 生产冒烟 **22/22 通过**、0 console error、0 page error：首页渲染、3 tab、9 条关键路由、识别关作答、首启下载词池、三档无溢出、静态资源 MIME、PWA manifest+SW，以及本次全部新功能（离线条三态、卸载 Sheet + Esc、返回连续性、滚动恢复）。
  - 冒烟排查：首次 1 项失败为断网测试窗口内浏览器取消在途 `logo@2x.webp` 请求（ERR_ABORTED）；直连该资源实测 200 / image/webp / 111,990 bytes，属测试窗口预期，已在判定中排除并记录于 `release.json`。
  - 未验证：真机触控与视觉走查未做；第二批四项按用户决定不做；老用户旧 SW 切换时点未验证。
  - 关联：D-081、D-085、D-086、D-087、D-096、D-097、T-063、T-064。

---

## 4. 待办与阻塞任务

- [x] **T-016 UI 对接 C：导入备份 + 背词设置** — DONE 2026-12-08
  - 依赖：T-014/T-015/T-007/T-022/T-012、T-042（均已满足）。
  - 依据：PRODUCT §3.5/§3.6；D-089；`05-词汇与错题.md`；`09-统计与奖励.md`；`docs/spec/14` §4.2。
  - 交付：
    - [x] 结果页、奖励页、词汇表、错题本、统计最小、我的/设置（每日新词/复习上限/存储/版本/入口）。
    - [x] 导出备份（`MePage` → `exportBackup` + 文本下载）。
    - [x] `MePage` 导入备份：选文件 → `parseBackupJson` 校验 → 显示数量 → 合并/完整替换二次确认 → `importBackup` → 结果与快照提示 → 刷新设置/当前词库/字号。
    - [x] 背词设置页（`/words/settings`）：全局/当前词库作用域、关卡预设与开关、顺序上下移动、拼写方式、自动发音、字号（标准/大）、每日额度、复习上限、宠物开关、词库/词汇/错题入口。
    - [x] `applyPackGatePreset` 服务（L2 预设）+ 契约 §9.1 同步。
  - 证据：`npm run check` **46 文件 / 171 项全过**（新增 settings L2 预设用例）；`NODE_OPTIONS= npm run build` 通过；浏览器实测（412/768/1024）设置页三档无溢出、大字体 `body.font-lg` 生效、「只识别」预设关闭三关；导入 bad.json 报「文件不是有效的 JSON」、最小合法备份合并成功并显示 `preImport` 快照；console 0 error。
  - 未验证：真实“导出→清空→导入”全字段 UI 端到端（服务层已有 `backup.test` 覆盖）；真机。

- [x] **T-017 离线/存储/三档整合** — DONE 2026-12-08
  - 依赖：T-015～T-016、T-021、T-025（均已满足）。
  - 依据：PRODUCT §3.6；`10-UI与验收.md` §4；D-083（PWA 壳）；spec 14 §6/§8.2。
  - 交付：
    - [x] PWA 更新提示 UI：`App.vue` 接 `onAppUpdateReady`，学习中（quiz/card/read/spell）不显示，「稍后/立即更新」可控。
    - [x] 存储卡片：占用/可用、自检、申请持久化（`MePage`）。
    - [x] 字号大模式：设置页切换 + `body.font-lg` 全局应用（`useFontSize`）。
    - [x] 降动效：`components.css` / `styles.css` 已有 `prefers-reduced-motion`。
    - [x] 三档布局：18 路由 × 412/768/1024 全量巡检，0 溢出 / 0 console error / 0 空白页。
    - [x] Workbox 预缓存范围按 D-083 收窄到应用壳（3352 条 / 28MB → 142 条 / 3.8MB），`content/**` 不再进 Workbox。
  - 证据（真实 Chrome 156 headless，全新 profile，2026-12-08）：
    - SW 注册 → `activated`；`workbox-precache-v2` 预缓存命中。
    - 停掉静态服务器后 reload：`controller=true`，商店 / 背词（82 词 · 2 Part）/ Part 列表 / 学习说明 / 识别关首题全部可用。
    - 更新链路：构建新版本 → 首页出现「有新版本可用」+「稍后 / 立即更新」→ 点击后 waiting 清空、新版本内容生效。
    - 三档巡检 54 组合：`overflow=[]`、`consoleErrors=[]`、`empty=[]`。
  - 说明：Agent 内置浏览器 profile 的 Cache Storage 异常（空 cache 写合成 Response 也报 `Entry already exists`），故改用全新 profile 的系统 Chrome 取证；非产品缺陷。
  - 未验证（转 T-018 / PRODUCT §8）：PWA 安装提示、真机三档、真机离线。

- [x] **T-108 备份导入记录级校验（D-099）** — DONE 2026-12-09
  - 依据：D-099；`src/services/backup.ts` `assertBackupDocument`。
  - 交付：
    - [x] 校验 cards/reviews/events/settings/wordDay/partProgress 的主键与关键字段类型。
    - [x] 补合法样本回归、损坏样本拒绝、失败不写 `preImport` 的测试。
  - 验收：损坏记录在写快照/事务前被拒绝；旧版合法备份可导入；`npm run check` 通过。
  - 证据：`npx vitest run src/services/backup.test.ts` → 7/7 通过；`npm run typecheck` 通过；完整 `npm run check` 58 文件 / 235 项（2026-12-09）。

- [x] **T-109 pack-files 慢测试稳定性** — DONE 2026-12-09
  - 依据：2026-12-09 `npm run check` 偶发 15s 超时；单独 5.7s、完整复跑 6.7s。
  - 交付：`pack-files.test.ts` 单独设置 `{ timeout: 30_000 }`，不改全局门禁、不 skip、不删测试。
  - 验收：连续完整 `npm run check` 通过；该测试不再因并行负载偶发超时。
  - 证据：单跑 4.8s；完整 `npm run check` 58 文件 / 235 项，pack-files 7.9s（2026-12-09）。

- [x] **T-110 T-101～T-105 增加 D-098 开工前置** — DONE 2026-12-09
  - 依据：D-098；2026-12-09 开源复用盘点。
  - 交付：T-101～T-105 均增加“开工前置：按 D-098 完成五项调研（候选/对比/推荐级别/复用边界/自研理由），附真实链接与可核对维护状态；无法联网核实标「未核实」”。
  - 验收：T-101～T-105 均有该前置；未改变任务范围与优先级。
  - 证据：`TASKS.md` §5 五个后置任务均已含该条；`npm run check:layout` 通过（2026-12-09）。

---

## 4.1 当前专项（2026-12-09）

- [x] **T-111 前端差距修复第一批（P0 + 视觉硬伤）** — DONE 2026-12-09
  - 依据：`delivery/frontend-audit-20261209/前端差距审计报告.md`、`前端修复路线图.md`；用户 2026-12-09 要求“查清楚和修复”。
  - 交付物：
    - [x] FE-003 每日新词额度落账（`answer.ts` 派生 `wordDayKey` + 单测）
    - [x] FE-002 结果页首答口径（`AttemptFact.firstCorrect` + 单测）
    - [x] FE-001 词卡手机端主词/音标裁切（`learn-col` 顶部对齐 + 三档回归）
    - [x] FE-011 5 张 hero 插画接线（words/store/stats/settings/reward）
    - [x] FE-021 主 CTA 52px / chip 与图标 ≥44px（含发音按钮）
    - [x] FE-014 识别关保存失败可见错误 + 重试（含 answered 成功后标记）
    - [x] FE-015 续练询问“继续/重开”（WordsPage Sheet）
    - [x] FE-010 未安装内容包详情 + 安装进度（下载取消未做，转第二批）
  - 验收：`npm run check` 58 文件 / 237 项全过；`NODE_OPTIONS= npm run build` 通过；Playwright 17 路由×3 档 0 溢出/0 console error/0 破图/0 HTTP≥400；结果先错后对显示 0% + 薄弱词；额度 15→14、耗尽后 CTA 切“去复习”；词卡主词三档可见；5 页 hero 加载；未安装包可安装。
  - 证据：`delivery/frontend-audit-20261209/修复记录-第一批.md`；`screenshots/after-phase1/`（三档 + 关键交互态）；`git diff --stat` 14 文件 +378/−41。
  - 未做（第二批）：商店 stage/category/intro 数据契约、下载取消/更新状态、词汇表/错题本详情、CSS 3,530 行/39 修复块收敛、组件抽取。

- [x] **T-112 词库商店元数据契约与第二批页面补全** — DONE 2026-12-09
  - 依据：D-100；`docs/spec/12` §4.3/§4.13/§4.14；审计 FE-012/FE-013/FE-022/FE-023/FE-024。
  - 交付物：
    - [x] `content/source/pack-taxonomy.json`：83 包 stage/category/intro，简介优先取 V1 `desc`
    - [x] catalog schemaVersion 2 + 构建期白名单校验 + `missingMeta` 报告（83/83，0 缺失）
    - [x] `CatalogPack`/`AvailablePack` 可选元信息 + catalog-source 测试
    - [x] 商店阶段（9）/分类（5）筛选、简介、阶段 chip、当前包整体进度、空筛选清空
    - [x] 内容包详情（已装/未装）显示阶段/分类/简介；chip 行可换行
    - [x] 词汇表详情补义项/例句/搭配/场景/来源/FSRS/最近/下次复习；聚合层透出教学字段
    - [x] 错题本详情 Sheet（当前释义/来源/错误次数/最近/状态/重刷）+ 跳过来源标签
    - [x] 四关加载骨架、朗读星级改 Phosphor 图标
  - 验收：`npm run check` 58 文件 / 238 项全过；`NODE_OPTIONS= npm run build` 通过；17 路由×3 档 0 溢出/0 破图/0 console；阶段筛选“剑桥”=7 包；详情显示“剑桥 · 考试备考”与简介；词汇详情含 FSRS；错题 Sheet 可开。
  - 证据：`delivery/frontend-audit-20261209/修复记录-第二批.md`；`screenshots/after-phase2/`；`public/content/pack-catalog.json` 83/83。
  - 未做（第三批）：更新状态页、CSS 3,530 行/39 修复块全量分层、组件抽取、错题历史 events 展示。

- [x] **T-113 第三批：下载取消、四关状态与共享模块收敛** — DONE 2026-12-09
  - 依据：审计 FE-014/FE-024/FE-027/FE-028；路线图第三阶段。
  - 交付物：
    - [x] `downloadPack` 支持 `AbortSignal`；取消不写库、不产生半装；新增 Abort 单测
    - [x] 内容包详情安装/取消按钮与进度；取消显示“没有写入任何内容”
    - [x] 四关加载态改骨架（`role=status` + `aria-busy`）
    - [x] 朗读评分星级改 Phosphor 图标
    - [x] `partTheme`、额度/复习选项抽成共享模块；删除重复 `.content--home .mod-main__cta` 覆盖
    - [x] 错题“跳过加入”标签，避免“错 0 次”误读
    - [x] 词汇表 A-Z 横向字母筛选 + 行内 44px 收藏星标（role=button 可键盘操作）
  - 验收：`npm run check` 59 文件 / 240 项全过；`NODE_OPTIONS= npm run build` 通过；17 路由×3 档 0 溢出/0 破图/0 console。
  - 证据：`delivery/frontend-audit-20261209/修复记录-第二批.md`；`screenshots/after-phase2/`（含 `phone-vocab-alpha-b.png`、`phone-vocab-inline-fav.png`）。
  - 未做：CSS 全量分层/去重、PageScaffold/Hero 组件抽取、错题 events 历史。

- [x] **T-114 真机反馈修复：V2 商店分组、下载复用与四关体验** — DONE 2026-12-09
  - 依据：用户真机反馈；D-101/D-102；spec 12 §4.3/§4.7–4.10。
  - 交付物：
    - [x] 商店按 V2 五大类分组（剑桥/教材/国内考试/出国考试/启蒙），组内折叠、默认 4 张；catalog schema 3（83/83 group/sub）
    - [x] 下载复用同 SHA 词池（不再重复 3.5MB/24k 写入）；串行队列，多包排队状态
    - [x] 内容包 hero + 文字“返回”/底部“返回词库商店”
    - [x] 识别关 1 词小队列也保证 4 选项；醒目“听发音”；右上“识别关”
    - [x] 词卡图片 contain 完整展示；主释义/单例句/搭配/场景紧凑，更多义项折叠
    - [x] 拼写只保留目标词字母（不再加干扰字母）；答对轻“叮”声后下一词
  - 验收：`npm run check` 59 文件 / 241 项全过；构建通过；本地/生产冒烟均 **29/29**；生产无 console/HTTP 错误。
  - 证据：`tests/results/release-0.1.3-20261209-1801/`（release/smoke/summary/三档截图）；生产 `https://ket2.pages.dev` 指纹 `assets/index-Bppy1sZo.js`。
  - 未做：真机 iPhone/iPad/Android、真实讯飞录音（用户执行）。

- [x] **T-115 统计页仪表盘与四模块预留** — DONE 2026-12-09
  - 依据：BLUEPRINT §8.1；`docs/spec/09` §1/§2/§5；D-105。
  - 交付物：
    - [x] `services/stats.ts`：`getStatsDashboard`、`StatsRange`、`STATS_MODULES`、`MODULE_ADAPTERS`；保留 `getMinimalStats`。
    - [x] `StatsPage.vue`：四模块 Tab、今日/近 7 天/近 30 天/全部、今日条与 KPI 分离、7/30 趋势、30 日活跃、掌握度、关注项 Sheet。
    - [x] `components.css`：纯 CSS 趋势/热力/掌握度/锁定占位；无图表依赖。
    - [x] 测试：`stats.test.ts` 8 项、`stats-page.test.ts` 8 项；覆盖当前词库、范围、掌握度、薄弱/易忘/错题/拼写、四模块占位、导航审计。
  - 验收：`npm run check` 60 文件 / 254 项全过；`NODE_OPTIONS= npm run build` 通过。
  - 证据：2026-12-09 实测 `npm run check` 60/254；`vite build` 成功（StatsPage 20.39 kB / gzip 7.59 kB）；浏览器 412/768/1024 三档 0 横向溢出，空态与四模块 Tab 正常；已部署 deployment `1daf0dcc-d248-4ea9-b69c-11c5af35c5b5`，生产冒烟 20/20（`tests/results/release-stats-20261209-1835/`）。

- [x] **T-116 更新提示、首页入口与本地列表体验** — DONE 2026-12-09
  - 依据：用户真机反馈；D-106；spec 14 §3.9、spec 12 §4.13。
  - 交付物：
    - [x] 检查更新最多 2.5s 返回；超时显示后台检查；发现新版本自动应用，不再要求点“立即更新”
    - [x] `UpdateNotice` 统一浮层（Teleport body，薄荷白卡、无按钮）；更新记录 Sheet 最新一条展开、历史折叠
    - [x] 首页词汇表/错题本改用 `QuickLinkCard`，删除硬编码 `.card--tile`
    - [x] 词汇表 `getMany` 同事务批量读 entries + 首批 120 条 + 显示更多；243 词实测 446ms
    - [x] 错题本摘要 + 单列行卡；我的页移除词库商店/词汇表/错题本重复入口
    - [x] “申请持久化”结果回到存储卡；已持久化时按钮禁用
    - [x] 拼写 `spellTarget` 去空格/标点（V1 口径）；四关统一传 drill eids；修复专项词被旧队列覆盖
  - 验收：`npm run check` **62 文件 / 261 项全过**；构建通过；生产冒烟 **29/29**；0 console / 0 HTTP≥400 / 0 请求失败。
  - 证据：`tests/results/release-0.1.4-20261209-1847/`；生产 `https://ket2.pages.dev` 指纹 `assets/index-Ca5YSlaC.js`。
  - 未做：真机 iPhone/iPad/Android、真实讯飞录音（用户执行）。

- [x] **T-117 UI/UX 诊断与 P0 可用性修复 + 五档必测门禁** — DONE 2026-12-09
  - 依据：用户 2026-12-09 要求 UI/UX 诊断与前端统一；spec 14 §8.2 第 11 条、spec 10 §3。
  - 交付物：
    - [x] 有头浏览器按真实流程逐页诊断截图：`delivery/ui-ux-audit-20261209/`（报告 + 诊断图 + 修复后图）
    - [x] P0-1 词汇表字母索引条塌陷：去掉与 `.row--scroll` 叠加，补 `min-height/overscroll/mask`
    - [x] P0-2 错题本首块被吸顶栏裁切：`.content--vcenter` 改首末子元素 `margin-block: auto`
    - [x] P0-3 首页词汇表副标题截断：`.quick-card__copy span` 改两行 line-clamp
    - [x] P0-4 音标豆腐块：新增 `--font-ipa` 令牌并在 `.stem__ph` 使用；`font-weight: 500` 归位 `--fw-semibold`
    - [x] 新增 `scripts/check-pages.mjs` + `npm run check:pages`：五档 × 15 页逐页截图与量测，任一不达标退出码 1
    - [x] spec 10 §3 / spec 14 §8.2 第 11 条：三档升级为五档必测（375/412/768/1024/1280），写明溢出判定与观测项
  - 验收：`npm run check:pages` 75 组合 / 每档失败 0；`npm run check` 62 文件 / 261 项全过。
  - 证据：`tests/results/pages-2026-12-09.json`、`tests/results/screenshots/pages-2026-12-09/`；报告 §6–§8。
  - 未做（待后续批次）：按钮唯一实现（UButton vs `.btn`）、平板竖屏内容宽度、横屏布局与学习页隐藏全局侧栏、px 硬编码清零。
  - 开源调研：`scrolltide/ai-studio-skill` 为 Claude 提示词包，MIT 部分可借鉴（reveal 模式、滚动数学、检查器思路）；`library/*.md` 为 All rights reserved，未引入。

- [x] **T-118 动效令牌收口 + 入场动效（吸收开源 MIT 实现）** — DONE 2026-12-09
  - 依据：spec 14 §2.7 / §2.7.1 / §8.1 / §8.4；用户要求「能用开源就用，不自己造轮子」。
  - 交付物：
    - [x] 规范先行：§2.7 补 `--dur-enter` / `--ease-spring` / `--ease-in-out` 与「时长三档·曲线三条」规则；新增 §2.7.1 入场动效；新增 §8.4 渲染验收以真实画面为准
    - [x] `components.css` 6 处裸写过渡全部归位令牌（`.btn`/`.progress__fill`/`.opt`/`.toast`/`.switch::before`/`.switch::after`）
    - [x] 新增 `src/ui/composables/useReveals.ts`（实现思路取自 scrolltide/ai-studio-skill `patterns/reveals.md`，MIT）
    - [x] `[data-reveal]` 规则：仅在 `html.js` 时隐藏；reduced-motion 给终态；`index.html` 头部内联加 `js` 类
    - [x] **2s 兜底**：观察器存在但不回调时首屏元素无条件显示，杜绝白屏
    - [x] 启用范围限定浏览型页面；学习四关不使用入场位移
  - 验收：`npm run check` **63 文件 / 266 项全过**；`npm run check:pages` **75 组合失败 0**；浏览器三态实测（正常 0.6s / reduced 1e-05s / 观察器不回调 2s 后可见）。
  - 证据：`src/ui/composables/useReveals.test.ts`（5 项）；报告 §9。
  - 未做：其余浏览型页面（商店/统计/我的/词汇/错题）尚未逐一加 `data-reveal` 标记，留待后续按页面逐个打磨。

- [x] **T-119 入场标记补齐、按钮口径、横屏 rail 与 px 收敛 + 部署** — DONE 2026-12-09
  - 依据：spec 14 §2.4/§2.6/§2.8/§3.1/§8.2/§8.4；spec 11 §4.4/§4.6/§4.7；D-085。
  - 交付物：
    - [x] 商店/统计/我的/词汇/错题 5 页加入场标记（含空态分支），六页三档实测 targets 全显示
    - [x] 按钮口径：实测 `.btn--primary` 与 UButton primary 完全一致（#0D3B2E / 14px / 52px / 17px-700 / 无描边），不改实现，规范 §3.1 写明同源、禁第三种
    - [x] 横屏：按 §6「rail 常驻所有页面」保留全局 rail（原计划“隐藏”与文档冲突，按文档执行），宽度 76→88px 并新增 `--rail-w` 令牌
    - [x] px 收敛：圆角裸值清零；图注 8–11px 归一为新增 `--fs-caption`（两档）；文本字号走 `--fs-*`；4 倍数间距全走 `--space-*`；图标 `font-size` 按 §2.8 例外保留
    - [x] 规范补 §8.4「渲染验收以真实画面为准」
  - 验收：`npm run check` **63 文件 / 266 项全过**；`npm run check:pages` **75 组合失败 0**；五档 25 组合无溢出、导航不截断。
  - 部署：Cloudflare Pages `ket2`，deployment **`b0b62a83`**（https://ket2.pages.dev，指纹 `assets/index-BzQb_oen.js`）；生产五档冒烟 **PASS**；回滚目标 `b89691b8`。
  - 证据：`tests/results/release-0.1.4-ui-20261209-2115/release.json`；`tests/results/pages-2026-12-09.json`。
  - 未做：真机 iPhone/iPad/Android、讯飞真实录音、奖励页完整走查；改动未提交 Git（用户未要求提交）。

- [x] **T-120 修复“检查更新没发现新版”并发布 0.1.5** — DONE 2026-12-09
  - 依据：用户 2026-12-09 反馈；D-108（新增）；spec 14 §3.9；spec 11 §4.7。
  - 根因（实测定位，三项叠加）：
    - `package.json` 版本未随发布递增，用户可见版本仍是 0.1.4
    - `vite-plugin-pwa` 的 `updateServiceWorker()` 只发 SKIP_WAITING、**不刷新页面**
    - `workbox.skipWaiting/clientsClaim=false` 使新 SW 长期 waiting；`navigateFallback:'/'` 让导航始终返回旧壳
  - 交付物：
    - [x] 版本 0.1.4 → 0.1.5；`changelog.ts` 追加用户可见条目（标题「细节更稳，界面更整齐」）
    - [x] `applyAppUpdate()`：等新 SW 装好 → 发 SKIP_WAITING → 等 controllerchange → `location.reload()`
    - [x] `vite.config.ts`：`skipWaiting: true` + `clientsClaim: true`，新 SW 装好即接管（D-108）
    - [x] `DECISIONS.md` 新增 D-108；spec 14 §3.9 补两条更新口径
  - 验收：修复前同一 profile 点检查更新停在 0.1.4；修复后**第一次打开即 0.1.5**（SW active、controlled=true）。
  - 门禁：`npm run check` **63 文件 / 266 项全过**；`npm run check:pages` **75 组合失败 0**。
  - 部署：deployment **`21c1f3b2`**（https://ket2.pages.dev，指纹 `assets/index-B2b25LDi.js`，sw.js 含 `self.skipWaiting()` + `clientsClaim()`）。
  - 证据：`tests/results/release-0.1.5-20261209-2158/release.json`。
  - 未做：真机 iOS/Android 主屏 PWA 的更新行为（模拟器无法完全代表 Safari 的 SW 生命周期）。

- [x] **T-121 UI 还原与交互修复（D-109～D-112）** — DONE 2026-12-09
  - 依据：D-109 安装≠使用、D-110 导航与底栏、D-111 详情页结构、D-112 分批写入；`docs/spec/12` §4.1/§4.7/§4.8/§4.13；`docs/spec/14` §2.9/§3.11/§4.2；`docs/spec/15` §6.4。
  - 交付物：
    - [x] 识别关仅 listening 变体自动播放（`QuizPage`；en2zh 实测无 mp3，listening 实测 media 206 + fetch 200）
    - [x] 安装不写 `currentPackId`（空时例外）；商店「使用」切换并回首页（`install.ts`/`PacksPage`/`PackPage` + 单测）
    - [x] 子页面底栏：packs/pack/parts/vocab/wrongbook/wordSettings；底栏 56px + 安全区
    - [x] 首页 CTA 进 `words`，不直达 Part
    - [x] hero 移除全部整图 cover，改渐变底 + 148px 3D 插画
    - [x] 首页词汇表/错题本恢复 64px 3D 图；商店包卡恢复 64px 封面
    - [x] 词汇表详情改 Sheet 四组；列表补音标；`appointment` 不拆词
    - [x] 词卡缺图静默衬底；搭配/场景改可换行文本（修横向溢出）
    - [x] 横屏/768 半截化；关卡 chip 三态（锁/实心/描边+「关」）；统计「近 30 天」不换行；错题本空态补「去背单词」
    - [x] 24k entries 分批泵入（2000/批）+ entries 阶段进度；备份导入分批 `Promise.all`
  - 验收：`npm run check` **63 文件 / 267 项全过**；`npm run check:pages` **75 组合失败 0**；三端（375/768/1024）逐页实测无溢出、无裁切、chip 不重叠。
  - 证据：`tests/results/pages-2026-12-09.json`、`tests/results/screenshots/pages-2026-12-09/`；`install.test.ts` 新增 D-109 回归；install 真实池安装 1857ms → 1154ms。
  - 未做：统计 KPI 的 3D 替换（缺 52px 级 3D 素材，按 §2.9 不缩大图凑数）；横屏内容量少于视口时仍有空白（信息架构决定）；真机 iPhone/iPad/Android 待用户执行。

- [x] **T-122 学习体验回归 V2（D-113）** — DONE 2026-12-09
  - 依据：D-113；V2 `showLibPanel` 与 `platform/recorder` VAD；`docs/spec/12` §4.8/§4.9/§4.10。
  - 交付物：
    - [x] 背单词页“切换”弹窗选已装词库（V2 showLibPanel 迁移），底部保留词库商店
    - [x] 拼写拼对后自动判定并进入下一词，不再要求点“提交”
    - [x] 朗读接 VAD 自动停止回调：静音 900ms 自动评分
    - [x] 词卡“孩子说”气泡、移除英文释义、词图收紧 140px
    - [x] 首页主卡补“今日新词 x/y、复习 N 个到期”，横屏内容垂直居中
  - 验收：浏览器实测拼写点完最后一个字母自动跳到下一词；词卡“孩子说”可见；首页显示今日新词 0/15 与复习已清空；`npm run typecheck` 通过。
  - 证据：`npm run check` **63 文件 / 267 项全过**；`NODE_OPTIONS= npm run build` 通过；生产部署 **`309c6bb5`**，`ket2.pages.dev` 指纹 `assets/index-yK4WRFQd.js`；生产实测词库弹窗（已装列表 + 当前 ✓ + 商店入口）与词卡“孩子说”均生效；拼写自动跳本地实测通过。

- [x] **T-123 拼写字母块完整性修复（D-114）** — DONE 2026-12-09
  - 依据：D-114；`docs/spec/01` §3.5。
  - 交付物：
    - [x] `spellTarget` 先 NFD 去重音再保留 `[a-z'-]`：café→cafe、naïve→naive，字母块不再缺字母
    - [x] 词组/含点/括号/超长词默认键盘输入（可手动切回字母块）
    - [x] 10 个真实词 + 重音词 + 连字符/撇号词的字母块完整性测试
  - 验收：`npx vitest run src/core/spelling-tiles.test.ts` **11 项全过**；UI 实测 `advice`、`at the front`、`information` 均可按顺序拼出并自动判定。
  - 证据：本地浏览器实测 3 个词自动跳转；测试文件 `src/core/spelling-tiles.test.ts`。

- [x] **T-124 拼写退格改为点输入槽字母（D-115）** — DONE 2026-12-09
  - 依据：D-115；用户要求“退格根本不需要，点字母就可以退格”。
  - 交付物：
    - [x] 已填输入槽改为按钮，点第 N 个字母删除它及之后所有字母
    - [x] 字母块模式同步释放对应 tiles
    - [x] 移除页面“退格”按钮；键盘模式用系统 Backspace
  - 验收：本地实测点 d/i/f 后，点第 2 个字母 i，输入槽只剩 d，tiles 的 i/f 恢复可用；`npm run typecheck` 通过。
  - 证据：本地浏览器实测；`SpellPage.vue`、`components.css`。

- [x] **T-125 Service Worker 注册与检查更新修复（D-116）** — DONE 2026-12-10
  - 依据：D-116；用户反馈“检查更新只提示正在更新，实际没更新”。
  - 根因：生产实测 `getRegistration()` 为空、SW 安装后变 `redundant`；`virtual:pwa-register` 的自动注册没有可靠执行。
  - 交付物：
    - [x] 注册改为 `vite-plugin-pwa` 官方注入 `/registerSW.js`（`injectRegister: 'script'`），应用只等 `navigator.serviceWorker.ready`
    - [x] `checkForUpdate` 识别 `waiting` / `installing` / `active !== controller`；SW 不可用时兜底对比线上 HTML 入口 JS hash
    - [x] `applyAppUpdate` 等 installing 完成后 reload；无 SW 时直接 reload
  - 验收：生产 0.1.10 点“检查更新”显示“已是最新版本 当前 v0.1.10”；把入口临时改成旧 hash 后点检查更新触发刷新。
  - 证据：生产 `https://ket2.pages.dev`，`/registerSW.js` 200；本地自动化环境 SW 仍 `redundant`，但兜底路径可用。

- [x] **T-126 UI 对齐 v3：样式收口与核心页面（D-117）** — DONE 2026-12-10
  - 依据：D-117；`delivery/ui-ux-audit-20261209/前端重构方案-v2.md`；spec 14 §8.2。
  - 范围：只改界面/UI；不改 `src/services/**`、`src/core/**`、`src/platform/**`、路由、FSRS、内容协议；功能点不删。
  - 交付物：
    - [x] 令牌：`--tabbar-h: 64px`、`--content-max: 760px`、`--content-max-wide: 980px`、`--sticky-gap: 16px`、`--fs-tab: 12px`；删除 `--fs-caption`
    - [x] 样式层：新增 `base.css` / `patterns.css`，删除 `src/ui/styles/` 后置补丁；`styles.css` 固定 import 顺序
    - [x] 按钮唯一化：`LearnShell.vue` 4 处、`QuizPage.vue` 2 处 `UButton` → `.btn`
    - [x] 首页词库区改回原型三行 `.list--compact`；移除 `QuickLinkCard` / `quick-grid`
    - [x] 学习页横屏 rail：保留导航、离开确认、当前项不跳转、视觉降权
    - [x] 内容包详情 `hero--pack` → `lightbar`；删除死样式
    - [x] 商店卡移除 `intro`，简介只保留详情页
    - [x] spec 14：按钮单轨、tabbar 64、rail 例外解释、styles 分层；spec 10/12 同步
  - 验收：`npm run check` 全绿；`npm run check:pages` 五档 17 页失败 0；`rg 'src/ui/styles/' src` 为 0；页面无 `UButton` 业务按钮；五档截图人工复核核心页。
  - 证据（2026-12-10）：
    - `npm run check`：**63 文件 / 270 项全过**；`NODE_OPTIONS= npm run build` 通过（CSS 297.85 kB / gzip 40.84 kB）。
    - `npm run check:pages`：**5 档 × 17 页 = 85 组合，失败 0**；`tests/results/pages-2026-12-10.json`，截图 `tests/results/screenshots/pages-2026-12-10/`。
    - 静态收口：`src/ui/styles/` 已删除；`rg '<UButton' src/ui` 为 0；`rg 'fs-caption|fs-display' src/ui` 为 0；`QuickLinkCard/quick-grid` 仅保留历史 changelog 文案。
    - 浏览器实测：412 首页三行词库；768/1024 内容列 760/980 居中；1024 学习页保留 rail 且 `rail--learning` 降权；点“统计”弹离开确认、点“背单词”不跳、确认后跳转；0 console error。
    - 视觉证据：`tests/results/screenshots/pages-2026-12-10/`（85 张）；`tests/results/ui-gap-20261210/screenshots/412/pack.png`（内容包详情浅色顶栏）、`412/vocab.png`（字母条与行卡）。
  - 说明：本任务完成样式收口与核心页面结构对齐；Packs/Stats/Me 等页面的信息层级精修仍按方案 W3，未纳入本任务。

- [x] **T-127 UI 逐页精修与门禁（D-117）** — DONE 2026-12-10
  - 依据：D-117；方案 W3–W5。
  - 范围：只改界面/UI 与检查脚本；不改服务层/路由/FSRS/内容协议。
  - 交付物：
    - [x] 学习四关加载/错误/空态统一进 `LearnShell`；Quiz/Card 音频按钮改 `.audio`
    - [x] Words 关卡开关移出主卡；Packs 卡片状态 chip 收敛为单状态
    - [x] 新增 `check:classes`（未定义类=0）；`check:pages` 加计算样式断言；大字体档检查
    - [x] 全量 `check` / `build` / 五档 17 页 + 大字体实测
  - 验收：上述门禁全绿；页面无自造类；大字体主操作不截断；0 console error。
  - 证据（2026-12-10）：
    - `npm run check`：**63 文件 / 270 项全过**；`NODE_OPTIONS= npm run build` 通过（CSS 297.85 kB / gzip 40.84 kB）。
    - `npm run check:pages`：**5 档 × 17 页 = 85 组合，失败 0**；`tests/results/pages-2026-12-10.json`。
    - `npm run check:font-lg`：**5 档 × 17 页 = 85 组合，失败 0**；`tests/results/font-lg-2026-12-10.json`。
    - `npm run check:classes`：**22 个 Vue 文件 / 278 个类名 / 未定义 0**。
    - 视觉证据：`tests/results/screenshots/pages-2026-12-10/`（85 张）与 `screenshots/font-lg-2026-12-10/`（85 张）；学习三关状态壳、`.audio` 听音按钮、Words 独立关卡卡、Packs 单状态 chip 已落地。

- [x] **T-128 词组拼写首次进入即切键盘（D-118）** — DONE 2026-12-10
  - 依据：D-118；spec 01 §3.5；用户反馈“a lot of 拼成 alotof”。
  - 根因：`isTrickyWord` 只在换词时应用，首次进入 `mode` 仍是 `tiles`。
  - 交付物：
    - [x] `load()` 末尾调用 `resetPerWord()`，首次进入也按 `isTrickyWord` 切键盘
    - [x] `a lot of` 实测：首次进入显示“拼写 · 键盘”，输入带空格 `a lot of` 判对
  - 验收：本地浏览器实测通过；`npm run typecheck` 通过。
  - 证据：本地 drill 实测（临时加入包内，测后恢复 82 词）；`SpellPage.vue`。

- [x] **T-129 UI 对齐 v3 收口：hero 整图全面落地、结构对齐、技术债清零与门禁固化（D-119～D-123）** — DONE 2026-12-10
  - 依据：D-119～D-123；spec 14 §2.8/§2.9/§3.11/§3.12；`design/visual-gaps.md`；`design/ui-exemptions.json`。
  - 范围：只改 UI 样式层、页面顶栏结构与门禁脚本；不改 `src/services/**`、`src/core/**`、`src/platform/**`、路由、FSRS、内容协议；功能点不删。
  - 交付物：
    - [x] **hero 整图六变体**：`.hero--words/--store/--stats/--settings/--reward` 与首页同口径改整图铺底（D-122 决策 1），渐变中点 48%→45%；`RewardPage.vue`「生产无此素材」过时注释已更正
    - [x] **背词设置顶栏**：`hero--settings` → `lightbar` + `.iconbtn--plain`（D-122 决策 2），并去掉会把首块压进顶栏的 `content--float`
    - [x] **锁定卡 grayscale**：按实现修订 spec 14 §3.12（`opacity: 0.5`，不加 grayscale；D-122 决策 3）
    - [x] **卡片变体**：word-settings 首卡 `card--tint` → 纯 `card`；删除覆盖 `.content--stats` 行间距的自造类 `.stats-page`
    - [x] **真实 bug 修复**：`tokens.css` 中 `--c-brand-900` 重复定义（`#08291f` 被 `#09271e` 覆盖）已删除重复项，统一为 spec 14 §2.2 登记值
    - [x] **图标尺寸令牌化**：新增 `--icon-xs/--icon-lg`，6 处裸 px 图标字号改为引用令牌（D-123）；spec 14 §2.8 补登记令牌表
    - [x] **技术债清零**：同文件顶层属性覆盖 78→8（剩余 8 处经核实属多选择器块/多行值的安全边界）；图标裸 px 字号 6→0；跨层覆盖 0
    - [x] **门禁固化**：`check:classes` / `check:css` 并入 `npm run check`；`check:pages` / `check:font-lg` / `check:ui` 聚合为 `npm run check:browser`
    - [x] **豁免机制**：`check-ui` 读 `design/ui-exemptions.json`，强制校验 page/probe/property/reason/decision 五项，缺一即退出；首页 hero 196px/24px 已登记
  - 验收：`npm run check` 全绿；`npm run check:browser` 三门禁全过；`NODE_OPTIONS= npm run build` 通过；`check:ui` 17 页 0 不符。
  - 证据（2026-12-10）：
    - `npm run check`：**63 文件 / 270 项全过**（含 `check:layout` 1975 paths、`check:classes` 22 文件/275 类名/未定义 0、`check:css` 声明块 689/裸 px 字号 0/`!important` 0/跨层覆盖 0）。
    - `npm run check:browser`：`check:pages` **5 档 × 17 页 = 85 组合失败 0**；`check:font-lg` **85 组合失败 0**；`check:ui` **17 页 244 项全部 OK**，2 项已登记豁免、25 项未参与比对、0 运行时错误（`tests/results/ui-2026-12-10/report.json`）。
    - `NODE_OPTIONS= npm run build` 通过；指纹 `assets/index-B0YcUQ4D.js`；`check:pwa` ok（53 entries / forbiddenHits 空）；`dist/` 无 `.env`。
    - 视觉证据：`tests/results/screenshots/pages-2026-12-10/`（85 张）、`screenshots/font-lg-2026-12-10/`（85 张）。
    - 文档：`design/visual-gaps.md`（待改 7 项→0、待拍板 1 项→0、豁免 2 项）、`tests/results/ui-2026-12-10/signoff.md`、`design/ui-exemptions.json`。
  - 说明：本任务完成 UI 对齐 v3 的收口；**L4 细节（图标语义/插画风格/文案/密度/动效/空态）17 页仍需人工签核**，机器无法替代；真机项见 T-106 BLOCKED。

- [x] **T-130 应用身份统一与界面层级/触控修复（D-124～D-127）** — DONE 2026-12-10
  - 依据：D-124～D-127；spec 14 §1（第 8 条原则）/§2.12/§3.1/§3.3/§3.4/§8.2（第 14～16 条）/§9；spec 10 §4.1；spec 00 §5 `ART-012`；`delivery/ui-design-fix-20261210/统一修复报告.md`；`tests/results/prod-audit-2026-12-10/视觉诊断报告.md`。
  - 范围：只改 UI 样式层、图标资产、PWA 元数据、门禁脚本与文档；不改 `src/services/**`、`src/core/**`、`src/platform/**`、路由、FSRS、内容协议；功能点不删。
  - 根因：功能已完整（四关全流程 17/17），但存在**三层身份断裂**——主屏图标是 V1/V2 蓝色旧图（与 `assets/legacy/icons/*` 字节相同）、`theme-color` 三处不一致、iOS 缺 5 项 meta 且 manifest `lang` 被默认注入为 `en`。规范层从未规定图标/主题色/manifest 完整性，故先补 D-124～D-127 再实施。
  - 交付物：
    - [x] **主屏图标重出**：以 `logo@2x.webp`（1254×1254）为源，Playwright/Chromium 106% 满幅渲染 → `icon-{180,192,512}` + `icon-maskable-{192,512}`；四角 `rgb(18,98,53)`、色相 145°（旧图为白角 + 蓝主体，色相 15）；spec 00 §5 登记 `ART-012`（含 SHA256）
    - [x] **iOS 形态**：`index.html` 补 `apple-mobile-web-app-capable/-status-bar-style/-title`、`apple-touch-icon`(180)、`mobile-web-app-capable`；`theme-color` 由 `#1f4d3f` 改为 `#0d3b2e`（=`--color-primary`）
    - [x] **manifest 补齐**：`id`/`scope`/`orientation: portrait-primary`/`lang: zh-CN`/`categories`/`shortcuts`(3 个 hash 路由)/`screenshots`(2 张 412×915)；`theme_color` `#0d3b2e`、`background_color` `#f2f5f3`
    - [x] **统计页 KPI 卡**：新增 `.card--stat` 三段结构；`stats-kpi__hint` 由 700 字重 + `.08em` 字距降为 400 无色距，数值 34px 成为卡内唯一最大字号
    - [x] **商店页焦点收敛**：新增 `.btn--list`（浅主色底 + 主色字 + 主色描边）；「安装」「立即更新」改用它，可见 `.btn--primary` 由 **19 → 0**
    - [x] **短内容页居中**：结果页与奖励页补 `content--vcenter`（复用既有实现）；结果页 `!outcome` 空态补 `emptyshelf` 插画。**实测修正**：Parts 页本已由 `content--center` 居中（topGap 223 / bottomGap 231），原记「留白 58%」属正常居中留白，未改
    - [x] **触控**：`button.chip` 补 `min-width: var(--tap-min)`，「我的」9 个与「背词设置」12 个由 38×44 变为 ≥44×44；`.alpha-bar` 改 `flex-wrap: wrap` + `flex-shrink: 0` 并移除 `overflow`/`mask`，412 档 3 行、768 档 2 行，字母全部落在容器内（越界 0、重叠 0）
    - [x] **门禁扩展（D-127，未新建检查器）**：`check:ui` 新增四类页面级不变量（主焦点 ≤1 / 可点 chip ≥44 / 短内容页居中 / 数值卡最大字号），触控断言只测 `button.chip`·`a.chip`·`[role=button].chip`；`check:pwa` 新增 manifest 字段、theme-color 三处一致、iOS meta 5 项、图标文件存在性
  - 验收：`npm run check` 全绿；`npm run check:browser` 三门禁全过；`NODE_OPTIONS= npm run build` 通过；`check:pwa` ok；生产冒烟通过。
  - 证据（2026-12-10）：
    - `npm run check`：**63 文件 / 270 项全过**（`check:layout` 2025 paths、`check:classes` 22 文件/276 类名/未定义 0、`check:css` 声明块 691/裸 px 字号 0/`!important` 0/跨层覆盖 0）。
    - `npm run check:browser`：`check:pages` **85 组合失败 0**；`check:font-lg` **85 组合失败 0**；`check:ui` **17 页 244 项全部 OK**，页面级不变量**全部通过**，2 项已登记豁免、25 项未参与比对、0 运行时错误。
    - `check:pwa`：`ok: true`，entries 54，`forbiddenHits` 空；identity 组 `missingManifest [] / langOk true / shortcuts 3 / screenshots 2 / themeColor 三处均 #0d3b2e / backgroundColor 均 #f2f5f3 / missingIosMeta [] / missingIcons []`。
    - 实测探测：KPI 4 张卡 hint 400 字重、数值 34px 为最大字号；商店页 primary 19→0、`.btn--list` 82 个；结果页空态 topGap/bottomGap 16/635 → 267/275；字母条 412 档 21 个/3 行、768 档 21 个/2 行。
    - 文档：`DECISIONS.md` D-124～D-127；spec 14 七处 + spec 10 §4.1 + spec 00 §5；`design/visual-gaps.md`；`tests/results/ui-2026-12-10/signoff.md`。
  - 说明：**真机项仍 BLOCKED**（iOS 主屏安装效果、7 天清理、真实麦克风、Safari SW 生命周期、刘海屏安全区，见 T-106）；`favicon.svg` 底色仍为 `#1f4d3f`，不在 D-124 列举的 5 项 meta 内，本轮未改，待后续决策。

- [x] **T-131 彩色图标块改实心 + 恢复 44px（D-128）** — DONE 2026-12-10
  - 依据：D-128；spec 14 §2.8（新字重口径）/§2.11（图标块 44px）；用户 2026-12-10 反馈「做了这么多东西，和之前一样的」并附图询问首页入口图标。
  - 根因：原型 `jade-v3.html` **69 处图标全部 `data-w="fill"`（实心）**，其中 14 处在 `.tileicon`；生产 11 处 `.tileicon` 内全部为 `<UIcon>` 默认 **regular（线框）**，且首页被 `patterns.css` 自造覆盖压到 **36×36**（原型与 spec 均为 44）。`check:ui` 只比对 computed style，**测不到 SVG 的 fill/stroke**，故门禁全绿而视觉偏薄。
  - 交付物：
    - [x] **11 处图标改实心**：`HomePage.vue`（package/book-open/warning-circle）、`MePage.vue`（speaker-high）、`PacksPage.vue`（books + 6 个分组图标值）、`StatsPage.vue`（book-open）、`WordSettingsPage.vue`（package/book-open/warning-circle）、`WordsPage.vue`（storefront）
    - [x] **删除自造尺寸覆盖**：`patterns.css` 的 `.content--home .tileicon { width:36px; height:36px }` 已删，恢复 44×44
    - [x] **规范落地**：D-128；spec 14 §2.8 重写字重口径（彩色块内 fill / 导航按状态 / 行内 regular）
  - 验收：`npm run typecheck`、`check:classes`、`check:css`、`npm run check:pwa` 全过；有头浏览器实测三个入口 `.tileicon` 均 **44×44** 且图标为实心（`package-fill` / `book-open-fill` / `warning-circle-fill`），0 console error；截图 `$TMPDIR/icons-after.png`。
  - 发布：`0.1.14`，deployment **`5bfde583`**，指纹 `assets/index-DcCR__23.js`（生产与本地一致）；回滚目标 `0.1.13` / `aab08d64`。

- [x] **T-132 Part 返回落点与包切换刷新 + 对抗性 E2E（D-129）** — DONE 2026-12-10
  - 依据：D-129；用户反馈“Part 列表和词汇表无法返回”“切换词库后 Part 数没变”。
  - 交付物：
    - [x] `PartsPage.back()` 改回背单词首页；`PartsPage`/`PackPage` 改 `watch(packId, load, { immediate: true })`
    - [x] 新增 `scripts/e2e-adversarial.mjs`：逐页逐按钮点击，检查白屏/死按钮/落点/文案/导航合规/危险操作确认
  - 验收（生产实测，`https://ket2.pages.dev`）：
    - Part 列表返回 → `#/words`；旧包（12.7.1）显示“共 0 个 Part”，更新到 12.8.1 后恢复 27 个 Part 并可进入 `part=test2-part1`
    - 首页→背单词→识别/词卡/朗读/拼写（`all the time` 词组自动键盘并判对）→统计→商店→词汇表（详情 Sheet）→错题本→我的
    - 点“检查更新”从 v0.1.13 自动更新到 v0.1.14 并刷新
    - 服务端：`/`、catalog、pool manifest、pack 12.8.1、词音 mp3、词图 svg、例句音、`registerSW.js`、`sw.js` 全 200；缺失音频正确 404
  - 证据：`tests/results/e2e-adversarial-2026-12-10.json`；`scripts/e2e-adversarial.mjs`。

- [x] **T-133 打开背单词自动升级当前包旧版本（D-132）** — DONE 2026-12-10
  - 依据：D-132；用户反馈“根本没法用，选阅读词库后没有第三份 Part”。
  - 根因：装的 `2026.12.7.1` 包无 `parts`，目录已是 `2026.12.8.1`（25/27 个 Part）。
  - 交付物：
    - [x] 背单词 `load()` 后检查当前包 `needsUpdate`，自动下载并应用，失败静默
    - [x] 顶部可见提示（升级中/已完成）
  - 验收（生产实测）：旧阅读包升级后显示“646 词 · 25 个 Part”，开始学习进 Part 列表，点第三份 `Test1 · P21` 进入 15 词队列。
  - 证据：`https://ket2.pages.dev` 实测；`WordsPage.vue`。

- [x] **T-134 音频播放器单例化与识别关右上喇叭（D-133/D-134）** — DONE 2026-12-10
  - 依据：D-133（识别关音频主责、词卡例句音、首页选 Part）、D-134（单例播放器 + 右上入口）。
  - 交付物：
    - [x] 识别关所有变体按 autoSpeak 自动播单词音；词卡不自动播单词音，例句音手动
    - [x] 背单词首页多 Part 包增加「选择 Part（N）」按钮
    - [x] 新增 `useWordAudioPlayer`：同一实例只播一个 Audio，连点重播先停旧音频，卸载释放
    - [x] Quiz/Card/Read/Spell 单词音接入共享播放器；识别关右上改喇叭，题型切换移到题干卡
  - 验收：`npm run check` **64 文件 / 272 项全过**；`useWordAudioPlayer.test.ts` 断言连点 3 次前两次 pause、最后一次播放、stop 释放；浏览器实测右上喇叭 5 连点每次都有播放请求。
  - 证据：`src/ui/composables/useWordAudioPlayer.ts`、`src/ui/composables/useWordAudioPlayer.test.ts`、各页面 Vue。

- [x] **T-135 版本号与发布冒烟门禁（D-135）** — DONE 2026-12-10
  - 依据：D-135；用户反馈“升级之后还是 0.1.15”“部署后要做冒烟”。
  - 交付物：
    - [x] `scripts/check-version.mjs`：package.json 与 changelog 首条一致、无重复、从新到旧
    - [x] `scripts/check-prod.mjs`：首页/入口 JS/资源 200、入口与本地 dist 一致、缺失资源 404、SW 可访问、线上实际版本号比对
    - [x] `npm run check` 前置 `check:version`；新增 `npm run check:prod`
  - 验收（实测）：`node scripts/check-version.mjs` → v0.1.16 通过；`node scripts/check-prod.mjs` → **13 项全过**，线上版本 v0.1.16、入口 `index-CYCUYjJq.js` 与本地一致。
  - 证据：`tests/results/prod-smoke/2026-12-10-1796899418965.json`。

- [x] **T-136 识别关去装饰图、例句可信度、识别关去“继续”、主按钮语义（D-136/D-137）** — DONE 2026-12-10
  - 依据：D-136（识别关不显示图片）、D-137（例句可信度 / 开始学习与选 Part / 识别关去“继续”）。
  - 实测根因：
    - 识别关音标下是写死的装饰图 `flashcards-52@2x.webp`，与单词无关；
    - 池中 2436 条 `kidSrc: "auto"` 例句是模板垃圾（如 `Look at the nearly.`），例句音来自 V1 真实录音，二者不对应；
    - 识别关答对后 1.4s 自动跳转，却仍显示“继续”；背单词主按钮与“选择 Part”都跳 Part 列表。
  - 交付物：
    - [x] 识别关移除固定装饰图
    - [x] 例句只取 `hand` / 空 src，其次 V1 `tip/tipZh`；`auto` 一律不展示；对不上音频时不显示“听例句”
    - [x] 识别关非最后一句不再显示“继续”，最后一句显示“完成本轮”
    - [x] 背单词主按钮按当前 Part 直接进识别关，“选择 Part”保持独立入口
  - 验收：`npm run check` **64 文件 / 272 项全过**；`npm run check:prod` **13 项全过**，线上 v0.1.18。
  - 证据：`tests/results/prod-smoke/2026-12-10-1796900681844.json`；部署 `039d292a`。

- [x] **T-137 首词发音、识别卡插图、跳过位置与短句拼写切换（D-138～D-141）** — DONE 2026-12-10
  - 依据：D-138（识别卡当前词真实插图）、D-139（首词发音手势解锁和补播）、D-140（跳过按钮只在拼写关保留轻量入口）、D-141（短句默认键盘但可切回字母块）。
  - 交付物：
    - [x] 识别卡用 `getWordMedia.image` 显示当前词图片，无图收起，换词刷新
    - [x] 新增一次性音频解锁，自动播放被浏览器策略拦截时静默登记，首个用户手势后补播该词
    - [x] 识别关去掉跳过入口；拼写关跳过改为题卡内轻链接且不再多跳一个词
    - [x] 短句默认键盘，但当前词内可手动切回字母块，下一词恢复默认
    - [x] 例句继续隐藏 `kidSrc=auto` 模板句，优先人工例句和 V1 `tip`
  - 验收：`npm run check` **65 文件 / 277 项全过**；`npm run check:prod` **13 项全过**，线上 v0.1.19、入口 `index-BJgEI4es.js`、部署 `065443e6`。
  - 证据：`tests/results/prod-smoke/2026-12-10-1796908376309.json`；讯飞服务页实测“连接正常，朗读评测已可用”。

- [x] **T-138 例句回填与新内容版本发布（D-143）** — DONE 2026-12-10
  - 依据：D-143；用户要求“例句继续完成，不是只隐藏”。
  - 根因：源池 2436 条 `kidSrc=auto` 是模板句（如 `Look at the nearly.`），线上读 `public/content` 且词包带 `poolRef`，不能原地改已发布内容。
  - 交付物：
    - [x] `content/scripts/backfill-examples.mjs`：只从同词条 `tip/tipZh` 回填，禁止编造
    - [x] 回填 2198 条为 `v1-tip`；237 条无来源、1 条来源仍像模板，保持 `auto` 由 UI 隐藏
    - [x] 生成新 pool `2026.12.10.1`，24079 个 eid 全复用，旧 `2026.12.5.1` 不覆盖
    - [x] 重建 83 个词包、`ket-core-parts`、`media-index.json`、`pack-catalog.json` 到 `2026.12.10.1`
    - [x] 生成脚本改为按 `pool.ver` 动态声明池路径；`pack-files.test` 与 `check-prod` 改为按目录动态取版本
  - 验收：`npm run check` **65 文件 / 277 项全过**；`npm run check:prod` **13 项全过**，线上池 `2026.12.10.1`、`px-ket-read/2026.12.10.1/pack.json` 可下载、v0.1.19。
  - 证据：`tests/results/prod-smoke/2026-12-10-1796914180350.json`；部署 `e8124813`；入口 `index-BK2snRzt.js`。

- [x] **T-139 剩余 238 条无源例句人工撰写与全覆盖发布（D-144）** — DONE 2026-12-10
  - 依据：D-144；用户要求“继续执行”，把例句彻底补完。
  - 前提：这 238 条在 V1 词包中也无 `tip/tipZh`（探测 `canFill: 0`），全是基础词、专名、缩写、复数、过去式。
  - 交付物：
    - [x] `content/scripts/fill-example-gaps.mjs`：238 条人工例句映射表，一条一行可 review，禁止模板拼接
    - [x] 覆盖 `adjective`/`April`/`am`/`can_t`/`birds`/`climbed` 等全部 238 条，`stillAuto: 0`
    - [x] 生成新 pool `2026.12.11.1`（24079 条，eid 全复用），旧 `2026.12.10.1`/`2026.12.5.1` 保留
    - [x] 重建 83 个词包、`ket-core-parts`、媒体索引、目录到 `2026.12.11.1`
  - 验收：`npm run check` **65 文件 / 277 项全过**；`npm run check:prod` **13 项全过**，线上池 `2026.12.11.1`、`px-ket-read/2026.12.11.1/pack.json` 可下载、v0.1.19。
  - 证据：`tests/results/prod-smoke/2026-12-10-1796915038903.json`；部署 `362f1072`。
  - 结果：词库中 `kidSrc=auto` 模板句已清零（`hand` 370 + `v1-tip` 2198），不再有 `Look at the xxx.` 这类例句。

---

## 4.2 MVP-1 收口（2026-12-13）

- [x] **T-143 背单词 MVP-1 收口修复** — DONE 2026-12-13（原拟 T-138，因旧清单已占用，D-172 重编）
  - 依据：D-170；2026-12-13 对抗性产品诊断（用户确认 P1/P2 建议，P0 与“答错继续试错”保持不变）。
  - 交付物：
    - [x] 修复复习识别变体 `zh2en` 不生效：`SessionCard` 透传 `reps`，识别页按真实 `reps` 奇偶切换
    - [x] 错词本入本阈值 5 → 3（`WRONG_BOOK_ENTER_COUNT`），同步 PRODUCT/BLUEPRINT/spec 01/05/15 口径
    - [x] 朗读关无讯飞密钥时，未评分卡片提供「去配置讯飞」入口
    - [x] 备份提醒：导出成功记录 `meta.backup:lastExportAt`，「我的」按本地自然日显示上次导出天数，超过 7 天警示
    - [x] 商店首启/空包时推荐 3 个词库（KET 核心多 Part / KET 官方 / KET 配搭）
  - 验收：`npm run check` 全绿；新增/更新单测覆盖阈值与变体接线；`npm run check:browser` 五档门禁全过；`NODE_OPTIONS= npm run build` 通过；不改变 P0 默认值与试错交互。
  - 证据（2026-12-14 实测，0.1.23）：
    - `npm run check`：**68 文件 / 289 测试全过**（check:version v0.1.23 + layout + classes + inline + css + typecheck + test）。
    - `npm run check:browser`：`check:pages` **85 组合失败 0**；`check:font-lg` **85 组合失败 0**；`check:ui` **17 页 0 failures / 0 页面级不变量失败 / 0 运行时错误**；`check:layout3` 六页三端签名互异；`check:portrait-density` 通过。
    - `node scripts/verify-t138-browser.mjs`：**10/10 通过**（首启推荐、备份提醒与下载、复习首词「中文 → 英文」等）；报告 `tests/results/t138-browser-verify.json`。
    - `node scripts/prod-smoke.mjs`：**25/25 通过**（首启下载池、装包、四关→结果→奖励、11 条路由、三档无溢出、静态资源、manifest+SW、0 console error）；报告 `tests/results/release-0.1.23-20261214-0012/prod-smoke.json`。
    - `npm run check:prod`：**12 项失败 0**，线上版本 v0.1.23、入口 `assets/index-DVaQqNWx.js` 与本地一致。
    - 部署：deployment **`3dea6897-8532-4597-a40e-86b676edd5be`**（https://ket2.pages.dev）；发布记录 `tests/results/release-0.1.23-20261214-0012/release.json`。
    - 部署期间发现并修复两个真实缺陷：D-173（首次安装 SW 自动刷新打断首启词池下载）、识别关答错选项未禁用（spec 01 §3.2）；0.1.20～0.1.22 未通过首启冒烟，不作为回滚目标。
  - 未验证：真机 iPhone/iPad/Android；真实讯飞录音评分；Safari/iOS 7 天清理。
  - 关联：D-170、T-106、T-104。

- [x] **T-164 MVP-1 审计缺口修复（D-188）** — DONE 2026-12-15 · P0 · M · L4
  - 依据：D-188；2026-12-15 MVP-1 盘点推荐顺序；PRODUCT/BLUEPRINT/spec 01/10/15/ENGINEERING。
  - 交付物：
    - [x] drill 专项重练四关推进透传 `eids`/`resume`，不再退化为整包
    - [x] 任务内增减额度 UI（`LearnShell` 仅 new 会话显示 +/-；改大补词、改小移除未练、空队列收尾）
    - [x] 首启基础池与默认首启包对齐当前目录 `2026.12.11.3`，并加一致性测试
    - [x] 续练保存剩余词与累计活跃用时（暂停不计），恢复走 `buildResumeSessionPlan`；drill 直接继续
    - [x] `wordDay` 首次新词首答计数（含收藏/跳过先建卡）；拼写错误/提示进入结果薄弱词；复习结果展示答对/答错并提供重练答错词；宠物关闭仍显示查看收获
    - [x] 新词队列过滤 deprecated；browse 全链路零写入；drill 写 `words/drill` 事件；听音变体按媒体/播放失败降级；词汇表加入复习；完整替换精确替换宠物；错题本文案 3 次；商店默认目录顺序；pool manifest 校验 gzipBytes；首启池分批写入；奖励页下一 Part 直达
    - [x] `platform/ise.ts` 合并 ISE 解析并移除 `core/ise.ts` 依赖；D-188 与 PRODUCT/BLUEPRINT/spec 01/10/15/ENGINEERING 同步
  - 验收：`npm run check` 全绿；新增/更新测试覆盖上述行为与接线。
  - 证据（2026-12-15 实测）：
    - `npm run check`：**83 文件 / 423 项全过**（`check:version` v0.1.23、`check:layout` 3756 路径、`check:classes` 26 文件 320 类、`check:inline` 0 违规、`check:css` 0 债、typecheck、vitest）。
    - 针对性测试：`drill-eids-wiring` 4、`useLearningSession` 7、`answer` 5、`queue` 4、`backup` 9、`catalog-source` 10、`platform/ise` 6、`starter` 4、`pool-manifest` 1、`medium-wiring` 5、`quota-ui-wiring` 1。
    - `NODE_OPTIONS= npm run build`：通过（233 modules，PWA 预缓存 63 entries / 1666.80 KiB）。
    - 未运行：`npm run check:browser`（需另起 dev server；本次 UI 改动未跑五档浏览器门禁）；真机/讯飞真实录音仍按 T-106 未验证。
  - 关联：D-188、D-140、D-162、D-170、D-173；T-143、T-106。

---

## 5. 后置任务

- [x] **T-023 发布与部署** — DONE 2026-12-17（0.1.30 已发布生产）· P0 · M · L10
  - 依据：AGENTS §五；D-057/D-064；`docs/spec/11` §4.8
  - 交付物：
    - [x] 发布/回滚检查清单（`docs/spec/11` §4.8，2026-12-09）
    - [x] 用户明确授权（2026-12-09「你完成部署和冒烟修复」）
    - [x] Cloudflare Pages 正式部署 0.1.1（deployment `8fac7c93`）
    - [x] Cloudflare Pages 正式部署 0.1.2（deployment `7d84ffb9-2caa-462c-bf8a-d6fdc32254f5`，2026-12-09）
    - [x] Cloudflare Pages 正式部署 0.1.3（deployment `21a2d196-b8aa-4ee3-a2f3-c0f0e8cc25e6`，2026-12-09）
    - [x] Cloudflare Pages 统计页增量部署（deployment `1daf0dcc-d248-4ea9-b69c-11c5af35c5b5`，commit `df72d5d`，2026-12-09）
    - [x] Worker/R2 部署（归入 T-104b，D-103；用户 2026-12-15 授权；Worker `ket2-cloud` + 自定义域 `ket2-cloud.tizifree.ccwu.cc`，证据见 T-104b）
    - [x] 0.1.24 发布候选准备（2026-12-16）：版本号 0.1.24 + changelog 第 25 条、`npm run check` 111 文件 / 643 项、`NODE_OPTIONS= npm run build`、`npm run check:pwa`（precache 82 项，上限 80→120 反映三模块页面 chunk）、`check:browser` 五项全绿、发布快照 `tests/results/release-0.1.24-20261216-1155/`、回滚目标 `3dea6897-8532-4597-a40e-86b676edd5be`（0.1.23）
    - [x] 0.1.24 Pages 部署 + `npm run check:prod` + 生产浏览器冒烟（2026-12-16）：deployment `b5f2cda3-8e91-4d3a-a0d3-7ccbbface4c5`，`check:prod` 12/12，生产浏览器冒烟 28/28
    - [x] 0.1.25 Pages 部署 + `npm run check:prod` + 生产浏览器冒烟（2026-12-16）：deployment `f44b08e9-cfeb-456d-8712-b26f7ec259c2`，入口 `assets/index-1EDy-SaM.js`，`check:prod` 12/12（`tests/results/prod-smoke/2026-12-16-1797400850803.json`），生产浏览器冒烟 28/28（`tests/results/release-0.1.25-20261216-1357/smoke.json`），性能复测 `tests/results/perf-2026-12-16/comparison.json`
    - [x] 0.1.26 Pages 部署 + `npm run check:prod` + 生产浏览器冒烟（2026-12-16）：deployment `58c22a3e-38ef-476c-be8b-61f44bd51d8b`，入口 `assets/index-CEuM-noJ.js`，`check:prod` 12/12、生产浏览器冒烟 28/28（快照 `tests/results/release-0.1.26-20261216-1500/`，详见 T-171 证据）
    - [x] 0.1.27 Pages 部署 + `npm run check:prod` + 生产浏览器冒烟（2026-12-16）：deployment `29419413-5e13-472f-92e1-e05b80a76add`，入口 `assets/index-AMcoBPy7.js`，`check:prod` 12/12、生产浏览器冒烟 28/28（快照 `tests/results/release-0.1.27-20261216-1608/`，详见 T-172 证据）
    - [x] 0.1.28 部署 + 冒烟（2026-12-16）：由 T-175 完成并部署，deployment `7ba06746-2d81-4561-b19c-184e50feda93`，入口 `assets/index-BVkd5x6P.js`，`check:prod` 12/12、生产冒烟 28/28、线上功能冒烟 6/6；快照 `tests/results/release-0.1.28-20261216-2023/`（详见 D-215 / T-175）。
    - [x] 0.1.29 部署 + 冒烟（2026-12-16，用户授权）：版本 `0.1.29`，入口 `assets/index-CsqGPFIZ.js` / 样式 `assets/index-Bc-XqvGK.css`，precache 88 项；`npm run check` **118 文件 / 683 项全过**、`check:browser` 五项全绿、`check:pwa` 通过；Cloudflare Pages 部署 deployment `715611f9-d5f4-4c74-a936-561acf49ed84`（https://715611f9.ket2.pages.dev，生产 https://ket2.pages.dev）；`npm run check:prod` **12/12**（版本显示 v0.1.29、入口一致）；生产浏览器冒烟 **28/28**；回滚目标 `7ba06746-2d81-4561-b19c-184e50feda93`（0.1.28）；快照 `tests/results/release-0.1.29-20261216-2320/`；Git 提交 `56e33e0` 已推送 `origin/feat/s3-foundation`（`4dbcb18..56e33e0`，无 force）。
    - [x] 0.1.31 部署 + 冒烟（2026-12-17，D-224）：版本 `0.1.31`，入口 `assets/index-GdGfsjhQ.js` / 样式 `assets/index-CvhM4M3I.css`，precache **17 项**（单包 + `public/_headers`）；`npm run check` **119 文件 / 694 项全过**、`check:pwa` 通过；Cloudflare Pages deployment `e4313f44-08fa-46f6-8ec7-9e3ff4c0bc8e`；`check:prod` **12/12**、生产冒烟 **28/28**；旧 0.1.30 客户端 5863ms 静默更新到 0.1.31（更新记录含 0.1.31）；回滚目标 `85a11393-60b5-4ae0-954f-5af4d137e9cc`（0.1.30）；快照 `tests/results/release-0.1.31-20261217-1238/`。
    - [x] 0.1.30 部署 + 冒烟（2026-12-17，D-221）：版本 `0.1.30`，入口 `assets/index-BNzTa5Ba.js` / 样式 `assets/index-Bc-XqvGK.css`，precache 88 项；`npm run check` **118 文件 / 684 项全过**、`check:pwa` 通过；Cloudflare Pages 部署 deployment `85a11393-60b5-4ae0-954f-5af4d137e9cc`（https://85a11393.ket2.pages.dev，生产 https://ket2.pages.dev）；`npm run check:prod` **12/12**（版本显示 v0.1.30、入口一致）；生产浏览器冒烟 **28/28**；回滚目标 `715611f9-d5f4-4c74-a936-561acf49ed84`（0.1.29）；快照 `tests/results/release-0.1.30-20261217-0009/`；`check:pages` 160/0、`check-ui --page quiz` 19 项 OK（全量 `check:browser` 未跑完，按单页逻辑改动采用定向门禁）；Git 提交 `59ee53f` 已推送 `origin/feat/s3-foundation`。
  - 验收：不创建空部署；未授权不部署；发布检查通过。
  - 证据（2026-12-09）：
    - 生产 `https://ket2.pages.dev` 指纹 `assets/index-CzNz_KzM.js`，与本地 dist 一致；生产 `pack-catalog.json` sha256 与本地一致。
    - 冒烟 9/9：首页 / 首启装池 24,079 / 装包 / 10 条路由 / 四关到结果页 / 三档 0 溢出 / 音频+图+manifest 200 / SW `controller=true` / 0 console error。
    - 证据目录 `tests/results/release-0.1.1-20261209-1221/`（all-tests、summary、release、smoke、三档截图）。
    - **0.1.2 发布证据**：`tests/results/release-0.1.2-20261209-1731/`（all-tests、summary、release、smoke、三档截图）；生产指纹 `assets/index-72HznvDS.js` 与本地一致；生产冒烟 24/24（首启/装包/四关/结果奖励/17 路由三档/静态资源/PWA/0 console/0 HTTP≥400）。
    - **0.1.3 发布证据**：`tests/results/release-0.1.3-20261209-1801/`；生产指纹 `assets/index-Bppy1sZo.js`，生产冒烟 29/29。
    - **统计页增量发布证据**：`tests/results/release-stats-20261209-1835/`（release/smoke/summary/all-tests/三档截图）；生产指纹 `assets/index-Y_t4fE2a.js`，生产冒烟 20/20，0 console error；回滚目标 `21a2d196-b8aa-4ee3-a2f3-c0f0e8cc25e6`。
    - 0.1.3 回滚目标 `7d84ffb9-2caa-462c-bf8a-d6fdc32254f5`（`index-72HznvDS.js`）；回滚命令见 spec 11 §4.8 D。
    - **0.1.12 发布证据**：`tests/results/release-0.1.12-20261210-1300/`（all-tests、release、smoke、4 张截图）；deployment `a63b1d5d-3c83-43ff-8884-1f2b3cb684e8`；生产指纹 `assets/index-Crxv0g4X.js` 与本地 dist 一致；生产冒烟 **16/16**（首启/首页/hero 整图/3 tab/10 路由/背词设置 lightbar/装包/识别关渲染与作答/三档 0 溢出/静态图 MIME/PWA manifest+SW/0 console error/0 HTTP≥400/0 请求失败）；回滚目标 `24276a1d`（0.1.11，`index-MCpBNRdf.js`）。
    - 0.1.12 未验证项：四关完整一轮（朗读关需麦克风授权，无头自动化无法取得）；L4 细节 17 页人工签核 0/17；真机 T-106 BLOCKED。
    - **0.1.23 发布证据**：deployment `3dea6897-8532-4597-a40e-86b676edd5be`；生产指纹 `assets/index-DVaQqNWx.js`；`npm run check:prod` 12/12、生产浏览器冒烟 **25/25**（含四关→结果→奖励）；发布记录 `tests/results/release-0.1.23-20261214-0012/`；回滚目标 `7ab909b4`（0.1.20～0.1.22 未通过首启冒烟，不纳入）。
    - **0.1.24 发布证据（2026-12-16）**：deployment `b5f2cda3-8e91-4d3a-a0d3-7ccbbface4c5`；生产入口 `assets/index-BNEsz_cZ.js` 与本地 dist 一致；`npm run check:prod` **12/12**（`tests/results/prod-smoke/2026-12-16-1797395683863.json`）；生产浏览器冒烟 **28/28**（`tests/results/release-0.1.24-20261216-1155/smoke.json`：首启自动准备、六项导航、默认词库、四关→结果→奖励、14 路由 0 console error、三档 0 横向溢出、静态资源 MIME、PWA manifest+SW、全程 0 console error）；快照 `tests/results/release-0.1.24-20261216-1155/`（all-tests.txt / summary.json / browser-experiment.json / release.json / smoke.json）；回滚目标 `3dea6897-8532-4597-a40e-86b676edd5be`（0.1.23，入口 `assets/index-DVaQqNWx.js`）。部署过程：首次因本机 Clash 代理故障 Cloudflare TLS 不可达；Clash 退出后直连恢复（真实 DNS `172.66.47.169` / `172.66.44.87`），`wrangler pages deploy` 成功。门禁脚本适配：`check-prod.mjs` 等 D-204 准备完成再读版本号；`prod-smoke.mjs` 适配六项导航 / 首启自动准备 / 商店分组搜索 / 同文档 hash 导航与 else-if 关卡推进。
    - **0.1.25 / 0.1.26 / 0.1.27 发布证据**：0.1.25 `f44b08e9-cfeb-456d-8712-b26f7ec259c2`（`assets/index-1EDy-SaM.js`，回滚目标 0.1.24 `b5f2cda3`）；0.1.26 `58c22a3e-38ef-476c-be8b-61f44bd51d8b`（`assets/index-CEuM-noJ.js`，回滚目标 0.1.25 `f44b08e9`）；0.1.27 `29419413-5e13-472f-92e1-e05b80a76add`（`assets/index-AMcoBPy7.js`，回滚目标 0.1.26 `58c22a3e`）。三次均 `check:prod` **12/12**、生产浏览器冒烟 **28/28**；快照分别在 `tests/results/release-0.1.25-20261216-1357/`、`release-0.1.26-20261216-1500/`、`release-0.1.27-20261216-1608/`，详细证据与性能复测见 T-170 / T-171 / T-172。未验证：`wrangler rollback` 未演练；Worker `workers.dev` 备用地址本机不可达。

- [x] **T-101 真题模块** — DONE 2026-12-16 · L5（由子任务 T-150～T-153 完成）
  - 依据：BLUEPRINT §4.1；`02-真题.md`
  - 内容来源（D-107）：V2 `data/questions.json` 221 题（mc3 215 / set-stem 4 / cloze 2，含 options/answer/explain/vocab/image/audio）可直接转换，无需外部题库。
  - 开工前置：按 D-098 完成五项调研（候选/对比/推荐级别/复用边界/自研理由），附真实链接与可核对维护状态；无法联网核实标「未核实」。**已满足**：见 `delivery/ai-20261214/前端交互调研-英语学习App与开源实现.md`（T-149）。
  - 验收：模块规格 + 验收矩阵通过（`AC-Q01`～`AC-Q07`）。**已满足**（逐条留证见 T-153 证据第 5 条）。
  - 证据（2026-12-16 补勾）：T-150 题库 schema 与内容转换（214 题 / 5 Part / 74 图，`public/content/packs/ket-reading-2026/2026.12.14.1/`）、T-151 包契约 + quiz 服务 / 判分 / 会话 / 错题、T-152 练习 / 模拟考 / 成绩报告页面、T-153 门禁与验收全部 DONE；`npm run check` 112 文件 / 652 项全过，0.1.27 已部署生产。

- [x] **T-102 口语模块** — DONE 2026-12-16 · L6（由子任务 T-158～T-161 完成）
  - 依据：BLUEPRINT §4.2；`03-口语.md`
  - 内容来源（D-107）：V2 `_tools/_p2speaking` 工具链与口语包素材；朗读评分复用现有讯飞 ISE 链路。
  - 开工前置：按 D-098 完成五项调研。**已满足**（T-149）。
  - 验收：模块规格 + 验收矩阵通过（`AC-S01`～`AC-S07`）。**已满足**（逐条留证见 T-161 证据第 6 条）。
  - 证据（2026-12-16 补勾）：T-158 场景 schema 与内容管线（51 场景 / 120 轮次，`ket-speaking-2026@2026.12.15.1`）、T-159 包契约 + speaking 服务（复用 ISE 链路）、T-160 场景 / 轮次 / 反馈页面、T-161 门禁与验收全部 DONE；`npm run check` 112 文件 / 652 项全过，0.1.27 已部署生产。未覆盖：真实麦克风 + 真实讯飞密钥端到端评分归 T-106。

- [x] **T-103 阅读模块** — DONE 2026-12-16 · L6（由子任务 T-154～T-157 完成）
  - 依据：BLUEPRINT §4.3；`04-阅读.md`
  - 内容来源（D-107）：V2 `data/passages/` 349 篇（`sentences` 逐句结构，含 title/level/topic/words）可直接转为分段 JSON。
  - 开工前置：按 D-098 完成五项调研。**已满足**（T-149）。
  - 验收：模块规格 + 验收矩阵通过（`AC-R01`～`AC-R07`）。**已满足**（逐条留证见 T-157 证据第 5 条）。
  - 证据（2026-12-16 补勾）：T-154 课文 schema / 内容发布（348 篇 / 1739 句，`ket-passages-2026@2026.12.15.1`）、T-155 包契约 + reading 服务 / 进度 / 查词 / 加入背词、T-156 阅读器与完成反馈页面、T-157 门禁与验收全部 DONE；重点词确认与包 `2026.12.15.2` 由 T-165 完成；`npm run check` 112 文件 / 652 项全过，0.1.27 已部署生产。未覆盖：真实讯飞句子评测与麦克风录音归 T-106。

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

- [x] **T-105 统计/奖励扩展** — DONE 2026-12-15 · L8
  - 依据：`09-统计与奖励.md`；D-075；D-105；D-209
  - 开工前置：按 D-098 完成五项调研。**已满足**（2026-12-15）：Anki 统计页的「每天一格、点开看当天」热力日历（[Anki 论坛](https://forums.ankiweb.net/t/check-daily-review-record/47976)）；开源日历热力图 `react-calendar-heatmap`（MIT，仅 React）/ `cal-heatmap` 4.2.5（MIT，2026-12-10）——spec 09 §1.1 已定「不引入图表库」，按 C 级自研 CSS 网格；奖励参考 Duolingo 宝石解锁吉祥物装扮（[Oulu 学位论文](https://oulurepo.oulu.fi/bitstream/handle/10024/54117/nbnfioulu-202502121605.pdf?sequence=1)）。
  - 已提前交付（2026-12-09，T-115 / D-105）：统计仪表盘、7/30 日趋势、30 日活跃。
  - 交付物：
    - [x] 四模块 Tab 全量开放（真题 / 阅读 / 口语 KPI 与各题型得分）
    - [x] 学习日历（整月网格、12 个月回看）+ 每日详情 Sheet
    - [x] 宠物门槛式解锁（装饰 4 / 动作 4）+ 装扮 + 首页与统计页入口
    - [x] 真题 / 口语完成结算（`opId = <sessionId>_settle` 幂等）+ 报告页奖励展示
  - 验收：仪表盘/日历/宠物解锁；数据诚实。**已满足**。
  - 证据（2026-12-15）：
    - 决策 D-209；规格 `docs/spec/09`（§1.1 / §2.4 / §3.1 / §3.3 / §3.4 / §5 / §6 / §7）、`docs/spec/14` §3.16、`docs/spec/15` §17。
    - 服务：`src/services/calendar.ts`（月历 + 每日详情，15 项单测）、`src/core/pet-unlocks.ts` + `src/services/pet/unlocks.ts`（10 项单测）、`core/reward.ts` / `services/pet/settle.ts`（真题按正确率、口语固定 2 星）、`core/sync-merge.ts`（解锁并集 + 装扮取新，3 项新单测）。
    - 页面：`StatsCalendar.vue`、`PetHouse.vue`、`StatsPage.vue`（四模块内容 + 日历 + 宠物小屋）、`HomePage.vue`（宠物小屋入口与装扮徽章）、`ExamSessionPage` / `ExamReportPage` / `SpeakingSessionPage` / `SpeakingResultPage`（结算与奖励行）；接线测试 `src/ui/pages/t105-wiring.test.ts` 4 项。
    - 有头浏览器核对（412 档）：日历格 47.4×44px、无横向溢出、0 console error；每日详情四模块行与「未计时」如实显示；宠物小屋解锁 / 装扮 / 动作表演与首页徽章正常。
    - `npm run check` **111 文件 / 643 项全过**（含 typecheck）。
    - 2026-12-16 复跑 `npm run check:browser` 五项全绿：pages 160 组合 0 失败；font-lg 160 组合 0 失败；ui 30 页 547 项属性 + 页面级不变量通过；layout3 20 页三端结构均不同；portrait-density 通过（home/parts/speaking-result 为已登记豁免）。学习日历 `.stats-cal__scroll` 登记为横向滚动容器（`scripts/lib/page-audit.mjs`）——768/1024 侧栏宽 240px，日历 7 列 ≥44px 需卡内横滚（D-126）。
    - 未验证 / 未覆盖：`AC-T05`（一年后清理详细日志）仍未实现，登记在 spec 09 §7；装饰暂无真插画资产；真机项归 T-106。

- [x] **T-168 用户反馈：首页去掉「Part 进度」卡（首页不承担背单词功能）** — DONE 2026-12-16 · P0 · S
  - 依赖：T-105、T-167
  - 依据：用户 2026-12-16 原话「首页的最底部的那个part几去掉，首页不承担背单词功能哦」；D-210
  - 交付物：
    - [x] `HomePage.vue` 删除「Part 进度」卡与 `partRows`；背单词页 `WordsPage.vue` 的 Part 进度保留（D-202）
    - [x] 决策 D-210；`docs/spec/12` §4.1 同步（首页不展示 Part 进度列表）
    - [x] `design/portrait-density-exemptions.json` 登记 `home::column-hole`（768 竖屏右栏空洞 336px；按 D-168 不填白、不编造）
  - 验收：`npm run check` 全绿；`npm run check:browser` 五项全绿。**已满足**。
  - 证据（2026-12-16）：
    - `npm run check` **111 文件 / 643 项全过**（`src/services/stats.test.ts` 两处 degrade hint 同步为「未评上分」）。
    - `npm run check:browser` 五项全绿（数据见 T-105 证据；`check:portrait-density` 单项复跑通过）。
    - 0.1.24 已部署生产（deployment `b5f2cda3`，入口 `assets/index-BNEsz_cZ.js`），`check:prod` 12/12、生产浏览器冒烟 28/28 通过；证据见 T-023。

- [x] **T-169 生产服务器性能排查（2026-12-16 用户反馈本地卡顿）** — DONE 2026-12-16 · P0 · M
  - 依据：用户原话「做一个全面排查……本地测试感觉很多页面都卡顿……做服务器端的测试，不是本地哦」
  - 方法（全部指向生产 https://ket2.pages.dev，0.1.24）：Chrome headless + CDP 采集，412×915 与 1280×800 两视口；CPU 1x 与 CDP 4× 降速（近似中端手机）；流程为全新 profile 首启 → 温加载 → 安装 KET 官方词库（1711 词）→ 合成 3000 reviews / 200 cards / 300 events（300 天）→ 14 条路由两遍（冷/热）→ 滚动 rAF 帧采样与长任务 → 点击 Event Timing → CPU Profile。
  - 结论（数据均在证据 JSON）：
    - SW/网络不是日常主因：温加载 188–238ms 就绪、FCP 88–260ms、0 长任务；路由资源基本命中 SW。
    - 最重单页 `/words/list`（词汇表）：1280@1x settle 883ms / task 455ms / 长任务 106ms（第二遍 499/265/50）；412@4x settle 1.0–1.5s、task 1.0–1.5s、长任务 341/247ms；4× CPU 滚动 22–26fps、15 帧 >50ms、6 个滚动期长任务。代码侧：`listVocabulary` 全量取 1711 entries（`getMany` 逐键 get）+ 全量映射 + `localeCompare` 排序；`VocabPage` 一次挂 120 行 `.vlist__row`（1365 DOM 节点、7795px），未虚拟化。
    - `/stats`（4× task 626/461ms、长任务 102/52ms、recalc 96–102ms）、`/words/settings`（276ms、layout 104ms）、`/words/wrong`（323ms、layout 96ms）、`/`（327ms、长任务 59/52ms）是“很多页都卡”的叠加来源。
    - 首启（全新 profile）8–14s 就绪、主线程 2.3–3.6s、14 个长任务（最大 343–530ms）；清数据/无痕反复测试会被首启主导，温加载无此问题。
    - 点击 Event Timing 40ms(1x)/80ms(4x) 属健康；慢在进入页面后的主线程/渲染。
    - 消融实验（4× CPU，1711 词滚动）：基线 22fps；去 `backdrop-filter` 25.8fps；`content-visibility` 31.8fps → 主因是 120 行列表渲染/布局量，不是单一滤镜。
  - 证据：`tests/results/perf-2026-12-16/`（`prod-1280-seeded.json`、`prod-412-seeded-cpu4.json`、`wordslist-ablation.json`、`prod-412-seeded.json`、`prod-1280.json`）。
  - 未验证 / 未做：桌面 headless + SwiftShader 软件合成，无真机 GPU；CPU 4× 仅为近似；未测 `npm run dev`（按要求只做生产）；**尚未改动应用代码、未发布修复**。

- [x] **T-170 性能修复：词汇表/统计/首页查询优化 + 首启分批（D-211）** — DONE 2026-12-16 · P0 · M
  - 依据：T-169 生产实测结论与推荐顺序；用户授权自主修复（「拍板内容全部按照你的推荐去做……按你的建议顺序执行」）。
  - 改动（D-211）：
    - 词汇表：`PAGE_SIZE 120→40`、`items` 改 `shallowRef`；`listVocabulary` 只按 `w:<packId>:` 前缀读当前包 cards、缓存 `Intl.Collator('en')` 排序、候选 bucket 只算一次；错误/收藏排序复用同一比较器。
    - 行估算：`.vlist__row` 的 `contain-intrinsic-size` 由固定 44px 改 `auto 65px`（实测 412 行高约 65px，避免滚动逐行改高）。
    - 大快照 `shallowRef`：`VocabPage.items`、`WrongbookPage.items/detail`、`StatsPage.dashboard/pet`、`StatsCalendar.calendar/detail`、`HomePage.pet`。
    - 查询并发：`getStatsDashboard` reviews/cards(当前包)/events/pet 并行；`attachWords` 改一次 `getMany`；`getMinimalStats` 并行 reviews+pet；`HomePage` 剩余额度与到期队列并行；`WordsPage.load` settings/resume/plan/gate 并行。
    - 首启：`writeEntriesInBatches` 默认 2000→500（同事务原子）；JSON.parse Worker 化本轮未做（记入 D-211 后续）。
  - 验证（发布前）：`npm run check` **112 文件 / 649 项全过**（含 `perf-wiring.test.ts` 5 项与 `library.test.ts` 新增前缀读卡测试）；`check:version`（v0.1.25 / changelog 26 条）、`check:pwa` 通过；`NODE_OPTIONS= npm run build` 入口 `assets/index-1EDy-SaM.js`、precache 82 项；`check:browser` 五项全绿（pages 160/0、font-lg 160/0、ui 30 页 0 失败 + 不变量通过、layout3 20 页、portrait-density）。
  - 发布（2026-12-16）：deployment `f44b08e9-cfeb-456d-8712-b26f7ec259c2`（https://f44b08e9.ket2.pages.dev，`ket2.pages.dev` 入口 `assets/index-1EDy-SaM.js` 与 dist 一致）；`check:prod` **12/12**；生产浏览器冒烟 **28/28**；生产新 profile 验证词汇表首批 40 行 + 「显示更多（剩余 42 词）」点击后 80 行；快照 `tests/results/release-0.1.25-20261216-1357/`（all-tests.txt / summary.json / browser-experiment.json / release.json / smoke.json）；回滚目标 `b5f2cda3-8e91-4d3a-a0d3-7ccbbface4c5`（0.1.24，`assets/index-BNEsz_cZ.js`）。
  - 生产性能复测（`tests/results/perf-2026-12-16/comparison.json`；`fix-1280-seeded.json` / `fix-412-seeded-cpu4.json`，同 T-169 方法）：
    - 词汇表 1280@1×（1711 词 + 3000 reviews）：settle **883→403ms**、task **455→237ms**、长任务 **106→0ms**、节点 **1375→575**；第二遍 499→387ms / 265→190ms / 长任务 50→0。
    - 词汇表滚动 412@4×：**26.2→53.3fps**、p95 **54.1→33.4ms**、>50ms 帧 **15→0**、滚动期长任务 **6→0**。
    - 首启：长任务 **14→3**（最大 457→347 / 343→309ms）；就绪 8–9s 受网络波动主导，总 task 相近。
    - 其余：`/stats` 1280 持平（249→261ms settle），4× 第二遍 624→508ms/461→381ms（第一遍波动 ±10%）；首页/设置/错题本在波动范围内；温加载 188→227ms、0 长任务；点击 Event Timing 24–72ms 健康。
  - 遗留（未完成，后续）：4× CPU 下进入词汇表仍约 1.2s task / 3 个长任务（1711 entries 全量读取 + 页面原生渲染；可评估虚拟列表 / 详情延迟加载 / Worker 缓存）；首启 JSON.parse 仍在主线程（Worker 化未做）；其余页面大多 200–300ms task @4× 未逐页深挖。

- [x] **T-171 性能收口：词汇表虚拟滚动 + 词表/首启/池解析 Worker 化（D-212）** — DONE 2026-12-16 · P0 · M
  - 依据：T-170 遗留项；用户要求「完成未完成的内容，不要自己造轮子，要搜索成熟的解决方案！……不要保留技术债！」；D-212。
  - 交付物：
    - [x] `VocabPage.vue` 用 `@tanstack/vue-virtual@3.14.1` 虚拟滚动（官方 dynamic 模式批量 `measureElement` 动态测高、`scrollMargin` 对齐 `.content`、`contain: layout paint style`、内缩焦点环、移除 40 条上限/显示更多）；CSS 同步
    - [x] `vocab.worker.ts` + `vocab-worker-client.ts`；`library.ts` entries 缓存（WeakMap 按 DB + 包/池版本失效，cards 每次实时读取）；worker 不可用/异常回退主线程
    - [x] `content.worker.ts` + `content-worker-client.ts`；`prepareFirstRun` 首启池安装整个 Worker 化（进度节流映射 pool/pool-write）；`platform/http.ts fetchBytes` 支持 AbortSignal
    - [x] `downloadPack` 非 reusePool 路径 Worker 化（池下载/校验/解析/暂存或安装，取消即时 AbortError）
    - [x] `perf-wiring.test.ts` / `library.test.ts` 更新；`npm run check` 全过
    - [x] 0.1.26 构建、`check:pwa`、`check:browser`、部署 Pages、`check:prod`、生产冒烟、生产首启/词汇表性能复测与功能验证
  - 验证（2026-12-16）：
    - 门禁：`npm run check` **112 文件 / 651 项全过**；`NODE_OPTIONS= npm run build` 入口 `assets/index-CEuM-noJ.js`，worker chunks `content.worker-D0fjeKeJ.js` / `vocab.worker-CK1YjU4W`；`check:pwa` 84 项通过；`check:browser` 五项全绿（pages 160/0、font-lg 160/0、ui 30 页 0 失败 + 不变量通过、layout3 20 页通过、portrait-density 通过；日志 `tests/results/release-0.1.26-20261216-1500/browser-gates.log`）。
    - 生产：0.1.26 部署 `58c22a3e-38ef-476c-be8b-61f44bd51d8b`，入口 `assets/index-CEuM-noJ.js`；`check:prod` 12/12、生产浏览器冒烟 28/28；回滚目标 0.1.25 `f44b08e9-cfeb-456d-8712-b26f7ec259c2`（入口 `assets/index-1EDy-SaM.js`）；快照 `tests/results/release-0.1.26-20261216-1500/`。
    - 性能（同种子 1711 词 ket-1500，`tests/results/perf-2026-12-16-0126/`）：412@4× `/words/list` 第二遍 settle **1191→350ms**、task **1163→296ms**、长任务 **2 个 [111,198]→1 个 [148]**、DOM 节点 590→310；1280@1× 第二遍 **387→236ms / 190→63ms**、节点 590→360。首启 412@4× 长任务 **3 个（最大 309ms）→2 个（最大 118ms）**、task 2841→1143ms；1280 首启 **3 个 [89,62,347]→2 个 [81,72]**、task 3152→854ms。
    - 功能（生产 1711 词，`vocab-functional.json`）：首屏只渲染 12 行；滚到底精确定位第 1711 行且与 spacer 底部 delta=0；索引 850 附近定位（845..868）；筛选、详情 Sheet 开/Esc 关、收藏切换且滚动位置保持（30→30）；大字体行高 66.4px 且滚到底正常；console error 0；profile 确认 worker `onmessage` 生效。
    - 已知边界（如实记录）：滚动脚本「1.6s 扫完整个 scrollHeight」在 0.1.25 只有 40 行（≈2.9k px），0.1.26 可滚 104,371px（≈200k px/s），速度量级不可直接比较；同距离测量 412@1× 2000/20000/103997px = 61 / 61 / 51.1fps，412@4× 2000px = 30fps、全量扫动 4.2fps；backend 追踪主因为虚拟行增删触发 `.content` 上 `:has()` 选择器整块样式失效 + headless 软件渲染，改写全站 `:has()` 超出本轮范围未做。`downloadPack` 非 reusePool Worker 成功/取消分支未在真实浏览器换池场景验证（ket-1500 为 reusePool；主线程回退分支有测试覆盖）。
  - 证据：`tests/results/release-0.1.26-20261216-1500/{summary,release,browser-experiment,smoke,vocab-functional}.json`、`all-tests.txt`、`browser-gates.log`；`tests/results/perf-2026-12-16-0126/`。

- [x] **T-172 消除 `.content` 的 `:has()` 结构选择器（D-213，修复虚拟滚动样式失效）** — DONE 2026-12-16 · P0 · M
  - 依据：D-212 记录的滚动性能边界；用户 2026-12-16「继续完成任务吧」；D-213。
  - 交付物：
    - [x] `patterns.css` 13 条 `.content` 相关 `:has()` 换成状态类选择器（`src/ui` 已无 `.content...:has(`）
    - [x] 相关页面根/侧栏补 `content--col-b-plain`/`content--col-b`/`content--detail`/`content--packs`/`col-a--alpha`（18 个页面文件、19 个 `.content--split` 根 + VocabPage `.col-a`）
    - [x] `perf-wiring.test.ts` 增加禁止 `.content` `:has()` 回归断言；版本 0.1.27 + changelog 第 27 条
    - [x] `npm run check`、build、`check:pwa`、`check:browser`、部署 Pages、`check:prod`、生产冒烟、生产性能复测（412@4× 固定 2000px 滚动 + 1711 词功能）
  - 验收：无 `.content` 相关 `:has()`；五项浏览器门禁全绿；生产 1711 词滚动 412@4× 2000px 明显提升且功能无回归；无 console error。**已满足**。
  - 证据（2026-12-16）：
    - 门禁：`npm run check` **112 文件 / 652 项全过**（`tests/results/release-0.1.27-20261216-1608/all-tests.txt`）；`NODE_OPTIONS= npm run build` 入口 `assets/index-AMcoBPy7.js`、样式 `assets/index-CzosvN5Z.css`，precache 84 项且 `check:pwa` 通过；`check:browser` 五项全绿（pages 160/0、font-lg 160/0、ui 30 页 0 失败 + 不变量通过、layout3 20 页通过、portrait-density 通过；日志 `browser-gates.log`）。
    - 生产：部署 `29419413-5e13-472f-92e1-e05b80a76add`（生产入口 `assets/index-AMcoBPy7.js`，`v0.1.27`）；`check:prod` **12/12**、生产浏览器冒烟 **28/28**；回滚目标 0.1.26 `58c22a3e-38ef-476c-be8b-61f44bd51d8b`（入口 `assets/index-CEuM-noJ.js`）；快照 `tests/results/release-0.1.27-20261216-1608/`。
    - 性能（生产 1711 词，412×915，同种子/同脚本/同 profile）：清理旧 Service Worker 缓存并确认加载 0.1.27（样式表 `hasContentHas=false`、状态类 21 处）后，412@4× `/words/list` 2000px **45.2fps**、style recalc **135ms**（0.1.26 同环境 30fps / 586ms；运行时删 `:has()` 实验 50.8fps / 201ms）；8000px **19.2fps**（0.1.26 13.5）、20000px **13.8fps**（0.1.26 11）；412@1× 2000/20000/104000px = **60.7 / 57.4 / 50.2fps**，p95 ≤33.4ms、无 ≥50ms 帧。注：首次复测因 profile 的 SW 仍缓存 0.1.26 得到 28.4fps/612ms，已作废并在清理缓存后复测。日志 `vocab-scroll-cpu4.log` / `vocab-scroll-cpu1.log`。
    - 功能（生产 1711 词，`vocab-functional.json` ok=true）：首屏 12 行；滚到底第 1711 行且与 spacer 底部 delta=0；索引 850 中间定位；筛选匹配；详情 Sheet 开/Esc 关；收藏切换且滚动保持 30→30；大字体行高 66.4px 且滚到底正常；console error 0。
    - 边界（如实记录）：4× CPU 下 8000/20000px 大跨度扫动仍为 13.8–19.2fps（虚拟行创建/重绘与 headless 软件绘制限制），不承诺 4× 下全量 60fps。
  - 证据路径：`tests/results/release-0.1.27-20261216-1608/{summary,release,browser-experiment,smoke,vocab-functional}.json`、`all-tests.txt`、`browser-gates.log`、`vocab-scroll-cpu{1,4}.log`。

- [x] **T-173 UI/UX/PWA 评审修复 P0/P1（D-214）** — DONE 2026-12-16 · P0 · M
  - 依据：2026-12-16 评审 16 项中的 P0/P1（热力对比度、控件描边、金色、manifest 方向、maskable 图标、landmark/跳转、横屏安全区、性能残留核对）；D-214。
  - 交付物：
    - [x] 语义令牌 `--color-heat-0..4`、`--color-control-border`、金色深浅档；热力/日历组件改用语义令牌并加非颜色圆点与可读图例
    - [x] 交互控件描边切到 `--color-control-border`；星标/收藏金色切到 amber-700
    - [x] `orientation: 'any'`；重做 maskable 192/512（brand-700 全幅底、主体 66% 居中安全区，字节异于普通图标）
    - [x] `<main id="main" class="app__main">` + `.skip-link`（`@click.prevent` 聚焦 main、不改 hash 路由）；侧栏 `aria-current="page"`；双导航不同 `aria-label`
    - [x] 横屏 `env(safe-area-inset-left/bottom/right)` 覆盖 rail / content / learn-main / learn-foot
    - [x] 性能残留项核对（D-212/D-213 已覆盖，不重复改造）
    - [x] 回归测试 `src/ui/pages/ux-review-fixes.test.ts`；`npm run check` + `NODE_OPTIONS= npm run build` 通过
    - [x] maskable 生成脚本归档 `content/scripts/build-maskable-icons.py`（D-216，实跑产物与归档图标哈希一致）
  - 追加证据（2026-12-16 0.1.28 发布候选）：`npm run check` 115 文件 / 670 项；`NODE_OPTIONS= npm run build` 入口 `assets/index-MNwfG28C.js`；`check:browser` 五项全过；headed 本地冒烟 5 视口 0 失败；快照 `tests/results/release-0.1.28-20261216-2018/`（部署因外网不可达未上线，见 T-023 / D-216）。
  - 验收：P0/P1 十项全部落地；对比度 ≥ 规范阈值；无布局回归；`npm run check` 通过；本地浏览器冒烟通过（不部署）。
  - 证据（2026-12-16 实测）：
    - `npm run check`：**113 文件 / 662 项全过**；`NODE_OPTIONS= npm run build` 通过；`dist/manifest.webmanifest` `orientation: any`，`icon-maskable-192/512` SHA 与普通图标不同。
    - `npm run check:browser` 五项：`check:pages` 160/0、`check:font-lg` 160/0、`check:ui` 30 页 0 失败（新增 `design/ui-exemptions.json` 3 条 `.opt` borderTopColor 豁免，理由 D-214 控件描边 ≥3:1）、`check:layout3` 20 页通过、`check:portrait-density` 通过（修复行高映射导致的 `reading-passage` 462→486px 越界：课文正文保留 `--lh-prose:1.8`）。
    - Headed Playwright 冒烟（`headless:false`，375/412/768/1024/1280 × home/stats/vocab/packs）：**0 失败、0 console error**；证据 `tests/results/ux-review-2026-12-16.json`（截图临时目录 `%TEMP%\ket2-smoke\`）。验证了唯一 `main#main`、skip link 聚焦可见/回车不改 hash 且焦点落到 main、双端导航 label/aria-current、日历活跃格对比度≥4.5 且带圆点、图例 `role=img`、词汇表虚拟行渲染、所有非首屏图片 lazy/async/尺寸。

- [x] **T-174 UI/UX/PWA 评审修复 P2（D-214）** — DONE 2026-12-16 · P2 · S
  - 依据：2026-12-16 评审 16 项中的 P2（Inter 移除、color-scheme、行高令牌、间距文档纠偏、统计 hero 去重、日历加载态、图片 lazy/尺寸、规范漂移）。
  - 交付物：
    - [x] `--font-sans` 移除 Inter；`color-scheme: light` meta + `:root`
    - [x] 行高六令牌（含 `--lh-prose:1.8`）落地并清掉 CSS 裸数值（留 `inherit`）
    - [x] spec 14 修订：§2.3 令牌表、§2.4 字体/行高、§2.5 间距与 page-pad、§2.12 图标/方向/色彩模式、§3.1/§3.7/§3.8/§3.11、§5、§6
    - [x] `heroMeta` 去掉范围重复 + `.hero__meta { text-wrap: pretty }`
    - [x] 日历加载 `aria-busy` + 状态文案 + 换月保留旧网格降透明度
    - [x] 非首屏 `<img>` 补 `loading="lazy" decoding="async"` 与固定尺寸；首页首屏保持 eager
    - [x] 回归测试与 `npm run check` 通过
  - 验收：P2 八项全部落地；无未预期的视觉/布局回归；`npm run check` 通过。
  - 证据（2026-12-16 实测）：同 T-173；`src/ui/pages/ux-review-fixes.test.ts` 覆盖；`check:pages`/`check:font-lg`/`check:layout3`/`check:portrait-density` 全过；headed 冒烟 0 失败。

- [x] **T-175 词库商店纳入三模块内容包 + 讯飞配置识别修复（D-215）** — DONE 2026-12-16 · P0 · M
  - 依据：2026-12-16 用户反馈「词库商店只有背单词的，没有真题 / 读课文 / 口语」「讯飞服务填写内容无法识别、按钮不可按」；D-215、spec 12 §4.3、spec 15 §6.3.2/§9.1.2/§11.4/§11.6。
  - 交付物：
    - [x] 新增 `src/services/content/store-source.ts`：`listStorePacks` 合并词包与真题 / 读课文 / 口语模块包，返回统一 `StorePack`（保留 `listAvailablePacks` 词包语义）
    - [x] `PacksPage.vue` 新增「专项练习」分组；模块包支持安装 / 更新（各自 `install*PackFromUrl`）、已装打开跳模块首页；描述由服务层给出题数 / 篇数 / 场景数
    - [x] 新增 `src/ui/composables/ise-config.ts` 的 `parseIseConfig`：支持 `KEY=VALUE` / `KEY: VALUE` / 全角冒号 / 空白分隔 / JSON / 标签与值分行
    - [x] `XunfeiPage.vue` 接入新解析；增加「识别不了？手动填写」三个密码输入兜底（手动优先），缺失提示且三项齐全后可保存
    - [x] 新增单测 `store-source.test.ts`（2 项）、`ise-config.test.ts`（6 项）
  - 验收：`npm run check` 通过；`NODE_OPTIONS= npm run build` 通过；本地浏览器冒烟验证商店出现三模块且可安装 / 打开，讯飞页粘贴可识别并启用保存按钮、手动填写可用。
  - 证据（2026-12-16 实测）：
    - `npm run check`：**115 文件 / 670 项全过**（含 `check:layout`、`check:classes`、`check:inline`、`check:css`、`typecheck`）。
    - `NODE_OPTIONS= npm run build`（v0.1.28）通过：入口 `assets/index-MNwfG28C.js`、样式 `assets/index-DcBgE2d4.css`，precache 88 项。
    - Headed Playwright（`headless:false`，412×915，预览 `http://localhost:4173`）**17/17 通过、0 console error**：商店「专项练习」组 3 张卡（KET 阅读 Part 1–5 / A2–B1 阅读课文 / KET 口语场景）均显示「安装」；点击口语包安装成功并切换为「打开」，描述变为「51 个场景 · 120 轮」，点击「打开」跳到 `#/speaking`；讯飞页初始保存禁用，粘贴 `APPID：.../APIKey: .../APISecret：...` 与 JSON 均自动识别并启用保存，未知文本出现「没有识别完整」提示且保存禁用，展开「识别不了？手动填写」填入三项后保存启用且只显示脱敏值。证据 `tests/results/t175-store-xunfei-20261216/report.json` 与三张截图。
    - 发布前门禁（2026-12-16 复跑）：`npm run check:browser` 五项全绿——`check:pages` 5 档 × 32 页 = 160 组合失败 0；`check:font-lg` 160 组合失败 0；`check:ui` 30 页 0 失败 + 页面级不变量通过；`check:layout3` 20 页通过；`check:portrait-density` 通过（3 项已登记豁免）。日志 `browser-gates.log`，明细 `gate-{pages,font-lg,ui}.json`。
    - 生产发布（2026-12-16，用户「好的，执行吧」授权）：版本 0.1.28，`npm run check:pwa` 通过（precache 88 项），构建入口 `assets/index-BVkd5x6P.js`；部署 Pages `ket2` / `main`，deployment `7ba06746-2d81-4561-b19c-184e50feda93`（https://7ba06746.ket2.pages.dev，生产 https://ket2.pages.dev）；`npm run check:prod` **12/12**（版本显示 v0.1.28，入口与本地一致）；生产浏览器冒烟 **28/28**（`smoke.json`）；线上功能 headed 冒烟 **6/6**、0 console error（`smoke-t175.json`：线上商店「专项练习」三模块包 + 讯飞冒号格式识别 + 手动填写启用保存）。回滚目标 `29419413-5e13-472f-92e1-e05b80a76add`（0.1.27，入口 `assets/index-AMcoBPy7.js`）；快照 `tests/results/release-0.1.28-20261216-2023/`。
    - 部署网络记录：本机 Clash Verge TUN / 系统代理节点对 Cloudflare TLS 握手失败，临时停用 TUN 与系统代理走直连完成部署与生产核验，结束后已恢复原代理配置与系统代理开关。
    - 仍未验证：真机 iPhone/iPad/Android、真实讯飞录音评分、双设备长期同步（T-106 / T-104c）。

- [x] **T-176 设计系统体检 + 快改样板：列表页与设置页（D-217）** — DONE 2026-12-16 · P1 · M
  - 依据：2026-12-16 用户拍板「按设计系统体检 + 快改清单执行，先拿列表页和设置页做样板」；D-217、spec 14 §3.6.6/§3.6.8/§3.9。
  - 交付物：
    - [x] 设计系统层：`components.css` 补 `@media (hover: hover)` 交互矩阵、禁用态 cursor、`.list-summary` 列表摘要条、`.card--tint .banner--ok` 区分、`.banner--stack` 多行提示纵向堆叠
    - [x] 列表页样板 `VocabPage.vue`：顶部摘要条 + 清空筛选、错误态 `role="alert"`、操作错误不顶掉列表（页内/Sheet 内 banner）、过滤与字母 chip `aria-pressed`、虚拟行聚合 `aria-label`、移除底部重复计数
    - [x] 设置页样板 `MePage.vue`：保存反馈 banner（ok/error + role + 图标 + 定时器防误清）、存储/导入反馈语义角色、预设与导入模式 chip `aria-pressed`、待确认导入避免双主按钮（`.btn--list` / `.btn--danger`）与溢出修复（`.banner--stack`）
    - [x] spec 14 登记 `.list-summary`、悬停矩阵、设置页反馈与 `.banner--stack`（§3.6.6/§3.6.8/§3.9）
    - [x] 新增回归测试 `src/ui/pages/design-quickfix.test.ts`（4 项）
  - 验收：`npm run check` 通过；`npm run check:browser` 五项通过且 `check:ui` 不新增豁免、不改 baseline；headed 本地冒烟验证列表摘要/清空筛选/保存反馈/单主按钮且 0 console error。
  - 证据（2026-12-16 实测）：
    - `npm run check`：**116 文件 / 674 项全过**；`check:layout` 4517 paths OK、`check:classes` 375 类名未定义 0、`check:inline` 违规 0、`check:css` 裸 px 字号 0 / 跨层覆盖 0 / 非标准断点 0、`typecheck` 通过。
    - `npm run check:browser` 五项全过：`check:pages` 160 组合失败 0、`check:font-lg` 160 组合失败 0、`check:ui` 30 页 553 项 0 失败 + 页面级不变量全过 + **未新增豁免**（仍 61 项既有豁免、baseline 未改）、`check:layout3` 20 页通过、`check:portrait-density` 通过（3 项既有豁免）。
    - headed Playwright 本地冒烟（`headless:false`，412×915 / 768×1024，dev `http://localhost:5173`）两视口全部通过、**0 console error**（证据 `tests/results/design-quickfix-20261216/smoke.json` 与 10 张截图，脚本 `smoke.mjs`）：词汇表初始 `共 82 词` / 0 个清空按钮 → 点「未掌握」后 `筛选后 62 / 共 82 词` + 清空筛选命中区 60×44（412）/64×44（768）、chip `aria-pressed` 切换 → 点清空恢复 `共 82 词`；行长标签 `another，adj. 另一个，未掌握`；页面 0 个可见 `.btn--primary`。我的页初始 1 个可见 `.btn--primary`、tint 卡内无消息 banner；点预设 chip 后出现 `banner banner--ok[role=status]`「已保存」+ 图标，白底 `rgb(255,255,255)` + 薄荷描边（不与 tint 卡底同色），约 1.5s 自动收起；额度填 0 后出现 `banner banner--error[role=alert]` 且输入恢复；坏备份文件出现 alert「文件不是有效的 JSON」；待确认导入合并/替换按钮分别为 `btn--list` / `btn--danger` 且全页仍只有 1 个可见主按钮，提示块 `.banner--stack` 无横向溢出（修复前截图实测被压成窄列并溢出），取消后恢复。
    - 人工看截图：412/768 词汇表摘要条与列表对齐、412 我的页保存 banner 与待确认导入块排版正常；`tests/results/screenshots/pages-2026-12-16/` 五档截图通过。
    - 未验证/未做：未升级版本号、未构建发布、未部署；真机项（T-106）与双设备（T-104c）仍待真实设备；其余页面（错题本、背词设置、词库商店等）未顺手改，待按样板另开任务推广。

- [x] **T-177 设计系统快改推广到其余页面（D-218）** — DONE 2026-12-16 · P1 · M
  - 依据：2026-12-16 用户要求「继续完成其他页面的设计和修改」；D-218、spec 14 §3.9/§6、D-217 样板规则。
  - 交付物：
    - [x] 错误态 `role="alert"` 补齐：Wrongbook / Packs / Parts / Pack / Words / Stats / Result / 三模块首页与报告 / 阅读器 / 口语场景与结果 / 学习页与真题、口语会话页
    - [x] 动态反馈语义：WordSettings 保存/失败 banner、Xunfei message 与状态条、Packs notice 分色、Stats/ExamReport/SpeakingResult 提示、Quiz/Spell 反馈、三模块首页安装与 Sheet 卸载错误；各页 `.banner--warn` 补 `role="status"`；共享组件 `CloudSyncCard` / `PetHouse` / `StatsCalendar` / `ReadingWordCard` 反馈补语义角色
    - [x] 切换控件 `aria-pressed` 与 `aria-expanded`：Wrongbook/Packs 排序、WordSettings 分段与额度 chip、WordsPage 关卡展开、Xunfei 手动填写展开
    - [x] 新增回归测试 `src/ui/pages/design-quickfix-pages.test.ts`（6 项）
    - [x] spec 14 补全站状态语义口径；更新 D-218 验证与 T-177 证据
  - 验收：`npm run check` 通过；`npm run check:browser` 五项通过且 `check:ui` 不新增豁免、不改 baseline；headed 冒烟覆盖四页关键状态 0 console error 并留截图。
  - 证据（2026-12-16 实测）：
    - `npm run check`：**117 文件 / 680 项全过**；`check:layout` 4532 paths OK、`check:classes` 375 类名未定义 0、`check:inline` 违规 0、`check:css` 0 违规、`typecheck` 通过。
    - `npm run check:browser` 五项全过：`check:pages` 160 组合失败 0、`check:font-lg` 160 组合失败 0、`check:ui` 30 页 553 项 0 失败 + 页面级不变量全过 + 豁免仍 61 项且未改 baseline、`check:layout3` 20 页通过、`check:portrait-density` 通过（3 项既有豁免）。
    - headed Playwright 本地冒烟（`headless:false`，412×915 / 768×1024，dev `http://localhost:5173`）两视口全部通过、**0 console error**（证据 `tests/results/design-quickfix-pages-20261216/smoke.json` 与 12 张截图，脚本 `smoke.mjs`）：错题本排序 chip `aria-pressed` 切换正常（3 词夹具）；背词设置 15+ 个 `aria-pressed` 控件、作用范围/拼写/字号/额度 chip 状态正确，点「30」出现 `.banner--ok[role=status]` + 图标「已保存」，额度填 0 出现 `.banner--error[role=alert]` + 图标「每日新词额度要填一个正整数。」；词库商店 3 个排序 chip 状态切换正常、首次使用提示无 fixture 时按条件隐藏；讯飞页顶部状态条 `role=status`，粘贴不完整配置出现 `role=status` 提示，展开手动填写 `aria-expanded=true` 且 3 个密码框出现、填完三项保存按钮启用。
    - 人工看 412/768 截图：错题本、背词设置（默认/保存成功/错误）、词库商店、讯飞服务排版正常，无溢出或遮挡。
    - 未验证/未做：未升级版本号、未构建发布、未部署；真机项（T-106）与双设备（T-104c）仍待真实设备。

- [x] **T-178 剩余技术债清理（D-219）** — DONE 2026-12-16 · P1 · S
  - 依据：用户要求「还有啥未完成的和技术债吗？有就完成他们」；D-219、spec 09 §2.3 / AC-T05、T-128 备注。
  - 交付物：
    - [x] `public/favicon.svg` 底色/字形对齐品牌令牌 `#0D3B2E` / `#CFE7DB`
    - [x] 新增 `src/services/system/retention.ts`：365 天过程明细清理，保留 cards/reviews/汇总事件与宠物结算；启动后台执行、每天最多一次、失败静默
    - [x] `src/ui/composables/useApp.ts` 启动后触发保留清理
    - [x] 新增 `src/services/system/retention.test.ts`（2 项）；`ux-review-fixes.test.ts` 增加 favicon 断言
    - [x] spec 09 §2.3/§6/§7 同步；D-219 记录
  - 验收：`npm run check` 通过；不破坏同步/备份/统计口径；清理测试覆盖明细删除与汇总保留。
  - 证据（2026-12-16 实测）：`npm run check` **118 文件 / 683 项全过**（`retention.test.ts` 2 项、favicon 断言通过；`check:layout` 4534 paths、`check:classes` 375 类名、`check:inline`/`check:css` 0 违规、`typecheck` 通过）。

- [x] **T-179 识别关答对直接进入下一关（D-221）** — DONE 2026-12-17 · P1 · S
  - 依据：2026-12-17 用户反馈「背单词-识别卡，选择正确之后，不需要显示正确提示，直接进入下一关」；D-221、spec 01 §3.2、spec 12 §4.7、spec 14 §4.1。
  - 交付物：
    - [x] `QuizPage.vue` 去掉答对 banner 与 1400ms 定时器，保存成功后立即 `goNext()`
    - [x] 保留答错反馈、首答单次评分、保存失败重试；`feedback` 收敛为 `'bad' | ''`
    - [x] spec 01/12/14 同步；`recognition-variant-wiring.test.ts` 增加断言；`design-quickfix-pages.test.ts` 去掉旧 ok banner 断言
  - 验收：`npm run check` 通过；浏览器验证识别关答对无正确提示并立即进入下一关；不破坏答错/跳过/结果页。
  - 证据（2026-12-17 实测）：`npm run check` **118 文件 / 684 项全过**；`NODE_OPTIONS= npm run build` 通过（入口 `assets/index-BNzTa5Ba.js`、样式 `assets/index-Bc-XqvGK.css`，precache 88 项）；`check:pwa` 通过；headed 本地冒烟（`tests/results/release-0.1.30-20261217-0009/smoke-recognition.mjs`）选对后 126ms 内跳转 `#/learn/ket-core-parts/card?...`，全程未出现「答对了」，0 console error；生产部署 0.1.30（deployment `85a11393-60b5-4ae0-954f-5af4d137e9cc`），`check:prod` **12/12**、生产浏览器冒烟 **28/28**；`check:pages` 160 组合 0 失败、`check-ui --page quiz` 19 项 OK（单页逻辑改动采用定向门禁，未等待全量 `check:browser`）。

- [x] **T-180 UX 交互审计问题修复（D-222 / D-223，手机 + 平板）** — DONE 2026-12-17 · P1 · M
  - 依据：2026-12-17 用户要求修复 UX 诊断报告全部问题，并补做平板端诊断；D-222、D-223；`docs/spec/12` §4.3/§4.10/§4.13/§4.14/§4.16/§8、`docs/spec/14` §2.4/§2.6.1/§3.4/§3.6.5/§3.14/§4.2、`docs/spec/04` §3.3、`docs/spec/10`。
  - 交付物：
    - [x] 工程术语清除：错题本 / 背词设置 / 我的页 / 学习页跳过与降级提示（`WrongbookPage`、`WordSettingsPage`、`MePage`、`LearnShell`、`SpellPage`、`ReadPage`、`ReadingReaderPage`、`SpeakingSessionPage`）
    - [x] 阅读器逐词热区：`--lh-prose` 1.8→2.2、`.sent__w` 命中高度 45–46px（`tokens.css`、`components.css`）；进入页不再自动滚到当前句（修 375 大字体首块裁切）
    - [x] 口语对话页去掉重复「开始说」主按钮，空闲/录音中麦克风为唯一操作（`SpeakingSessionPage.vue`）
    - [x] 真题 / 读课文 / 口语首页卸载入口改为图标 + 文字「卸载」83×44（`ExamHomePage`、`ReadingHomePage`、`SpeakingHomePage`）
    - [x] 词汇表首字母筛选默认折叠为「首字母：全部」触发 chip（14 行可见，原 6 行）；展开后 21 个字母按钮 44px、A–Z 全部可见（`VocabPage.vue`）
    - [x] 词库商店状态词统一（已安装 / 未安装 / 使用中）与卡片标题完整换行（`PacksPage.vue`、`components.css`）
    - [x] 学习页「减 1 / 加 1」改为「今日新词 −1 / +1」并允许窄屏换行（`LearnShell.vue`）
    - [x] 跳过提示文案统一（`LearnShell.vue`、`SpellPage.vue`）
    - [x] 平板端诊断与修复（D-223）：统计洞察区单列 + 1024 今日条表面底；词汇表列宽重分配（`content--vocab`：筛选 250/220、列表 438/380/424、详情 240）+ 筛选 chip 换行；词库商店 1024 横屏两列 596+260（消除 275px 空列）；学习页 ≥768 网格 `align-items: stretch`（口语回应区贴底）；首页宠物按钮不折行 + 768 隐藏装饰星标；我的页品牌卡标题纵排
    - [x] 新增回归测试 `src/ui/pages/ux-interaction-audit-fixes.test.ts`（10 项），更新 `ux-review-fixes.test.ts` 行高断言
    - [x] 文档同步：spec 12 / 14 / 04 / 10、D-222 / D-223 验证、TASKS.md
  - 验收：`npm run check` 通过；`npm run check:browser` 五项通过且不新增豁免、不改 baseline；本地冒烟覆盖改动页、0 console error 并留截图。**已满足**。
  - 证据（2026-12-17 实测）：
    1. **静态门禁**：`npm run check` **119 文件 / 694 项全过**（含新增 `ux-interaction-audit-fixes.test.ts` 10 项；`check:version` / `check:layout` / `check:classes` / `check:inline` / `check:css` / `typecheck` 全过）。
    2. **浏览器五项门禁**（`npm run check:browser`，实际执行）：`check:pages` 5 档 × 32 页 = **160 组合失败 0**；`check:font-lg` **160 组合失败 0**（首轮 375 reading-passage「首块被吸顶栏裁切」→ 去掉载入时自动 `scrollToCurrent()` 后复测通过）；`check:ui` 30 页 **547 项 0 失败** + 页面级不变量全过 + 豁免仍 **61 项**且 baseline 未改（未参与比对 24 项，其中 `speaking-session.btnPrimary` 生产不可见——空闲/录音中由麦克风承担唯一主操作，已人工确认，D-222）；`check:layout3` 20 页三端结构均不同；`check:portrait-density` 通过（既有豁免 3 项：home / parts / speaking-result）。
    3. **手机档实测**（`delivery/ux-audit-20261217/data/verify-fixes.json` 与 `shots/mobile-after/`，412×915 + 375×667 带夹具）：错题本 / 背词设置 / 我的页用户可见文案 0 处旧工程词，存储行「已用 24.1 MB / 可用 6.0 GB · 还没开启长期保留」；阅读器 76 个词按钮 minH **45px**、无横向溢出；口语对话页可见 `.btn--primary` **0**、底栏仅「跳过这一轮」+ 麦克风「开始录音」，无「开始说」；三模块首页卸载按钮「卸载」**83×44**；词汇表折叠态 14 行可见、展开态 21 个字母按钮 44px、选 A 后自动收起并显示「筛选后 3 / 共 82 词」；词库商店 tab/chip 为「已安装 / 未安装 / 使用中」、长标题 `white-space: normal` 完整显示、旧状态词 0；学习页额度按钮「今日新词 −1 / +1」115×44；375 四页 0 溢出；采集全程 **0 console error/warning**。
    4. **平板档实测**（`delivery/ux-audit-20261217/data/tablet-report.json`、`scripts/tablet-measure.mjs` 与 `shots/tablet/after-*.png`，768×1024 / 1024×768 / 1280×800 共 21 页）：统计 `.stats-insights` 宽 430/360/404（原 240/200/225），热力卡同宽；词汇表列宽 250+438 / 220+380+240 / 220+424+240，`vlist__meta` 宽 162/131/154（原 54/36/50），筛选 chip 换行不溢出；词库商店 1024 列表 596 + 辅助栏 260（原 339 + 空列 275）；首页宠物按钮 75×44 单行、名字单行；我的页标题/副标题上下两行；学习页竖屏列拉伸后口语回应卡贴底（after-768-speaking-session 截图）。平板采集 0 横向溢出、0 console error。
    5. **未做 / 未验证**：T-180 当时按 D-222 未升版本、未构建发布、未部署；上述改动已随 T-181 / 0.1.31 上线（D-224）；真实麦克风 / 讯飞评分 / 真机字体缩放 / 读屏与键盘仍归 T-106；`tests/results/screenshots/` 与 `pages/font-lg/ui` 结果文件已按门禁重跑更新。
  - 未覆盖 / 待确认：无。

- [x] **T-181 PWA 更新机制优化（D-224）+ 0.1.31 发布** — DONE 2026-12-17 · P1 · M
  - 依据：2026-12-17 用户追问「点更新没反应 / 更新记录没有 / 是否没按部署文档部署」并要求「参考成熟 PWA 更新机制、秒速无痕、不要造轮子」；D-224；vite-plugin-pwa 官方 Auto Update 与 Periodic SW Updates 文档；`docs/spec/11` §4.8。
  - 交付物：
    - [x] `src/shell/pwa.ts` 改用官方 `virtual:pwa-register`（workbox-window），删除手写注册/controllerchange/hadController/HTML 兜底
    - [x] 官方周期检查片段（60 秒 + visibilitychange + focus + online + SPA 路由切换 + 启动 300ms 探测，5 秒节流，no-store 抓 sw.js 后 `reg.update()`；update 后 450ms 观测 updatefound 防误报 latest）
    - [x] `App.vue` 自动刷新改排除法（学习四关/真题练习模拟考/口语对话/结果奖励/阅读器/商店与详情不打断），安全页 400ms 静默刷新、不弹「正在更新」
    - [x] 版本 0.1.31 + changelog 更新记录（汇总 D-222/D-223/D-224）
    - [x] `src/shell/pwa.test.ts` 重写为 D-224 断言（4 项）
    - [x] 更新速度优化：`vite.config.ts` `inlineDynamicImports: true` 单包输出（预缓存 88 → 17 项）+ `public/_headers`（`/assets/*`、`/workbox-*.js` immutable；`/sw.js` no-cache）
    - [x] 按 `docs/spec/11` §4.8 发布：发布快照、构建、`check:pwa`、部署、`check:prod`、生产冒烟、旧 0.1.30 客户端更新实测
    - [x] 文档同步：spec 14 §3.9、spec 10 §4.1/§10.7、spec 11 §4.2.1、D-224 验证、TASKS/top 总览
  - 验收：`npm run check` 通过；生产 0.1.31 上线，`check:prod` 全过、生产冒烟全过；旧版本 profile 上验证自动/点按更新无 console error。**已满足**。
  - 证据（2026-12-17 实测，快照 `tests/results/release-0.1.31-20261217-1238/`）：
    1. **静态门禁**：`npm run check` **119 文件 / 694 项全过**（`check:version` v0.1.31 / changelog 32 条、`check:layout` 4873 paths、`check:classes` 376 类名、`check:inline` / `check:css` 0 违规、`typecheck` 通过）。
    2. **构建与 PWA**：`NODE_OPTIONS= npm run build` 通过（入口 `assets/index-GdGfsjhQ.js` / 样式 `assets/index-CvhM4M3I.css`，precache **17 entries / 1821.63 KiB**，原 88 entries）；`npm run check:pwa` 通过。
    3. **部署**：`wrangler pages deploy dist --project-name=ket2 --branch=main`（去掉失效本地代理后成功）→ deployment `e4313f44-08fa-46f6-8ec7-9e3ff4c0bc8e`（https://e4313f44.ket2.pages.dev / https://ket2.pages.dev）；生产响应头实测 `/assets/index-GdGfsjhQ.js` → `Cache-Control: public, max-age=31536000, immutable`，`/sw.js` → `no-cache, must-revalidate`；`dist` 无 `.env`。
    4. **发布后校验**：`npm run check:prod` **12/12**（入口一致、版本显示 v0.1.31、池 manifest/包/音频/图片/sw.js 正常、缺失 404 正确）；生产浏览器冒烟 **28/28**、0 console error（`prod-smoke.json`）。
    5. **真实旧客户端更新**（`prod-old-client-update.mjs/json`，持久化 Chrome profile，初始 `index-BNzTa5Ba.js` / v0.1.30 / SW activated / 83 缓存）：重新打开生产首页后 **5863ms** 自动静默切到 `index-GdGfsjhQ.js`（loads 2、同 hash `#/`、0 toast、0 console error）；进「我的」显示 v0.1.31，更新记录 Sheet 顶部为 0.1.31 条目。
    6. **新版本生产实测**（`prod-new-sw-check.mjs/json`，全新 Chrome profile）：SW 从注册到 activated + 接管 **3137ms**（旧 88 条版本在慢网下 >75 秒仅缓存 39/88 未激活）；「检查更新」**778ms** 返回「已是最新版本 当前 v0.1.31」；更新记录显示 0.1.31 标题与条目。
    7. **本地更新端到端**（`pwa-update-e2e2.mjs`，本地静态服务真实构建产物 + 改写 sw.js 模拟发版）：安全页 `#/me` 聚焦触发后 **1558ms** 静默刷新（0 toast，仍 `#/me`）；排除页 `#/packs` 不刷新（loads 不变），切回首页后 **540ms** 自动刷新；手动「检查更新」**1333ms** 完成刷新并出现「发现新版本」提示；全新安装 loads=1 不自动刷新（D-173 由 workbox-window `isUpdate` 原生保证）；全程 0 console error。
    8. **池校验**：`2026.12.11.3` count 24079 / sha256 `299d5623…a330` / gzip 3,655,472 bytes（≤4MB），`pack-files.test.ts` 在 `npm run check` 通过，`check:prod` 校验线上 manifest 200。
    9. **未做 / 未验证**：`wrangler rollback` 未演练；真机 T-106 仍 BLOCKED；Cloudflare 传播瞬时差未重复测。
    10. **Git**：实现与快照提交 `a0923ca`，已推送 `origin/feat/s3-foundation`（`c743cb9..a0923ca`，无 force）。
  - 未覆盖 / 待确认：无。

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

### 5.1 下一阶段：三模块（P0 收口后按 D-174 顺序执行）

> 拆分依据：`delivery/ai-20261214/下一阶段调研-剩余工作与分工.md` §4.4（2026-12-14 用户批准写入）。
> 四条线：**A 内容管线**（`content/`、`public/content/`）/ **B 服务与数据层**（`src/core`、`src/services`、`src/platform`、`src/modules`）/ **C 前端**（`src/ui`、`src/shell`）/ **D 门禁与验收**（`scripts/`、`tests/`、`design/`）。
> 规则：同一模块内 **契约 → 服务 → 页面 → 门禁** 串行；一次只允许一个 `DOING`；没有验收标准不开工。
> **执行顺序（本轮）**：T-149 → T-163 → T-150 → T-162 → T-151 → T-152 → T-153 → T-154 → T-155 → T-156 → T-157 → **T-165（技术债与未覆盖项清理，用户 2026-12-15 要求）** → T-158 → **T-166（首页「词库」区重设计，用户 2026-12-15 要求）** → T-159 → T-160 → T-161。

- [x] **T-149 P0 前置：决策 + 规格细化 + 原型 + D-098 调研** — DONE 2026-12-14
  - 依赖：用户拍板（2026-12-14 已给）
  - 依据：D-174～D-182；`delivery/ai-20261214/下一阶段调研-剩余工作与分工.md`
  - 交付物：
    - [x] 决策入 `DECISIONS.md`（D-174～D-182）
    - [x] 三模块 HTML 原型（26 屏 × 三端，`design/preview/2026-12-14-modules/`）
    - [x] 用户按屏反馈的两处修正（横屏三列对齐、答题卡题号居中）与四项拍板（hero 出图 / 配图档位 / 六项导航 / 完形行内输入）落到原型与 D-177～D-181
    - [x] 规格细化：`docs/spec/02` §10、`03` §10、`04` §10（P0 定稿：题型清单、JSON 最终字段、store 名与字段、错题与统计口径、完成与结算口径）
    - [x] spec 14 登记：§2.6.1 三端骨架表、§2.8 `--ill-question`、§3.11 六项导航与三个 hero 变体、§3.14 新组件、§4.2 三模块页面、§4.3 导航口径
    - [x] D-098 调研报告：`delivery/ai-20261214/前端交互调研-英语学习App与开源实现.md`（369 行；结论入 D-182）
  - 验收：规格可施工（每条任务都有验收标准）；`npm run check` 通过；调研结论带真实链接，查不到标「未核实」。**已满足**。
  - 证据（2026-12-14）：`npm run check` 68 文件 / 289 项全过；原型三端实测 111 画框 0 错误 0 违规（`%TEMP%\ket2-proto-shots2\report.json`）。

- [x] **T-163 生产 CSS 修正与回归** — DONE 2026-12-14
  - 依赖：T-149
  - 依据：D-181；`docs/spec/14` §3.14/§6
  - 交付物：
    - [x] 横屏三列顶对齐：`src/ui/components.css` 的 34px 顶距限定为 `.content--float.content--split > .col-b, .col-b--detail`（只有压在 hero 上的上浮页才避让）
    - [x] 横屏三列落位：`src/ui/patterns.css` 按 `.col-a` / `.col-b` / `.col-b--detail` 显式落位；两列页（主区 + 辅助栏）用 `:not(:has(> .col-b))` 保持原样
    - [x] `patterns.css` 商店规则 `:has(.pack-group)`：实测商店页只有 `col-a` + `col-b--detail`（无真实 `col-b`），不受影响，**无需改**
    - [x] 状态块在分栏页跨满所有列 → 真题模块首页已落地（T-152：`patterns.css` 的 `.app[data-state] .content--split > .state-view { grid-column: 1 / -1 }`；768 / 1024 实测跨满）；阅读 / 口语页面落地时沿用
    - [x] `.learn-foot` 多按钮口径 → 真题练习 / 模拟考已落地（T-152：`patterns.css` 的 `.learn-foot:has(> .btn + .btn + .btn) > .btn`；375 大字体档实测三个按钮不截断）
    - [x] 768 档首页 `.mod-card` 空壳：**已复核**（T-152 首页真题入口用 `.mod-card`，同栅格不套四模块态最小高度；768 三行等高 76px，1024 三列等高，无空壳）
  - 验收：1024×768 浏览器实测三列顶对齐；`npm run check` 通过。**已满足**。
  - 证据（2026-12-14）：
    - 改前（`%TEMP%\ket2-prod-cols-before.json`）：1024×768 首页 `col-a top 268 / col-b top 526 / col-b--detail top 268` —— 侧栏被压进第 1 列、叠在主区下方，右侧辅助栏落在第 2 列，第 3 列留空。
    - 改后（`%TEMP%\ket2-prod-cols-after.json`，重新 `npm run build` 后实测）：三列 top 均为 268，顶对齐；768×1024 两列 top 均为 268、辅助栏隐藏。
    - 原型三端复测 111 画框 0 错误 0 违规，结构签名仍为 1 / 2 / 3 列。
    - **未覆盖**：实测时 4 条路由都渲染首页（全新 profile 无池无包，应用回到首页），因此「无 hero 的 lightbar 内页」只在原型（同一套生产 CSS）验证，未在生产构建上逐页实测。

- [x] **T-150 真题 a：题库 schema 与内容转换** — DONE 2026-12-14
  - 依赖：T-149
  - 依据：D-176（题库真源 / 本轮范围 / 图片 / 弯引号）、D-175（内容落各自 store）、`docs/spec/02` §2/§10
  - 交付物：
    - [x] `content/scripts/build-quiz-pack.mjs`：`questions.json` → 题库包（part 1–5，214 题）；ASCII 引号规范化；`image` 裸名 → `media` 键；校验 qid 唯一、answer 合法、`setId` 引用完整、完形 `gaps` 与 `[[n]]` 对应
    - [x] 题目图片转独立资源（74 张），来源与许可写 `content/source/NOTICE-KET-quiz.md`
    - [x] 差异报告：包内 226 题与 JSON 221 题的差异、缺题干的题、听力 7 题后置清单
    - [x] 校验脚本 `content/scripts/check-quiz-pack.mjs` 与报告落 `content/reports/`
  - 验收：214 题全部通过校验；产物结构可被 `services/content` 安装链路读取；`npm run check` 通过。**已满足**（读取顺序已复核；quiz 契约断言归 T-151，见证据）。
  - 证据（2026-12-14）：
    - 构建：`node content/scripts/build-quiz-pack.mjs` → 214 题 / 5 Part（p1 192、p2 8、p3 6、p4 7、p5 1）/ 74 图（1,244,370 B）/ `pack.json` 239,246 B / sha `c0481688e0ae…`；重跑 sha 一致。
    - 校验：`node content/scripts/check-quiz-pack.mjs` → 51 项检查 0 错误、18 条数据告警（q109–q126 `answerText` 为空，判分以 `answer` 下标为准）。反向用例 6 条全部被拦（answer 越界、`setId` 悬空、完形空位缺失、媒体缺文件、弯引号残留、sha 不符），未改动副本通过。
    - 与源数据一致性：`pack.questions` 与 `questions.json` part 1–5 规范化后逐字节等价（键序一致）；弯引号替换 ’×30、“×19、”×19（34 个字符串）；`questions.json` sha `1599fc83…` 与 `content/source/README.md` 登记一致。
    - 安装链路读取顺序：manifest → `manifest.path` → rawBytes / sha256 → pack 身份（bankId / version / schemaVersion / title / count）已复核；`assertPack` / `assertPackManifest` 的 quiz 分支尚未实现，归 T-151。
    - 差异报告 `content/reports/quiz-pack-source-diff-2026.12.14.1.json`：226（包，按题/按空计）− 221（JSON，按对象计）= 5 只来自计数口径，逐题比对（选项 / 答案 / 图片 / 空位 accept / 文本块）0 差异；因缺题干剔除 0 题；听力 7 个对象（l3s1、l3s1q1–q5、l4s1）后置清单已列。
    - 报告：`content/reports/quiz-pack-build-2026.12.14.1.json`、`content/reports/quiz-pack-check-2026.12.14.1.json`。
    - `npm run check`：68 文件 / 289 项全过（`check:layout` 3388 路径 OK、`check:version` v0.1.23 OK）。
    - **落盘位置说明**：产物落 `public/content/quiz/ket-reading-2026/2026.12.14.1/`，未放 `public/content/packs/`——后者被 `src/services/content/pack-files.test.ts` 全量扫描并要求词包契约（`words` 非空 + `poolRef`），quiz 包放进去会让 `npm run check` 失败；T-151 扩展契约后用 `--out=public/content/packs` 重新发布。（2026-12-15 T-151 已按此发布到 `public/content/packs/ket-reading-2026/2026.12.14.1/`，旧目录保留待拍板，见 T-151 证据第 6 条。）
    - **未改文档的发现**：`docs/spec/02` §10.1 写 part 2/3/4 有「4 个文本块 + 18 题」，实测本轮范围内是 3 个（r2s1 / r3s1 / r4s1）+ 18 题，第 4 个是听力 l3s1（后置）；未擅自改文档，待用户拍板。
    - **未核实**：74 张图的逐张上游出处未在源数据中记录（`content/source/NOTICE-KET-quiz.md` 已标「未核实」）；68/74 与 `public/content/images/w/` 逐字节相同，6 张（keys、biscuits、climate_change、emergency_exit、rubbish_bin、nuts）只在 V1 包内。
    - 源数据异常（仅记录，未改源）：V1 包 `l2` 的 `no=2` 与 `r2` 重复，脚本按 `aud_l4s1` 推导为 part 11。

- [x] **T-162 三模块 hero 素材生产** — DONE 2026-12-14
  - 依赖：T-149
  - 依据：D-177（按 hero 渲染尺寸出图；工具最小输出限制与流程）
  - 交付物：
    - [x] 6 张 hero 整图：`hero-exam-m/t`、`hero-reading-m/t`、`hero-speaking-m/t`（@2x，手机 750×392、平板 1536×520）
    - [x] 人眼看图确认：无裁切、主体不被上浮内容压住、左侧留给标题文字
    - [x] CSS 变体 `.hero--exam` / `.hero--reading` / `.hero--speaking` 登记进 spec 14 §3.11（T-149 已登记；本次落地 CSS）
  - 验收：图片尺寸与 hero 渲染尺寸一致（@2x）；三端截图人眼确认；`check:pages` 无破图。**已满足**（`check:pages` 未覆盖：页面尚未落地，归 T-152；以三端浏览器实测替代）。
  - 证据（2026-12-14）：
    - 素材：`assets/generated/hero-{exam,reading,speaking}-{m,t}@2x.webp` 6 张；手机 750×392（10,088 / 8,150 / 7,622 B），平板 1536×520（15,974 / 15,672 / 16,238 B）。按 hero 宽高比生成（2656×1388 / 3302×1118）后 LANCZOS 缩放，不裁切不拉伸（宽高比误差 < 0.02%）。
    - 构图实测（深色主体像素包围盒）：主体 x ≥ 57%；底边距 hero 底（1x）手机 138 / 134 / 150px（安全线 140），平板 200 / 186 / 210px（安全线 204）。口语麦克风底座在安全线内 10 / 6px。
    - 三端浏览器实测（生产 CSS + 真实 `.content--float.content--split` 结构，375×667 / 768×1024 / 1024×768）：9/9 加载成功（手机档 750×392，平板与横屏档 1536×520），主体全部在 hero 内，与上浮内容重叠 0px；横屏按 `cover` 竖向居中裁切，主体顶边距 hero 顶 19–28px。
    - 人眼看图：三端截图逐格确认标题可读、主体完整在右侧、左侧留白。
    - CSS：`src/ui/components.css` 三个变体（手机档 + `@container app (min-width: 768px)` 平板档，90deg 压暗渐变），`src/ui/patterns.css` 高度 196 / 260px；`npm run check` 68 文件 / 289 项全过（`check:css` 跨层与断点白名单通过）。
    - NOTICE：`assets/generated/NOTICE-generated-images.md` 新增「三模块 hero」小节（尺寸、构图实测、prompt 摘要、生成轮次）。
    - **标识（已解决，2026-12-15）**：生成工具在右下角叠加「AI生成」标识，T-162 出图时原样保留并标「待用户拍板」。2026-12-15 用户明确要求去除（D-185）：六张图全部去除——标识框内用调和（拉普拉斯）插值按周围背景重绘、加匹配噪声并羽化，框外只做同质量重编码；尺寸不变（750×392 / 1536×520），体积 10,088 / 8,150 / 7,622 / 15,974 / 15,672 / 16,238 B → 11,270 / 9,116 / 8,558 / 17,906 / 17,672 / 17,992 B。`assets/generated` 全部 @2x 素材逐张扫过右下角，其余未发现标识。其余素材未改动。
    - 原始生成图未入库（临时目录）；候选 16 张，最终选用第 3 轮。去除标识前的六张 @2x 备份在临时目录（未入库）。

- [x] **T-151 真题 b：包契约扩展 + quiz 服务 / 判分 / 会话 / 错题** — DONE 2026-12-15
  - 依赖：T-150
  - 依据：D-175、D-183、`docs/spec/02` §3/§4/§6/§10
  - 交付物：
    - [x] `core/pack.ts` 按 `modules` 分派（`quiz` 分支），不再要求 `words` 非空
    - [x] `core/quiz.ts`：判分（mc3 / 匹配 / 完形 `accept` 规范化）、会话状态机（`draft → submitting → submitted`）、计时（真实活跃时间、暂停停表、按绝对时间恢复）
    - [x] `services/quiz/*`：会话保存/恢复、答案自动保存、提交锁定、错题聚合（`module=quiz`）、events（opId 幂等）
    - [x] 「加入背词」跨模块服务（目标词库建/复用 `w:` 卡，不共享 FSRS）
    - [x] `services/stats.ts` 扩展 `module='quiz'`（口径见证据第 3 条：走 events 适配器，`isScopedReview` 保持只认 words）
  - 验收：`AC-Q01`～`AC-Q07`（spec 02 §8）单测覆盖；`npm run check` 通过。**已满足**。
  - 证据（2026-12-15）：
    1. **门禁**：`npm run check` **72 文件 / 338 项全过**（`check:version` v0.1.23、`check:layout` 3479 路径、`check:classes` 22 文件 291 类、`check:inline` 0 违规、`check:css` 0 债、typecheck、vitest）；`NODE_OPTIONS= npm run build` 通过，`npm run check:pwa` ok（预缓存 53 项，不含 `content/**`）。新增测试 49 项：`core/quiz` 16、`services/content/quiz` 11、`services/quiz/session` 11、`services/learning/add-words` 4、`core/pack` +5、`platform/idb` +1、`services/stats` +1。
    2. **AC 对应**：
       - `AC-Q01`：`services/quiz/session.test.ts`「autosaves answers, flags, skips and position, and restores them after exit」——改答案、标记、跳过（清答案并标注）、位置保存，退出后 `getQuizSession` / `loadQuizSession` 原样恢复；「看解析」是页面行为，题目与解析随 `loadQuizSession` 返回。
       - `AC-Q02`：「mock exam timing」3 项——暂停停表、恢复保留剩余时间、重进按绝对时间算剩余、提交后拒绝改答案/标记/跳过/暂停。
       - `AC-Q03`：会话与计时落 `quizSessions`，刷新/关闭后从库恢复；断网不影响本地库（无网络写路径）。
       - `AC-Q04`：「report and wrong book」2 项——成绩含总分/正确率/用时/已答/未答/各 Part 得分/错题快照；`listQuizWrongs` 按 qid 归并次数、最近时间与最新快照。
       - `AC-Q05`：「pack update (AC-Q05)」+ `services/content/quiz.test.ts`「keeps the previous version questions…」——旧会话读旧版本题并按旧答案判分，新会话用新版本，已交成绩保留 `packVersion`。
       - `AC-Q06`：「never writes cards or reviews」（整轮会话后 cards/reviews 均为 0）+ `add-words.test.ts` 4 项（只建空卡、已有卡不动 FSRS、opId 幂等、拒绝真题包）。
       - `AC-Q07`：「submits … locks the answers」——重复提交返回 `duplicate` 且 `submit` 事件仍 1 条；同 opId 重放不重复写。
    3. **与任务描述的偏离（已记 D-183）**：`isScopedReview` 保持只认 `words`——D-175 第 3 条规定真题不写 reviews，放宽后没有数据可放；`module='quiz'` 的统计改由 `events(quiz/submit)` 适配器提供（完成套数、正确率、各题型得分、薄弱题型），`getStatsDashboard().modules` 的 `exam` 变为 `available: true`。`docs/spec/02` §10.3 的「`quizQuestions` 键 = qid」改为 `packId@version:qid`（qid 只在题库内唯一 + 旧会话继续旧版本）；会话增加 `packVersion` / `updatedAt` / `runningSince` / `skipped`；完形每空 1 点；完形规范化增加弯引号折 ASCII。
    4. **题库包发布**：按 T-150 证据里的计划用 `node content/scripts/build-quiz-pack.mjs --out=public/content/packs` 发布到 `public/content/packs/ket-reading-2026/2026.12.14.1/`（214 题 / 74 图 / pack sha `c0481688e0ae…`，与 T-150 产物逐字节一致）；`check-quiz-pack.mjs --dir=…` 51 项 0 错误、18 条数据告警；`pack-files.test.ts` 改为按 `modules` 分派并核对包内图片齐全。报告写到临时目录，**未覆盖** T-150 的 `content/reports/quiz-pack-*.json`。
    5. **词包侧共存**：`getInstalledPack` / `listPacks` / `getPack` / `listAvailablePacks`（本地独有包）/ `ensureStarterPack` / 统计 `resolvePack` 全部按 `modules` 只认词包，真题包进了同一个 `packs` 店也不会让词库商店、首页或统计崩或串（`services/content/quiz.test.ts`「keeps quiz packs out of the word-side catalog」）。
    6. **未覆盖 / 待拍板**：
       - `public/content/quiz/`（T-150 落盘）仍在，与 `packs/` 下副本逐字节相同；未删旧目录，也未改 T-150 脚本默认路径、NOTICE 与报告（属 T-150 内容管线资产）——请用户拍板是否清理。
       - 真题包的卸载 / 更新暂存 / 回滚未做（`update.ts` 仍是词包专用；T-152 页面清单里没有入口）。
       - 题目配图离线缓存未做（Workbox 不缓存 `content/**`）；页面按 `quizMediaUrl(baseUrl, path)` 取图，`baseUrl` 存在包记录里。
       - 「可用题库」来源未做：`pack-catalog.json` 只收词包（`build-pack-catalog.mjs` 会把真题包记为 skipped），T-152 模块首页需决定用常量还是新增真题目录。
       - IndexedDB 1 → 2 升级只在 fake-indexeddb 验证（`platform/idb.test.ts` 新增升级用例）；浏览器/真机未验证。
       - 统计页 `src/ui/pages/StatsPage.vue` 未改：真题 Tab 已解锁，但内容区仍按 `isWords` 显示「即将开放」占位——归 T-105 统计页适配。
       - `docs/spec/15` 契约与错误码表未补（归 T-153）；本任务新增的稳定 `message`：`quiz pack not installed: <packId>`、`quiz part not found: <partId>`、`quiz session not found: <id>`、`quiz session is not editable: <status>`、`quiz session cannot move from <a> to <b>`、`quiz question not in session: <qid>`、`quiz question not found: <qid>`、`quiz question is not answerable: <qid>`、`quiz answer does not match question: <qid>`、`quiz session has no questions`、`mock session requires a positive durationMs`、`quiz result not found: <id>`、`pack is not a word pack: <packId>`。

- [x] **T-152 真题 c：练习 / 模拟考 / 成绩报告页面** — DONE 2026-12-15
  - 依赖：T-151、T-162、T-163
  - 依据：`docs/spec/02` §3/§4/§7/§10、`docs/spec/14` §3.2/§3.11/§3.12/§3.14/§4.2、`design/preview/2026-12-14-modules/`、D-179～D-181、D-184
  - 交付物：
    - [x] 路由与页面：模块首页 `exam` / 套题详情 `examPack` / 练习 `examPractice` 与模拟考 `examMock`（共用 `ExamSessionPage`）/ 成绩报告 `examReport`；答题卡 Sheet、提交确认 Sheet、模块首页状态稿（加载 / 空 / 错误；离线由 App 的 `.offline-bar` 负责）
    - [x] 六项导航接入（D-179）：底部 `.tabbar--six` 六项、横屏 `.rail` 六项 + 我的；读课文 / 口语为禁用占位；首页「真题」锁定卡改上线入口
    - [x] 新组件落 `components.css`（`.qcard` / `__lead` / `__text` / `__img` / `__blocks` / `__block` / `__gap`、`.opts--single`、`.opt.is-picked`、`.timer`、`.asheet` / `__no` / `__legend`、`.explain`、`.score-row`、`.tab:disabled` / `.rail__item:disabled`）；布局落 `patterns.css`（底栏三按钮口径、状态块跨列、首页同栅格上线态）；令牌 `--ill-question: 200px` 落 `tokens.css`
    - [x] 三端 + 大字体档 + 状态稿截图
  - 验收：`npm run check` + `npm run check:browser` 五档逐页通过；`AC-Q01`～`Q07` 页面侧可验证。**已满足**。
  - 证据（2026-12-15）：
    1. **门禁**：`npm run check` **73 文件 / 348 项全过**（`check:version` v0.1.23、`check:layout` 3660 路径、`check:classes` 26 文件 319 类、`check:inline` 0 违规、`check:css` 0 债、typecheck、vitest）；新增测试 10 项（`core/quiz` 3、`services/quiz/session` 3、`services/content/quiz-source` 4）。`npm run build` 通过（预缓存 63 项 / 1652.33 KiB，不含 `content/**`）。`npm run check:browser` 全绿：`check:pages` 85 组合 0 失败 0 运行时错误、`check:font-lg` 85 组合 0 失败、`check:ui` 17 页 0 不符 / 0 不变量失败 / 0 跳过、`check:layout3` 通过、`check:portrait-density` 通过（home maxBand 102px / words 114px）。
    2. **真题页面实测**（一次性脚本 `%TEMP%\ket2-t152-audit.mjs`，本机 Chromium + dev server）：5 档（375 / 412 / 768 / 1024 / 1280）× 8 页（模块首页 / 套题详情 / 练习三种题型 / 模拟考 / 成绩报告 / 首页）+ 答题卡 Sheet + 提交确认 Sheet + 3 个状态稿 + 大字体 2 档 = **81 组**：横向溢出 0、越界元素 0、console / page error 0、同屏可见 `.btn--primary` > 1 为 0、触控目标 < 44 为 0、大字体正文 19px；答题卡题号 `text-align: center` 实测。截图在 `%TEMP%\ket2-t152-shots\`（不进仓库）。
    3. **三端结构**（375 / 768 / 1024）：模块首页、套题详情、成绩报告 = 单列 → 两列 → 三列（+ 右侧辅助栏）；练习 / 模拟考 = 单列 → 加本轮侧栏 → 加右侧答题卡；状态稿在 768 / 1024 跨满所有列。1024 无 hero 的套题详情三列顶对齐，有 hero 的模块首页主卡浮在 hero 上、侧栏与辅助栏一起避开（D-181）。
    4. **页面侧 AC**：
       - `AC-Q01`：练习作答 → 刷新 → 答案、位置、解析块一致；点「标记」后按钮变「取消标记」；点「跳过这题」后刷新停在第 2 题（实测 `Part 1 · 第 2 / 192 题`）。
       - `AC-Q02`：模拟考点倒计时暂停 → 2.2s 内读数不变（`14:50` → `14:50`，class `timer is-paused`），再点继续 → 读数递减（`14:48`）；考试中无解析块。
       - `AC-Q03`：刷新后答案 / 标记 / 位置仍在，计时按绝对时间恢复（服务层测试 + 上述实测）。
       - `AC-Q04`：成绩报告含总分 / 正确率 / 用时 / 答对 / 未答 / 各题型得分 / 薄弱题型 / 每道错题的你的答案、正确答案、解析、词汇；错题进错题本由 T-151 服务测试覆盖。
       - `AC-Q06`：成绩报告「加入背词」可点；目标词库没有这些词时明示「当前词库没有这些词」，无目标词库时按钮禁用。
       - `AC-Q07`：练习经答题卡提交 → 跳成绩报告（`#/exam/report/…`，`0 / 2`）；重复提交幂等由服务层保证。
       - `AC-Q05`：题包更新继承规则为服务层测试（T-151），页面只按会话版本读题。
    5. **拍板（已记 D-184）**：可用题库来源用常量 `QUIZ_PACK_SOURCES`（不改 `pack-catalog.json`）；模拟考 20 题 · 15 分钟、按 Part 轮流抽题（实测一套 20 题 = Part 1×5 / Part 2×5 / Part 3×5 / Part 4×4 / Part 5×1）；题目配图不改 Workbox（D-083），加载失败出明确缺件提示并降级，文案不宣称配图离线可用；新增只读 `listQuizResults`；Sheet 内提交用 `.btn--list`；完形到最后一空后主按钮回到「下一题 / 提交」。实施中发现并修复：练习与模拟考共用组件时 vue-router 复用实例、换会话不重载——改为按 `sessionId` 重新加载并先停表。
    6. **文档同步**：D-184；`docs/spec/14` §3.2（`.opt.is-picked`）、§3.11（六项导航可见范围）、§3.12（同栅格上线态）、§3.14（状态稿实现口径、底栏三按钮选择器、Sheet 内提交按钮）；`docs/spec/12` §3.1/§3.3/§4.1/组件表与 `PRODUCT.md` §2.2 的导航与模块入口口径（原写「真题锁定」「三项 / 五项导航」）。
    7. **未覆盖 / 待拍板**：
       - `PRODUCT.md` §1 仍把「真题」列在 MVP-1 非目标里，与 D-174（真题纳入 MVP-1）不一致——属产品范围表述，未擅自改，请用户拍板。
       - 真题包的卸载 / 更新暂存 / 回滚仍无入口（`update.ts` 是词包专用）；模块首页只提供「安装 / 更新」。
       - 题目配图离线不可用（见第 5 条）：离线时题目可做、配图出缺件提示。
       - 真题错题本没有独立页面（不在本任务页面清单）：模块首页「错题」入口直接开「只练错题」，成绩报告也有「只练错题」。
       - 页面级门禁（`check:pages` / `check-ui` / `check:layout3` / `check:portrait-density` 的 PAGES）未登记真题页面，归 T-153；本任务用一次性脚本实测替代。
       - 真机（iPad / 手机）未实测。`check:portrait-density` 在连续跑时曾出现 4 页 `blocks=0`（未量到内容）的空过，单独重跑为真实读数——脚本不因缺 `.content` 失败，属既有门禁缺口，未改脚本。
       - 未提交、未部署。

- [x] **T-153 真题 d：门禁与验收** — DONE 2026-12-15 · P0 · M · L5 · 线 D
  - 依赖：T-152
  - 依据：`ENGINEERING.md` §2；`docs/spec/15`；D-186
  - 交付物：
    - [x] `scripts/lib/page-audit.mjs` / `check-ui.mjs` / `check-layout3.mjs` / `check-portrait-density.mjs` 的 PAGES 增加真题页面
    - [x] `design/baseline-412.json` 与 `design/ui-exemptions.json` 登记
    - [x] `docs/spec/15` 契约与错误码表补充
    - [x] `AC-Q01`～`AC-Q07` 逐条留证
  - 验收：`npm run check` + `npm run check:browser` 全绿；`TASKS.md` 证据齐全。**已满足**。
  - 证据（2026-12-15）：
    1. **门禁**：`npm run check` **73 文件 / 348 项全过**；`NODE_OPTIONS= npm run build` 通过（预缓存 63 项，含 `Exam{Home,Pack,Session,Report}Page` 四个分包）；`npm run check:browser` 五项全绿：
       - `check:pages` 5 档 × 24 页 = **120 组合 0 失败**（新增真题 7 页：模块首页 / 套题详情 / 练习三种题型 / 模拟考 / 成绩报告）；
       - `check:font-lg` 5 档 × 24 页 = **120 组合 0 失败**；
       - `check:ui` **22 页 / 344 项属性 0 不符**、页面级不变量 0 失败、0 跳过、0 运行时错误（已登记豁免 45 项，其中 4 项是真题 hero 的 D-177 差异）；
       - `check:layout3` 11 页三端结构两两不同（真题五页：单列 → 两栏 → 三栏 / 答题卡）；
       - `check:portrait-density` 9 页通过（exam 30px / exam-pack 72px / exam-report 12px，上限 160px；右侧空白带均 30px）。
    2. **真题夹具**：`scripts/lib/fixture-seed.mjs` 新增 `seedQuiz`（装 `ket-reading-2026@2026.12.14.1` + 五个固定会话 `qs_fixture_quiz_{p1,p2,p5,mock,report}`；固定 opId → 固定会话 id，模拟考注入后停表）。实测重复注入幂等（会话 id 不变、不新建、不报错）。`check:pages` / `check:font-lg` 只在访问真题页前注入，其余 17 页口径不变。
    3. **基线**：`snapshot-prototype.mjs` 增加三模块原型第二来源，重生成 `design/baseline-412.json`（`git diff` 404 增 1 删：只新增真题 5 屏与 `moduleSource` / 说明字段，既有 17 屏取值未变）。
    4. **登记后实测发现并修复**：
       - 状态稿骨架常驻 DOM（`display:none`）被门禁当成「还在加载」→ 门禁改为只数**可见**骨架屏（阈值不变）；
       - 首启整页刷新时 `check:pages` / `check:font-lg` 会量到空文档或上一页（假通过 / 误报）→ 量测后确认应用已挂载、路由到位，否则重试，仍不满足判失败；
       - 768 竖屏留白（D-168 判失败）：模块首页主列 264px、套题详情 234 / 336px → 新增 `.detail-inline`，把只在 1024 辅助栏显示的内容内联到竖屏 / 手机；套题详情的练习 / 模拟考规则移入侧列（全端可见），辅助栏改放成绩口径。复测空白带 12 / 30 / 72 / 12px。
    5. **AC 逐条留证**（页面侧一次性脚本 `%TEMP%\ket2-t153-ac.mjs`，复用仓库夹具；结果 `%TEMP%\ket2-t153-ac.json`，0 console / page error）：
       - `AC-Q01`：练习作答 → 刷新 → 选项状态与题号一致、解析块在（`Part 1 · 第 1 / 192 题`）；点「标记」后按钮变「取消标记」；点「跳过这题」→ 刷新后停在 `第 2 / 192 题`，侧栏 `192 题 / 3 已答 / 2 跳过 / 2 标记`。服务层：`services/quiz/session.test.ts`「quiz session lifecycle (AC-Q01 / AC-Q03)」4 项。
       - `AC-Q02`：模拟考 `14:59` → 暂停后 class `timer is-paused`、2.2s 读数不变 → 继续后读数递减；考试中无解析块。服务层：「mock exam timing (AC-Q02)」3 项。
       - `AC-Q03`：刷新后题号 / 计时 / 侧栏（20 题 / 3 已答 / 17 未答 / 1 标记）仍在，计时按绝对时间恢复（`14:55`）。
       - `AC-Q04`：成绩报告 `9 / 12`、正确率 75%、用时、四张数值卡（答对 / 正确率 / 用时 / 未答）、五个题型得分行、薄弱题型（Part 4 · 选词填空 0%）、错题卡含你的答案 / 正确答案 / 解析 / 词汇。服务层：「report and wrong book (AC-Q04 / AC-Q06 / AC-Q07)」2 项。
       - `AC-Q05`：服务层 `session.test.ts`「pack update (AC-Q05)」+ `services/content/quiz.test.ts`「keeps the previous version questions when a newer version is installed」；页面只按会话版本读题。
       - `AC-Q06`：「加入背词」可点，点击后显示「当前词库没有这些词」；服务层 `services/learning/add-words.test.ts`「add words to pack (AC-Q06)」。
       - `AC-Q07`：练习经答题卡提交 → `#/exam/report/…`（`0 / 2`）；同一 opId 重复提交返回 `duplicate: true`；已提交会话再进练习页被重定向到成绩报告。
    6. **文档同步**：D-186；`docs/spec/14` §2.6.1（模块首页行更新 + 新增套题详情行）与 §3.14（`.detail-inline`）；`docs/spec/15` §6.5（真题题库）、§10（17 条错误码）、§11.6（四行速查）、§12.1（4 个内部函数）、§13（会话 / 成绩 / 错题 / 加入背词 / 调用顺序）。
    7. **未覆盖 / 待拍板**：
       - 真题练习 / 模拟考走学习壳（无 `.content`），不在 `check:portrait-density` 范围（与既有 learn 页一致）；该门禁在页面缺 `.content` 时仍会空过，属既有缺口，未改判定。
       - 4 条真题 hero 豁免只核对了属性值，未单独做视觉对比（375 / 1024 真实渲染已在 T-162 核对）。
       - `PRODUCT.md` §1 仍把「真题」列在 MVP-1 非目标里（与 D-174 不一致），未擅自改，请用户拍板。
       - 真机（iPad / 手机）未实测；未提交、未部署。

- [x] **T-154 阅读 a：课文 schema 与内容管线** — DONE 2026-12-15 · P1 · M · L6 · 线 A
  - 依赖：T-149
  - 依据：D-176（标题人工维护 / 逐句音频对齐 / 弯引号）、D-187（音频路径 / keyWords 形状 / 包头字段 / 确认入口）、`docs/spec/04` §2/§10
  - 交付物：
    - [x] 人工标题清单（348 篇）与 `content/scripts/build-reading-pack.mjs`
    - [x] 逐句音频对齐报告（句数 ≠ 音频数的篇降级纯文本）
    - [x] 重点词标记（`keyWords`）来源与生成规则
    - [x] 校验脚本与报告落 `content/reports/`
  - 验收：348 篇全部通过校验；降级清单与对齐报告可查；`npm run check` 通过。**已满足**（校验 0 错误；包未发布，见证据第 2 条）。
  - 证据（2026-12-15）：
    1. **标题草案**：`node content/scripts/draft-passage-titles.mjs` → `content/source/data/passages-titles.json` 348 条，全部 `review: "pending"`（14 条来自源标题去切段后缀，334 条纯编号标题用首句前 6 词）；脚本只补缺失条目，不覆盖已有（已确认的标题是人工维护结果）。
    2. **构建与校验**：`node content/scripts/build-reading-pack.mjs` → 348 篇 / 1739 句**全部通过包内规则校验**（0 错误、0 告警）；因 0 条 `confirmed` 标题，**未发布任何包**（退出码 1，`public/content/reading` 与音频副本均未落盘）；报告 `content/reports/reading-pack-build-2026.12.15.1.json`（`published: false`、`publishReason: "no confirmed titles"`）。
    3. **音频对齐**：312 篇逐句音频齐（1,545 个 mp3 / 52,260,192 B），**36 篇句数 ≠ 音频数降级纯文本**（清单与原因在 `content/reports/reading-audio-alignment-2026.12.15.1.json` 的 `downgraded`）；音频源另有 108 个目录没有对应课文，本轮不入包。348 篇音频目录全部存在、文件名 `0.mp3…` 连续、0 个空文件。
    4. **重点词候选**：19,790 条（每篇 min 19 / 中位 60 / max 79），全部 `review: "pending"`；歧义词头 13 个不生成候选（命中 100 次）；人工确认入口 `content/source/data/passages-keywords.json`（初始 `{}`）。规则见 D-187 第 4 条。
    5. **校验脚本与完整链路**：`content/scripts/check-reading-pack.mjs`；用临时副本验证（`%TEMP%\ket2-t154-verify.mjs`，不进仓库）：临时标题副本确认 3 篇 → 构建发布 3 篇 / 18 句 / 12 个音频 → 校验 22 项 0 错误；重跑 `pack.json` 逐字节一致（sha `2400f389ab49…`）；**8 条反向用例全部被拦**（sha 不符、sid 不符、音频路径错、keyWord eid 非法、`en` 弯引号、`none` 篇带音频、manifest 带 `poolRef`、音频文件缺失）。临时产物全在 `%TEMP%`。
    6. **引号**：源 `en` 与标题无弯引号（0 处替换）；`zh` 有 100 句含中文引号，按 D-187 第 6 条原样保留。
    7. **门禁**：`npm run check` **73 文件 / 348 项全过**（`check:layout` 3737 路径、`check:classes` 26 文件 320 类、typecheck、vitest）。本任务未改 `src/`、测试与依赖。
    8. **未覆盖 / 待拍板**：
       - 标题与发布：见第 9 条（2026-12-15 用户要求确认标题后已全部确认并发布）。
       - 重点词候选量偏大且以功能词为主（出现句数：the 826 / and 588 / to 577 / a 449 / in 415 …），未加任何过滤（按 §10.4「词池命中且出现在本句」原样生成）；是否加功能词过滤或限定词表需拍板。
       - 构建依赖本地音频源 `content/source/audio/passage`（D-068 本地保留）：缺它无法判定逐句对齐，脚本直接失败而不是把全部篇降级。
       - 未改 `docs/spec/04`（口径记在 D-187）；未提交、未部署。
    9. **标题确认与发布（2026-12-15，用户要求「帮我确认课文包标题」）**：
       - 逐篇复核首句（必要时看第二句）后定稿：`content/source/data/passages-titles.json` 348 条全部 `review: "confirmed"`——14 条官方样题沿用源标题（去切段后缀），334 条编号标题逐篇改写（草案是「首句前 6 词」，多数截在半句，如 `New books this month The Long` → `New books this month`、`BURGLARS LOVE THE AFTERNOON Most house` → `Burglars love the afternoon`）。校验：无空标题、无切段后缀、无编号标题、无 `No Title` 占位、无弯引号、字段只有 `title` / `review`。
       - 发布：`node content/scripts/build-reading-pack.mjs --out=public/content/packs` → `public/content/packs/ket-passages-2026/2026.12.15.1/`（348 篇 / 1739 句，`pack.json` 1,500,503 B，sha `a010dbf206197458bd30aab79466b846777e4344322292b7b9534e7267b310a8`）；逐句音频复制到 `public/content/audio/passage/<passageId>/<i>.mp3`（312 目录 / 1,545 文件，本地保留、已 gitignore）。
       - 校验：`node content/scripts/check-reading-pack.mjs --dir=…` → 22 项 0 错误 0 告警；`pack-files.test.ts` 的课文分支随 `npm run check` 复核包与清单（83 文件 / 425 项全过）。
       - **后续改标题必须发新版本**（内容版本发布后不可变）：改 `passages-titles.json` 后用 `--version=2026.12.15.2` 重新构建。

- [x] **T-155 阅读 b：包契约 + reading 服务 / 进度 / 查词 / 加入背词** — DONE 2026-12-15 · P1 · L · L6 · 线 B
  - 依赖：T-154、T-151（包契约）
  - 依据：D-175、D-187、D-189、D-190；`docs/spec/04` §3/§4/§5/§6/§10
  - 交付物：
    - [x] `core/pack.ts` 的 `reading` 分支
    - [x] `services/reading/*`：进度保存/恢复、逐句播放状态、查词（词池优先、无结果不白屏）、收藏、加入背词（同 eid 不重复建卡）
    - [x] events（`module=passage`，opId 幂等）与统计适配
  - 验收：`AC-R01`～`AC-R07`（spec 04 §8）单测覆盖；`npm run check` 通过。**已满足**。
  - 证据（2026-12-15）：
    1. **包契约**：`src/core/pack.ts` 新增 `ReadingPack` / `ReadingPackManifest` / `hasReadingModule` / `assertReadingPack` / `assertReadingPackManifest` / `assertReadingPackMatchesManifest`，`assertPack` / `assertPackManifest` / `assertPackMatchesManifest` 按 `modules` 分派；课文契约在 `src/core/reading.ts`（`assertReadingPassage`、`confirmedKeyWords`、`readingProgressKey`）。测试：`core/pack.test.ts` +4 项、`core/reading.test.ts` 8 项。
    2. **表**：`platform/idb.ts` 升 v3，新增 `readingPassages`（键 `passageId`，索 `packId`）与 `readingProgress`（键 `packId:passageId`，索 `packId`）；`idb.test.ts` 新增 v2 → v3 升级用例（既有记录不动）。
    3. **安装**：`services/content/reading.ts`——manifest → 字节 → rawBytes / sha256 → 契约 → `packs` + `readingPassages` 同事务；新版本覆盖同 `passageId` 并删掉下架的篇、进度保留；拒绝被别的课文包占用的 `passageId` 与被别的模块占用的 `packId`；`readingAudioUrl` 按音频根拼地址。测试 10 项（含整包回滚、URL 安装的 sha / rawBytes 校验、词库商店不串）。
    4. **服务**：`services/reading/progress.ts`（开始 / 位置 / 完成 / 播放失败 / 跟读 / 查词事件，opId 幂等）、`lookup.ts`（词池优先、歧义不猜、只读）、`words.ts`（收藏 / 加入背词，按目标词库身份）、`audio.ts`（逐句音频：缓存 / 离线 / 404 / HTML 兜底）。测试 25 项。
    5. **统计**：`services/stats.ts` 注册 `reading` 适配器（读完篇数按 `complete` 事件、跟读评分取 `read-aloud` 均值；不写 reviews）；`stats.test.ts` 更新「阅读已上线、口语仍预告」并 +1 项。
    6. **AC 对应**：
       - `AC-R01` / `AC-R06`：`progress.test.ts`「starts, saves the sentence position and restores it」——开始、存句位、越界夹到末句、重进不丢位置；`audio.test.ts` 离线已缓存可播、未缓存报 `offline`。
       - `AC-R02` / `AC-R07`：「completes a passage once and never writes cards or reviews」——完成写 1 条 complete、cards / reviews 为 0；重读返回 `alreadyCompleted` 且不写第二条；同 opId 重放幂等。
       - `AC-R03`：`lookup.test.ts`——词头 / 别名 / 大小写变体命中；屈折词形唯一候选才采用；`using`（use / us）歧义按暂无释义；未知词与纯标点返回 `missing` 不抛错；查词零写入。
       - `AC-R04`：`words.test.ts`——目标词库建空卡（无 FSRS 字段）、同 eid 换 opId 再加不重复建卡、两个词库各自独立、目标词库未覆盖的词明确报错。
       - `AC-R05`：「records read-aloud summaries without touching FSRS」——只写事件 + 进度摘要（次数 + 最近评分），cards / reviews 为 0；未评到分保留上次评分；原始录音不进库。
    7. **查词实测**（一次性脚本 `%TEMP%\ket2-t155-measure.mjs`，用生产 `core/lemma.ts`）：348 篇 / 25,846 个词——精确命中 22,417（86.7%），唯一词形候选 2,163（+8.4%），**覆盖率 95.1%**；歧义 77 处（30 种：using / ones / lives / writes …）按暂无释义；其余 4.6% 为缩写、数字、专有名词与不规则变化。D-098 调研结论（wink-lemmatizer 依赖 12.5MB 词库、lemmatizer 停更、compromise 过重）与链接记在 D-189 第 3 条。
    8. **门禁**：`npm run check` **83 文件 / 425 项全过**（`check:layout` 3759 路径、`check:classes` 26 文件 320 类、typecheck、vitest；含已发布课文包的 `pack-files` 复核）。本任务新增 7 个测试文件 / 54 项，结算口径另 +2 项；其余为工作区里并行新增的非本任务测试（见第 10 条）。`pack-files.test.ts` 的超时由 60s 调到 180s：整套并行时实测 61–63s 超时、单独跑 29–37s，测试本身的工作量未变。
    9. **结算口径（2026-12-15，用户要求拍板）**：**D-190——首次读完一篇 = 2 星 +6 能量**（统一数值表中档，与背词 60–79% 同档），重读已完成的篇不结算，跟读评分不影响星级，不按阅读时长估算，宠物关闭时仍展示不写 pet。实现：`core/reward` 增加 `passage` 种类与 `rewardForPassage()`；`services/pet/settle` 的 `settleSession` 接受 `kind: 'passage'`、`accuracy` 可缺省（事件记 `null`）；`docs/spec/09` §3.1/§3.3 同步。测试：`reward.test.ts` + `settle.test.ts` 共 +2 项（固定 2 星 +6、连签、opId 幂等、未完成不结算、不写 cards / reviews）。页面调用口径：`completeReading` 返回 `alreadyCompleted === false` 时结算，结算 opId = 完成 opId + `_settle`。
    10. **未覆盖 / 待拍板**：
       - 课文包已发布（T-154 证据第 9 条），但安装链路仍只用内存包验证，没有「从 `public/content/packs` 安装已发布课文包」的集成测试——归 T-156 / T-157 的夹具。
       - 句子级跟读评测未接：`platform/ise.ts` 只有 `evaluateWord`（`category: read_word`）；`recordReadAloud` 接受页面传入的评分，讯飞句子模式待 T-156 / T-159 核实。
       - 统计的「重点词复习」没有事件事实，留给 T-105；阅读进度未纳入同步 / 备份白名单（T-104）。
       - **工作区并行改动（非本任务，未触碰）**：本次会话期间出现 `src/core/pool-manifest.test.ts`、`src/services/learning/drill.ts`、`src/ui/composables/useLearningSession.test.ts`、`src/ui/pages/medium-wiring.test.ts`、`src/ui/pages/quota-ui-wiring.test.ts`，`src/core/pack.ts` 的 `assertPoolManifest` 也被并行加了 `gzipBytes` 校验（一度 typecheck 报错，随后恢复）。并行任务另建了 D-188（MVP-1 审计修复 T-164），本任务的决策因此改号为 **D-189**。`npm run check` 的文件 / 项数含这些文件的测试。
       - 未提交、未部署。

- [x] **T-156 阅读 c：阅读器与完成反馈页面** — DONE 2026-12-15 · P1 · L · L6 · 线 C
  - 依赖：T-155、T-162、T-163
  - 依据：`docs/spec/04` §3/§4、`docs/spec/14` §3；页面层口径 **D-191**
  - 交付物：
    - [x] 模块首页 / 阅读器（译文开关、逐句高亮、播放条）/ 查词 Sheet / 音频缺失 / 查词无结果 / 完成反馈 / 状态稿
    - [x] 新组件落 `components.css`（`.passage` / `.sent` / `.sent__zh` / `.kw` / `.reader-bar`，另加 `.sent__w` 并登记 spec 14 §3.14）
    - [x] 三端 + 大字体档截图
  - 验收：`npm run check` + `npm run check:browser` 五档逐页通过；`AC-R01`～`R07` 页面侧可验证。**已满足**（见证据 4、5、6）。
  - 证据（2026-12-15）：
    1. **D-098 调研（先调研后编码，真实链接）**：
       - 同类 App：[Readlang](https://forum.readlang.com/t/guide-to-the-options-in-the-reader-page-aa-tab/1294)（点词即显译文、Sentence Breaks 逐句换行、Read-Aloud 同步高亮）、[扇贝阅读](https://apps.apple.com/dk/app/id598541783)（生词即点即查、重点词系统高亮、中英对照）、[每日英语听力](https://apps.apple.com/be/app/id570118289)（划词搜索、语音高亮跟随）、[剑桥 Read & Improve 教学手册](https://www.cambridgeenglish.org/Images/673784-teaching-tips-for-computer-based-cambridge-english-qualifications.pdf)（点词查释义）。共同点＝查词就地弹出 / 底部释义、译文做成开关 + 中英对照，与本轮「手机与竖屏底部 Sheet、横屏右侧常驻卡、译文开关」一致。
       - 开源实现：LinguaCafe（GPL-3.0，自托管阅读器，[发布目录](https://winterflow.io/catalog/linguacafe/releases/) 记 1,493 stars）、Lector（AGPL-3.0，[对比页](https://lector.dev/vs/linguacafe/)）——copyleft，只参考交互不取代码；Floating UI（MIT，查词弹层定位）——本轮用既有 `.sheet` + `.col-b--detail`，不需要浮动定位，**未引入**；[unicode-segmenter](https://www.npmjs.com/package/unicode-segmenter)（MIT）——**未引入**（高亮须与内容管线候选生成同口径，D-191 第 3 条）；10ten / Yomitan（AGPL-3.0）——只参考点词弹层交互。
       - 官方协议：讯飞《[语音评测试题格式及结果说明](https://www.xfyun.cn/doc/voiceservice/ise/ise_protocol.html)》· 英文句子评测＝`read_sentence`、首行 `[content]`、每句 ≤100 词 / ≤1024 字节 / 单词 ≤31 字节（本轮抓取原文核对）。
       - 推荐级别：查词卡 / 译文 / 播放条 / 完成反馈＝**C 参考实现自研**（沿用既有组件与已签核原型）；句子级评测＝**B 提取适配**（在既有 `platform/ise.ts` 上按官方协议扩展，不引依赖）；分词＝**项目现状优先**（复用内容管线口径）。
    2. **实现**：
       - 页面：`src/ui/pages/ReadingHomePage.vue`（模块首页）、`src/ui/pages/ReadingReaderPage.vue`（阅读器 + 完成反馈页内视图）、`src/ui/components/ReadingWordCard.vue`（查词卡，Sheet 与横屏常驻卡共用）。
       - 纯函数：`core/reading.tokenizeSentence`（点词切词 + 已确认重点词高亮，与内容管线 `matchKey` 同口径）。
       - 服务：`services/reading/progress.listReadingProgress`（只读）、`services/content/reading-source.ts`（可安装课文包来源 `ket-passages-2026@2026.12.15.1`）。
       - 平台：`platform/ise.evaluateSentence`（`read_sentence` + `[content]`，超限返回 `invalid-text` 不送评）。
       - 路由与导航：`/reading`、`/reading/passage/:packId/:passageId`；读课文 tab / 横屏 rail / 首页入口解锁，口语保持锁定。
       - 样式：`components.css` 阅读组件 + `patterns.css` 播放条响应式；`.sent__w` 登记进 `docs/spec/14` §3.14。
    3. **决策**：D-191（路由与解锁、译文开关默认关不持久化、点词与高亮口径、无结果收藏禁用、句子级跟读、课文包来源、组件登记、完成触发）。
    4. **测试**：`npm run check` **85 文件 / 444 项全过**（含 `check:version` / `check:layout` / `check:classes` / `check:inline` / `check:css` / typecheck / vitest）。本任务新增：core 切词 6 项、`listReadingProgress` 1 项、`reading-source` 4 项、`evaluateSentence` 2 项、页面接线 6 项。`stats-page.test.ts` 里「路由不含 `name: 'reading'`」的断言按 T-156 上线事实更新为「含 reading、不含 speaking」（不是放宽：口语仍锁定）。
    5. **门禁**：`npm run check:browser` 五项全绿（dev server 5173）：`check:pages` 5 档 × 24 页＝120 组合 0 失败、`check:font-lg` 120 组合 0 失败、`check:ui` 22 页 350 项属性全 OK + 页面级不变量全过、`check:layout3` 通过、`check:portrait-density` 通过。
    6. **新页面截图与量测**（阅读页未登记进门禁清单，归 T-157）：临时脚本（不入库）装已发布课文包后逐档量测，**40 组合 0 失败**；`tests/results/reading-2026-12-15.json`、`tests/results/screenshots/reading-2026-12-15/<档>/`。实测：正文 6 句 / 76 个可点词；译文开关后 6 条译文；375/412/768 点词弹 Sheet、1024/1280 走右侧常驻卡；无音频篇显示提示且播放键禁用；完成反馈显示 2 星 + 能量 +6。首轮发现并修复两处：完成反馈未滚回顶部（375/412 量到「首块被吸顶栏裁切」）、换篇后译文开关未复位。
    7. **AC 页面侧对应**：`AC-R01` 正文 / 译文 / 逐句播放 / 高亮 / 查词（截图与量测）；`AC-R02` 读完点完成即完成、跟读可选（完成反馈页）；`AC-R03` 点词查释义 / 音标 / 发音，无结果不白屏（Sheet「暂无释义」态）；`AC-R04` 收藏 / 加入背词走 `setPassageWordFavorite` / `addPassageWordsToPack`（服务层测试 + 页面反馈文案）；`AC-R05` 跟读走 `evaluateSentence` → `recordReadAloud`，离开页面 `recording.cancel()`；`AC-R06` 位置保存 / 恢复（`startReading` + `saveReadingPosition`）；`AC-R07` 完成与加入背词 opId 幂等（服务层测试）。
    8. **未覆盖 / 未验证（如实记录）**：
       - 真实讯飞**句子**评测未跑（本轮无密钥环境）；链路按官方文档实现，请求形状有单测。
       - 跟读录音与逐句音频**真实播放**未在无头浏览器验证（无麦克风；音频文件本地保留、已 gitignore）。
       - 已发布课文包的重点词候选 **19,790 条全部 pending**（确认 0 条），所以真实数据上 `.kw` 高亮与「重点词」列表为空——由 core 单测覆盖高亮规则、页面展示空态；重点词确认入口仍是 `content/source/data/passages-keywords.json`。
       - 阅读页未登记进 `page-audit` / `check-ui` / `check-layout3` / `check-portrait-density` 页面清单与 baseline、豁免——归 T-157。
       - 未提交、未部署。

- [x] **T-157 阅读 d：门禁与验收** — DONE 2026-12-15 · P1 · M · L6 · 线 D
  - 依赖：T-156
  - 依据：`ENGINEERING.md` §2；`docs/spec/14` §2.6.1；`docs/spec/15` §14；D-192
  - 交付物：
    - [x] `scripts/lib/page-audit.mjs` / `check-ui.mjs` / `check-layout3.mjs` / `check-portrait-density.mjs` 的 PAGES 增加阅读页面
    - [x] `design/baseline-412.json` 与 `design/ui-exemptions.json` 登记
    - [x] `docs/spec/15` 契约与错误码表补充
    - [x] `AC-R01`～`AC-R07` 逐条留证
  - 验收：`npm run check` + `npm run check:browser` 全绿；`TASKS.md` 证据齐全。**已满足**。
  - 证据（2026-12-15）：
    1. **门禁**：`npm run check` **85 文件 / 444 项全过**（`check:version` v0.1.23、`check:layout` 3840 路径、`check:classes` 29 文件 332 类、`check:inline` 0 违规、`check:css` 0 债、typecheck、vitest）。`npm run check:browser` 五项全绿：
       - `check:pages` 5 档 × 27 页 = **135 组合 0 失败**（新增阅读 3 页：模块首页 / 有音频阅读器 / 音频缺失阅读器）；
       - `check:font-lg` 5 档 × 27 页 = **135 组合 0 失败**；
       - `check:ui` **25 页 / 403 项属性 0 不符**、页面级不变量 0 失败、0 跳过、0 运行时错误（已登记豁免 49 项，其中阅读 hero 4 项按 D-177）；
       - `check:layout3` **13 页**三端结构两两不同（阅读 2 页：模块首页与阅读器都是 单列 → 两栏 → 三栏 + 右侧查词卡）；
       - `check:portrait-density` **10 页**通过（`reading` maxBand 222px / 右侧 30px，页面可滚动，按 D-168 修订二不适用 160px 阈值）。
    2. **阅读夹具**：`scripts/lib/fixture-seed.mjs` 新增 `seedReading`（装 `ket-passages-2026@2026.12.15.1` + 三篇固定进度：`cefr-a2-1-s2` 读到第 3 句、`cefr-a2-1-s1` 刚打开、`cefr-a2-1-s3` 今天已读完；开始 / 完成用固定 opId，句位每次写回同一值）。实测重复注入幂等（会话数不增、进度不变）。`check:pages` / `check:font-lg` 只在访问 `fixture: 'reading'` 的页面前注入，其余页口径不变。
    3. **基线**：`snapshot-prototype.mjs` 的第二来源增加阅读三屏（`reading-home` / `reader[plain]` / `reader[noaudio]`），重生成 `design/baseline-412.json`；与旧文件逐屏比对：**新增 3 屏，既有 22 屏取值 0 变化**，`probes` / `device` / `missing`（空）/ `runtimeErrors`（0）一致。
    4. **登记后实测发现**：
       - 阅读器页的 `btnPrimary` 探针取到隐藏的 error 状态稿「重试」按钮（DOM 里首个 `.btn--primary`），于是播放条主按钮未参与原型比对（记入 `notCompared`，不计失败）；该按钮的高度与主色仍由 `check:pages` 的 `primaryH ≥ 44` / `primaryBg = 主色令牌` 校验。
       - `reading.chip` 取到不同变体（原型 `chip--mint` / 生产 `chip--amber`）跳过——状态色按 D-191 口径，不是缺陷。
       - 阅读器 768 竖屏密度超阈值（`col-a` 空洞 468px、`col-b` 162px、页面不滚动）→ 按 **D-192** 列为 `check:portrait-density` 的例外，只登记模块首页。
    5. **AC 逐条留证**（一次性脚本 `%TEMP%\ket2-t157-ac.mjs`，复用仓库夹具；结果 `tests/results/reading-ac-2026-12-15.json`、截图 `tests/results/screenshots/reading-ac-2026-12-15/`；console 错误只有 2 条离线 `ERR_INTERNET_DISCONNECTED`，属预期）：
       - `AC-R01`：6 句课文渲染、当前句高亮（第 3 句、已读 2 句）；译文开关 0 → 6 → 0 句；点播放后状态「第 3 / 6 句 · 播放中」，12s 后自动播到「第 5 / 6 句 · 播放中」（**逐句音频真实播放**、无 `play-fail` 事件）；点词弹出查词 Sheet（`hard` / `hɑ:d` / 释义 / 例句 / 词池来源），同屏可见 primary 仍为 1。`.kw` 重点词高亮 0 处——已发布包的重点词候选全部 pending（见第 7 条）。
       - `AC-R02`：点「读完了，完成这一篇」→ 完成反馈「这篇读完了」+ 2 星 + 「能量 +6」「能量 6 / 100 · 连续 1 天」+ 跟读（可选）卡；完成前后 `cards` 24 / `reviews` 20 **不变**（不写 FSRS）；重进同一篇再点完成 → 0 星、「这篇之前已经读完，重读不重复结算。」，`passage/complete` 事件数不变（2）。
       - `AC-R03`：点「听发音」正常播放（`public/content/audio/w/hard.mp3` 存在，无提示）；点查不到的词（`Sombat`）→ Sheet 显示「暂无释义」+「自建词库还没开放」，正文仍在、不白屏；查词前后 `cards` / `reviews` 不变（查词不写学习数据）。
       - `AC-R04`：对当前词库覆盖且无卡的词（`tables` → `e_een7exxp`）点「加入背词」→「已加入 1 个词」（cards 23 → 24）；再点一次 →「1 个词已经在背词里」（cards 仍 24，**同 eid 不重复建卡**）；点「收藏」→「已收藏到当前词库。」且按钮变「取消收藏」；卡片 `w:ket-core-parts:e_een7exxp` 无 FSRS `state`、`reviews` 不变。跨词库独立与「目标词库没覆盖」由 `services/reading/words.test.ts` 覆盖。
       - `AC-R05`：点跟读 → 无头环境无麦克风 →「这台设备暂时无法录音，本次未评分。」+「未评分」chip；`cards` / `reviews` 不变，`passage/read-aloud` 事件 0 条；库内 15 个对象仓库没有音频表、事件 payload 无 pcm（录音不落库）。**真实评分未验证**（无麦克风、无讯飞密钥）。
       - `AC-R06`：无音频篇显示降级提示且播放键禁用；点「下一句」→ 刷新 → 仍停在「第 2 / 6 句」（进度保存 / 恢复）；`setOffline(true)` 后课文照常渲染（6 句、离线条「已下载的内容可以继续学」），已缓存句子可离线播放，未缓存句子出提示并记 1 条 `passage/play-fail`。
       - `AC-R07`：页面内同 opId 重复调用 `completeReading` → 第二次 `duplicate: true / alreadyCompleted: true`；`addPassageWordsToPack` → 第二次 `duplicate: true`；服务层另见 `services/reading/words.test.ts`「is idempotent per opId」。
    6. **文档同步**：D-192；`docs/spec/14` §2.6.1（密度门禁例外）；`docs/spec/15` §10（新增 11 条阅读错误码）、§11.6（阅读 2 行）、§12.1（`installReadingPackData` / `readingPackMetaOf`）、§14（课文包 / 进度与事件 / 逐句音频 / 查词与加入背词 / 典型调用顺序）。
    7. **未覆盖 / 待拍板**：
       - 完成反馈未登记进页面门禁（页内视图、无独立路由，与真题答题卡 / 提交确认 Sheet 同口径）；一次性脚本补量：412 / 1024 横向溢出 0、可见 primary 1、最小触控 44、1024 辅助栏可见。
       - 阅读器不纳入 `check:portrait-density`（D-192）：768 留白由课文长度决定；因此「课文变短 / 变长后 768 是否过空」不在门禁内，靠五档截图人工复核。
       - 真实讯飞句子评测未跑（无密钥）；麦克风录音未验证（无头环境无设备）；重点词候选 19,790 条仍全部 pending，真实数据上 `.kw` 与重点词列表为空（core 单测覆盖高亮规则）。
       - 本轮发现两处但未改（不在本任务范围，已记入 D-192 第 6 条）：① 离线播放未缓存句子时提示语是「这一句的音频放不出来，可以先读文本。」而非「还没缓存」；② 查词卡收藏失败时页面直接展示服务层 `message`（「没能收藏：eid not covered by pack: …」）。
       - 内容侧观察（不属本任务）：包内 `cefr-a2-1-s2`（标题 Hard Work）的句子含「Hospital or Cinema?」「Marcie Jacome…」等疑似串篇内容，未改，建议内容侧复核。
       - 真机（iPad / 手机）未实测；未提交、未部署。

- [x] **T-165 MVP-1 技术债与未覆盖项清理（用户 2026-12-15 要求「不要留下」）** — DONE 2026-12-15 · P0 · L · 线 B/C/D
  - 依赖：T-152～T-157
  - 依据：T-152～T-157 证据里的「未覆盖 / 待拍板」条目；`docs/spec/15` §0/§10；D-192 第 6 条；D-098 铁律（先调研再实施）
  - 调研（2026-12-15）：① 错误文案——成熟做法是「错误码 → message catalog」（[vue-i18n](https://vue-i18n.intlify.dev/guide/advanced/composition) 的 `t()` + 本地 messages；[vue-query-factory](https://www.npmjs.com/package/vue-query-factory) / [@greendrake/vue-api](https://www.npmjs.com/package/@greendrake/vue-api) 用 typed error + code 映射 toast）。本项目是单语言、message 已是稳定英文短句且 `docs/spec/15` §10 就是真源表 → 取「message catalog 模式」做一个纯函数模块，不引入 i18n 依赖。② 离线音频——[howler.js](https://www.npmjs.com/package/howler)（MIT，成熟）把「加载失败 `onloaderror`」与「播放失败 `onplayerror`」分层，并按 MEDIA_ERR_NETWORK / DECODE / SRC_NOT_SUPPORTED 给码；我们的缺口正是把 `offline`（未缓存）当可播放交给 `<audio>`，应回到加载阶段判定。③ 重点词——[stopwords-iso](https://www.jsdelivr.com/package/npm/stopwords-iso)（MIT v1.1.0）与 [NLTK stopwords](https://www.nltk.org/book/ch02.html) 是标准停用词表；关键词抽取的通行做法是「候选 → 停用词过滤 → 阈值筛选」（见 TAKE 论文 §B Stop-List Based Filtering）。
  - 交付物：
    - [x] **错误文案映射层**：`src/ui/composables/errorText.ts`（按 `docs/spec/15` §10 整句 / 固定前缀匹配 → 友好文案；未知 message 兜底，中文提示原样返回）+ 4 项单测；25 个页面 / 组件的 `e.message` 展示全部换成 `userText(e)`
    - [x] **离线音频提示**：`ReadingReaderPage` 只在 `cached` / `fetched` 时交给 `<audio>`，`offline` / `missing` / `failed` 在加载阶段判定并给对应文案；`useWordAudioPlayer` 同口径（+`offlineHint` / `failedHint`，+1 项单测）
    - [x] **门禁缺口 6 项**：`check:portrait-density` 缺 `.content` 或 0 可见块判失败；`check-ui` / `snapshot-prototype` 探针改为「优先取可见元素」；完成反馈登记进 `check-ui` / `check-layout3` / `check:pages` / `check:font-lg`（`prepare` 进入动作）；阅读器密度例外改成 `design/portrait-density-exemptions.json` 显式豁免（仍查 skeleton / 辅助栏 / 右侧空白）；`check:pages` / `check:font-lg` 增加 `ready` 哨兵（实测 375 档阅读两页曾量到并截到上一页）；`minTap` 按两位小数取整（实测 43.99994px 的浮点噪声，阈值仍是 44px）
    - [x] **真题包 / 课文包卸载入口**：`uninstallQuizPack` / `uninstallReadingPack`（D-194 口径）+ 各 2 项单测 + 模块首页顶栏入口与 Sheet 二次确认
    - [x] **图标本地化（D-193）**：`vite.config.ts` 启用 `icon.clientBundle.scan`，`i-ph-*` 构建期打包，运行时 0 个 Iconify 请求
    - [x] **内容**：重点词按数据规则确认并发布 `ket-passages-2026@2026.12.15.2`（D-195）；新增 `content/scripts/lint-passages.mjs` 体检上游切段问题（串篇 1 / No Title 5 / 句级碎片 63，只报告不改，原因见 D-195 第 3 条）
    - [x] **`PRODUCT.md` §1 / §2.2**：真题 / 阅读已纳入 MVP-1（D-174 / D-176），导航与首页入口口径对齐
    - [x] **真浏览器验证**：IndexedDB 1→3 升级（有头 Playwright 造 v1 库后打开）；真题 / 阅读 hero 豁免做视觉对比
    - [x] **有头冒烟回归**：阅读全流程 + 真题卸载/安装 + 背词关键路径 + 图标零请求，失败即修再跑
  - 验收：`npm run check` + `npm run check:browser` 全绿；**有头 Playwright 冒烟回归**（阅读全流程 + 真题 + 背词关键路径）0 失败；`TASKS.md` 逐项证据齐全、无遗留「未覆盖」条目（真机 / 讯飞密钥等用户环境项除外）。**已满足**。
  - 证据（2026-12-15）：
    1. **门禁**：`npm run check` **86 文件 / 453 项全过**（`check:version` v0.1.23、`check:layout` 3871 路径、`check:classes` 29 文件 332 类、`check:inline` 0 违规、`check:css` 0 债、typecheck、vitest）；`NODE_OPTIONS= npm run build` 通过。`npm run check:browser` 五项全绿：`check:pages` 5 档 × 28 页 = **140 组合 0 失败**、`check:font-lg` **140 组合 0 失败**、`check:ui` **26 页 / 466 项 0 不符**（豁免 54、不变量全过、0 运行时错误）、`check:layout3` **14 页**（含完成反馈）、`check:portrait-density` **11 页**（阅读器 maxBand 462px 命中已登记豁免）。
    2. **错误文案**：`src/ui/composables/errorText.ts`（§10 表的唯一实现）+ 4 项单测；25 个页面 / 组件不再直接展示 `message`。有头实测：收藏未覆盖词 → 「没能收藏：当前词库没有这个词。」（原先是英文原文）。
    3. **离线音频**：阅读器与词音播放器都只在 `cached` / `fetched` 时交给 `<audio>`。有头实测：离线播未缓存句子 → 「现在离线，这一句的音频还没缓存，可以先读文本。」（原先退化成「这一句的音频放不出来」）。
    4. **门禁缺口 6 项**（含本轮实测发现的两处）：① `check:portrait-density` 缺 `.content` / 0 可见块判失败；② 探针「优先取可见元素」（`check-ui` + `snapshot-prototype` 同口径，重生成基线后既有 22 屏中 6 屏取到真实元素，新增 5 条 D-152 / D-143 豁免）；③ 完成反馈登记进四个门禁（`prepare` 进入动作）；④ 阅读器密度例外改成 `design/portrait-density-exemptions.json`；⑤ **`ready` 哨兵**——实测 375 档阅读两页曾量到并截到上一页（成绩报告），修复后截图与读数正确；⑥ `minTap` 两位小数取整（实测 43.99994px 浮点噪声，阈值仍是 44px）。
    5. **卸载入口**（D-194）：`uninstallQuizPack` / `uninstallReadingPack` + 各 2 项单测 + 模块首页顶栏入口与 Sheet。有头实测：卸载 → 空态 → 重装 → 「已读完」进度仍在。
    6. **图标本地化**（D-193）：`icon.clientBundle.scan` 把 62 个 `i-ph-*` 打进应用；有头实测 **0 个 Iconify 外网请求**、0 console error、图标正常渲染。
    7. **内容**（D-195）：重点词按数据规则确认 **1,256 句 / 2,230 个**，发布 `ket-passages-2026@2026.12.15.2`（348 篇 / 1739 句，sha `340c6f18…`，`check-reading-pack` 22 项 0 告警）；有头实测 `.kw` 高亮 8 处、重点词列表 14 行。新增 `content/scripts/lint-passages.mjs` 体检上游切段问题（串篇 1 / No Title 5 / 句级碎片 63，只报告不改——改它们要重配逐句音频且会破坏已发布版本的音频目录）。
    8. **真浏览器验证**：有头 Chromium 造 v1 库 → 打开应用 → 升级到 v3、15 个店齐全、旧事件记录保留、旧索引补齐、启动期间无 4xx/5xx。hero 视觉对比已做（原型渐变底 + 插画卡 vs 生产整图铺底，D-177 豁免成立，标题对比度正常）。
    9. **有头冒烟回归**：一次性脚本 `%TEMP%\ket2-t165-smoke.mjs`（`headless: false`）**24/24 通过**——升级 7 项、阅读全流程 10 项（重点词高亮 / 加入背词 / 播放 / 友好文案 / 离线提示 / 完成反馈 / 卸载重装 / 进度保留）、真题卸载安装 3 项、背词 2 项、图标零请求与运行时错误 2 项；结果与截图在 `tests/results/smoke-t165-2026-12-15/`。
    10. **文档同步**：D-193 / D-194 / D-195；`docs/spec/15` §0（必须用 `userText`）、§10（新增 16 行错误码）、§6.5 / §14.1（卸载）、§11.6；`docs/spec/04` §10.4（重点词确认规则）；`PRODUCT.md` §1 / §2.2。
    11. **仍需用户环境 / 下一轮内容管线**（如实记录，不算未清项）：真机（iPad / 手机）、讯飞真实句子评测与麦克风录音；上游切段问题（串篇 1 篇、句级碎片 63 处、No Title 5 处）需重新切段并重配逐句音频才能修；机器高负载时 dev server 会明显变慢，门禁建议单独跑。未提交、未部署。

- [x] **T-158 口语 a：场景 schema 与内容管线** — DONE 2026-12-15 · P1 · M · L6 · 线 A
  - 依赖：T-149
  - 依据：D-176 第 7 条（口语音频字段先核实）、D-196；`docs/spec/03` §2/§10
  - 交付物：
    - [x] 核实 `content/source/audio/s/` 命名规则并补 `audio` / `sampleAudio` 字段（`reply-*.mp3` 7 个语义未核实，不入包）
    - [x] `content/scripts/build-speaking-pack.mjs`（108 条 → 51 场景 / 120 轮次，Part 1 三条一组、Part 2 一条一场，图片随包）
    - [x] `content/scripts/check-speaking-pack.mjs` + 报告落 `content/reports/`
  - 验收：108 条全部通过校验；音频缺失有降级口径；`npm run check` 通过。**已满足**。
  - 证据（2026-12-15）：
    1. **音频映射核验**（`content/reports/speaking-audio-verification.json`）：文件数与题目结构一一对应（prompt 108 / sample 108 / followup 12）；「文本长度 vs 音频字节数」皮尔逊相关 prompt 0.931、followup 0.970、sample 0.407（斯皮尔曼 0.941 / 0.967 / 0.396）；逐条核对样本音频均不小于题干音频，sample 相关性偏低来自拼读字母等慢速内容（字节/字符比 392–665）。映射：`prompt → s/<id>.mp3`、`sample → s/<id>-a.mp3`、`Part 2 追问 → s/<id>-f<n>.mp3`。`reply-p1-1..4` / `reply-p2-1..3` 共 7 个在源数据里没有对应文本，**不入包**。
    2. **构建与发布**：`node content/scripts/build-speaking-pack.mjs` → `public/content/packs/ket-speaking-2026/2026.12.15.1/`（51 场景 = Part 1 39 + Part 2 12；120 轮次 = 96 + 12×2；12 张图随包 `img/`；228 个音频复制到 `public/content/audio/s/`；sha `f3fdef87…`，47,204 B；0 告警）。分组按 §10.1 原样执行，`topic` 命名不一致本轮不合并。
    3. **校验**：`node content/scripts/check-speaking-pack.mjs --dir=…` → 9 项全过、0 告警（清单 sha256 / rawBytes、场景数与 count、108 条源题全覆盖、轮次编号连续、Part 1 无图 / Part 2 有图、音频齐全）。
    4. **契约前移**（D-196 第 4 条）：`core/pack.ts` 新增 `SpeakingPack` / `SpeakingPackManifest` / `hasSpeakingModule` / `assertSpeakingPack*` 并接入 `assertPack` / `assertPackMatchesManifest`；`src/core/pack-speaking.test.ts` 4 项；`pack-files.test.ts` 增加口语分支（核对场景图齐全）。不做 skip——已发布包必须能被门禁校验。
    5. **门禁**：`npm run check` **87 文件 / 457 项全过**（`check:layout` 3891 路径、typecheck、vitest）。
    6. **文档同步**：D-196；`docs/spec/03` §10.2（`audio` / `sampleAudio` / 包内 `img/`）。
    7. **未覆盖 / 待确认**：`reply-*.mp3` 的语义（7 个音频未入包）；`topic` 命名合并与否由内容侧确认；未提交、未部署。

- [x] **T-166 首页「词库」区重设计（用户 2026-12-15 需求）** — DONE 2026-12-15 · P1 · S · 线 C
  - 依赖：T-149（首页）
  - 依据：用户原话「首页 词库 这块，总觉得很奇怪，不够协调。你是优秀的ui设计师，重新设计一下？」；D-197；D-087（不摆死入口）、D-148（不与主卡重复数字）
  - 调研（2026-12-15）：同类背单词 App（单词鸭 / 百词斩 / 墨墨背单词）首页功能入口都是**图标宫格**，行列表形态留给「我的 / 设置」；本项目已有的宫格语言是 `.mod-card` / `.mods-locked` → 取「宫格工具箱」，不新造组件。
  - 交付物：
    - [x] `.card.vocab-card` + `.tools` 三列 `.tool`：着色图标块 + 名称 + 真实数字（`src/ui/pages/HomePage.vue`、`src/ui/components.css`）
    - [x] 真实数字：词汇表「已学 N 词」（`packDetail.overall.seen`）、错题本「N 个错词 / 没有错词 / 查看错词」（`listWrongBook`，读失败降级为「查看错词」）
    - [x] 状态感知：未选词库时只渲染「词库商店」整行（`.tools--single` + `.tool--row` + 右箭头）与一行提示
    - [x] 窄列适配：≥768 名称降到 `--fs-meta`、横向内边距 `--space-1`、`text-wrap: balance`
    - [x] 文档：D-197、`docs/spec/14` §3.15；`home-library-visual.test.ts` 旧契约（三行列表）改写为新契约
  - 验收：`npm run check` + `npm run check:browser` 全绿；三态 × 五档截图人工复核。**已满足**。
  - 证据（2026-12-15）：
    1. **门禁**：`npm run check` **87 文件 / 459 项全过**（`check:version` / `check:layout` / `check:classes` / `check:inline` / `check:css` / typecheck / vitest）。`npm run check:browser` 五项全绿：`check:pages` 5 档 × 28 页 = **140 组合 0 失败**、`check:font-lg` **140 组合 0 失败**、`check:ui` **26 页 / 466 项 0 不符**（home 23 项 OK；豁免 54 不变、不变量全过、无需重生成基线或新增豁免）、`check:layout3` **14 页**、`check:portrait-density` **11 页**（home maxBand 156px ≤ 160）。
    2. **截图人工复核**：`tests/results/home-vocab-2026-12-15/` 三态（未装池 / 池已装未选词库 / 已选词库）× 五档（375 / 412 / 768 / 1024 / 1280）共 15 张。
    3. **窄列实测**（首版截图暴露问题后的修正）：首版在 768 / 1024 的窄列（col-b ≈276px）里「词库商店」被挤成「词库商 / 店」、表头「词库」被包名挤成两行。修正后实测五档名称与数字均单行（1024 每格内容宽 65.5px、名称 52px；768 内容宽 71.6px），大字体档（19px）768 也不折行、页面无横向溢出。
    4. **首启态**：未选词库时只出现「词库商店」整行 + 提示，不再摆两个点进去是空页的入口；包名不再与主卡副标题重复。
    5. **未覆盖 / 待确认**：无。未提交、未部署。

- [x] **T-167 用户反馈四项：Part 进度解释 / 中文→英文去音频 / 平板横竖屏 / 首启自动下载（用户 2026-12-15）** — DONE 2026-12-15 · P0 · M
  - 依赖：T-149（首页）、T-143（背词闭环）、T-160（识别关）
  - 依据：用户四条原话；D-202、D-203、D-204、D-205；调研 `delivery/research/2026-12-15-识别关音频与平板布局调研.md`（Anki 卡片音频位置 4 篇、WWDC25 iPad 设计、Material 3 规范布局、Cloudflare Pages 压缩 + 生产实测）
  - 交付物：
    - [x] **Part 进度解释（D-202）**：`core/part.ts` 新增 `unseen` + `partGapReason`；背单词主卡 / 首页 Part 行 / Part 列表显示「已学 X/Y · 还差 N 个」与原因（今日额度用完 / 还有词没学）；额度用完且本 Part 未完成时主卡出现「今日加学 N 个」；Part 列表页写明口径。**修订**「Part 卡不显示总词数」（PRODUCT §2.3、spec 01/06/12/14/15 同步）。
    - [x] **中文→英文作答前去音频（D-203）**：`core/recognition.ts` 新增 `wordAudioPolicy`；识别关题干喇叭、壳层重播、进入 / 换词 / 切题型自动播、首个手势补播在 zh2en 作答前全部关闭（换词 / 切题型 `audio.stop()`）；答对后播一次强化（缺资源静默）；题干补「选出英文后再听发音」。en2zh / 听音选义不变。
    - [x] **首启自动准备（D-204，取代 D-094 第 2/4 条）**：新增 `services/system/first-run.ts`（无池 → 下载 + 校验 + 写入；无词包 → 装 `ket-core-parts@2026.12.11.3`，复用词池不二次下载）；`useApp` 暴露进度 / 错误 / 重试；首页只显示进度页（阶段 + 真实百分比），失败显示错误 + 重试；下载进度分母改用 manifest `rawBytes`（线上 brotli，`content-length` 是压缩后大小）。
    - [x] **平板横竖屏（D-205）**：768 / 1024 逐页审计 16 页 × 2 档（`tests/results/tablet-audit-2026-12-15/`）；唯一大片空白是 Part 列表 → 重设计为手机单列 / 竖屏两栏 / 横屏三栏（右侧常驻今日额度）；`parts` 登记进 `check:layout3` 与 `check:portrait-density`（竖屏密度按「内容量由 Part 数决定」登记豁免）。
    - [x] **顺带修复**：统计页 375 + 大字体趋势日期行撑破卡片（`.stats-insights` 轨道改 `minmax(0, 1fr)` + 日期省略号）——首启自动准备后门禁第一次量到真实数据态才暴露。
  - 验收：`npm run check` 全绿；`npm run check:browser` 五项全绿。**已满足**。
  - 证据（2026-12-15）：
    1. `npm run check`：**99 文件 / 567 项全过**；`NODE_OPTIONS= npm run build` 通过。
    2. `npm run check:browser` 五项全绿：`check:pages` 160 组合 0 失败、`check:font-lg` 160 组合 0 失败、`check:ui` 30 页 553 项 + 页面级不变量全过、`check:layout3` 19 页三端结构均不同（parts 新登记）、`check:portrait-density` 15 页通过（parts 登记豁免，实测 col-a 270px / col-b 234px）。
    3. 新增单测：`core/part.test.ts`（`unseen` + `partGapReason`）、`core/recognition.test.ts`（`wordAudioPolicy`）、`services/system/first-run.test.ts`（4 项：空库一次下载装池 + 装包、已就绪不再请求、只有池时不再重复下载、已有词包不装入门包）、`ui/pages/recognition-variant-wiring.test.ts`（zh2en 音频接线）。
    4. 压缩实测：`curl -H "Accept-Encoding: gzip, br" https://ket2.pages.dev/content/pool/2026.12.11.3.json` → `Content-Encoding: br`，下载 3,740,296 B（原始 13,580,621 B）。
    5. 未覆盖 / 待确认：真机首启自动下载（iPad / 手机）未实测（归 T-106）；`parts` 竖屏密度为登记豁免，Part 多的包会自然滚动填满；未提交、未部署。

- [x] **T-159 口语 b：包契约 + speaking 服务（复用 ISE 链路）** — DONE 2026-12-15 · P1 · L · L6 · 线 B
  - 依赖：T-158、T-151（包契约）
  - 依据：D-175、D-198；`docs/spec/03` §3/§4/§5/§6/§10；`docs/spec/15` §15
  - 调研（2026-12-15）：录音 → 16k PCM → 讯飞 ISE 的链路**已存在**（`platform/recorder.ts` 源自 V1 线上实现；`platform/ise.ts` 的 `evaluateSentence` 由 T-155 落地），会话 + 事件幂等有真题（`services/quiz/session.ts`）与阅读（`services/reading/progress.ts`）两个成熟实现 → 按「A 直接复用」处理，不引新依赖、不造新轮子。
  - 交付物：
    - [x] `core/pack.ts` 的 `speaking` 分支（T-158 已前移，D-196 第 4 条）
    - [x] `core/speaking.ts`：会话 / 答案契约 / 评分汇总 / 降级原因映射 / 弱词提取（纯函数）
    - [x] `services/content/speaking.ts` + `speaking-source.ts`：安装 / 卸载 / 场景读取（与课文同构）
    - [x] `services/speaking/session.ts`：开始 / 续练 / 回答 / 降级 / 完成 + `events(speaking/*)`
    - [x] `services/speaking/record.ts`：录音 → 自动送评 → 写轮次或降级（平台函数可注入，便于单测）
    - [x] `services/speaking/playback.ts`：结果页回听 Blob URL，`release()` 即删除
    - [x] `platform/idb.ts` 库版本 3 → 4（新增 `speakingScenes` / `speakingSessions` / `speakingResults`）、`platform/recorder.ts` 补 `pcm16kToWavBlob`
    - [x] 统计适配：`services/stats.ts` 注册 `speaking` 适配器（完成对话 / 平均评分 / 降级次数）
    - [x] 错误文案：`speaking *` 前缀进 `errorText.ts` 与 `docs/spec/15` §10
  - 验收：`AC-S01`～`AC-S07`（spec 03 §8）单测覆盖；`npm run check` 通过。**已满足**。
  - 证据（2026-12-15）：
    1. **门禁**：`npm run check` **92 文件 / 497 项全过**（`check:version` / `check:layout` / `check:classes` / `check:inline` / `check:css` / typecheck / vitest）；`NODE_OPTIONS= npm run build` 通过。
    2. **单测**（本轮新增 44 项）：`core/speaking` 9 项；`services/content/speaking` 13 项（含「从 `public/content/packs` 安装已发布包」：51 场景 / 120 轮次 / 12 张 Part 2 图在盘）；`services/speaking/session` 7 项、`record` 6 项、`playback` 1 项；`platform/idb` 3→4 升级 1 项；`stats` 口语适配器 2 项（旧「口语预留位」断言按上线事实改写，不是放宽）；`errorText` 3 条口语文案。
    3. **AC 对应**：AC-S01 会话 / 续练 / 完成 + 已发布包物化；AC-S02 拒权降级 + 重试覆盖 + 跳过；AC-S03 讯飞失败只写 `degrade`、不写轮次、不假造分数；AC-S04 `release()` 吊销一次 + 全店扫描无 Blob / ArrayBuffer / 音频字段；AC-S05 完成后 `cards` / `reviews` 为 0；AC-S06 文字回答算完成、TTS 失败原因进词表；AC-S07 完成幂等 + 事件 `opId` 唯一。
    4. **有头冒烟**（`tests/results/smoke-t159-2026-12-15/`，`headless: false`）：真实浏览器 + 真实发布包 **16/16 通过**——库版本 4 与三店、装包 51 场景、Part 2 场景图加载（800px）、开始 / 续练、注入录音 + 评测得 84 分并提取问题词 present、Blob URL 回听（0.2s WAV）、麦克风拒绝降级且不写轮次、文字替代后完成（平均分只算已评分轮次、1 轮未评分）、完成幂等、统计适配器、`cards` / `reviews` 为 0、卸载后成绩保留；0 运行时错误。
    5. **文档同步**：D-198；`docs/spec/15` §15（口语服务契约）与 §10（11 条错误码）。
    6. **未覆盖 / 待确认**：真实麦克风与讯飞密钥未实测（真机归 T-106）；页面侧（场景列表 / 轮次 / 反馈）归 T-160；统计页展示口语归 T-105；备份只带 `events`（含口语事件，现有校验器已兼容），`speakingSessions` / `speakingResults` 是否进备份归 T-104。未提交、未部署。

- [x] **T-160 口语 c：场景 / 轮次 / 反馈页面** — DONE 2026-12-15 · P1 · L · L6 · 线 C
  - 依赖：T-159、T-162、T-163
  - 依据：D-199；`docs/spec/03` §3/§4/§5/§7/§10.4；`docs/spec/14` §3.14/§4.2；`docs/spec/15` §15.3
  - 调研（2026-12-15）：录音 → 16k PCM → 讯飞 ISE 链路、`.mic` / `.wave` / `.bubble` / `.respond`、「横屏辅助栏 + 竖屏 Sheet」的呈现范式（阅读器查词、真题答题卡）都已存在 → 按「A 直接复用」处理，只补两处服务层能力（两段式录音入口、台词音频取用），不引新依赖、不造新轮子。
  - 交付物：
    - [x] 场景列表 / 场景说明 / 对话轮次 / 录音中 / 麦克风拒绝 / 讯飞不可用 / 离线 / 统一反馈 / 状态稿
    - [x] 新组件落 `components.css`（`.bubbles` / `.bubble*` / `.respond` / `.scene-img`）
    - [x] 六项导航接入（D-179）；三端 + 大字体档截图
  - 验收：`npm run check` + `npm run check:browser` 通过；`AC-S01`～`S07` 页面侧可验证。**已满足**。
  - 证据（2026-12-15）：
    1. **门禁**：`npm run check` **95 文件 / 516 项全过**（`check:version` / `check:layout` / `check:classes` / `check:inline` / `check:css` / typecheck / vitest）。`npm run check:browser` 五项全绿：`check:pages` 5 档 × 28 页 = **140 组合 0 失败**、`check:font-lg` **140 组合 0 失败**、`check:ui` **26 页 / 460 项 0 不符**（不变量全过；豁免 54 项不变）、`check:layout3` **14 页**、`check:portrait-density` **11 页**。
    2. **新页面量测与截图**（`tests/results/speaking-2026-12-15/`）：4 页 × 五档（normal）+ 4 页 × 三档（font-lg）共 **32 组合 0 失败**——横向溢出 / 越界元素 / 首块裁切 / 正文字号 / 主按钮高度 / 最小触控 / 底栏高度 / 文字截断 / 运行时错误全部为 0；截图 32 张 + 状态截图 8 张（`variants/`）。
    3. **状态与 AC**（真实浏览器，`report-variants.json` 8/8）：录音中（假麦克风）→ 停止并提交 → 无密钥降级「还没配置讯飞密钥，这一轮先不评分」且**轮次未写入**（仍在第 2 / 3 轮，AC-S03）；文字替代；离线横幅（AC-S06）；真实拒绝权限「没有拿到麦克风权限。可以先用文字回答，或跳过这一轮。」（AC-S02）；参考表达 Sheet；文字走完剩余两轮 → 「已走完 3 / 3 轮」→ 完成 → 结果页「84 分 · 3 轮完成 · 1 轮已评分 · 2 轮未评分」（平均分只算已评分轮次，AC-S01）；结果页回听（0.2s PCM → Blob URL，播放中）→ 离开后内存录音清空（AC-S04）。
    4. **单测**（本轮新增 19 项）：`services/speaking/record` 两段式 4 项（录音中不写轮次 / `stop()` 幂等 / `cancel()` 不写事件 / 拒权在开始前返回）；`services/speaking/audio` 5 项（缓存 / 缺失 / 404 与 5xx / HTML 兜底 / 离线）；`ui/composables/speakingRecordings` 2 项；`ui/pages/speaking-pages-wiring` 8 项（路由、导航解锁、首页入口、服务层接线、组件登记、结果页用 `shownId` 释放录音）。
    5. **修过的两个实测问题**：① 375×667 首版把参考表达卡放在气泡与回应区之间，麦克风被底栏挡住一半 → 改为气泡列表页内滚动（`.bubbles`）+ 回应区固定在拇指区，参考表达竖屏改 Sheet（横屏仍常驻辅助栏）；② 离开结果页没删掉录音——卸载钩子里读了已切走的 `route.params.sessionId`（空串），改用加载时记下的 `shownId`（已写进接线测试，防止回退）。
    6. **文档同步**：D-199；`docs/spec/14` §3.14（`.bubbles` / `.scene-img` / `.bubble` / `.respond`）与 §4.2 口语模块；`docs/spec/15` §15.3（`beginSpokenTurn` / `getSpeakingTurnAudio`）与 §15.4。
    7. **未覆盖 / 待确认**：① 真实麦克风 + 真实讯飞密钥的端到端评分未实测（真机归 T-106）；② 口语完成**不结算宠物**（`core/reward.ts` 的 `canSettle` 只有 new / review / passage），结果页无奖励卡——是否结算归后续决策（与 T-105 一并）；③ `check:ui` 新增 1 项未参与比对 `home.modLocked`（六项导航全部上线后首页不再有锁定入口，属预期，需人工确认）；④ 口语页面登记进 `check:pages` / `check:ui` / `check:layout3` / `check:portrait-density` 清单归 T-161（`scripts/lib/fixture-seed.mjs` 已备好 `seedSpeaking`）。未提交、未部署。

- [x] **T-161 口语 d：门禁与验收** — DONE 2026-12-15 · P1 · M · L6 · 线 D
  - 依赖：T-160
  - 依据：D-200；`docs/spec/10` §3；`docs/spec/14` §2.6.1/§8.2 第 11 条；D-168 / D-177 / D-192
  - 交付物：同 T-153（页面清单、baseline、豁免、契约与错误码、`AC-S01`～`S07` 留证）；口语夹具 `seedSpeaking`（`scripts/lib/fixture-seed.mjs`）已在 T-160 备好，本任务只登记页面清单与门禁接线。
    - [x] 页面清单：四页登记进 `page-audit`（`fixture: 'speaking'`）/ `check-ui` / `check-layout3` / `check-portrait-density`
    - [x] baseline：`snapshot-prototype` 增加口语四屏并重新生成 `design/baseline-412.json`
    - [x] 豁免：`ui-exemptions.json` +4（口语 hero，D-177）；`portrait-density-exemptions.json` +1（结果页栏轨空洞）
    - [x] 契约与错误码：`docs/spec/15` §15.3/§15.4（T-160 同步）；`speaking *` 错误码在 `errorText.ts` 与 §10
    - [x] `AC-S01`～`S07` 留证
  - 验收：`npm run check` + `npm run check:browser` 全绿。**已满足**。
  - 证据（2026-12-15）：
    1. **门禁**：`npm run check` **95 文件 / 517 项全过**；`npm run build` 通过（precache 83 项）。`npm run check:browser` 五项全绿：`check:pages` 5 档 × 32 页 = **160 组合 0 失败**、`check:font-lg` **160 组合 0 失败**、`check:ui` **30 页 / 547 项 0 不符**（不变量全过；豁免 58 项；未参与比对 24 项）、`check:layout3` **18 页**、`check:portrait-density` **14 页**（1 项已登记豁免）。
    2. **页面清单**：模块首页 / 场景说明（Part 2 带场景图）/ 对话轮次（进行中会话）/ 统一反馈（已完成成绩）四页进 `scripts/lib/page-audit.mjs` 的 `PAGES`；`check:pages` / `check:font-lg` 访问前单独调 `seedSpeaking(page)`，其余三道门禁通过 `seed()` 统一注入。接线测试锁住「四页 + `fixture: 'speaking'` ×4 + 夹具 + 基线脚本」。
    3. **baseline**：`snapshot-prototype.mjs` 的 `MODULE_PAIRS` 增加 `speaking-home` / `speaking-brief` / `speaking-turn[idle]` / `speaking-result` 四屏并重新生成；逐屏比对确认**其余 26 屏与探针定义零变化**（只新增四屏）。
    4. **豁免**：口语 hero 4 项（整图铺底 / cover / right center / 196px，与 exam、reading 同口径 D-177）；结果页 `column-hole`（col-b 432px、scroll=0）——内容量由轮次数决定（Part 2 两轮整页不足一屏），且没有可补的真实信息（奖励卡不结算、原始录音离开即删、评分口径与逐轮明细已在右列）。
    5. **修页面而不是放宽阈值**：场景说明页右列（录音说明 / 可用词）在 768–1023 竖屏改 `position: sticky`（`.content--brief > .col-b`，同词汇表筛选栏口径）——`check:portrait-density` 由「辅助栏空洞 516px 且未 sticky」转为通过。
    6. **AC 对应**（页面侧证据在 `tests/results/speaking-2026-12-15/`）：AC-S01 场景 / 轮次按包加载、文字走完 3 轮即完成；AC-S02 真实拒绝权限 → 文字替代 / 跳过；AC-S03 无密钥降级不写轮次、明示未评分；AC-S04 结果页回听 → 离开后内存录音清空（接线测试锁 `shownId`）；AC-S05 页面只调 speaking 服务、不写 cards / reviews；AC-S06 离线横幅 + 文字流程走完；AC-S07 完成幂等与事件 opId 唯一（服务层单测，页面每次操作生成新 opId）。
    7. **文档同步**：D-200；`design/ui-exemptions.json`、`design/portrait-density-exemptions.json`、`design/baseline-412.json`。
    8. **未覆盖 / 待确认**：① 真实麦克风 + 真实讯飞密钥的端到端评分未实测（真机归 T-106）；② 口语完成不结算宠物（归 T-105 一并决策）；③ `check:ui` 未参与比对含 `home.modLocked`（六项导航全部上线后首页无锁定入口，预期）与 `speaking.chip`（原型 mint / 生产 amber，与读课文同口径）；④ 口语页面在门禁里只登记「空闲态」轮次页，录音中 / 拒绝 / 降级 / 离线四个状态由 T-160 的状态截图与单测覆盖，不进门禁。未提交、未部署。

- [x] **T-145 字号阶梯重建** — DONE 2026-12-10（spec14 §2.4 重写 + tokens 七档落地；原编号 T-133，D-172 重编）
  - 依据：**D-131 视觉基线升级**（原型是下限而非上限）；用户 2026-12-10 原话「移动端很多字体都很大，三四个字一个格子要分两行，还有很多字体主次不分、大小不分，根本没做过任何设计。难道没有成熟的规范可以参考借鉴吗？」
  - 现状问题（`src/ui/tokens.css:151-160` 实测）：`--fs-tab:12 / --fs-meta:13 / --fs-h3:15 / --fs-body:16 / --fs-strong:17 / --fs-h2:20 / --fs-lead:22 / --fs-h1:26 / --fs-num:34 / --fs-word:50`。相邻档 15/16/17 几乎无法区分（主次不分）；档位人为指定而非比例生成；大字体档只是整体 +2~3px，未重建比例。
  - 完成情况（2026-12-10）：
    - [x] 按比例重建七档：`--fs-tab:12 / --fs-meta:13 / --fs-body:16 / --fs-h2:20 / --fs-h1:26 / --fs-num:34 / --fs-word:46`；正文及以上步进 1.231–1.353
    - [x] 删除三档层级倒挂/不可分辨的令牌：`--fs-h3:15`（小于正文 16）、`--fs-strong:17`（与正文差 1.06）、`--fs-lead:22`（与 h2 差 1.10）；迁移口径写入 spec14 §2.4
    - [x] 每档语义用途写入 spec14 §2.4 表格（tab 仅导航 / meta 辅助 / body 正文 / h2 卡片标题 / h1 hero / num 指标 / word 单词）
    - [x] 大字体档按同一比例重建：`15 / 19 / 24 / 30 / 40 / 52`
    - [x] 18 处旧档引用全部迁移（`.section-title`→meta、`.brand__name`→body、14 处 `--fs-strong`→body、`.stem__ph`→h2），旧令牌引用计数 0
    - [x] 栈底 `tab→meta` 实测比 1.083，低于统一阈值：在 spec14 明确为「导航专用单档」豁免，并写明不改大 `--fs-meta` 的理由（会与「移动端字体太大」的反馈冲突）
  - 行高口径：正文 `1.55`（`.app` 实测 24.8/16）、标题 `1.25`。原写「≥1.6」与既有生产值 1.55 不一致，**以 spec14 §2.4 的 1.55 为准**（改到 1.6 会让所有文本块再高约 3%，与「字体太大」反馈冲突）。
  - 验收：`npm run check` 全绿（65 文件 / 279 测试）；`check:css` 裸 px 字号 0、跨层覆盖 0、非标准断点 0。
  - 遗留：无。`design/visual-gaps.md` §1.8 已记录原值→新值对照与步进推导；`design/ui-exemptions.json` 已登记 6 条 fontSize 豁免（指向 D-143 删档）。
  - 追加（D-150，2026-12-11）：**移动端字号档**。平板 16px 合适但移动端偏大，故 `<768` 整体降一档：`body 15 / h2 19 / h1 24 / num 30 / word 38`（meta 13 与 tab 12 已近可读下限不降）。实现用 `@media (max-width:767px)` 覆盖 `:root`（`--fs-*` 在 `:root` 自身，容器查询只能命中后代）；`body.font-lg` 特异性更高，大字体档仍优先。实测 375 下 `.app` = 15px、768/1024 = 16px；`check:pages` 正文下限随之按端分档（<768 取 15、否则 16）。详见 `visual-gaps.md` §1.10、`ui-exemptions.json` 17 条 `app.fontSize` 豁免。

- [x] **T-146 移动端换行与孤字治理** — DONE 2026-12-11（规范落地 + 自动门禁验收；原编号 T-134，D-172 重编）
  - 依据：D-131；用户「三四个字一个格子要分两行」
  - 交付物：
    - [x] 逐页排查 375/412 档「单行只剩 1–2 个字」的情况
    - [x] 明确标题 `text-wrap: balance`、正文 `text-wrap: pretty`、全局 `line-break: strict` 的规范口径
    - [x] 明确主标识 `nowrap + ellipsis`、长 token `overflow-wrap: anywhere` 的例外，禁止 `word-break: break-all` 用于普通中英文词
  - 结论：本项**不作为代码改造实现**。375/412 档逐页审计后，未发现「末行字符数 ≤2 且文本块总字符数 ≥8」的真实孤字；此前“三四个字一个格子分两行”的根因是字号档倒挂与容器过窄，已由 D-143 七档字号重建、D-150 移动端降档、D-148 首页信息架构重构解决。为避免为不存在的样本引入全局排版副作用，只把判定口径和渐进增强策略写入 spec14 §2.4。
  - 验收：`check-pages` 85 组合失败 0；`check-font-lg` 85 组合失败 0；`npm run check` 全绿（279 测试）。

- [x] **T-147 背单词首页信息架构重构** — DONE 2026-12-11（D-148；原编号 T-135，D-172 重编）
  - 依据：D-131；用户 2026-12-10 原话「无关内容的字太多了，没有按照重点、按照使用去说…hero 部分会不会字体太多？会不会和首页差不多一样？」
  - 完成内容：
    - [x] hero 4 层 → 2 层：保留 `topbar__title`（背单词 + 设置）+ 一行 `hero__meta`（`pack 名 · 词数`）；删除 `hero__headline` 与 hero 内的 Part 进度
    - [x] 删除与主卡重复的文案：额度（「还剩 N 个新词」）现在只在主卡出现一次；Part 进度只在主卡进度条出现一次
    - [x] 「复习」并入主卡底部（原 col-b 独立 `card--row card--amber` 已删），保留「去复习」与到期文案，仍一级可达
    - [x] 「本次关卡」折叠为一行摘要（`识别 · 词卡 · 朗读 · 拼写`），点「调整」展开芯片组；**保留页内切换能力**
    - [x] 「换词库」保持一级可达（当前词库卡「切换」未动）
    - [x] 区块 7 → 4：主卡（含复习）/ 本次关卡一行 / 词库区 / 继续上次
  - 不做：「选词库 → 背单词 → 词汇表 → 词库商店」重排不采纳（选词库是一次性操作，低频占高频位属反模式）。
  - 验收：浏览器实测 `heroLayers = {title:true, sub:false, h1:false, meta:true}`（2 层成立）、复习在主卡内、关卡芯片折叠时 0 个、`scrollW == clientW`；`check:ui` words 页 **27 项全 OK（零豁免）**；`npm run check` 279 测试全绿。
  - 关联：D-088（解除其决策 4 的暂缓）、D-148。

- [x] **T-148 视觉重量审计（其余页面）** — DONE 2026-12-11（D-146/D-149/D-151/D-152/D-154~D-166；原编号 T-136，D-172 重编）
  - 依据：D-125（KPI 卡已修）；同类问题可能存在于其他页
  - 已完成（D-146）：统计页 5 处数值类补 `tabular-nums`（`.stat__value` / `.part__pct` / `.wrong-summary__num` / `.stats-mastery__rate` / `.stats-attention__value`），修掉数值列不对齐；统计页 KPI 网格由写死 2 列改为容器自适应（375→2 / 768→4 / 1024→4 列）
  - 已完成（D-149，本轮）：**量化审计 17 页字号层级**（375 档），发现首页全页最大字号仅 16px、无视觉锚点。根因是 `patterns.css` 3 处向下覆盖标题：`.content--home .mod-main__name` 把 `--fs-h2`(20px) 压成 `--fs-body`(16px)（真 bug），另 2 处（`.mod-card__name` / `.section-title`）覆盖值等于基础值属冗余死规则。三处全部删除，修后 `.mod-main__name` = 20px/700、首页最大字号 16px→20px。
  - 审计方法论（可复用）：逐页收集可见文本元素的计算 `fontSize`，输出「各页最大字号 TOP3」。判定「一屏一主角」= 每页必须存在一个明显大于正文（≥`--fs-h2`）的锚点，且同容器内不同角色的元素不得同字号。
  - 审计记录的误报（不改代码）：A 类「短标签用大字号」与 B 类「同容器同字号」判据偏宽，命中项几乎全是**本就该大**的元素——页面标题 20px（`--fs-h2`）、单词 46px（`--fs-word`）、数值 34px（`--fs-num`）、音标 20px（`--fs-h2`，D-143 规定），以及 `segmented` 的兄弟按钮（同组件）。
  - 已完成（D-154~D-160，2026-12-11 收尾批次）：
    - **D-154 四方框**：`.list__item` 无圆角，D-153 的行光晕渲染成直角矩形戳出 24px 卡面 → 补首/末/单行圆角（踩坑：`.card` 与 `.list` 是同元素，`.card > .list > .list__item` 永不命中）
    - **D-155 SpellPage 路由崩溃**：`packId` 为空串时 `router.replace` 抛 `Missing required param`，中断关卡推进 → 判空兜底回首页
    - **D-156 词库商店紧凑化**：单卡 190px→**62px**、7.8 屏→**3.7 屏**；详情改整卡点击、去掉 footer；窄屏状态 chip 不隐藏（初版 `display:none` 导致信息丢失）
    - **D-157 词汇详情四段层次**：墨玉词头卡（单词 38px 纯白）/ 引用式例句卡 / 双 KPI 小卡 / `<details>` 折叠原始数据
    - **D-158 去掉商店手动更新**：删「更新/立即更新/稍后」+ 三函数 + 两 import；**保留 PackPage 详情页入口**（已验证它是非当前包的唯一更新途径，删了是功能回归）
    - **D-159 内容一律贴顶 + 「我的」补导航 + 识别关图片**：移除三处容器垂直居中（`safe center` / `justify-content: center` / `margin-block: auto`，实测空隙 185/394/334px）；`me`+`xunfei` 加入 `TAB_ROUTES`、`TABS` 增至 4 项（原该页无任何全局导航 = 死锁）；词图 1:1 源图 vs 132×90 横向容器配 `cover` 必然裁切 32% → 改 112×112 + `contain` + 内描边
    - **D-160 弹窗统一规范**：`.sheet__panel` 补 `max-height: 86dvh` + `overflow-y: auto`（原限制只写在死代码 `#detailSheet` 上，等于全站弹窗无高度上限）；可见标题统一（`SheetShell` 的 `title` 只作 `aria-label`）；多义项改弹窗（数据实测最多 4 义项）
  - 全站自动诊断（三端 × 17 页，检查导航/贴顶/图片裁切/溢出/触控）：首轮 21 条 → 收尾 12 条，剩余全为「学习四关 + 结算页无底栏」，逐页核实**有退出出路**（LearnShell 退出键 / 回到背单词 / 返回键），属设计如此
  - 已完成（D-161/D-163/D-165/D-166，2026-12-11 终批）：
    - **D-161 图标视觉重量**：`.tileicon` 内 SVG 原先无尺寸规则，继承 15px（44px 容器中占 34%）→ 补 22px（50%）；插画/文字遮挡审计 0 处
    - **D-163 防硬编码门禁**：新增 `scripts/check-inline.mjs` 并接入 `npm run check`；页面内联样式只允许 CSS 自定义属性，自检能抓 `font-size/padding/color/width`，放行 `--p/--tile-cols/animation`
    - **D-165 拼写关重构**：按成熟拼写练习布局优化；模式切换按用户反馈回退为右上角低频图标；发音胶囊、虚线槽、白底描边操作按钮、底部提示；词组按 `.slot-group` 分段，组内不拆词、组间换行；实测 `a glass of water` = 2+2 两段一行、槽宽 34px、零溢出
    - **D-166 看一眼语义 + dev SW**：「看一眼」由永久显示改为 2.5s 限时显示（点后 `possible`、按钮禁用；2.5s 后回 `p·······`、按钮恢复），换词/卸载/重复点击均清定时器；`pwa.ts` 加 `import.meta.env.PROD` 判断，dev 不再注册 `/sw.js`，消除 `check-pages` 的 5 处 MIME 运行时错误
    - **D-167 三端独立设计铁律细化**：此前虽然 768/1024 外壳不同，但页面内部仍平铺（首页/词汇表同一两栏换宽度、学习页同一 `168px + 主区`、统计/我的页面内部同构）。新增页面级结构签名规范与门禁 `scripts/check-layout3.mjs`，排除全局 rail/tabbar 干扰；首页/背单词/词库商店/词汇表/学习页补横屏专用右侧辅助区，统计页竖屏两区、横屏三区。实测 375/768/1024 六页结构签名均不同。
    - **D-168 平板竖屏视觉密度**：D-167 只证明「结构不同」，用户指出 768 竖屏仍「空荡荡」，属实——真实夹具截图量化：home 下留白 368px、words 224px、packs 下 525px/右 337px、stats 617px、vocab 704px、me 669px。根因三条：① 竖屏两栏规则 `:has(> .col-b)` 把隐藏的 `.col-b--detail` 当成真实侧栏，商店页被压成半宽 + 右侧空白；② grid 行高 auto，栏位只跟内容一样高；③ 商店页排除隐藏栏后直接退回手机单列。修法：`:has(> .col-b:not(.col-b--detail))`；商店按 `.pack-group` 识别并转两列卡片流；统计趋势/热力/掌握度设最小高度；自动更新 banner 移到栏底。**不重新引入垂直居中**。
    - **D-169 修订（同日，用户复核截图后）**：D-168 的「首卡 `flex:1 0 auto` 吸收剩余高度」被推翻——它没消除空白，只是把空白从卡片外挪进卡片内（实测首页深绿主卡撑到 460px、内容仅 230px）。同时 D-168 的度量口径作废：按「可见块并集底部」算留白会把拉长的卡片外框当内容，故上面那组 `home 8px / words 21px / …` 数字**无效**。改为按栏轨（`.col-a` / `.col-b` / `.stats-main` / `.stats-side`）分别扫描「绘制内容的叶子元素」最大空白带后，诚实基线是 home 288 / words 378 / me 330 / vocab 左栏 606px。最终修法：禁止拉伸填白；可滚动页短栏属正常 master-detail，改为要求辅助栏 sticky（vocab 左栏，实测滚动 600px 后仍停在 top=84）；不可滚动页用真实增量信息填充——Part 进度（`packDetail.parts`）、更新摘要（`APP_CHANGELOG`）、背词设置入口。顺带修两处真实缺陷：平板竖屏原先**没有任何**背词设置入口（该入口只在横屏专用 `.col-b--detail` 内），以及该块文案把 `packMeta.wordCount`（词库总词数）写成「今日额度」的语义错误。终态：home 102 / words 114 / packs 6 / stats 12 / me 90px，横屏 1024 跨列文案重复 0。
  - 验收：`npm run check` 全绿（290 类名 / 279 测试）；`check-pages` 85 组合失败 0；`check-font-lg` 85 组合失败 0；`check:ui` 17 页全 OK + 页面级不变量全通过；`check:layout3` 三端结构门禁通过；`git diff --check` 通过。
  - 部署：2026-12-11 两轮构建并部署到 Cloudflare Pages（`ket2`，branch `main`）——D-167 批次预览 `https://7f04894f.ket2.pages.dev`；D-169 修订批次预览 `https://7ab909b4.ket2.pages.dev`。正式 `https://ket2.pages.dev` HTTP 200，入口指纹 `assets/index-4QJZ1_Pz.js` 与本地 `dist/index.html` 一致（确认线上即本次构建），`/sw.js` HTTP 200 且 `Content-Type: application/javascript`。
  - 已完成（D-151 / D-152，2026-12-11）：**导航栏视觉升级** —— 底部 tabbar 与横屏 rail 统一为磨砂玻璃底（`rgba(252,253,252,.82)` + `blur(20px) saturate(1.8)` + 内高光 + 朝向内容的外阴影）、激活态改薄荷渐变胶囊底（inset 6px/8px、radius 16px）+ 主色文字 + 700 字重 + 图标抬起、停用旧的 18×3 小横线；**卡面统一质感** —— 全站所有卡片（默认/浮动/彩色/宠物/墨玉主卡）统一补 `inset 0 1px 0 rgba(255,255,255,.65~.7)` 内高光，彩色卡保留「无外阴影」但不再显平贴。
  - 验收：`npm run check` 279 测试全绿；`check-pages` / `check-font-lg` 各 85 组合失败 0；`check:ui` 17 页 + 页面级不变量全通过（豁免 41 条，均指向 D-143/D-150/D-151/D-152/D-122）；浏览器实测 6/6 卡片含 inset、tabbar 磨砂与胶囊渐变均生效。
  - 验收：`design/visual-gaps.md` 已更新（§1.9）；`check:ui` 17 页全 OK 且零新增豁免；`check:pages` / `check:font-lg` 各 85 组合失败 0。

---

## 6. 阶段复盘

每个阶段结束时：

1. 用 `rg '^- \[x\]' TASKS.md` 复核已完成项证据；
2. 用 `rg '^- \[ \] \*\*T-' TASKS.md` 核对未完成/阻塞；
3. 把已完成项移到“已完成归档”（保留证据），不要删除；
4. 更新下一阶段的第一项为 `DOING`；
5. 记录测试数、未运行项、风险。
