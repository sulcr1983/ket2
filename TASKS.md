# 小S英语 V3 · 可执行任务清单

> **地位**：MVP-1 的唯一执行任务板；不是产品/契约真源。任务范围、验收以 BLUEPRINT、PRODUCT、DECISIONS、docs/spec 为准。
>
> **当前**：2026-12-14；**0.1.23 已部署生产**（deployment `3dea6897`，入口 `assets/index-DVaQqNWx.js`，生产浏览器冒烟 **25/25**、HTTP 冒烟 12/12）；生产测试 **68 文件 / 289 项**（`npm run check` 实测）；MVP-1 背单词闭环已完成并收口（T-143：错词 3 次入本、复习中英变体、朗读配置入口、备份提醒、商店推荐；D-173 修复首启自动刷新中断下载；识别关错误选项禁用）；**T-106 真机验收仍 BLOCKED**（需用户在设备上执行）；下一阶段首项 **T-104 同步与备份**（用户确认手机与 iPad 交替使用，D-103）。历史发布记录见各任务证据；状态口径依据 D-092。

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
| 已完成 | 103 | T-001～T-148 中已勾选项（编号唯一化见 D-172） |
| 待办 | 0 | — |
| 阻塞 | 1 | T-106（真机待执行） |
| 末位验收 | 0 | — |
| 后置 | 6 | T-023、T-101～T-105 |

**下一项**：T-106 真机验收（`docs/spec/10` §10，需用户执行）→ T-104 同步与备份（用户确认手机/iPad 交替使用，D-103 下一阶段首项，拆 a/b/c）→ T-101 真题 → T-103 阅读 → T-102 口语 → T-105 统计/宠物。

**时间盒**：D-064 目标 2026-12-20 全量 MVP-1（目标非承诺；未达只调日期不砍功能，改期需用户确认）。

**状态口径**（D-092）：完成数与测试数以实测为准；`npm run check` 当前 **63 文件 / 270 项全过**（含 `check:layout` + `check:classes` + `check:css` + typecheck + test）。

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

---

## 5. 后置任务

- [ ] **T-023 发布与部署** — 部分完成（Pages 已发布）· P0 · M · L10
  - 依据：AGENTS §五；D-057/D-064；`docs/spec/11` §4.8
  - 交付物：
    - [x] 发布/回滚检查清单（`docs/spec/11` §4.8，2026-12-09）
    - [x] 用户明确授权（2026-12-09「你完成部署和冒烟修复」）
    - [x] Cloudflare Pages 正式部署 0.1.1（deployment `8fac7c93`）
    - [x] Cloudflare Pages 正式部署 0.1.2（deployment `7d84ffb9-2caa-462c-bf8a-d6fdc32254f5`，2026-12-09）
    - [x] Cloudflare Pages 正式部署 0.1.3（deployment `21a2d196-b8aa-4ee3-a2f3-c0f0e8cc25e6`，2026-12-09）
    - [x] Cloudflare Pages 统计页增量部署（deployment `1daf0dcc-d248-4ea9-b69c-11c5af35c5b5`，commit `df72d5d`，2026-12-09）
    - [ ] Worker/R2 部署（归入 T-104b，D-103；不创建空部署）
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

- [ ] **T-101 真题模块** — DEFERRED · L5
  - 依据：BLUEPRINT §4.1；`02-真题.md`
  - 内容来源（D-107）：V2 `data/questions.json` 221 题（mc3 215 / set-stem 4 / cloze 2，含 options/answer/explain/vocab/image/audio）可直接转换，无需外部题库。
  - 开工前置：按 D-098 完成五项调研（候选/对比/推荐级别/复用边界/自研理由），附真实链接与可核对维护状态；无法联网核实标「未核实」。
  - 验收：模块规格 + 验收矩阵通过。
  - 证据：待补（未开工）。

- [ ] **T-102 口语模块** — DEFERRED · L6
  - 依据：BLUEPRINT §4.2；`03-口语.md`
  - 内容来源（D-107）：V2 `_tools/_p2speaking` 工具链与口语包素材（数据文件位置待定位）；朗读评分复用现有讯飞 ISE 链路。
  - 开工前置：按 D-098 完成五项调研（候选/对比/推荐级别/复用边界/自研理由），附真实链接与可核对维护状态；无法联网核实标「未核实」。
  - 验收：模块规格 + 验收矩阵通过。
  - 证据：待补（未开工）。

- [ ] **T-103 阅读模块** — DEFERRED · L6
  - 依据：BLUEPRINT §4.3；`04-阅读.md`
  - 内容来源（D-107）：V2 `data/passages/` 349 篇（`sentences` 逐句结构，含 title/level/topic/words）可直接转为分段 JSON。
  - 开工前置：按 D-098 完成五项调研（候选/对比/推荐级别/复用边界/自研理由），附真实链接与可核对维护状态；无法联网核实标「未核实」。
  - 验收：模块规格 + 验收矩阵通过。
  - 证据：待补（未开工）。

- [ ] **T-104 同步与备份** — NEXT · L7（D-103 下一阶段首项）
  - 依据：`08-同步与备份.md`；D-074；D-103
  - 开工前置：按 D-098 完成五项调研；D-103 已给出初步结论（C 级自研薄同步层，不引入 Dexie/RxDB/PouchDB/TinyBase/Yjs），开工前补协议细节与双设备测试方案。
  - 交付物（按序可独立验证）：
    - [ ] T-104a 同步协议与本地增量队列（单机/离线可验证，不依赖云端）
    - [ ] T-104b Worker + R2 条件写部署（需用户逐次授权，不创建空部署）
    - [ ] T-104c 双设备收敛与冲突重放验证（D-009）
  - 验收：D-009 合并 + 真实双设备；普通云存储文案诚实。
  - 证据：待补（未开工）。

- [ ] **T-105 统计/奖励扩展** — DEFERRED · L8
  - 依据：`09-统计与奖励.md`；D-075
  - 开工前置：按 D-098 完成五项调研（候选/对比/推荐级别/复用边界/自研理由），附真实链接与可核对维护状态；无法联网核实标「未核实」。
  - 已提前交付（2026-12-09，T-115 / D-105）：统计仪表盘、7/30 日趋势、30 日活跃、四模块 Tab 预留；剩余完整月历/每日详情/宠物装饰与动作解锁。
  - 验收：仪表盘/日历/宠物解锁；数据诚实。
  - 证据：部分完成；完整 L8 待补。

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
