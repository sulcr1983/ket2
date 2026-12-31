# 小S英语 V3 · 可执行任务清单

> **地位**：MVP-1 的唯一执行任务板；不是产品/契约真源。任务范围、验收以 BLUEPRINT、PRODUCT、DECISIONS、docs/spec 为准。已完成任务（T-001～T-181）与证据原文按 `docs/spec/00` §4（D-225）归档在 `docs/archive/TASKS-已完成-2026-12-17.md`。
>
> **当前**：2026-12-31；**0.1.91 已部署生产**（deployment `09d5b0e1`，入口 `assets/index-BL1PmGIS.js`，`npm run check` **165 文件 / 1026 项全过**、`npm run typecheck` / `check:static` / `build` 通过）；本版为「小镇去冗余、打地鼠提示更清楚」（D-358）：小镇删除底部说明卡与整行「听一听」（改为标题行内 40px 喇叭，舞台 219→271px）、打地鼠提示改为 HUD 与地鼠之间居中偏上并白底深字 18/22px。五款游戏冒烟 `scripts/game-smoke.mjs` 线上全 PASS（`pageErrors: 0`）；`check:prod` 14/14；回滚目标上一生产 deployment `f7a47c28`（0.1.90）；无 `DOING`/`TODO`，阻塞 3 项（见 §2）。**本行是发布状态唯一真源**（D-225），其他文档只引用不抄写。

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

- [ ] **T-278 首页渐进优化原型** — 2026-12-31 原型已交付，工程门禁待复验。会话附件 home.html 复用现有令牌、插画和入口，含三版切换与取舍。Chrome 390×844、820×1180、1180×820 × 三版 × 三状态共 27 组无横溢。test:affected 1027 过 / 33 失败，含内容路径差异。check 两次均受生产 .segmented button 圆角跨层覆盖阻塞。下一步随 T-279 共享圆角处理后复验，定稿前不改生产首页。

- [x] **T-277 游戏释义复合前缀清洗与首题音频修复** — DONE 2026-12-31（D-368；v0.1.97 已部署，deployment `f26b9c4a`）。用户反馈「很多词显示 phr」「打地鼠一开始没声音，和小镇一样」。释义：`POS_WORDS` 增 `phr`/`ad`，`POS_PREFIX_RE` 支持多词性标记（空格/`&`/`/`/`,`）整体剥离，补 8 组断言；全池 386,681 条实测 `phr` 残留 **0**（拉丁残留 2,965→1,093，剩余为 `CD播放机`、`X光`、字面 `\n` 等脏数据）。音频：打地鼠 `playAudioByIndex` 缓存未命中改为 100ms×20 重试；`unlockAudio()` 同时解锁 Phaser sound；`pendingUnlock` 在 `startRound` 补解锁；宿主 `sendLaunch` 改为先 `unlock` 后 `launch`。小镇同改（先 unlock 后 launch + `unlockInFlight`/`pendingWord` 队列）。实测本地 390×844：打地鼠首题 `playing:1`/`locked:false`/`ctx:running`；小镇 `[静音 wav ok, information.mp3 ok]`；`pageErrors: 0`；`npm run check` 168 文件 / 1060 项通过。线上复核：`check:prod` 14/14（v0.1.97 · 98 条）、`prod-smoke` 28/28、`game-smoke` 六款全 PASS（`pageErrors: 0`）、线上打地鼠首题 `playing:1`、小镇 `[静音 wav ok, visitor.mp3 ok]`、连连看 63 词与翻牌 12 词无 `phr`/`n&a` 残留。未做真机验收（T-106）。

- [ ] **T-275 Pages 0.1.95 发布及生产冒烟** — DOING。验收按工程规范 §4.8，保留快照、回滚目标、指纹、生产浏览器与内容检查。

- [ ] **T-280 消消乐二次美化** — DOING。开局、局内、结算三端实测及真实配对回归。

- [x] **T-279 游戏美术、商店与 Part 视觉精修** — DONE 2026-12-31（本地）。消消乐封面、棋盘、游戏开局结算及商店与 Part 布局。Chrome 390/768/1024，消消乐实点 15 对 487 分进入下一关，六款冒烟分批通过（打地鼠与翻牌首次超时，独立重测通过）。npm run check 通过。圆角按用户要求仅评审，radius.html 36 张对比，全局值沿用原规范。下一项真机验收及用户选稿。

- [x] **T-269 词库资源盘点与系列归并设计** — DONE 2026-12-31（D-364）。读取全部 79 个公开和 17 个历史包，按 words/parts 的 eid 并集去重，同 sub 两两统计。system-visual-review.html 已附成员文件路径、系列、交集、双方独有和各自覆盖率。cet4-1 与历史 cet4-3 共有 734，各独有 428/1873，覆盖 63.2%/28.2%。同版教材折叠，独立考试与专项保留，下一项 T-270。
- [x] **T-270 词库商店分阶段目录与紧凑检索** — DONE 2026-12-31。D-364/D-365。公开目录已由 79 调整为 76，逐阶段展开系列后 76 个名称全部可达。高中 23 包归入两系列及通用包，选修命中 12，详情返回保留筛选。实际安装并使用小学词库。下一项 T-271。
- [x] **T-271 词汇表与各模块长列表体验统一** — DONE 2026-12-31。实装 4 个小学包并搜索切换三年级，298 词中 a 命中 186，虚拟列表滚至 298。阅读 A2→B1，口语 ELLLO→KET。真题 4 包已实测，超过 4 包的搜索入口尚无真实样本。下一项 T-272。
- [x] **T-272 非游戏核心流程视觉收尾与综合验收** — DONE 2026-12-31。本地隔离 Vue 源码 Chrome 验收，390×844、768×1024、1024×768。system-visual-review.html 42 组，各档 84 张图片引用解码失败 0。npm run check 168 文件 1059 项全过。下一项 T-106 真机验收，录音评分及外部音频未测。

- [x] **T-265 三模块首页布局与视觉层级** — DONE 2026-12-31。安装真题、课文、口语后进入真实题目、逐句阅读和场景。三端共 18 张首页与练习截图，无页面横溢。见 T-272。
- [x] **T-266 统计与设置页面精修** — DONE 2026-12-31。当前源码统计、设置三端复验，截图 current-stats/current-me，完整检查见 T-272。

- [x] **T-264 学习结果与奖励界面精简** — DONE 2026-12-31。隔离测试会话 15 词完成，实际进入查看收获，三端结果/奖励与历史组件副本对照。拼写用跳过，成绩仅作界面样本。见 T-272。

- [x] **T-257 首页与背单词视觉统一** — DONE 2026-12-31。真实初始化词库下首页、背词三端复验，current-home/current-words，无页面横溢，完整检查见 T-272。
- [x] **T-259 四关学习界面精修** — DONE 2026-12-31。通过背词入口逐步进入识别、词卡、朗读、拼写，三端 12 张截图无横溢，朗读点继续，拼写点跳过，未测录音评分。完整检查见 T-272。

- [x] **T-258 教科版（广州）小学英语新版词库包** — DONE 2026-12-30（D-357；R2 已发布）。范围：小学 3–6 年级，每年级一包、Part = 各册各 Unit；交付：`content/source/jiaoke-xiaoxue/`（三上 152 / 三下 132 / 四下 125 / 五上 73 / 六上 73 词）、新池 `2026.12.30.2`（24,174 词，95 词新增且 eid/sid 合规）、4 个包（16/8/7/7 Part，`public/content/packs/jiaoke-xiaoxue-{3,4,5,6}/2026.12.30.2`）、taxonomy `sub: jiaoke-primary` 与商店登记；`content:publish` 以并发 16 完成（report `delivery/r2-upload-report-20261230T160419Z.json`：objects 4955 / uploaded 4 / skipped 4951 / failed 0 / gate 4949 通过）；`content:check` 50/50 通过，线上 catalog 已含 `jiaoke-xiaoxue` 与池 `2026.12.30.2`。
  - 证据（2026-12-30）：`npm run typecheck` 通过；全量 `test` 165 文件 / 1026 项通过；classes/inline/css/version 通过；`content:stage:check` 与 `content:preview` 通过；本地商店安装与 Part 列表（三上 Unit 1–8 / 三下 Unit 1–8）实测；缺册 **四上、五下、六下** 未找到可用新版词表（不编造，报告 `content/reports/jiaoke-xiaoxue-import-2026-12-30.json`）；`npm run check` 的 layout 66 项失败全部来自他人 `design/preview/2026-12-30-semantic-match/`（未登记），本任务路径 0 失败。
  - 说明：为满足全商店单池契约（starter.test / catalog），现有 66 个词库包已同步升级 `poolRef` 到 `2026.12.30.2`（新版本目录 `2026.12.30.2`，词表与 eid 不变）；`DEFAULT_POOL_MANIFEST` 与 `STARTER_VERSION` 同步更新。
- [x] **T-267 沪教版（上海教育出版社·牛津）初中英语 7–9 年级词库包** — DONE 2026-12-31（D-362；本地完成、测试通过，待 R2 发布）。来源 ChinaTextbook PDF 6 册 46 单元；单元词表 1,267 条（纯单词 1,055 + 短语 212），字母序全量约 1,482；缺标题 4 个单元按「Unit N」显示（不编造）。交付：`content/source/hujiao-oxford-junior/`、池 `2026.12.31.2`（24,306）、3 个包 `hujiao-junior-7/8/9`（17/17/16 Part，378/472/425 词，含「补充短语」Part）、taxonomy `hujiao-junior` 与商店登记。证据：本地商店可搜索/安装/切换，Part 显示单元标题与补充短语；typecheck 通过、classes/inline/css/version 通过；全量 test 1035/1036（唯一失败 `content-plan.test.mjs` 并发超时，单独重跑 9/9 通过，项目已知抖动）；`pack-files.test` 84.9s 通过。已发布 R2（池 `2026.12.31.3`；3 个包因补齐 46 个单元标题发 `2026.12.31.4`，同池不升池、只动这 3 个包）：`content:publish` 并发 16 完成，报告 `delivery/r2-upload-report-20261231T061511Z.json`（objects 5414 / uploaded 463 / skipped 4951 / failed 0 / gate 5408 全过）；标题补齐后 3 包发 `2026.12.31.4`（同池 `2026.12.31.3`，不升池、只动这 3 个包），上传报告 `delivery/r2-upload-report-20261231T063803Z.json`（objects 5420 / uploaded 10 / skipped 5410 / failed 0 / gate 5414 全过），`content:check` 59/59 通过。注：GitHub 无 LingoDeer 开源词库/课程数据（已检索确认）；例句沿用项目开源层（Tatoeba/word-atlas/ECDICT），教材词条有例句 85%/78%，Tatoeba 仅能再补 8 条，未为此再升池。
- [x] **T-268 沪教牛津小学英语 1–6 年级词库包** — DONE 2026-12-31（D-363；本地完成、测试通过，待 R2 发布）。来源 joe-qai/English_Flashcard_Garden textbook-index.json（12 册 94 单元，过滤句型后 1,261 词）。交付：`content/source/hujiao-oxford-primary/`、池 `2026.12.31.3`（24,502）、6 个包 `hujiao-primary-1..6`（12/12/16/16/20/18 Part，73/58/298/269/300/220 词）、taxonomy `hujiao-primary` 与商店登记。证据：本地商店搜索「沪教牛津」9 个包（3 初中 + 6 小学），安装一年级后 73 词 / 12 Part，Part 显示「一上 Unit 1 What is your family like?」；typecheck、classes、inline、css 通过；全量 test 1034/1036（`content-plan.test.mjs` 2 项并发超时，单独重跑通过）。已发布 R2（池 `2026.12.31.3`，24,502 词）；同一发布报告 `delivery/r2-upload-report-20261231T061511Z.json`；`content:check` 59/59 通过。
- [x] **T-273 沪教版小学英语更名与初中下架** — DONE 2026-12-31（D-365）。用户核对词数后确认：截图是 2024/2025 新版教材，我们此前是 2012 旧版，差异来自版本；用户决定初中不要、小学用「沪教版小学英语」。执行：初中 3 包 taxonomy `hidden`（下架，R2 不删）；小学 6 包更名并重建 `2026.12.31.5`（同池 `.3`）；新增新版初中 7A 官方词表源数据（`content/source/hujiao-2024-junior/`，256 词 + 103 短语）暂不发布。发布：上传报告 `delivery/r2-upload-report-20261231T072626Z.json`（objects 5432 / uploaded 16 / skipped 5416 / failed 0 / gate 5426 全过）；线上 catalog 与本地 SHA 一致（`e00124…`）；`content:check` 59/59 通过。
- [x] **T-274 沪教版（2024）初中七/八/九年级词库包** — DONE 2026-12-31（D-366）。来源 maimemo-export 开源词库（MIT）+ junglehu 官方 7A 标题；六册 1,525 词（95% 中文）。交付：`content/source/hujiao-2024-junior/`、池 `2027.01.01.1`（24,602）、3 包 `hujiao-2024-junior-7/8/9`（16/16/14 Part，534/504/448 词，每课一 Part，七上带标题）、taxonomy `hujiao-2024` 与商店登记。证据：本地商店可搜索安装、切换后 534 词 / 16 Part、池 24,602；typecheck 通过、pack-files/starter/first-run 9/9 通过；发布报告 `delivery/r2-upload-report-20261231T082345Z.json`（uploaded 165 / skipped 5428 / failed 0 / gate 5587）；线上 catalog 与本地一致；content:check 62/62 通过。2026-12-31 已按 D-259 门禁部署新版前端到 Cloudflare Pages（v0.1.95 > 线上 v0.1.94）：Deployment complete（`ee923c57.ket2.pages.dev`），上传 656 文件；复验线上 `ket2.pages.dev` 加载 `assets/index-TOut2vep.js`，含 `hujiao-2024`、`hujiao-primary`、`沪教版初中（2024）`、`沪教版小学英语`、`单词消消乐`；线上 catalog 79 包含 13 个新包。

- [x] **T-276 恢复旧版沪教初中 + 竖屏商店筛选修复** — DONE 2026-12-31（D-367）。旧版 `hujiao-junior-7/8/9` 去掉 hidden、更名「沪教版初中英语（旧版）」、重建到池 `2027.01.01.1`（17/17/16 Part，378/472/425 词）；`.store-stages` 加 `flex:none` 修复 768–1023 竖屏被压成 8px 的问题。证据：R2 上传报告 `delivery/r2-upload-report-20261231T094032Z.json`（uploaded 10 / skipped 5589 / failed 0 / gate 5593）；线上 catalog 82 包全为 `2027.01.01.1`；`content:check` 62/62；`npm run check` 全过（168 文件 / 1060 测试）；Pages v0.1.96 部署完成，线上 768×1024 实测分类 chips 可见、「初中」组含「沪教版初中（旧版）」与「沪教版初中（2024）」。

- [ ] **T-260 词库商店分组与命名整理（记录）** — PENDING / P2 / S。2026-12-31 线上核对：catalog 70 包 packId 全唯一、无重复上架；四级仅 `cet4-1`（大学四级），`cet4-2/3` 已 hidden，搜「四级」会同时命中 `level4-1` 专四（TEM-4）。线上前端仍旧版：教材同步副标题为「人教 · 外研社 · 北师大」，44 个教材包平铺、无「教科版小学」子分组。待 T-257 / T-259 视觉改动统一后部署新版前端（按教材版本分组），并评估专四命名与是否精简教材册。用户 2026-12-31 决定：暂不改，先记录。2026-12-31 已部署 v0.1.95 新版前端（按学习阶段/教材系列分组，含「沪教版初中（2024）」「沪教版小学英语」「教科版小学」子分组）；命名与教材册精简评估仍 PENDING。

- [x] **T-245 全系统视觉资产与动效审计** — DONE 2026-12-30（D-354；未部署）。此前九个主要页面截图与本轮五游戏三端开局截图结合，15 张截图；翻牌两次点击步数 +1，打地鼠和连连看画布点击，听音点击定位超时、小镇互动等待超时，未完成整局结算，后续各游戏验收补齐。本地内容路径、禁用 Vitest FS 缓存全量 164 文件 / 1017 项通过。
  - A 保留：Lumi、品牌 Logo、三模块插画、词库九图标、五封面、Phosphor、玻璃配方、Three/Phaser、学习内容原图。
  - B 微调：components.css 全局玻璃按钮；ListeningMatchPage.vue / lm-* 窄屏标题与牌面；MemoryMatchPage.vue / mm-* 牌背与翻转反馈；public/game/word-connect-3d/index.html 棋盘高光、卡片与进度对比；public/game/town-3d/index.html 光照、屋顶、地面及车材质。
  - C 重制：public/game/whack-a-mole/index.html 高饱和草地、扁平地鼠、洞口与横屏留边统一为柔光质感。
  - D 待查：历史资产、学习结算与已安装阅读/口语内部素材逐模块复核；外部词图与音频受隔离网络限制，实机性能后续验证。
- [x] **T-247 玻璃态组件与立体反馈样板** — DONE 2026-12-30（未部署）。主按钮高光、底栏选中态、游戏卡按压反馈；复用现有令牌。九张有头 Chrome 截图（已有构建注入当前 components.css），390/768/1024 三页均无横向溢出；test:affected 和全量 check 164 文件 / 1017 项通过。
- [x] **T-248 翻牌记忆立体美术样板** — DONE 2026-12-30（未部署）。墨玉金边牌背、暖金牌面、匹配玻璃反馈；竖屏 4×3、横屏 6×2。当前源码有头 Chrome 三端各 12 张卡、无横向溢出、叶图标、两次翻牌步数 1、reduced transition 0.00001s；最终布局在预览注入 CSS 验证 390/768/1024 牌阵底边 635/916/592px。全量 1017/1017。
- [x] **T-249 听音连单词三端视觉精修** — DONE 2026-12-30（未部署）。统一玻璃棋盘和词牌材质，保留位置色与反馈；有头 Chrome 320/390/768/1024 四视口（预览注入当前 CSS）标题单行 23/23/31/31px，选择器右边 308/378/752/1008px，无横向溢出。全量 1017/1017。音频外部资源失败场景未确认正常播放。
- [x] **T-250 打地鼠角色与游戏场景美术** — DONE 2026-12-30（未部署）。320px 透明地鼠、900px 草地 WebP；保留程序绘制回退、Phaser 容器及动画，新增角色呼吸/受击形变，减少动效跳过。修复预加载后就绪判断、原有命中特效 W/H 未定义。390/768/1024 实际点击正确地鼠：各得 10 分、正确 1、进入第 2 题；读取呼吸 scale > base，截图验证，最终复测无捕获页面错误。全量 1017/1017。
- [x] **T-251 单词连连看 3D 场景统一** — DONE 2026-12-30（未部署）。默认墨玉棋盘、暖金边及能量线、柔和光照、计时文字对比；已有四种其他主题保留，减少动态效果时关闭粒子与振荡。三端实际点击配对各消除 2 块、得 100 分，无捕获页面错误。最新工作区全量 165 文件 / 1026 项通过。
- [x] **T-253 小镇 3D 场景精修** — DONE 2026-12-30（未部署）。曝光、雾效、草地、道路与窗材质精修；保留三时段和车辆位移动画，减少动态效果分支停止闲置运动、粒子。390/768/1024 三端正确选择词图，delivered=1、streak=1，观察 truck.t 向 target=1.4 移动；最终 fog.near=36 三端截图，页面无捕获错误。全量 165 文件 1026 项通过；完整十单与真实设备尚待回归。
- [x] **T-254 学习页面三端视觉精修** — DONE 2026-12-30（未部署，视觉样板）。横屏本轮栏按内容高度，选项间距、描边与光泽采用既有令牌；首页、背单词、四关、奖励空态三端截图，390/768/1024 无横向溢出，横屏学习栏高354px；奖励真实结算仍未验收，留最终回归。全量 165 文件 1026 项通过。
- [x] **T-255 模块空态与信息层级精修** — DONE 2026-12-30（未部署）。复用真题/阅读/口语 3D 插画各 96px/192px，空态使用间距令牌；统计空提示上移到 KPI 前，设置布局保留。已有构建临时注入相同 CSS/图片与顺序验证，390/768/1024 无横向溢出，三端空图 192px 完整解码，统计手机提示首屏。全量 165 文件 1026 项通过。
- [x] **T-256 三端视觉与动画综合验收** — DONE 2026-12-30（本地候选 0.1.87，未部署）。正式版本门禁 v0.1.87 > 0.1.86，NODE_OPTIONS= npm run build 通过；npm run check 165 文件 / 1026 项全过（本地资源根、禁用 Vitest FS 缓存）。最新构建九页 × 三端 27 张截图，页面宽度均等于视口。五游戏契约冒烟小镇/翻牌/听音/连连看 PASS；打地鼠联合与单独原脚本未就绪，隔离 Chrome 最新构建直接点击三端均 score=10、correct=1、qIndex=1，未捕获页面错误。仍需核实原脚本环境差异、真实设备与外部媒体、完整学习结算，列为 T-106 真机回归及后续针对性验收。证据位于本次会话可视化目录；不得称原脚本五款全过。

- [x] **T-261 游戏内交互设置与布局修复** — DONE 2026-12-30（D-358；0.1.87～0.1.91 已部署）。0.1.87：翻牌牌阵横竖屏填满（竖 3×4 / 横 4×3，图片上限 64%、词面 `--fs-body`）；听音左喇叭 `margin-block` 补齐 `--lm-row`、右词卡同高（4 行中心差 0）；连连看选中/取消静音、仅配对成功发声，通关烟花 + 欢呼琶音；打地鼠点开始发 `unlock`（`sound.unlock()` + `context.resume()`，首题有声）、提示贴近第一排词牌、命中区扩到地鼠+词牌+洞口、命中大字移到底部、`touch-action:none`。0.1.88 部署后反馈补丁：打地鼠重听喇叭 44/36→30/24（点击半径 36）、地鼠下移（移动端 0.44/0.74H、平板 0.60/0.66H）；打地鼠/翻牌结算新增「第 N 关 / 下一关」；连连看宿主开始后 `unlock` → iframe `sound.init()` 自动播放 BGM。证据：本地 Playwright 打地鼠点词牌 score 10 / correct 1、完成一局结算「第 1 关 / 下一关」并进入新局；翻牌配完 6 对后「下一关」新局 moves=0；连连看 `Tone.context.state=running`、`sound.initialized/bgmTimer=true`、track=musicbox、`pageErrors: 0`。生产：deployment `9c503732`；`check:prod` 14/14（v0.1.88）、`prod-smoke` 28/28、线上五款游戏冒烟全 PASS（`pageErrors: 0`）；全量 `npm run check` 165 文件 / 1026 项（部署内复跑）。0.1.89/0.1.90 部署后反馈：小镇移除复位视角/白天黄昏夜晚控件，词图未加载时 `display:none` 不占布局（实测卡片高度加载前后 170/170，修复下一关拉伸）；连连看移动端 HUD 108→70px、道具栏约 110→52px、中间可视 620px，隐藏缩放浮钮与长主题名，相机安全距离 1.54→1.32 放大棋盘，成功气泡 1.4s 自动消失；打地鼠移动端隐藏右下重听喇叭并移出命中区（`replayVisible=false`、`replayCenter` 离屏），中文提示左右等距居中（x=16 / w=W-32，中心 = LW/2）。本地 Playwright 390×844 截图与读数均通过（`pageErrors: 0`）；线上专项：小镇 `dayBtns 0`/`resetBtn false`/卡片加载前后 170/170；连连看 `hud 70`/`dock 52`/`free 620`/`theme·zoom none`、气泡 1.7s 后 `opacity 0`；打地鼠 `replayVisible false`、`hintCenter 240=LW/2`；线上 `pageErrors: 0`；0.1.90 deployment `f7a47c28`。0.1.91：小镇删掉底部说明卡与整行「听一听」（改为标题行内 40px 喇叭，3D 舞台 219→271px），打地鼠提示改到 HUD 与第一排词牌之间居中偏上、白底深字（移动 18px / 平板 22px）；线上实测 `noteCards 0`、`btn 40×40`、`stage 271`、提示中心 214.5（距 HUD 底 65、距词牌顶 76）、`fontSize 18px`、`pageErrors: 0`，deployment `09d5b0e1`。未做真机验收（T-106）。

- [x] **T-263 游戏每局从整个词库重抽** — DONE 2026-12-31（D-361；0.1.94 已部署，deployment `7ebb44ce`）。用户反馈「翻牌下一关还是相同的词」，自查确认四款同病：加载时把取词池截成单局上限（翻牌 12 / 打地鼠 40 / 小镇 30 / 连连看 63），下一关只在同一小池洗牌。修法：池保留整库（各页最多收集 400 词，`usableTotal` 为池大小），`src/services/game/coverage.ts` 新增 `pickByCoverage`（未练优先 + 随机，不够用已练补，含 3 组新单测），四页每局开局按本局量抽样（翻牌 12 / 打地鼠 40 再抽 10 题 / 小镇 30 / 连连看 63），结算后刷新内存已练镜像。证据：本地 Playwright 390×844 按真实游玩路径打完两局——翻牌两局 12 词重叠 **0**（第一局「可能/probably/equipment…」→ 第二局「软件/特别的/完成/instrument…」）、打地鼠两局 10 题重叠 **0**（覆盖 20→30 / 82）、小镇两局 30 词队列重叠 **0**（覆盖 30 / 80）、连连看两局 63 词重叠 46（82 词池抽 63 数学下限 ≥44，非实现缺陷），`pageErrors: 0`；`npm run check` 166 文件 / 1036 项全过；线上 `check:prod` 14/14（v0.1.94 · 95 条）、五款游戏冒烟全 PASS。听音连单词沿用既有 `usedEids` 会话去重未改。收尾（2026-12-31）：抽 `splitByCoverage` 消除 `orderByCoverage` / `pickByCoverage` 重复分组循环；池上限抽成 `GAME_POOL_CAP`（四页不再散落 `400` 魔数）；打地鼠离线过滤 `filterOfflineReady` 由串行 `cache.match` 改并行（池 40→400 后的性能兜底）；`npm run check` 166 文件 / 1036 项、typecheck、`vite build` 均通过；收尾改动未重新部署（与线上 0.1.94 功能等价）。未做真机验收（T-106）。

- [x] **T-262 游戏结束模型：短局 + 5 关一轮 + 词库覆盖进度** — DONE 2026-12-31（D-359；0.1.92→0.1.93 已部署，deployment `8a7cd3fd`）。新增 `src/services/game/coverage.ts`（`loadGameCoverage` / `addGameCoverage` / `resetGameCoverage` / `orderByCoverage`，localStorage `ket2:game:coverage:<gameId>:<packId>`，上限 3000 eid、坏数据静默降级）与 7 组单测；翻牌 / 打地鼠 / 小镇 `MAX_LEVELS = 5`（第 5 关「本轮 5 关全部完成！」后回到第 1 关），连连看 `nextLevel` 在最后一关后归 0 并显示「开始新一轮」；四页开局 `orderByCoverage` 优先未练词、intro 与结算显示「本词库已练 X / Y」，覆盖满整库给「词库通关」并重置；连连看 `handleTimeUp` 改为仍进结算（标题「时间到 · 已完成 X 对」、按完成比例给星、按钮「再试一次」），且 `matchedCount === 0` 时不写覆盖。**修正**：初版覆盖分母误用单局上限（12/40/30/63），实测发现误报「词库通关」，改为按整库可用词统计（各页多收集候选后 slice 本局上限）。证据：本地 Playwright 390×844 实测翻牌结算「本词库已练 12 / 82 词」、打地鼠「20 / 82 词」、连连看超时结算「时间到 · 已完成 0 对」+ 上下「再试一次 / 下一关」（`pageErrors: 0`）；`npm run check` 166 文件 / 1033 项全过（部署内复跑）；线上 `check:prod` 14/14（v0.1.93 · 94 条）、五款游戏冒烟全 PASS（`pageErrors: 0`）。未做真机验收（T-106）。

- [x] **T-252 游戏内中文释义清洗后显示** — DONE 2026-12-30（D-355；0.1.87 已部署，deployment `2bc100dd`）。新增 `src/core/zh-gloss.ts`（`cleanZhGloss` / `shortZhOf`：去词性前缀 → 去括号补充 → 取首义项 → 去首尾标点，超过 6 字截取 6 字，空则回退原文）与 9 组单测；`WordConnect3DPage` / `Town3DPage` / `WhackAMolePage` / `MemoryMatchPage` 词条构造改用 `shortZhOf`，只改数据构造，未动模板与 CSS；`wordZhOf` 原语义、听音连单词提示条、学习页与连连看 iframe 保持不变。证据：词池 24,079 条复核 emptyAfter=0、stillPos=0、清洗后 >6 字 0 条；`npm run test:affected` 受影响 9/9；`npm run check` 165 文件 / 1026 项全过（typecheck、check:static 通过）。实机冒烟 2026-12-30：用当前代码重建 `dist` 并以本地静态服务起 4192，`node scripts/game-smoke.mjs --base http://127.0.0.1:4192 --pack ket-core-parts` 五款游戏全 PASS（town-3d / whack-a-mole / memory-match / listen-match / word-connect-3d，`pageErrors: 0`）；Playwright 实机截图 6 张（连连看桌面/手机、小镇、打地鼠、翻牌、听音）存 `tests/results/game-zh-20261230/`，可见连连看「昂贵的 / 网站 / 可能的 / 另一个」、小镇「经历 / 信息」、打地鼠「选出：游客」、翻牌「接待处 / 信息」；听音连单词提示条仍为完整释义（按计划未改）。

- [x] **T-243 三端视觉精修首批** — DONE 2026-12-30（D-351～353，基于 T-242 工作区，未部署）。五款游戏封面、商店九种分类图标和标题布局、横屏首页。证据：有头 Chrome 七种视口（360/390/430/768/820/1024/1180），三页卡片无横向越界，1024×768 首页三模块底边 698px，商店三个专项分区均加载 88px 图标。测试进程指定本地内容和音频根、禁用 Vitest 模块缓存后 test:affected 16/16、npm run check 164 文件 1015/1015 通过。下一步交用户预览，后续按 D-352 盘点游戏内静态图、动态素材及动效。

| 状态 | 数量 | 说明 |
|---|---:|---|
| 已完成 | 217 | 新增 T-243 / T-244 / T-246 / T-247； T-252 游戏内中文释义清洗后显示（D-355）； T-261 游戏内交互设置与布局修复（D-358）； T-262 游戏结束模型（D-359）； T-263 游戏每局从整个词库重抽（D-361）； T-001～T-181 归档 141 项（`docs/archive/TASKS-已完成-2026-12-17.md`）+ TASKS.md 当前 69 项（含 2026-12-23～24 T-201 / T-202 / T-204 / T-205 / T-206 / T-207 / T-208 / T-209 / T-210 / T-211 / T-212、2026-12-27 T-233 听音连单词、T-235 / T-236 / T-237 平板可读性与布局修复、2026-12-28 T-238 游戏中心独立 tab + 切词库包 + 两个小游戏、T-239 游戏真实流程走查与缺陷修复、2026-12-30 T-241 前端整改 Batch A、T-242 前端整改 Batch B、T-244 性能整改 Batch C、T-246 内容发布工具链收尾、T-247 真题模块目录化） |
| 待办 | 0 | — |
| 阻塞 | 3 | T-104（仅缺 T-104c 真实双设备验证）、T-106（真机验收待用户执行）、T-240（引擎底座调研，用户要求暂停并新会话从头接手） |
| 末位验收 | 0 | — |
| 后置 | 0 | — |
| 下一阶段 | 0 | — |

**下一项**：**T-104c 真实双设备验证（需两台真实设备）**；**T-106 真机验收**（`docs/spec/10` §10，需用户执行）；当前本地候选 0.1.87 已构建，T-256 浏览器综合验收完成；下一项 T-106 真机验收及打地鼠原脚本环境差异复核。最近完成并已部署 T-201 / T-202（词库商店首屏筛选压缩 + Part 列表进度去重，版本 0.1.53，deployment `ed8d5a94`，证据 `tests/results/release-0.1.53-20261223-2021/`）；上一发布为 T-200（D-256：三模块任务页统一设计，版本 0.1.52，deployment `95695e0a`）。2026-12-23 完成 T-205（更新记录服务器化 + 独立页面 + 检查更新提速，D-258）与 T-206（部署强制写更新记录门禁，D-259），已部署 **0.1.54**（deployment `2be7c4e6`，`check:prod` 14/14、生产冒烟 28/28）。最近完成并已部署 **T-207**（D-260：平板横屏背词四关恢复「本轮信息栏」learn-rail、单词详情定点读取提速、详情底部「接下一个」按钮、check-prod 音频检查走 R2；版本 0.1.56，deployment `b62974ea`，证据 `tests/results/release-0.1.56-20261223-2350/`）。2026-12-24 完成并部署 **T-208 / T-209**（D-261 / D-262：平板横屏四关复刻参考布局 + 词卡「详情」按钮 + 本次关卡落库；平板竖屏贴顶与词卡紧凑；版本 0.1.57，deployment `1fb3b4d3`，证据 `tests/results/release-0.1.57-20261224/`）。 2026-12-30 完成并部署 **0.1.86**（D-350：游戏体验修复与界面整理——小镇自动朗读 + 下一关、打地鼠自动读音 + 命中大字中文、翻牌放大牌面、背词首页去重、听音连单词喇叭令牌化与词库入口玻璃化；deployment `68c60da6`，`npm run check` 164 文件 / 1015 项全过，五款游戏冒烟全 PASS）。

**时间盒**：D-064 目标 2026-12-20 全量 MVP-1（目标非承诺；未达只调日期不砍功能，改期需用户确认）。

**状态口径**（D-092）：完成数与测试数以实测为准；`npm run check` 当前 **165 文件 / 1026 项**（7 步：`check:static` + `typecheck` + `test`；2026-12-30 实测，含 D-355 游戏内中文释义清洗）。注：`scripts/lib/content-plan.test.mjs`、`src/services/system/first-run.test.ts` 两个重测试（17–27s）在全量 165-worker 并发下偶发超时抖动，单独重跑 13/13 通过；`check:static`（version/layout/classes/inline/css）与 `typecheck` 稳定通过。

---

## 2. 待办与阻塞（阻塞 3 项：T-104c 双设备验证、T-106 真机验收、T-240 引擎底座调研暂停；含各阶段已完成任务与证据，条目见下）

### 2026-12-30 前端整改 Batch A：四项 P1 体验缺陷（依据 Codex《前端诊断与升级方案》）

- [x] **T-241 前端整改 Batch A：查词资源状态 / 今日进度口径 / 空复习与学习壳状态 / 游戏词库选择框溢出** — DONE / **ACCEPTED 2026-12-30（架构独立审核通过，正式验收；未部署，工作区保留）**
  - 依据：Codex《小S英语 V3 前端诊断与升级方案》问题 02 / 01 / 04 / 03（P1，本轮四项之一批）。
  - 交付物：
    - [x] 问题02：`LookupPage.vue` 复用 `useApp` 的 `poolReady/preparing/prepareError` 区分「准备中 / 失败可重试 / 本地已有词池离线查词 / 真正不存在」；未就绪不再回退硬编码 `24,079`，新增状态横幅 + `retryPrepare`；`HomePage.vue` 查词入口词数改为有 `pool.count` 才显示。
    - [x] 问题01：`WordsPage.vue` 主进度块改为「今日新词完成量/今日目标」（`wordPerDay - remaining`，与首页同口径），切换 Part 不改变该数；Part 进度保留为副标题范围说明；整包进度移入「当前词库」卡（`overall seen/total` + `overallPct`）。
    - [x] 问题04：`WordsPage.vue` 到期复习卡在 `reviewDue<=0/null` 时禁用并隐藏「去复习」，`startReview` 同级拦截、文案区分「正在检查/今日暂无到期」；`LearnShell.vue` 新增 `loading` prop，空/异常态不再显示「准备中」、隐藏 `learn-rail`/`learn-status`/进度条、skip 提示仅 `canSkip` 时渲染；`Quiz/Card/Spell/Read` 四关加载壳显式传 `:loading`。
    - [x] 问题03：`components.css` 共享 `.gh-packbar`（`min-width:0`/`max-width:100%`/`overflow:hidden`/`box-sizing`）与 `.gh-select`（`min-width:0`/`flex:1 1 auto`/`box-sizing`），窄屏再保 `min-width:0`；修复 select 因 `min-width:auto` 撑破容器导致的右缘越界。
    - [x] 未改 FSRS / 学习记录 / 今日目标 / 词库数据契约；未引入依赖；未改部署配置与线上数据；未 commit / push / deploy。
  - 验收与证据（2026-12-30）：
    - 门禁：`npm run check` **164 文件 / 1015 项**全过，`check:static` 全绿（layout OK、classes 665 类名未定义 0、inline 违规 0、css 裸 px 0 / `!important` 0 / 跨层 0 / 非标准断点 0）、`typecheck` 通过。（首次并发运行 `scripts/lib/content-plan.test.mjs` 偶发 15s 超时，单独重跑 9/9 通过，为 AGENTS.md 记录的已知重测试抖动。）
    - 问题03 实测（真实 CSS，Chrome）：320/360/375/390/430/639/768/1024/1440 全 PASS，`overflowViewport ≤ -21px`，长词库名省略、原生下拉箭头完整；真实游戏中心页 375px `selectRight=354 < 375`（`-21`）。
    - 问题01/04 真实构建页（375×812）：背单词页「今日新词进度 0/15」「Part 1 已学 0/41（0%）」「整个词库 已学 0/82（0%）」；到期复习卡「今日暂无到期复习」disabled 且无「去复习」链接。
    - 问题02 真实页：词池就绪时查 `apple` 命中详情（`全词池 24,079 词` 为真实 `pool.count`）；拦截 `content/pool`、`content/packs` 模拟资源失败时查词显示「正在准备词典」/「词池准备中」，**不**出现「没找到这个词」、**不**显示 `24,079`。
    - 截图/脚本：`real-words-375.png`、`real-lookup-375.png`、`real-games-375.png`、`real-lookup-offline-375.png`、`packbar-{320,375,430}.png`（会话临时目录，不入库）。
  - 验收结论（架构独立审核 2026-12-30）：**通过，正式验收**——无明确缺陷，无业务逻辑/契约风险；建议通过 Batch A、具备进入 Batch B 条件。真机（iPad / Android 平板）手感仍待用户验收（同 T-106 类）。本轮**未部署**，保留工作区改动。
  - 低优先级观察项（本轮不修复，仅登记留待后续评估）：
    - P1 `src/ui/pages/WordsPage.vue:209` 今日新词完成量 = `min(wordPerDay, learned)`；当日 `learned > wordPerDay`（调低目标 / 加学后回退）时进度封顶 100%，仅展示层不体现超额，无数据错误。
    - P2 `src/ui/pages/WordsPage.vue:218-222 / 491` `buildReviewSessionPlan` 抛错致 `reviewDue=null` 时，到期复习卡永久禁用（URL 直达仍可用）。
    - P3 `src/ui/pages/LookupPage.vue:24 / 103` 池 `meta` 存在但 `entries` 缺失/损坏（`poolReady=true`）时仍可能误报「没找到这个词」；正常安装为原子写，概率极低。

### 2026-12-30 前端整改 Batch B：高频页面体验优化（依据 Codex《前端诊断与升级方案》P2 项）

- [x] **T-242 前端整改 Batch B：首页提示精简 / 模块空态去重 / 过期固定文案 / 触控区域** — DONE / **ACCEPTED 2026-12-30（架构审核有条件通过 → 补充验证通过；未部署，工作区保留）**
  - 依据：Codex 报告问题 05 / 07 / 10 / 11（P2）。
  - 交付物：
    - [x] 首页首次提示精简：文案缩短为「已为你备好 KET 入门词库，可随时更换。」（`HomePage.vue`），提示条高度 121px→74.5px（375），保留「去词库商店」与关闭。
    - [x] 真题/读课文/口语 空/错误态去重：`components.css` 在 `.app[data-state="empty"/"error"]` 下隐藏三模块首页 `.hero--exam/reading/speaking .hero__body`，只保留 topbar 模块名+范围，空状态单次承担原因+引导；正常/加载态不受影响。
    - [x] 过期固定文案：`HomePage.vue` 准备卡删「约 7.9MB」、词数改真实 `pool.count`；「全词池 24,079」回退值去除；「商店里有 83 个词库」改中性「去词库商店挑选更多词库」。
    - [x] 触控区域：`components.css` `.gh-packbar` 增 `min-height: var(--icon-btn)`（44px），修复游戏词库/模式选择框点击热区过小。
    - [x] 未实施（记录理由）：游戏封面（listen/memory/town）待美术专项（另有 AI 处理美术）；`GameHubPage` 词库选择未复用 `GamePackSwitch`（业务契约不同、收益不明确）；平板首页「宠物小屋」文字链接（`patterns.css` D-310 刻意紧凑设计，非普通按钮）。
  - 验收与证据（2026-12-30）：
    - 门禁：`npm run typecheck` 通过、`npm run check:static` 全绿（classes 665 未定义 0、inline 违规 0、css 裸 px / `!important` / 跨层 / 断点 0）、`npm run check` 164 文件 / 1015 项全过（本批收尾不再重复全量）。
    - 补充验证①状态切换：exam/reading/speaking 在 `empty`/`error` 态 `.hero__body` display=none、空态「去词库商店…」与错误态「重试」按钮可见可点；移除 `data-state` 的「正常态」`.hero__body` display=flex、content 子元素正常显示——未误隐藏必要操作。
    - 补充验证②平板/桌面：games 与打地鼠页 `.gh-packbar` 在 768×1024 / 1024×768 / 1440×900 均 44px，`selectOverflowRight=-29`（不越界）、`barClipped=false`、`docScrollWidth==innerWidth`、grid 三列/两列正常，无拥挤/裁切、游戏区未见明显缩小。
    - 截图：`bb-{before,after}-home-375`、`bb-{before,after}-empty-{exam,reading,speaking}`、`bb-{before,after}-games-375`、`bb-after-whack-375`、`bv-games-{1024x768-landscape,1440x900-desktop,768x1024-portrait}`（会话临时目录，不入库）。
  - 遗留：游戏封面美术（另有 AI 处理）、平板非核心文字链接触控偏小（D-310 设计）、真机手感（T-106 类）。未提交/推送/部署。

### 2026-12-30 性能整改 Batch C：媒体预下载策略（基于 Batch C 诊断）

- [x] **T-244 性能整改 Batch C：媒体预下载低优先 / 学习让路 / 收尾修复 warmed** — DONE / **ACCEPTED 2026-12-30（架构审核基本通过 + 收尾核查修复；未部署，工作区保留）**
  - 依据：Batch C 性能诊断（首题与弱网学习体验）。只优化媒体预下载策略，保留整库离线能力。
  - 交付物：
    - [x] `src/services/content/media-warm.ts`：整库预热改低优先（并发 5→3、批次间隔 60→140ms）；学习路由（`#/learn/...`）时批次暂停、退出即续（不取消、最终下完）；靠 `inFlight` 并发去重 + `cache.match` 跳过已缓存。
    - [x] `src/services/content/download.ts`（装包后 2 处）、`src/ui/pages/WordsPage.vue`（进背单词 idle）传 `{ lowPriority: true }`。
    - [x] 收尾修复：初版新增的 `warmed`「整库已完成」内存标记会在「部分媒体失败」「词库更新/缓存清理」后阻止补下载（循环对逐条失败 catch 后仍推进并标记完成）——**已移除 `warmed`**，回到「`cache.match` 跳过已缓存 + 失败下次补 / 可变资源重热」的安全语义，不增加额外缓存管理。
  - 验收与证据（2026-12-30）：
    - 性能（本地 preview 构建、同条件；先临时还原 HEAD 版多轮采样再恢复；R2 跨域 resource timing 传输字节不可读，故以**媒体请求计数**衡量竞争）：首题可操作中位 1293ms→1143ms（同处 1.1–1.3s 波动带，**无回退**）；点击开始学习后 4s 内媒体请求 **124→27（−78%）**；停背单词 8s 媒体请求 **215→90（−58%）**；退出学习后续传请求 >0（整库继续下载）。
    - 补下载修复（模拟媒体 503→200）：失败后缓存 48，恢复后补到 **135（recovered:true）**——失败可补、无「完成标记」卡死。
    - 离线（真实 R2 预热后断网）：缓存媒体 114 条，断网已缓存**音频 status 200、图片 status 200 可用**；文本背单词/首题离线可用——**文本离线与媒体离线均通过**。
    - 门禁：`npm run typecheck` 通过、`npm run check` **164 文件 / 1015 项全过**、`check:static` 全绿；`git diff --check` 无空白错误。
  - 遗留：低优先并发 3 / 间隔 140ms 为保守值，可据线上弱网数据再调；生产真实弱网带宽/首题需线上复测（未触碰线上）；本期不实施首屏 JS 拆包、media-index 解析移 Worker 等（收益/风险不划算，留后续专项）。

### 2026-12-30 内容发布工具链收尾（基于内容分发诊断）

- [x] **T-246 内容发布工具链收尾：发布入口 / R2 远端校验 / 生产内容根门禁 / 操作文档** — DONE / ACCEPTED 2026-12-30（未部署，工作区保留）
  - 依据：内容分发架构诊断（D-329 已实施）；目标让新增/更新学习内容免部署前端、可靠可复现。
  - 交付物：
    - [x] 简化发布入口（复用现成工具，不重复建设）：`package.json` 增 `content:stage` / `content:stage:check`（本地引用完整性，零联网零写）/ `content:preview`（生成清单 + dry-run 上传计划，零联网）/ `content:publish`（= `content-r2-upload.mjs --apply`，需显式授权才上传）/ `content:check` / `content:check:full`。
    - [x] 新增 `scripts/check-content-r2.mjs`：以本地内容源 + catalog（复用 `buildContentPlan`，含引用完整性）为真源，对 R2 公共域 HEAD 校验 catalog/包/池/图 + 媒体抽样；快速（全部 catalog + 每类抽样）与 `--full` 全量两档；只读、无凭据。补 `check-prod`（只验 Pages 兼容副本）的盲点。
    - [x] 新增 `scripts/check-content-base.mjs` 并接入 `deploy`：`--prod` 强制 `VITE_CONTENT_BASE`/`VITE_AUDIO_BASE` 为绝对 http(s)，防静默回退站内 `/content`；本地模式仅提示不阻断。
    - [x] 文档：`docs/spec/11` §1.5.1「内容发布操作手册」（新增/更新/预览/校验/发布应用命令速查 + 边界）。
    - [x] 核实内容独立发布能力：阅读/口语已目录驱动（`contentUrl` 读 R2 catalog，新增/更新可免部署）；**真题仍 `quiz-source.ts` 硬编码 `QUIZ_PACK_SOURCES`（不产 `quiz-catalog.json`）→ 真题新增/更新仍需改代码+部署**，记录为已知缺陷，本轮不改（属较大改造）。
  - 验收与证据（2026-12-30）：
    - `npm run content:stage:check`（本地引用完整性）通过：4811 对象；catalog 引用 pack 66 / reading 2 / speaking 2；695 包 manifest；pool 11 版本；media-index 820 相对图 + 7050 绝对图 + 27421 音频。
    - `npm run check:content-base` 本地 ok=true（VITE_CONTENT_BASE/AUDIO 均配置且绝对）。
    - `npm run content:check`（R2 快速只读 HEAD）：checked 46 / passed 46 / failed 0；媒体 `w/available.mp3`、`e2/about_0.mp3`、`img/available.webp` 均 200 → 现状 R2 与本地源一致、公开域可达。
    - 门禁：`npm run check` **164 文件 / 1015 项**全过（layout 4175 OK、static 全绿、typecheck 0）。
  - 遗留 / 待办：
    - **真题内容源硬编码**（`src/services/content/quiz-source.ts` 的 `QUIZ_PACK_SOURCES`）——最小方案：仿阅读/口语生成 `quiz-catalog.json` + `quiz-source` 目录化；前置需核对 `public/content/packs` 真题包版本与常量版本一致（当前 `ket-reading-2026` 源 manifest 2026.12.14.1、常量 2026.12.24.1，存在漂移）。单独立项。
    - Pages 仍携带内容副本（兼容期，D-329 第5条保留）；彻底分离（dist 只留壳）需用户决定兼容期结束时另办。
    - 生产需 `.env.local` 配置内容根；本轮未部署、未真实上传/删除 R2、未提交。

### 2026-12-30 真题模块目录化（quiz-catalog）

- [x] **T-247 真题模块目录化：quiz-catalog 生成 / R2 读取回退 / 发布门禁 / 兼容** — DONE / ACCEPTED 2026-12-30（未部署，工作区保留）
  - 依据：内容分发架构（D-329）；让真题与词库/阅读/口语一致，新增/更新真题免部署前端。
  - 交付物：
    - [x] `content/scripts/build-module-catalogs.mjs`：识别 `modules:["quiz"]`，按 packId 取最高版本生成 `public/content/quiz-catalog.json`；4 条真题简介迁入 `PACK_INTROS`（展示不变）。
    - [x] 新增 `public/content/quiz-catalog.json`（tracked 生成物，同 reading/speaking）。
    - [x] `src/services/content/quiz-source.ts`：加 `loadQuizPackSourcesFromPublic()`（fetch R2 `/content/quiz-catalog.json` 优先，失败/空回退常量 `QUIZ_PACK_SOURCES`）；`listAvailableQuizPacks` 改用目录源，保留"合并本地已装"。
    - [x] `scripts/lib/r2-s3.mjs` `CATALOG_KEYS` 增 `quiz-catalog.json`；`scripts/lib/content-plan.mjs` 引用完整性校验纳入 quiz-catalog。
    - [x] `package.json` `content:preview` 前置 `build-pack-catalog` + `build-module-catalogs`（防漏生成目录）。
    - [x] 测试：`quiz-source.test.ts` 增「catalog 命中 4 包最高版 / 失败回退常量」；`content-plan.test.mjs` fixture 补 quiz-catalog 与断言。
  - 验收与证据（2026-12-30）：
    - 单测：`quiz-source.test.ts` 6 项、`content-plan.test.mjs` 9 项全过；`typecheck` 通过。
    - `npm run content:stage:check` 通过，references.catalogs 含 `quiz-catalog.json: 4`。
    - 发布清单 dry-run：objects 4812、`catalogsWillBeLast` 含 quiz-catalog、`immutableGateCountOnApply` 4806。
    - `npm run content:check`（R2）：46 通过、1 失败=`quiz-catalog.json [missing]`（发布前 R2 未上传，工具正确报缺失；其余内容全 200）。
    - 真实浏览器（本地构建 + Playwright）：商店真题 catalog 命中列 4 包（字母序）；catalog 404 回退列 4 包常量序；安装「KET 阅读 Part 1–5」→ 真题首页 211 题/5 Part →「开始练习」首题出现 → 断网仍显示题库可学；0 pageerror。
    - `npm run check` 全量通过。
  - 遗留：`quiz-catalog.json` 随内容发布上传 R2 后线上才走 catalog（未上传时安全回退常量 4 包，功能不降级）；本轮未真实上传/部署。

### 2026-12-26 游戏板块：调研 + 执行文档 + 原型先行（T-229 / T-230 / T-231，D-312）

- [x] **T-229 游戏板块整体调研与执行文档（D-312）** — DONE 2026-12-27（调研 + D-312 + spec 17 + PRODUCT §3.10 + BLUEPRINT 分册；用户已签核并进入产品实现）
  - 依赖：用户拍板「双 3D 都做 / 独立切包指针 / 纯游戏成绩」；D-107、D-174、D-268、D-283、D-311。
  - 依据：D-312；`docs/spec/17-游戏模块.md`；`PRODUCT.md` §3.10；`delivery/research/2026-12-26-游戏板块开源调研.md`（本地物，不进 Git）。
  - 交付物：
    - [x] 调研报告（真实链接、版本/提交日期、无 LICENSE 与未核实标注、8 项维度、A–D 复用表、ket2 0.1.78 结合面）
    - [x] 决策 D-312 + `docs/spec/17-游戏模块.md` + `PRODUCT.md` §3.10 + `BLUEPRINT.md` 分册登记
    - [x] 本任务 T-229～T-231 验收登记
  - 验收：调研结论有真实源码依据；文档与门禁不冲突（`npm run check` 全绿）；**不写产品代码、不部署**。
  - 证据（2026-12-27）：调研文档 `delivery/research/2026-12-26-游戏板块开源调研.md`、`DECISIONS.md` D-312、`docs/spec/17-游戏模块.md`、`PRODUCT.md` §3.10、`BLUEPRINT.md` 分册登记均已落盘；用户签核后进入 T-231 产品实现。

- [x] **T-230 两份 3D 游戏可点测原型（D-312）** — DONE 2026-12-27
  - 依赖：T-229 规格签核。
  - 依据：D-312；`docs/spec/17-游戏模块.md` §6；`design/preview/2026-12-26-games/`。
  - 交付物：
    - [x] `index.html`（初版）/ `cakehu-full.html`（本地化真实 Three.js 棋盘引擎，取代初版手写投影）：3D 棋盘连连看（中英配对、旋转/缩放、提示/洗牌/冰冻、计时连击、本局词表复读、切包下拉、完成页）
    - [x] `town.html`：3D 小镇送货（Three.js + OrbitControls 绕过/缩放/昼夜、居民听音二选一、真实词音与词图、送达反馈、切包下拉、本地进度模拟）
    - [x] `README.md`：五档视口（375/412/768/1024/1280）与交互测试清单、待用户确认问题；`home.html` 系统内页形态游戏首页（10 包切换、听音连单词入口、三端布局）
  - 验收：离线可打开；覆盖五档视口；字体/配色沿用 ket2 tokens；**不碰 `src/` 生产代码**。
  - 证据（2026-12-27）：`design/preview/2026-12-26-games/` 下 `home.html` / `cakehu-full.html` / `town.html` / `README.md` / `packs.js` / `vendor/`（本地 three/Tone/OrbitControls/tailwind-browser）；`check-layout.mjs` 通过；用户实测后拍板进入产品实现（G1）。

- [x] **T-231 游戏板块产品实现（D-312；一期 G1 + 二期 G5）** — DONE 2026-12-28（**未部署**，待用户本地验收）
  - 依赖：T-230 用户原型验收通过。（D-335：不再为体积/依赖设限。）
  - 依据：D-312；`docs/spec/17-游戏模块.md`；D-334。
  - 交付物（分期）：
    - [x] 底座：**沿用 `currentPackId`（用户裁定不新增 `currentGamePackId`）**；`src/core/` 纯规则（`word-connect.ts`、`town-3d.ts`）；`src/services/content/` 供词与媒体（`getEntry` / `getWordMedia`）；iframe + 本地 vendor；成绩仅 `localStorage`（`ket2:game:*`）
    - [x] 一期：3D 棋盘单词连连看（G1）— `public/game/word-connect-3d/`、`WordConnect3DPage.vue`、路由 `/learn/:packId/word-connect-3d`、背单词页入口、`wc-*` 类名、页面清单同步、`game-assets-v1` 运行时缓存、`navigateFallbackDenylist`
    - [x] 二期：3D 小镇听音送货（G5）— `public/game/town-3d/`（自研 Three.js 场景 + OrbitControls，因 LittleBuilders 未开源）、`Town3DPage.vue`、路由 `/learn/:packId/town-3d`、背单词页入口、`/game/town-3d/` 运行时缓存、页面清单同步
  - 验收：`npm run check` 全量通过；Playwright 本地 preview 五档视口（375/412/768/1024/1280）无横向溢出、能开局、0 console error；`NODE_OPTIONS= npm run build` 通过、`check:pwa` 通过；不部署（真实部署需用户明确授权）。
  - 证据（2026-12-28）：
    - G1：`npm run check` 155 文件 / 952 项通过；build + check:pwa 通过；Playwright 端到端（入口→介绍页 63 词→开局 16 块→配对得分 100→结算→localStorage `ket2:game:word-connect-3d:ket-core-parts`→中途退出记 abandoned）；断网离线（`game-assets-v1` 缓存 7 条、断网重载可进可开局）；三端视口 375/768/1024 无溢出、0 error。
    - G5：`npm run check` 158 文件 / 963 项通过（含 `src/core/town-3d.test.ts` 4 项、`src/services/game/town-3d.test.ts` 4 项）；build + check:pwa 通过（entries 12 / forbiddenHits []，dist 含 `game/town-3d/{index.html,vendor,css}`）；Playwright 本地 preview：入口→介绍页（可用词数 30）→开局（LAUNCH 30 词、choices 2）→答对送达（delivered 1、streak 1）→localStorage `ket2:game:town-3d:ket-core-parts` 写入→答错（streak 归零）→0 console error；五档视口 375/412/768/1024/1280 均无溢出、能开局。
    - 文档：`DECISIONS.md` D-334；`docs/spec/17-游戏模块.md` 按实际实现修订；changelog 0.1.82 补 G5 条目（未部署）。
    - 视觉升级第一轮（D-336，2026-12-28）：小镇接入 LittleBuilders `CementTanker.glb` 送货卡车 + 渐变天空/云/远山/花/太阳月亮/送达粒子；两介绍页加封面（小镇 `art/town.png`、连连看真实棋盘截图）；连连看结算页加 3 星评级 + 大分数。`npm run check` 158 文件 / 963 项通过；playwright 实测 GLB 加载成功、开始按钮三端首屏内。

### 2026-12-28 游戏中心独立成顶层 tab + 切词库包 + 两个小游戏（T-238，D-335 / D-337）

- [x] **T-238 游戏独立成顶层 tab：游戏中心切词库包 + 翻牌记忆 + 听音辨图 + 画面交互打磨（D-337）** — DONE 2026-12-28（**未部署**，待用户本地验收）
  - 依赖：T-231（一期 G1 连连看 / 二期 G5 小镇已落地）。
  - 交付物：
    - [x] 导航七项：`AppTabbar.vue` 六项→七项（新增「游戏」）、`App.vue` `RAIL_ITEMS` / `TAB_ROUTES` / `RAIL_GAMES_ROUTES` 同步；`docs/spec/14-UI设计规范.md` §4.3 改七项
    - [x] 切包指针：`settings.currentGamePackId` + `getGamePackId` / `setGamePackId`（只写游戏指针，不调 `setCurrentPack`，默认跟随背词包）
    - [x] 游戏中心：`GameHubPage.vue`（`/games`）顶部切词库包 + 五张游戏卡 + 真实 3D 封面带（`public/game/hub/*.webp`）+ 本包成绩 chip + 窄屏 chip 约束
    - [x] 路由迁移：3D 游戏与两个小游戏改挂 `/games/:packId/*`，宿主页返回目标改「返回游戏中心」；`WordsPage` 移除 3D 磁贴（保留听音连单词学习工具）
    - [x] 新游戏：翻牌记忆（`core/memory-match` + `services/game/memory-match` + `MemoryMatchPage`）、听音辨图（复用 `core/image-choice` + `services/game/image-choice` + `ImageChoicePage`）
    - [x] 打磨：听音辨图答对自动欢呼（`playCorrectSound`）+ 显示中英翻译 + 1.5s 自动下一题（去掉手动「下一题」）；小镇删掉「放大 / 缩小」按钮、复位改「复位视角」；小镇渲染升级（ACES 色调映射 + 补光/轮廓光 + 程序化草地纹理 + 房子屋檐/烟囱/门窗框 + 双层树冠）
    - [x] 文档：`DECISIONS.md` D-335（解除游戏模块自我设限）/ D-336 / D-337；`docs/spec/17-游戏模块.md` §1 / §2 改游戏中心与独立切包指针
  - 验收：`npm run check` 全量通过；Playwright 实测「切包真的换词」「切游戏包不动背词」「听音辨图自动推进」「五档视口零溢出」「零 console error」；`NODE_OPTIONS= npm run build` + `check:pwa` 通过；不部署（真实部署需用户明确授权）。
  - 证据（2026-12-28）：
    - 门禁：`npm run check` **161 文件 / 981 项通过**；`check:static` 全绿（version v0.1.82 / layout 4136 paths / classes 53 Vue **643 类名未定义 0** / inline 违规 0 / css 声明块 1720、裸 px 0、`!important` 0、跨层 0、非标准断点 0）；`npm run typecheck` 通过；`git diff --check` 无空白错误。
    - 单测：`src/core/memory-match.test.ts` 6 项、`src/services/game/memory-match.test.ts` 4 项、`src/services/game/image-choice.test.ts` 4 项、`src/services/content/catalog.test.ts` 10 项（含 D-337 切包三例）、`src/services/settings.test.ts` 9 项（含 `currentGamePackId` 保留）。
    - Playwright（`report6.json`，本地 preview 4174）：① tabbar 七项「首页/背单词/游戏/真题/读课文/口语/统计」、rail 八项（含「我的」）、`games_active` true、五张卡齐全；② **切包真的换词**——`KET 官方词库` 听音辨图可用图词 **39** vs `强化词 · KET Part1` **38**，包名标签各自正确（`B_pack_changes_words` / `B_labels_distinct` true）；③ **切游戏包不动背词**——游戏包切到 `ket-1500` 后背单词页仍「正在使用 强化词 · KET Part1…」，背词页已无 3D 磁贴且保留听音连单词；④ 听音辨图无手动「下一题」按钮，答对显示「答对啦！ keep vt. 保持…」并从第 4/8 题自动进到第 5/8 题；⑤ 五档视口 375/412/768/1024/1280 × 5 页溢出量全 **0**，移动端+平板竖屏 `tabbar:flex / rail:none`、横屏 `tabbar:none / rail:flex`；⑥ pageerror / console error 为空。
    - 构建：`NODE_OPTIONS= npm run build` 通过（发布门禁 v0.1.82 > 线上 v0.1.81；PWA precache 12 entries；`dist/game/hub/` 五张 webp 与 `dist/game/{town-3d,word-connect-3d}/` 均产出）；`check:pwa` 通过（themeColor / backgroundColor 三处一致、missingIcons 空）。
    - 小镇 dist 静态核对：`btnZoomIn` / `btnZoomOut` 出现 **0** 次、复位按钮文案「复位视角」、`ACESFilmicToneMapping` / `grassCanvas` / `chimney` / 补光与轮廓光均在产物内。
    - 浏览器复核（375×667）：`.gh-grid` 单列、封面五张全部加载、卡片高 360px、溢出 0；窄屏词库 chip 加 `max-width` 与省略号约束后 `check:css` 仍全绿。
  - 遗留：真机（iPad / Android 平板）手感仍待用户验收（T-106 同类）；本轮**未部署**，线上仍是 0.1.81。

### 2026-12-28 游戏板块真实用户流程走查与缺陷修复（T-239，D-335 / D-337 / D-338）

- [x] **T-239 以玩家视角真跑游戏全流程，修复交互缺陷并落实三端/资源测试铁律（D-338）** — DONE 2026-12-28（**未部署**，待用户本地验收）
  - 依赖：T-238（游戏中心独立 tab 已落地）。
  - 方法论（先调研再动手，不造轮子）：采用 **Model-Based Testing**（玩法写成状态机，穷举「状态 × 事件」并断言不变量，参考 Stately/XState MBT 与 css-tricks 实践）、**SBTM charter**（qaskills / qapractices，规避 aimless clicking）、**fast-check** 属性测试思路、**Playwright 测 canvas** 的游戏坐标→CSS 像素换算（foundry-playwright / canvas-grid）。
  - 修复清单：
    - [x] 连连看提示：`useHint()` 增加 toggle 取消入口（再点=取消且**不扣次数**）、8s 自动清除高亮、`hintTimer` 声明与切关清理、`updateHUD` 使取消按钮始终可点
    - [x] 小镇重复计分：新增 `taskLocked` 一次性提交锁 + 答对后**禁用全部选项**（原先只禁用被点那一张，狂点可重复计分）
    - [x] 小镇首屏空框：词图加 `.town-choice__ph` 骨架 + shimmer + 加载淡入 + `img-failed` 兜底，`loading="eager"` 与 `new Image()` 预热，reduced-motion 归零
    - [x] 缓存策略（D-338）：游戏 HTML/CSS 由 `CacheFirst` 改 **`NetworkFirst`（game-shell-v1，3s 超时回退）**，vendor/models/art 保留 `CacheFirst`（game-assets-v1）——原策略会把游戏 HTML 钉死 30 天，更新对老用户永不生效
    - [x] 三端骨架：新增 `gm-layout/gm-main/gm-side` 系列，游戏中心 / 翻牌 / 辨图在平板竖屏起为「主区 + 侧栏」、横屏侧栏更宽，并按 D-186 与移动端 HUD 互斥不重复显示
    - [x] 三端阈值留余量：iframe 内横屏由写死 1024 改 **900**、竖屏由 768 改 **700**（spec14 §2.6.1 / §2.6.2 明确留余量口径；宿主 rail 占 88px 使 iframe 内宽仅 936，写死值永不命中，导致横屏 pc-sidebar 与竖屏侧栏都不出现）
    - [x] 清理 iframe 内原型遗留假导航死样式（`.board-rail`/`.board-tabbar`/`.game-rail`/`.game-tabbar` 无对应 DOM）与为不存在 rail 的让位
    - [x] 退出意图统一：`WordConnect3DPage.handleResult` 把 `abandoned + reason==='exit'` 与宿主返回按钮同等处理，回游戏中心（原先停在结算页，因紧随的 exit 消息会因 iframe 先卸载而通不过 `event.source` 校验）
  - 验收与证据（2026-12-28）：
    - 门禁：`npm run check` **161 文件 / 982 项全部通过**（新增 `src/core/word-connect.test.ts` 用例「保留 exit 原因」使总数 +1）；`check:static` 全绿（version v0.1.82 / layout 4136 paths / classes 53 Vue **651 类名未定义 0** / inline 违规 0 / css 声明块 1734、裸 px 0、`!important` 0、跨层 0、非标准断点 0）；`npm run typecheck` 通过；`NODE_OPTIONS= npm run build` 通过（PWA precache 12 entries）；`npm run check:pwa` ok=true（forbiddenHits 空、主题色三处一致）；`git diff --check` 无空白错误。
    - 真实点击遍历（有头 Chromium + `page.mouse.click` 打 canvas 投影坐标，非调内部函数）：连连看提示 toggle 严格序列四项判定全绿（首次扣 1、再点取消不扣且黄框清零、第三次重新扣、8s 超时清除不退次数）；小镇状态机遍历 **violations_total=0**（狂点 5 次 delivered 0→1、`delivered === taskNo-1` 全程成立、订单号单调递增、退出回 /#/games、iframe 残留 0）；翻牌四项不变量全绿（重复点同一张不计步、连点 4 张未配对翻开数 ≤2、不配对正确翻回、中途返回正常）；辨图 **violations_total=0**（8 题全程自动推进、答后选项全禁用、原生 click 连点四选项题目不跳变、进结算并落库）。
    - 三端布局实测（15 张逐视口截图）：hub / memory / choice / connect / town **五页 distinct=3 全部通过**，横向溢出全为 0。例：hub 1轨无侧栏 → 2轨侧栏248 → 3轨侧栏320+rail；town wrapTracks 1 → 2（437px/264px）→ 2（541px/328px），stage 160/540/429；connect 横屏 platform 由 mobile 变 **pc** 且 `#pc-sidebar` 出现。
    - 资源占用量化：12 轮真实进出 3D 页，每轮 during `iframes=1/iframeCanvas=1`、after_leave 全部归零；**webgl_warning_count=0**（未逼近桌面 16 / 移动 8 上限）；DOM 节点零增长（177→177）；堆内存 20.6~34MB 波动无单调增长；rAF 连续换关 5 次后 renders/s 为 5/5/4/4/4、**比值 1.25**（远低于 2 倍叠加阈值），代码侧佐证 `animate()` 全局仅一处启动。
    - 边界与离线：切包后重进供词随包变化（**37 vs 39**）；四游戏返回均回 /#/games 且无 iframe 残留；游戏内「退出本局」与宿主返回意图一致；断网后 connect `state=playing`、town `current=members` 均可开局，缓存实测 game-shell-v1 8 条（含 index.html 与 css）+ game-assets-v1 9 条 + content-media-v1 10 条。
    - 假阳性排除（记录方法教训）：翻牌「4 张同时翻开」是 `isFlipped` 对已配对卡也返回 true 的正常表现；辨图「作答期间跳题」是 Playwright `locator.click` 的 actionability 等待越过自动推进点，改用 DOM 原生 click 后消失；离线「无法开局」是我在脚本开头 unregister 了 SW 自行摧毁缓存前提；三端「仅列数变化」初判是我 sig 未纳入 grid 轨道数与舞台高度。
  - 遗留：真机 iPad / Android 平板手感仍待用户验收（同 T-106 类）；本轮**未部署**，线上仍是 0.1.81；`game-shell-v1` 新缓存需部署后由新 SW 下发才对老用户生效。

### 2026-12-28 游戏引擎底座升级调研（T-240，暂停待新会话接手）

- [ ] **T-240 引擎底座现代化 + CC0 素材接入 + 四个新游戏（用户拍板：四个全做、小镇重做效果、不考虑体积）** — **BLOCKED / 已停手 2026-12-28（用户要求暂停，新开会话从头做）**
  - 停手原因（如实记录）：引擎对比原型虽已跑通，但**未能证明新底座优于现状**——用户看完直接判断「现在最好效果是 a（r128 现状），其他都差不多」，且 Kaplay 页因我凭记忆猜 API 连续返工。调研目标未达成，不带着未验证的结论往下做产品代码。
  - 已完成并可信的部分（有落盘数据）：
    - [x] 引擎本地化与真实 API 探测（three 0.188 / Babylon 7.54.3 / Kaplay 3001.0.19），结论见交接文档 §2.1
    - [x] 加载性能实测：localhost 上 gzip 反而更慢，瓶颈是 JS 解析与着色器编译，非网络传输
    - [x] 关键根因定位：小镇「塑料感」来自 **three r128 无 IBL（PMREM 环境反射）**，不是调参问题；`ACESFilmicToneMapping` 会吃饱和度，明亮卡通风应改用 `NeutralToneMapping`（已在 0.188 实测存在）
    - [x] 测试与调研脚本抢救进 `delivery/qa-2026-12-28-game/`（14 脚本 + 8 份实测 JSON，会话结束 $TMPDIR 会被删）
  - 未完成（新会话接手）：素材源实际下载验证（Kenney 官网 curl 403 但浏览器可访问，需带 UA 或用浏览器下载；KayKit/Quaternius 真实仓库名待用 GitHub API 枚举）、D-339 选型决策、CC0 素材本地化、小镇效果重做、四个新游戏、MBT + 三端 + 资源回归。
  - **接手必读**：`delivery/handover-2026-12-28-游戏板块交接.md`（含 §1.1b 证据强度自评、§4 经验教训与踩坑、§6 复现命令）。
  - 未部署：线上仍 0.1.81；本轮 0.1.82 全部改动待用户本地验收后另行授权部署。

### 2026-12-26 发布前全链路性能审计 + P1/P2 优化（T-232，D-313）

- [x] **T-232 全链路性能审计与两项低风险优化（D-313）** — DONE 2026-12-26（**已部署 0.1.79 / deployment `485f4bc6`**）
  - 依据：D-313；报告 `delivery/perf-audit-20261226/PERF-AUDIT.md`、`OPTIMIZATION-RESULT.md`（不进 Git）。
  - 交付物：
    - [x] 第一阶段只读审计：生产浏览器实测首屏/运行时、`fake-indexeddb` 直调真实查询函数压测 1k/10k/50k、Worker/R2/Pages 线上只读测量
    - [x] P1（低风险）：`scripts/prepare-pool-gz.mjs` 构建期裁剪未引用词池版本，dist 161MB→104MB（pool 65MB→8MB），不动源生成物
    - [x] P2（低风险）：统计聚合移入 module Worker（`stats.worker.ts` + `stats-worker-client.ts`，带主线程回退），语义不变；未采用会算错常驻指标的「按范围读 reviews」
    - [x] 单测 `src/services/stats-worker.test.ts` + 全量门禁
    - [x] 冒烟门禁稳定性：`scripts/check-prod.mjs` 的 `waitUntil` 由 `networkidle` 改 `domcontentloaded`（修首启装池导致的 30s 超时）
  - 验收：`npm run check` 145 文件 / 848 项全绿；`vite build`+`prepare-pool-gz`+`prune-audio-core` 后 dist 104MB；统计页浏览器加载 `stats.worker` 正常、无报错。
  - 证据：`npm run check` 全绿；`npm run check:prod` **14/14**（版本显示 v0.1.79、更新记录 v0.1.79·80 条、入口一致、缺失 404、媒体 200）；生产浏览器走查六模块 0 console error、统计页加载 `stats.worker` 正常；dist 裁剪前后 161MB→104MB；**已部署 0.1.79 / deployment `485f4bc6`**（回滚目标 0.1.78 `d68665b6`）。

### 2026-12-27 听音连单词竖屏（768）改造为紧凑积木式居中（T-237，D-332）

- [x] **T-237 听音连单词平板竖屏改「紧凑积木式居中」、控件放大到平板尺寸（D-332）** — DONE 2026-12-27
  - 依据：用户 2026-12-27 反馈「听音连单词（768 竖屏）太丑了，用 ui-ux-pro-max skill 诊断」；D-332；ui-ux-pro-max 检索（Kids Learning → Claymorphism + Vibrant & Block-based；触控 ≥44px / ≥8px 间距）。
  - 交付物：
    - [x] `src/ui/components.css`：竖屏（768–1023）不再纵向拉伸（去 `flex:1`/`space-evenly`，改 `justify-content: safe center` + `flex:0 0 auto` 紧凑居中）；`--lm-row: calc(var(--tap-opt)*2 + var(--space-2))`（62→132）、单词 `--fs-h1`、喇叭图标 36、内边距/列距放大；顶部工具行/状态条同步放大（按钮 ≥44、chip/进度点/字号加大）。
    - [x] `src/ui/pages/tablet-ui-fixes.test.ts`：竖屏断言更新为「紧凑居中 + 平板放大 + 无 `space-evenly`」。
    - [x] 同步 `docs/spec/18` §4 / AC-LM31、`docs/spec/14` 三端布局表、`DECISIONS.md` D-332。
  - 验收：768 竖屏棋盘 704×638、左右两列各 323、四行 y≈290/442/594/746（行距 ~20）、喇叭 133px、内容居中（起 y≈161）、无横向溢出、0 console error；`npm run check:css` 通过；`tablet-ui-fixes.test.ts` 4/4。**未部署**。
  - 证据：`tests/results/ui-fix-20261227/listen-match-768-d332.png`；`DECISIONS.md` D-332；`npx vitest run src/ui/pages/tablet-ui-fixes.test.ts`。

### 2026-12-27 真题解析可滚动 + 听音连单词竖屏单列（T-236，D-331）

- [x] **T-236 真题「看解析」右栏可滚动 + 听音连单词竖屏改单列并纵向吃满（D-331）** — DONE 2026-12-27
  - 依据：用户 2026-12-27 反馈「真题看解析显示不齐全」「听音连单词竖屏还是太空荡荡，能否改单列/右侧放最上面」；D-331；D-296（横屏两栏与裁切）、D-330。
  - 交付物：
    - [x] `src/ui/patterns.css`：1024 横屏 `.qcard__side` 增 `min-height: 0; max-height: 100%; overflow-y: auto;`（与左卡同口径，解析不再被 `overflow:hidden` 裁掉）。
    - [x] `src/ui/components.css`：主区+侧栏两栏只在 `≥1024 landscape` 启用；768–1023 竖屏单列（工具行/状态条回顶部、无侧栏）；新增 768–1023 块让棋盘纵向 `flex:1`、`.lm-col { justify-content: space-evenly }` 四行均分。
    - [x] 同步 `docs/spec/18` §4 / AC-LM31、`docs/spec/14` 三端布局表；回归测试 `tablet-ui-fixes.test.ts` 增至 4 项。
  - 验收：`npm run check` 全绿；`check:css` 通过；真实 dev+fixture 实测：768 竖屏棋盘 704×792、左右各 323、`sideDisplay none`、工具/状态行可见；1024 横屏保持两栏（650×414、左右 296）；真题看解析右栏 `overflow-y:auto` 可滚、滚动后解析完整入屏。**未部署**。
  - 证据：`tests/results/ui-fix-20261227/listen-match-768-d331b.png`、`exam-explain-1024-after.png` / `exam-explain-1024-scrolled.png`；`DECISIONS.md` D-331；`npx vitest run src/ui/pages/tablet-ui-fixes.test.ts` 4/4；`npx vitest run` **153 文件 / 936 项全过**；`npm run typecheck` 通过；`check:version` / `check:classes` / `check:inline` / `check:css` 通过。**check:layout 当时被另一会话根目录临时文件 `.tmp-sentence-drill-prototype.html` 阻塞（非本改动）**。

### 2026-12-27 平板可读性与听音连单词对称布局（T-235，D-330）

- [x] **T-235 真题答错提示可读性 + 听音连单词平板左右对称（D-330）** — DONE 2026-12-27
  - 依据：用户 2026-12-27 反馈「真题页里面，平板端的错误提示，根本看不清」「背单词页，听音连单词平板端左右都不对称。页面很难看。为啥不能对齐卡片？」；D-330；D-292（答错只标红可重选）、spec 14 状态语义。
  - 交付物：
    - [x] `src/ui/components.css`：`.opt:disabled` 收窄为 `.opt:disabled:not(.is-wrong):not(.is-correct)`，禁用灰不再洗掉答错（红底红字）/答对（绿底深绿字）语义色（根因：同特异性、后声明覆盖；答错即 disabled）。
    - [x] `src/ui/patterns.css`：四色字母徽标之后补 `.opt.is-wrong .opt__key` / `.opt.is-correct .opt__key` 语义色（同特异性、后声明生效）。
    - [x] 听音连单词 768+：棋盘两列等宽 `minmax(0,1fr) minmax(0,1fr)`、右列 `grid-column: 2`、主卡 `flex: 1 1 auto` 与侧栏底对齐、`--lm-row` 70→78；1024 横屏块不再覆盖三轨。
    - [x] 回归测试 `src/ui/pages/tablet-ui-fixes.test.ts`（2 项）；`DECISIONS.md` D-330。
  - 验收：`npm run check:css` 通过；定向 `tablet-ui-fixes.test.ts` 2 项 + `exam-reading-speaking-unify.test.ts` 5 项通过；全量 `npm run check` **153 文件 / 934 项全过**；真实 dev + fixture 实测：听音连单词 1024 左右各 296px 等宽、主卡/侧栏同高 414 底对齐；768 左右各 214px、同为 414 高；真题答错项 color `rgb(122,31,20)` / bg `rgb(253,236,233)` / 键帽 coral-200。**未部署**。
  - 证据：`tests/results/ui-fix-20261227/`（`listen-match-1024-before/after.png`、`listen-match-768-before/after.png`、`exam-practice-1024-wrong-before/after.png`）、`DECISIONS.md` D-330；`npx vitest run src/ui/pages/tablet-ui-fixes.test.ts` 2/2；`npm run check` 153/934。

### 2026-12-26 听音连单词游戏（T-233，D-314）

- [x] **T-233 听音连单词：进入即游戏页 + 顺序出题 + 换词库抽屉 + 三端 + 隐现提示（D-314～D-326）** — DONE 2026-12-27
  - 依赖：D-107（自用边界）、D-314；`docs/spec/18-听音连单词.md`。
  - 依据：用户 2026-12-26 拍板——独立入口 + 专项入口都放背单词页；错题累计 3 次入本、连对 2 次移出；不写 FSRS；抽当前包全部有词音的词；同轮每词最多计 1 次错；不足 4 个有词音词提示换包不开局；按游戏化动效设计（spec 18 §6）；**D-315**：首屏先选词库包、点「开始」自动播第 1 个音、切包重新开局、多彩玻璃态 + 游戏化动效；**D-316**：选包卡用真实 `.card.pack-card`、Phosphor 图标、全令牌无硬编码；**D-317**：只列已安装词库包 + 去词库商店链接、去「独立游戏 / 背单词专项」模式切换、首页与内页统一设计、无左侧彩色条、三端独立设计、棋盘三轨（右列 56% / 44% / 36%）、游戏内页游戏化视觉另会话单独做；**D-318**：进入即游戏页（当前包开局、仅不足 4 才落换词库页）+ 顺序出题（自动播当前音、直接点右侧单词、答对自动播下一个）+ 去反馈音效开关 + 三端 + 浅色糖果喇叭 / 键帽单词卡 / 间距拉开 / 贴顶。
  - 交付物：
    - [x] 决策与规格 `DECISIONS.md` D-314～D-326；`docs/spec/18-听音连单词.md`（M1–M20、AC-LM01～AC-LM30）；`docs/spec/14-UI设计规范.md` §2.6.1 三端骨架登记 + §2.7 游戏化时长档 + §2.14 游戏化多彩玻璃态 / 选包与图标；`docs/spec/06-内容包与Part.md` §3.2 商店同类去重（D-326）；`README.md` / `BLUEPRINT.md` / `spec 01` 同步
    - [x] 原型 `design/preview/2026-12-26-listen-match/index.html` + `README.md` 第四版（已拍板交付）：进入即游戏页 + 顺序出题 + 三端独立布局 + 棋盘三轨；真实 `.card.pack-card`、Phosphor 图标、真实 `tokens/base/components`；无左侧彩色条；Playwright 三端截图与量测通过（无溢出、0 error）；README 记录拍板结论与产品演进差异表（D-319～D-326）
    - [x] `src/ui/tokens.css` 新增 `--dur-draw` / `--dur-loop` / `--dur-celebrate` / `--dur-stagger` / `--ambient-bg-game`（spec 14 §2.7 / §2.14 已登记）
    - [x] `src/core/listening-match.ts` + 单测：抽 4 词 / 右侧洗牌 / 配对状态机 / 完成判定 / 同轮错误去重
    - [x] `src/services/learning/listening-match.ts` + 单测：`cards.wrong*` + `events(words/listening-match)`，opId 幂等，不写 reviews / 不改 FSRS
    - [x] `src/ui/composables/feedbackSound.ts`：`playWrongSound()`（低沉双音「咚咚」）+ 单测
    - [x] `src/ui/composables/feedbackSound.ts`：`playRoundCompleteSound()`（完成和弦）
    - [x] `docs/spec/18` 第五版、`DECISIONS` D-318、原型 README 第四版：进入即游戏页 + 顺序出题 + 换词库页 + 去音效开关 + 三端 + 浅色糖果/键帽卡视觉
    - [x] `src/core/listening-match.ts` 重构为顺序出题状态机（`activeEid` / `answerMatch`）；`src/ui/pages/ListeningMatchPage.vue` 重写（进入即游戏、顺序出题、换词库页、三端、SVG 连线、完成反馈、去音效开关）
    - [x] `src/ui/components.css` 登记全部 `lm-*` + 三端 `@container` + keyframes + reduced-motion
    - [x] 路由 `listenMatch`；`AppTabbar` 底栏高亮；`WordsPage` 学习工具磁贴 + 「听音连线专项」行双入口；`page-audit` / `check-ui` 登记 `listen-match`
  - 验收：`npm run check` 全量通过；首页先选包（只列已安装、去词库商店、不足 4 提示）；点开始 / 下一轮自动播第 1 音且不自动选中；切包重新开局；同轮同词只计 1 次错；连续 2 次配对正确移出错题本；不产生 reviews；动效与 reduced-motion / reduced-transparency 按 spec 14 §2.14 + spec 18 §6 / AC-LM12 实测；原型经用户五档视口点测拍板（AC-LM19）。
  - 证据（2026-12-27）：`npm run check` 全量 exit=0（version / layout / classes / inline / css / typecheck / test）；core 顺序状态机单测 7 + 错题服务 5 + 音效（含完成和弦）通过；产品页 `check-pages` 三档 375 / 768 / 1024 无横向溢出、`runtimeErrors 0`、`failures []`；真实数据 seed 后三端截图：375 单列右列 56% / 768 主区+侧栏 44% / 1024 主区+侧栏 36%，4 词棋盘、当前音高亮、答对画线 + 两侧淡出 + 进度 1/4、换词库页正常、控制台 0 error。既有 `CLEANUP_*` / `REPOSITORY_HYGIENE_AUDIT.md` 审计文件归档到 `docs/archive/cleanup-audit/`（内容保留，非删除）以通过 layout 门禁。**D-319（2026-12-27）**：换词库改底部弹层直接切换（点词库即切并重开，不跳整页/无需再点开始）；新增每包「最快用时」记录 + 破纪录金色徽章/发光动效；对抗性集成测试 22/22 通过（含换词库抽屉直接切、重玩保留同词、下一轮抽新词、错误锁定不串、完成判定）；typecheck/全量 check exit=0。**D-320（2026-12-27）**：新增「重练错词（错误重连）」——只取当前词库包错词（按包）、不足 4 个按实际数量练、不凑非错词；最快用时迁到 IDB `settings`（随备份/恢复/同步）；ui-ux-pro-max + Playwright 审阅修布局（移动工具行单行/平板隐藏改用侧栏/完成卡按钮换行居中）；三档无溢出、0 console error、`npm run check` exit=0。**2026-12-27 已部署生产 0.1.80**（deployment `c1cf6b7b`，入口 `assets/index-IxANJACY.js`，回滚目标 `485f4bc6` / 0.1.79）：`check:prod` 14/14；部署后浏览器冒烟 `prod-smoke` 28/28；线上「听音连单词」专项冒烟通过；证据 `tests/results/release-0.1.80-20261227-0230/`（`release.json` / `smoke.json` / `prod-listen.json` / `prod-listen.png`）。**D-321（2026-12-27）**：背单词首页听音连单词收敛为单一入口（学习工具磁贴，删「听音连线专项」行）；移动端行高 `--lm-row` 52→60、列距 20→24；平板去掉游戏页 hero 大卡、侧栏 268→202、棋盘行高 62→70、列距 12→20、删「规则」卡（768 主区 420→486、1024 主区 584→650）；三档 Playwright 截图量测通过、0 console error、`npm run check` exit=0。**D-323（2026-12-27）**：连对后自动隐现中文释义 + 大概内容（`.lm-hint` 玻璃条：`zh` + `kidZh`/例句，2.4s 淡入淡出、不挡点击、无需额外点击）；375 / 768 实测显示正常且自动消失（375 · 343×101、768 · 486×104、无横向溢出、0 console error）。**D-324（2026-12-27）**：隐现提示按端排版——手机三行竖排（343×101）、平板（≥768）一行横排（486×43，过长自动折行居中）；`npm run check` exit=0（148 文件 / 862 项）。**D-325（2026-12-27）**：提示去重——基础词池 83% 的 `kidZh` 与 `zh` 相同，`hintNoteOf` 归一化后相同则改用例句（无例句不显示第二行）；四级 `protest` 实测不再重复。**D-326（2026-12-27）**：词库商店去重——taxonomy 标记 17 个重复包 `hidden`，目录 published 66 / hidden 17；四级只剩「四级真题核心词（正序版）」；内容包不删、已装用户仍可见；`npm run check` exit=0（148 文件 / 867 项）。**2026-12-27 线上复核（0.1.81 / deployment `caf1c9ee`）**：无需再次发布——R2 `pack-catalog.json` 已是去重版 **66 个包**（`cet4-2 / cet4-3 / cet6-2 / cet6-3 / kaoyan-2 / ket-core` 均不在架），线上入口 `assets/index-BcGOCNum.js` 与本地 dist 一致且产物内含 `lm-hint` 提示条、提示去重的词性正则、错误/完成音效与「新纪录」「重练错词」；`check:prod` **14/14**、线上浏览器冒烟 `prod-smoke` **28/28**（0 失败）。另修复仓库一致性：HEAD 的 `feedbackSound.test.ts` 已引用 `playWrongSound` 但实现未提交（干净检出 `npm run check` 会失败），已补提交 `65c2653`；提交后 `npm run check` **152 文件 / 932 项全过**。

### 2026-12-26 Part 复习状态 + 按 Part 复习 + 复习轮次标记（T-234，D-317）

- [x] **T-234 Part 复习状态、按 Part 复习与复习轮次标记（D-333）** — DONE 2026-12-28
  - 依赖：D-202（Part 进度口径不变）、D-234（drill 重学零 FSRS 不变）、D-317；`docs/spec/01-背词.md` §2.3/§5.3、`docs/spec/12-前端UI设计.md` §4.5；`delivery/research/2026-12-26-Part复习状态与分组复习调研.md`。
  - 依据：用户 2026-12-26 反馈——所有 Part 首答到 100% 后开始第二轮复习，Part 列表仍全显示 100%，分不清哪些 Part 已复习/未复习；用户拍板 A+B+C（只读展示 + 按 Part 复习 + 轮次标记）。
  - 交付物：
    - [x] 调研文档 `delivery/research/2026-12-26-Part复习状态与分组复习调研.md`（Anki 官方文档已核实、本地文件:行号证据、A/B/C 对比）
    - [x] `DECISIONS.md` 追加 D-333（D-317 已被听音连单词占用，按最大编号 +1 顺延；spec 01/12 引用已同步改为 D-333）
    - [x] `docs/spec/01-背词.md` §2.3/§5.3 与 `docs/spec/12-前端UI设计.md` §4.5 修订（D-317 口径）
    - [x] `src/core/part.ts`：按 Part 聚合待复习数（`state≠New && due≤now`，与 `buildReviewQueue` 同口径）、已掌握数（`masteryBucket`）、本轮状态（`lastReviewedAt >= roundStartedAt`）、默认高亮选择函数；单测覆盖 due 数字/字符串/无效值与全 100% 高亮
    - [x] `src/services/content/catalog.ts`：`getPackDetail` 基于已读取 cards 计算每个 Part 的待复习数、已掌握数、本轮状态（增量字段，保持兼容）
    - [x] `src/services/learning/queue.ts`：`buildReviewSessionPlan` 支持可选 `partId` 过滤（排序/`revLimit`/FSRS 不变；不传 `partId` 行为不变）；单测覆盖 Part 过滤、无到期词、整包入口不受影响
    - [x] `QuizPage`/路由支持 `kind=review&part=<partId>`；无到期词不进入空会话
    - [x] `src/core/part.ts` 的 `PartProgressMeta` 扩展：`roundStartedAt?`、`lastReviewedAt?`、`reviewCount?`
    - [x] `src/services/learning/session.ts`：带 `partId` 的 review 会话完成、带 `partId` 的 drill 重学会话完成时写 `lastReviewedAt/reviewCount`（仍不写 FSRS）；新词会话保留 `doneAt/lastAt`
    - [x] 新增「开始新一轮复习」服务：写 `roundStartedAt = now`（可逆、不删数据）；确认 `src/core/sync-merge.ts` 与 `src/services/backup.ts` 对新字段兼容并补测试
    - [x] `PartsPage.vue`：顶部「本轮复习 X/Y」+「开始新一轮复习」；Part 卡新增「待复习 N」「已掌握 X/Y」「本轮已复习 ✓ / 本轮未复习」「复习这个 Part · 到期 N 词」；保留「重学这个 Part」；默认高亮与侧栏「接下来学」使用新规则
  - 验收：`npm run check` 全量通过；单测覆盖 `part.test.ts`、队列测试、`parts-restart.test.ts`、`sync-merge.test.ts`、`backup.test.ts`、`session.test.ts`；不删除卡片/FSRS/复习历史；D-202 进度口径与 D-234 drill 零 FSRS 不变；不部署。
  - 证据（2026-12-28）：`npm run check` 全量通过 — 155 文件 / 952 项；新增/更新单测：`src/core/part.test.ts` 10 项（due 数字/字符串/无效值、round 状态、全 100% 默认高亮）、`src/services/learning/queue.test.ts`（Part 过滤 / 无到期 / 整包不受影响）、`src/services/learning/session.test.ts`（review/drill 带 partId 写 lastReviewedAt/reviewCount、零 FSRS）、`src/services/learning/part-review.test.ts` 3 项（startReviewRound 写 roundStartedAt、保留既有 parts、空 packId 拒绝）、`src/core/sync-merge.test.ts` 26 项（新字段合并）；`DECISIONS.md` D-333；spec 01 §2.3/§5.3 与 spec 12 §4.5 引用改为 D-333；`PartsPage.vue` 顶部「本轮复习 X/Y」+「开始新一轮复习」、Part 卡新增「待复习 N」「已掌握 X/Y」「本轮已复习/本轮未复习」「复习这个 Part · 到期 N 词」/「暂无到期词」；`backup.test.ts` 11 项确认 partProgress 兼容。未部署。

### 2026-12-25 词汇配图 + 听音辨图 + 听力训练（T-219 / T-220 / T-221，D-277/278/279/280/282）

- [x] **T-219 词汇配图落地：word-atlas 优先覆盖（D-277 / D-280）** — DONE 2026-12-25
  - 依赖：R2 凭据（已配置）、D-244（Pages 文件上限）、D-259（部署门禁）。
  - 依据：D-277、D-280；`docs/spec/16` §9。
  - 交付物：
    - [x] 文档与规格：D-277、D-280、`spec/16` §9、`PRODUCT` §3.9
    - [x] 覆盖计划脚本 `content/scripts/plan-word-atlas-images.mjs`：替换 2,391 / 补图 4,661 / 保留 820 / 无需 16,207
    - [x] 图片转存：`content/scripts/fetch-word-atlas-images.mjs` 下载 **7,050/7,052**（2 张源 404）→ 上传 R2 `img/<slug>.webp`（7,049 + 补 grass = 7,050）；映射 `content/source/media/word-atlas-images.json`
    - [x] `build-media-index` 支持 `--wa-images` 并重生成：图片覆盖 3,211 → **7,870**；词音 24,078 / 例句 3,343 不变
    - [x] 前端：`content-media-v1` CacheFirst 已覆盖 R2 同域 + `prefetchPackMedia` 预取 image；R2 图 URL HEAD 200 `image/webp`
    - [x] 署名/AI 标注：映射文件含 `Word Atlas contributors — CC BY 4.0` / `aiGenerated:true`
  - 验收：replace/fill 与计划一致（2 张源 404 除外）、抽样 R2 200、`npm run check` 全绿。
  - 证据：`img/apple.webp`、`img/ability.webp` HEAD 200 `image/webp`；`media-index` withImage 7,870；`npm run check` 141 文件 / 833 项全过（2026-12-25）。

- [x] **T-220 听音辨图练习：识别关变体 + 专项入口（D-278 / D-282 / D-283）** — DONE 2026-12-25
  - 依据：D-278、D-282、D-283；`docs/spec/01` §3.2/§3.6。
  - 交付物：
    - [x] 文档与规格：D-278、D-282、D-283、`spec/01` §3.2/§3.6、`PRODUCT` §3.9
    - [x] 纯函数：`core/image-choice.ts`（选项去重/稳定取样/答案插入）、`core/image-choice-words.ts`（可图词性/白名单过滤）、`applyImageFallback`、`systemRecognitionVariant` 永不返回 imageChoice
    - [x] 可图词白名单：`content/scripts/build-image-choice-words.mjs` + `public/content/image-choice-words.json`（Brysbaert Conc≥4 + 有图有音 + 单词 + 名词/动词，全池 645）；审核清单 `content/reports/image-choice-review.html`
    - [x] UI：`QuizPage.vue` imageChoice 图片选项（白名单约束、同词性干扰项、非白名单回退）；`WordsPage.vue` 首页「听音辨图」入口（drill 零评分、仅识别关）
    - [x] D-284 复刻 word-atlas：新增 `audio2word`（听音选词）/`picture2word`（看图选词）变体 + `core/word-choice.ts`（同义排除/同首字母词长干扰项）；首页入口改为「听音选词」（`variant=wordPractice`，混用两题型）
    - [x] D-285 并入识别关 + 字号：取消独立「听音选词」入口，两变体改为识别关手动题型；例句选词字号放大到 `--fs-h2`
    - [x] D-286 修正：听音题仍选中文（不选英文），移除 `audio2word`/`picture2word` 与 `word-choice`；改新增「看图选义」`picture2zh`（图 + 4 个中文义项，仅可图白名单）
    - [x] 测试：`core/image-choice.test.ts` + `core/image-choice-words.test.ts` + `recognition-variant-wiring` 断言
  - 验收：专项入口 drill 零 FSRS；手动切换随识别关首答评分；非白名单/无图无音不出题；不自动混入 new/review。
  - 证据：`npm run check` 全绿；生产实测（0.1.69）：专项 20 题、答对进第 2/20 词不入词卡、图片 200 image/webp；0.1.70 起仅白名单词出题（KET ~数百具象名词/动词）。

- [x] **T-223 例句选词字号放大 + 词卡/详情词图放大（D-287）** — DONE 2026-12-25（0.1.73）
  - 依据：D-287；用户反馈平板端例句太小、词图太小。
  - 交付物：
    - [x] `.cloze-stem .ex__en` → `--fs-word`（约 3×）、中文 `--fs-h1`、提示胶囊样式
    - [x] `.wordcard__figure` 104→176、`.scene` 80→148（词卡关 + 词卡详情共用）
  - 验收：Playwright 平板视口实测字号约 46/52px、词图明显变大；`npm run check` 全绿。
  - 证据：见本轮交付说明与生产实测。

- [x] **T-224 词汇表 master–detail 两栏 + 例句提示渐变（D-288）** — DONE 2026-12-25（0.1.74）
  - 交付：词汇概览移入左栏、删第三列、宽屏两栏 `280–340 + 1fr`、max-width 1360 居中；例句提示居中半透明渐变胶囊。
  - 验收：平板截图无大片留白、概览在左；`npm run check` 全绿。

- [x] **T-225 修复真题音频被浏览器拦截（D-289）** — DONE 2026-12-25（0.1.76）
  - 交付：`ExamSessionPage` 音频改 `fetch → blob → objectURL → Audio`；自动读题被拦用 `whenAudioUnlocked` 补播；错误区分拦截/加载失败；`revokeObjectURL` 释放。
  - 验收：`npm run check` 全绿；生产点击「听题目」无“浏览器阻止”。

- [x] **T-226 背单词/详情 UI 收口 + 真题音频/选词填空修复（D-290/D-291）** — DONE 2026-12-25（0.1.77）
  - 交付：词卡详情/发音移底栏（LearnShell `#foot`）；详情 hero 居中 + 多义项/考纲两列；词图玻璃态；退出不弹窗；真题音频并发令牌+离开取消；选词填空点选候选词（D-291 后被 D-292 取代）。
  - 验收：`npm run check` 全绿；平板实测词卡底栏按钮、详情居中两列、真题音频离开即停、选词点选可用。

- [x] **T-227 真题各题型按官方形态统一 + 读课文逐句跟读（D-292）** — DONE 2026-12-26（已部署 0.1.77 / deployment `1b9b6b0c`）
  - 交付：Part 4 `[[n]]` 内联编号空（当前空高亮/已填回显/点空跳子题）；练习乱序与 mock 抽题按 setId 成组；练习答错只提示可重选、答对才跳（刷新回显）；mock 可改答案；Part 5 回纯输入（撤回候选 chips）；读课文正文逐句跟读 + 讯飞打分（换句清空）。
  - 验收：`npm run check` 全绿；本地 dev 实测 Part 4 点 A 回显 abroad 并跳到第 2 空、Part 5 内联输入、读课文逐句跟读卡片出现。

- [x] **T-228 三模块首页 60/40 + 首页 App 式两栏与主次调整（D-308/D-309/D-310）** — DONE 2026-12-26（已部署 0.1.77 / deployment `1b9b6b0c`）
  - 交付：真题/读课文/口语首页改左主区约 60% + 右辅助区（当前包卡/题库/工具）；首页移除 `content--bento` 与重复旁栏，改 App 式两栏并撑满可用高度；四模块 logo 完整显示、词库工具压缩、宠物按钮按内容宽度。
  - 验收：`npm run check` **144 文件 / 846 项全过**；`check:prod` 14/14、生产冒烟 28/28；1024/768/375 实测无横向溢出。

- [x] **T-221 听力训练子模式：精听/盲听/断点续学/难句（D-279）** — DONE 2026-12-25（MVP）
  - 依据：D-279；`docs/spec/04` §13。
  - 交付物：
    - [x] 文档与规格：D-279、`spec/04` §13、`PRODUCT` §3.9
    - [x] 断点续学：复用现有 `readingProgress.sentenceIndex`（不改 store 结构）；难句标记存 localStorage
    - [x] 播放控制：逐句/上一句/下一句/自动连播（现有）；新增「盲听」开关（`.passage--blind` 隐藏正文、自动连播）
    - [x] 难句：标记/取消当前句 + 难句计数跳转 + 侧栏「难句」集中列表（点击跳句）
    - [x] 测试：`npm run check` 全绿
  - 验收：精听/盲听/断点续学可用、不写 FSRS；难句标记+跳转可用。
  - 证据：`npm run check` 全绿（141 文件 / 833 项，2026-12-25）。

### 2026-12-25 读课文/真题/口语平板 UI 改造（T-222 / D-281，0.1.67）

- [x] **T-222 读课文 A 方案 + 真题答题参考图布局 + 正文加大 + 口语场景主按钮吸底（D-281）** — DONE 2026-12-25（0.1.67）
  - 依据：用户诊断三模块平板页面 + 选读课文 A 方案 + 给出真题答题参考图 + 要求正文文字加大。
  - 交付物：
    - [x] 读课文 A 方案：横屏正文优先（单栏 `max-width:46rem` 居中）、句子/重点词/难度收进「本课信息」`<details>` 折叠栏（横屏默认收起、竖屏展开）、查词改 Sheet 浮层、移除横屏常驻查词栏 `col-b--detail`
    - [x] 真题答题参考图：横屏题目区 48% / 选项区 52%、真题选项单列舒展（识别关 2×2 不变）
    - [x] 正文加大：`.passage__para` / `.qcard__text` → `--fs-h2`(20)
    - [x] 口语场景「开始对话」吸底常驻（`.scene-cta` sticky），不被 tabbar 遮挡
    - [x] 核实 exam-pack 加载非 bug（线上首启/ dev 编译假象）
  - 验收：`npm run check` 140 文件 / 826 项全过；有头 Chromium 截图验证通过。
  - 证据：`tests/results/release-0.1.67-20261225/`；实测截图 `delivery/module-audit/`。

### 2026-12-24 自动更新范围补全 + 自动读题/例句选词修正（T-218 / D-275～D-276，0.1.66）

- [x] **T-218 修复 0.1.65 上线后用户反馈的两项「没生效」并补全自动更新范围（D-275 / D-276）** — DONE 2026-12-24（0.1.66）
  - 依据：用户反馈「真题没有自动读题、识别关没发现例句选词」+「原来不是自动更新所有词库包吗」；生产实测定位根因。
  - 交付物：
    - [x] D-276 自动更新补全：新增 `services/content/auto-update.ts`（基于 `listStorePacks` 覆盖词库 + 真题 + 读课文 + 口语四类**已安装**包；只升不装、单包失败静默、in-flight 锁）；`App.vue` boot 后触发一轮且学习路由中不重载；`WordsPage` 复用同一实现并移除失效 `downloadPack` 导入
    - [x] D-275 题目音频兜底：`questionAudioPath()` 在题库未写 `audio` 时按 `q/<题目id>.mp3` 推导，「听题目 / 自动读题开关」不再依赖题库版本
    - [x] D-275 例句选词分配：`clozeAvailable` 参与分配（新词约 1/3、复习非听力位约 1/3），无可用例句的词绝不分配（此前 1/8 × 覆盖率 40.8% ≈ 5%）
    - [x] 文档：D-275 / D-276 入 `DECISIONS.md`；修正 D-274 失实的 E2E 条目；`spec/01` cloze 分配口径、`spec/06` §6.1 自动升级范围
  - 验收：`npm run check` 全绿；生产实测三项均生效（自动更新升上模块包 / 自动读题真实取到音频 / 例句选词渲染）。
  - 证据：`tests/results/release-0.1.66-20261224/smoke.json`（部署 `2da834e8`，`check:prod` 14/14，含 `prodVerification` 三项实测记录）；`npm run check` **140 文件 / 825 项全过**。

### 2026-12-24 Cloze 改识别变体 + 真题自动读题/乱序 + E2E（T-217 / D-274，0.1.65）

- [x] **T-217 Cloze 并入识别关变体 + 真题自动读题开关 + 题目乱序 + Playwright E2E（D-274）** — DONE 2026-12-24（0.1.65）
  - 交付物：
    - [x] 撤销第五关（回四关，删 ClozePage、拼写关 cloze 提示）；识别关新增 `cloze` 变体（例句挖空 + 4 个英文词选项，无例句回退 en2zh）
    - [x] 真题：`quizAutoRead` 设置（默认开）+ 进题自动读 + 「自动读题：开/关」开关按钮 + 手动「听题目」
    - [x] 乱序：`shuffleQids`；练习/Part 开局打乱（会话落盘，续练不变）；模拟考沿用随机抽题
    - [ ] ~~E2E：`scripts/e2e-user-flow.mjs`~~ → **未交付（已删除）**：自造 runner 与既有 Playwright 门禁重复，按用户要求撤销；前端验证改走既有 `check:browser` + 生产实测（见 T-218）
    - [x] 文档：D-274、spec 01（四关 + cloze 变体）、TASKS、changelog 0.1.65
  - 证据：`tests/results/release-0.1.65-20261224/smoke.json`（部署 `1f165f09`，`check:prod` 14/14）；`npm run check` 139 文件 / 817 项全过（含 cloze 变体、quiz 乱序、settings 测试）。

### 2026-12-24 第五关 Cloze + 助记/顽固词 + 音频补齐（T-216 / D-271～D-273，0.1.64）

- [x] **T-216 例句填空独立第五关 + 我的助记 + Leech 顽固词 + 全站音频补齐（D-271～D-273）** — DONE 2026-12-24（已部署 0.1.64 / deployment `018c19a0`）
  - 交付物：
    - [x] `core/cloze.ts` + `ClozePage.vue` + `gates.ts`（LEARNING_GATES 加 cloze）+ 路由 + 开关 + 设置 + 测试
    - [x] `services/learning/mnemonic.ts` + 词卡/拼写/Cloze 展示；`listLeechWords` + 错题本「顽固词」区
    - [x] 真题音频：契约放行 `q/<id>.mp3`、`gen-question-audio.py`（1914 条 TTS）、四题库重建 2026.12.24.1、做题页「听题目」
    - [x] 阅读 36 篇对齐修复：`gen-passage-audio.py`（194 句）、旧文件 `.bak`、A2/B1 2026.12.24.2
    - [x] 口语缺口：`gen-speaking-audio.py`（KET 12 追问示范音 + ELLLO 28 条）、两包 2026.12.24.2
    - [x] 文档：D-271~D-273、TASKS、changelog 0.1.64
  - 证据：`npm run check` **139 文件 / 816 项全过**（2026-12-24）；`check:release` 通过、`check:prod` 14/14（版本 v0.1.64、更新记录 65 条、入口指纹 `assets/index-_w5QjQlo.js` 一致）；R2 `q/` 2135 个 0 失败、`s/` 275 个、`passage/` 1739 个 0 失败、抽查 200 audio/mpeg；部署 0.1.64 deployment `018c19a0`。

### 2026-12-24 竞品 P0 落地（T-215 / D-270，0.1.62）

- [x] **T-215 报告趋势 + 只练收藏题 + Cloze 例句提示 + 首页切换入口（D-270）** — DONE 2026-12-24（0.1.62/0.1.63 发布）
  - 交付物：`ExamReportPage.vue`（较上次趋势 / 只练标记题）、`core/quiz.ts`（`flagged` 快照）、`SpellPage.vue`（例句填空 Cloze）、`ReadingHomePage.vue`/`SpeakingHomePage.vue`（切换区始终显示 + 更多内容包）。
  - 验收：`npm run check` 全绿；生产冒烟；首页切换入口可见。
  - 证据：`npm run check` 138 文件/813 项全过（2026-12-24）；部署与冒烟见发布行。

### 2026-12-24 阅读/口语评测增强（T-214 / D-269，DONE 未部署）

- [x] **T-214 读后小测 + 首页生词徽标 + 口语回答对照（D-269）** — DONE 2026-12-24（已部署 0.1.61 / deployment `d55adae7`）
  - 依据：D-269；用户 2026-12-24 认可竞品功能并要求「全部上、先调研现状、更新需求/技术文档、写测试方案、跑用户流程」。
  - 交付物：
    - [x] 阅读器完成页「读后小测」（重点词选义，纯前端判分，无新数据）— `ReadingReaderPage.vue`
    - [x] 阅读首页继续卡「生词约 X%」（复用 `analyzePassageDifficulty` 单篇只读）— `ReadingHomePage.vue`
    - [x] 口语结果页「参考表达 / 你的回答」逐轮对照 — `SpeakingResultPage.vue`
    - [x] 文档：DECISIONS D-269、`docs/spec/03` §12 / `04` §12、`PRODUCT.md` §3.7–3.8、本文档；测试方案见验收
  - 验收（含测试方案）：`npm run check` 全绿（typecheck + 138 文件 / 813 项 + static）；**用户流程 E2E**：装 A2/B1 阅读包 → 切换 → 读一篇 → 完成 → 页面出现「读后小测」并可作答判分；阅读首页继续卡显示「生词约 X%」；口语装 ELLLO/KET → 练一轮 → 结果页逐轮显示「参考表达 / 你的回答」。
  - 证据：`npm run check` **138 文件 / 813 项全过**（2026-12-24）；用户流程 E2E（Playwright，dev 5210）：阅读首页继续卡显示「生词约 10%」✓；打开 B1「A day out at Nene Park」点完成 → 完成页出现「读后小测」3 题（park/golf/club 选词义）→ 选对提交 → 显示「答对 3 / 3 题」✓；口语结果页对照由 typecheck / 既有 `SpeakingRound.text` 单测覆盖，未做真机完整会话（需录音/多轮）。**已部署 0.1.61（deployment `d55adae7`）**；生产冒烟 `check:prod` 14/14、入口指纹一致。

### 2026-12-24 口语/读课文多内容包 + 内容包一句话简介（T-213 / D-268，DONE 未部署）

- [x] **T-213 口语/读课文多内容包 + 内容包一句话简介（D-268）** — DONE 2026-12-24（已部署 0.1.61 / deployment `d55adae7`）
  - 依据：D-268；用户 2026-12-24「口语和读课文这两个模块词库包太少，先做开源调研、做好底座引擎与词库包适配、调研可用语料；不同词库包要一句话介绍」，并选定「首页加切换器 / 口语契约放宽接 ELLLO / 阅读拆 A2+B1 / 先样板包」。
  - 交付物：
    - [x] 开源调研报告 `delivery/research/2026-12-24-口语阅读内容包调研.md`（竞品做法 + 开放语料清单/许可，未核实项已标注）。
    - [x] 口语契约放宽（`src/core/pack.ts`）旧包零迁移；阅读/口语源改目录驱动（`reading-source` / `speaking-source` + `build-module-catalogs.mjs`）。
    - [x] 模块首页多包切换器 + `settings.currentReadingPackId / currentSpeakingPackId` 持久化。
    - [x] 内容包一句话简介：词包复用 catalog `intro`，模块包逐包 `intro` 注入 `reading/speaking-catalog.json`，商店卡片显示 `intro`。
    - [x] 样板包：阅读拆 A2(127) + B1(221)（`build-reading-pack --filter-level`，全集 `ket-passages-2026` 下架）；ELLLO 口语包（`build-speaking-pack --source-kind=elllo`）。
    - [x] `build` 链接入 `build-module-catalogs`；新增 `content:catalog:modules` 脚本。
  - 验收：多包共存安装 / 切换、逐句音频保留、商店简介上屏；`npm run check` 全过。
  - 证据：`npm run check` **138 文件 / 813 项全过**（2026-12-24）；Playwright 实测 5210——口语 ELLLO+KET 装 2/2 共存切换、阅读 A2+B1 装 2/2 共存切换（A2 109/127 篇、B1 203/221 篇有音频）、商店各模块卡片显示一句话简介；B1 包 check 22 项 0 warning。**已部署 0.1.61（deployment `d55adae7`）。**

### 2026-12-24 全站交互微动效体系 + 奖励页一次性轻庆祝（T-212 / D-267，DONE）

- [x] **T-212 全站交互微动效体系 + 奖励页「一次性轻庆祝」（D-267）** — DONE 2026-12-24（未部署，待用户授权）
  - 依据：D-267；用户 2026-12-24 要求「按第一性原理构建好看的动效」，并指正 Toast 扁平、不像 Liquid Glass；全站交互审计结论基线健康（无空响应/假按钮），缺口在动效质感。
  - 交付物：
    - [x] 统一轻量 Toast：`src/ui/composables/appToast.ts` + `src/ui/components/AppToast.vue`（底部居中、四态、可点关、自动收起），套用 `.sheet__panel` 的 Liquid Glass 配方（`--glass-*` + `@supports` / `prefers-reduced-transparency` 降级）；接入 `LookupPage` / `ReadingReaderPage` 收藏提示；设置页保存仍用 `.banner`（D-217）。
    - [x] 页面过渡：`App.vue` 用 `<Transition name="page" mode="out-in">` 包裹 `RouterView`（`.page-*` 在 `components.css`）；放弃 View Transitions 守卫包裹（实测 32/33 页 pageerror `Transition was aborted because of timeout in DOM update`）。
    - [x] 学习反馈：`.opt.is-correct` 弹入 / `.opt.is-wrong` 轻摆。
    - [x] 奖励页一次性轻庆祝：星星错峰弹入 + 彩带粒子 + 星星数字滚动 + 宠物轻跳；修订 spec14 §1 / §2.7 / §3.13 / §4.2 / §9 的「奖励页静止」硬规则。
    - [x] 好玩彩蛋：全站按钮 Ripple 涟漪 + 首页入口卡 3D 倾斜（`src/ui/composables/useMotion.ts`）、首页宠物点击彩蛋（`HomePage.vue`）；均纯增强、reduced-motion / 触屏降级。
    - [x] 可视化样张 `design/preview/2026-12-24-motion/index.html`。
  - 验收：动效全部走 tokens 令牌、零新增依赖、零动画库；reduced-motion / 透明降级；不改业务 / 数据 / 算法 / 离线 PWA；`npm run check` 137 文件 / 807 项全过、`check-pages` 33 页 × 412/1024 = 66 组合 0 失败；有头 Chromium 实测切页无 `next()` 弃用警告、宠物彩蛋 / glass Toast 生效。
  - 证据：2026-12-24 实测（见 D-267 验证段）；版本 0.1.59，**未部署**（部署需用户授权）。

### 2026-12-24 词卡横屏/图标/喇叭 + 去掉重复弹窗 + 词池错配修正（T-210 / T-211，D-263 / D-264，DONE）

- [x] **T-210 词卡横屏头部/侧栏修复 + 语义图标/喇叭图标 + 去掉重复弹窗（D-263 / D-264）** — DONE 2026-12-24（已部署 0.1.58）
  - 依据：D-263 / D-264；用户 2026-12-24 反馈：横屏词卡「详情」按钮过大挤爆、右侧内容多无滚动、标题正文层级不清缺 SVG 图标、识别关大喇叭难看、背词首页重复弹窗。
  - 交付物：
    - [x] `src/ui/patterns.css`：1024 landscape 词卡 `.card--word` flex/min-height 0、`.wordcard__side` overflow-y auto、头部三列网格、小按钮收紧（仍 44px 高）；`.wordcard__block-title` 统一 `--fs-meta` 层级；wordcard__meta 对齐 center。
    - [x] `src/ui/pages/CardPage.vue`：搭配/场景/孩子说补 `wordcard__icon` 图标。
    - [x] `src/ui/components.css`：`.audio svg` 22px / `.audio--lg svg` 56px；`.kid-say__label` inline-flex 对齐。
    - [x] `src/ui/pages/WordsPage.vue` + `drill-eids-wiring.test.ts`：删除 resumePrompt/pendingAction/restartLearning 与续练弹窗，主按钮直接开始。
  - 证据：`npm run check` 137/807 全过；`check-ui --page quiz,card` 通过；Playwright 1024×768 实测词卡 `side ov=auto`、详情按钮 73×44、`audio--lg svg 56px`、`overflowX=0`。

- [x] **T-211 词池错配词条修正（at the age of zh=原因）** — DONE 2026-12-24（已部署 0.1.58）
  - 依据：用户 2026-12-24 发现词条错误搭配。全池 24079 条启发式扫描仅 `e_4deoxuwy` 一处真错配（源数据字段错配，与选项逻辑无关）。
  - 交付物：源词库 `content/source/pool/lex/2026.12.5.json`、`content/pool` + `public/content/pool` 2026.12.22.6 词池 manifest、83 个 pack 的 poolRef sha 同步更新（pool sha `ca8cc550…`）。

### 2026-12-24 平板横竖屏学习页布局与词卡详情/关卡落库（T-208 / T-209，D-261 / D-262，DONE）

- [x] **T-208 平板横屏学习页复刻参考布局 + 词卡「详情」按钮 + 本次关卡落库（D-261）** — DONE 2026-12-24（已部署 0.1.57）
  - 依据：D-261；用户 2026-12-24 反馈：1024 横屏学习页布局不对（参考图二识别关：左栏「本轮学习」统计 + 右大卡题型 chip、居中大喇叭、2×2 选项；参考图一 词卡关左右两栏）；词卡「查看详情」只剩 ⓘ 图标太隐蔽被以为丢了；背单词首页「本次关卡」调整了没反应。
  - 交付物：
    - [x] `src/ui/patterns.css`：1024 landscape 块内识别关 `.learn-body:has(> .card--stem--quiz)` 玻璃大卡 + `.card--stem--quiz` 去壳 flex 列（chips 顶 / 题干大喇叭居中 / 2×2 选项底）、喇叭 132px + mint 环、`.opt` 84px / `--fs-h2` / 字母徽标 44px 圆形、当前题型 chip 实心主色；词卡关 `.learn-wrap:has(.card--word)` 单列隐藏 rail、`.learn-body > .card--word` 两栏（左 `.wordcard__main` 玻璃卡、右 `.wordcard__side` 纯文本分节）；`.learn-rail` 玻璃圆角卡、三项统计改淡彩玻璃块（`--glass-fill-mint/sky/amber` + `--shadow-tint-*`）、`.stat--quota` 隐藏。
    - [x] `src/ui/components.css` + `src/ui/App.vue`：`.rail` 按 spec14 §2.5/§3.11 恢复贴边玻璃（`border-right` 玻璃边 + 内高光 + 实时模糊），图标改 `var(--icon-md)`、宽度 `calc(var(--rail-w) - var(--space-3) * 2)`，补 `@media (hover:hover)` 悬停与 `:focus-visible` 焦点环；`App.vue` rail 改 `<template v-for>` + `.rail__gap` 分隔令「我的」沉底。
    - [x] `src/ui/pages/CardPage.vue`：词卡 head 重排入左卡（chip「第 N 个单词」居中、图标靠右）；「查看详情」由纯 ⓘ `iconbtn` 改 `btn btn--secondary btn--sm` 带文字「详情」（保留 `aria-label="查看详情"` 与 `openFullDetail`，`card-detail-shortcut.test.ts` 2/2 通过）。
    - [x] `src/ui/pages/WordsPage.vue`：`toggleGate` 落库 `updatePackGateModules(db, packId, { ...byPack[packId], [gate]: 'on'|'off' })`（仅当前词库覆盖、不改全局），失败回滚 + `gateNote` 提示；`startReview()` / `continueLast()` 补 `...skipQuery()`。
    - [x] `src/ui/components/LearnShell.vue`：rail 标题「本轮学习」；`stat--quota` 加类；左栏统计 `.stat` 结构。
  - 验收：四关横屏按参考图结构重排且不丢原功能入口；词卡「详情」显眼可点并能跳词汇详情；本次关卡开关保存后刷新仍生效；`npm run check` / `check-ui` / `check-layout3` 全过。
  - 证据（2026-12-24 实测）：`npx vitest run src/ui/pages/card-detail-shortcut.test.ts` 2/2 通过；`npm run check` **137 文件 / 807 项全过**（EXIT=0）；`node scripts/check-ui.mjs --base http://[::1]:5210 --page card,quiz,read,spell` 通过（5 项已登记豁免）；`PAGE_BASE=http://[::1]:5210 node scripts/check-layout3.mjs --page learn,exam-practice,exam-mock,reading-passage,speaking-session` 通过；Playwright 实测 `button[aria-label="查看详情"]` 1024×768 宽 86px / 412×915 宽 83px、高 44px、`found:true` 在视口内；1024 横屏截图 `delivery/ux-tablet-2026-12-23/{quiz,card,read,spell}.png`。

- [x] **T-209 平板竖屏学习页贴顶排布与词卡紧凑（D-262）** — DONE 2026-12-24（已部署 0.1.57）
  - 依据：D-262；用户 2026-12-24 要求「平板竖屏也顺便看看有没有可优化，不要只有平板横屏是这样、其他完全不同」。有头实测 768×1024：识别关卡片 top=366（上方空白 261px）、朗读关 328、拼写关 245（`.learn-body` `justify-content: safe center` 垂直居中）；词卡关整卡 1028px 超出容器 818px。
  - 交付物：
    - [x] `src/ui/patterns.css`：新增 `@container app (min-width: 768px) and (orientation: portrait)` 块——`.learn-body { justify-content: flex-start }`；`.learn-main .card--word .wordcard__figure` 128px、`.scene` 104px、`.wordcard__main` gap `--space-3`（`.learn-main` 前缀提权覆盖后段 ≥768 平板放大档）。
  - 验收：768 竖屏四关贴顶无大片上下空白；词卡更紧凑；375/412 手机与 1024 横屏不受影响（不碰 412 视觉基线与三端结构）。
  - 证据（2026-12-24 实测）：有头 Chromium 768×1024 复拍：quiz card top 366→105、read 328→105、spell 245→105；wordcard 1028→984px（仍可从 `.learn-main` 滚动区完整查看）；`npm run check` 全过、`check-ui` 通过、`check-layout3` 通过。

### 2026-12-23 更新记录服务器化与检查更新提速（T-205，D-258，DONE）

- [x] **T-205 更新记录改为服务器分发 + 独立页面，「检查更新」改为版本号优先（D-258）** — DONE 2026-12-23（已部署 0.1.54）
  - 依据：D-258；用户 2026-12-23 反馈「我的 → 检查更新」点了没反应或等很久，更新记录太敷衍，希望放服务器上、打开就是最新、并按设计规范做成好看的页面；用户已选定「独立页面 + 发现服务器新版本时提示并自动更新」。
  - 交付物：
    - [x] `scripts/build-changelog-json.mjs`（复用 `scripts/lib/changelog-source.mjs`）：把 `APP_CHANGELOG` 输出为 `public/content/changelog.json`（最新在前），接入 `build` 在 `vite build` 前执行；`public/_headers` 给 `/content/changelog.json` 设 `no-cache, must-revalidate`。
    - [x] `scripts/check-version.mjs` 校验 `public/content/changelog.json` 存在且首条版本与 `package.json`、`changelog.ts` 一致；`scripts/check-prod.mjs` 线上检查 `content/changelog.json` 200 且版本等于 `package.json`。
    - [x] `src/shell/changelog.ts` 增加 `fetchRemoteChangelog()`（`cache: 'no-store'`、短超时、失败返回 `null`）与 `compareVersion()`；`APP_CHANGELOG` 保留为离线回退。
    - [x] `src/shell/pwa.ts`：手动检查并行拉取服务器版本号与 `probe()`；远端版本 > 本地 → 进入「发现新版本」并等待 SW 接管（约 15 秒，浮层持续显示），接管后自动刷新；远端版本 = 本地 → 立即 `latest`；远端失败 → 退回原 SW 判定；`CHECK_TIMEOUT_MS` 6s → 2.5s、`REGISTER_TIMEOUT_MS` 4s → 1.5s；后台探测保持轻量。
    - [x] 抽出共享 `runUpdateCheck()`（`src/ui/composables/updateCheck.ts`，浮层提示 + 自动刷新），设置页与更新记录页共用。
    - [x] 新增 `src/ui/pages/ChangelogPage.vue` + `/me/changelog` 路由（`TAB_ROUTES` 与 rail 归「我的」）；顶部返回栏 + 版本概览 + 服务器较新时 `.banner--warn` +「检查更新」主按钮 + 最新版本大卡片 + 历史版本分页展开；先内置渲染再远端替换并标注来源。
    - [x] 删除 `MePage.vue` 旧更新记录 Sheet 与 `.update-log*` 样式，按钮改为跳转；新增 `.changelog-*` 样式只用既有令牌，适配 375 / 768 / 1024（`patterns.css` 三端布局）。
    - [x] 测试：`src/shell/pwa.test.ts` 更新断言、`src/shell/changelog.test.ts`（5）、`src/ui/pages/changelog-page.test.ts`（4）；`scripts/lib/page-audit.mjs` 加入 `changelog` 页。
  - 验收：`npm run check` 全过；`NODE_OPTIONS= npm run build` 生成 `dist/content/changelog.json`；本地实测无新版本秒回、模拟服务器有新版本 → 提示并自动刷新、三端截图无溢出；不新增「立即更新 / 稍后」按钮（D-103）。
  - 证据（2026-12-23 实测）：`npm run check` **137 文件 / 807 项全过**；`NODE_OPTIONS= npm run build` 通过（入口 `assets/index-rt61hu9Q.js` / 样式 `assets/index-CEqtJcdb.css`，precache 17 项，`dist/content/changelog.json` 55 条最新 v0.1.54）；`node scripts/check-pages.mjs --page changelog --base http://localhost:5201` 五档 5/5 0 失败（截图 `tests/results/screenshots/pages-2026-12-23/`，结果 `tests/results/changelog-page-audit-2026-12-23.json`）；本地 preview（dist + Playwright 临时脚本，脚本在 `$TMPDIR`）：更新记录页「数据来源：服务器最新记录 · 最新 v0.1.54」0 console error、「我的 → 更新记录」进入 `#/me/changelog`、无新版本点检查更新 **88ms** 返回「已是最新版本 当前 v0.1.54」、模拟服务器 0.1.55 显示「服务器已有新版本 v0.1.55，当前是 v0.1.54」+ 检查更新按钮且点击 **10ms** 出「发现新版本 正在下载更新，完成后自动刷新」、改写 `dist/sw.js` 触发新 SW 后页面自动刷新（reloaded=true，sw.js 已还原）。**已部署生产 0.1.54**（deployment `2be7c4e6-3a18-4492-b374-fedb455154d3`；`check:prod` **14/14**（入口一致、版本 v0.1.54、更新记录 v0.1.54 · 55 条）；生产浏览器冒烟 **28/28**，0 console error、0 badResponses；快照 `tests/results/release-0.1.54-20261223-2148/`）。

### 2026-12-23 部署强制写更新记录门禁（T-206，D-259，DONE）

- [x] **T-206 部署强制写更新记录：check-release 门禁 + npm run deploy（D-259）** — DONE 2026-12-23（已部署 0.1.54）
  - 依据：D-259；用户 2026-12-23 要求「强制每个部署都要写更新记录」。
  - 交付物：
    - [x] `scripts/check-release.mjs`：拉取线上 `/content/changelog.json`（`cache: no-store`、8s、不可达 fail-closed），要求本地 `package.json` 版本严格高于线上，且 `APP_CHANGELOG` 顶部条目版本匹配、标题非空、至少一条非空 items、日期合法且不早于线上日期。
    - [x] `scripts/lib/release-gate.mjs`（纯判定）+ `scripts/lib/changelog-source.mjs`（共享 TS 解析，`build-changelog-json.mjs` 复用）+ `scripts/lib/release-gate.test.mjs`（6 项）。
    - [x] `package.json`：新增 `check:release`、`deploy`（`check:release` → `npm run check` → `npm run build` → `npx wrangler pages deploy dist --project-name=ket2 --branch=main`）；`build` 开头执行 `check-release`。
    - [x] `AGENTS.md` §五、`docs/spec/11` §4.4/§4.8 登记强制口径（只允许 `NODE_OPTIONS= npm run deploy`，禁止直接 `wrangler pages deploy`）。
    - [x] 补记 0.1.54：`package.json` 0.1.53→0.1.54、`APP_CHANGELOG` 顶部 0.1.54 条目、`public/content/changelog.json` 重生成（55 条）。
  - 验收：未升版本运行 `node scripts/check-release.mjs` 被拦截（exit 1）；升 0.1.54 后通过；`npm run check`、`npm run build` 通过且 build 开头打印门禁通过。
  - 证据（2026-12-23 实测）：升版本前 `node scripts/check-release.mjs` → `本地版本 v0.1.53 未高于线上 v0.1.53`（exit 1）；升 0.1.54 后 `npm run check:release` → `发布门禁通过：本地 v0.1.54 高于线上 v0.1.53；更新记录「更新记录放到服务器上，检查更新更快、更清楚」（3 条，2026-12-23）`；`npm run check` 137 文件/807 项全过（含 `release-gate.test.mjs` 6 项）；`NODE_OPTIONS= npm run build` 通过（门禁通过 + `assets/index-rt61hu9Q.js` + `dist/content/changelog.json` v0.1.54）；本次 0.1.54 通过 `NODE_OPTIONS= npm run deploy` 完成生产部署（门禁通过；deployment `2be7c4e6-3a18-4492-b374-fedb455154d3`；`check:prod` 14/14、生产冒烟 28/28）。

### 2026-12-23 音频分发 R2 迁移（T-204，D-257，进行中）

- [x] **T-204 音频分发改为「预生成 MP3 + R2 按需分发」（D-257）** — DONE 2026-12-23（已部署 deployment `bbb5c589`）
  - 依据：D-257；用户 2026-12-23 拍板「预生成 MP3 + 按需分发，使用 R2 公共桶 + 自定义子域，Pages 不保留音频」。
  - 交付物：
    - [x] 代码：`src/platform/audio-base.ts`（`VITE_AUDIO_BASE`）、`word-audio.ts` / `media.ts` / `reading.ts` / `speaking.ts` 统一 `AUDIO_BASE`；`.env.example` 增加 `VITE_AUDIO_BASE`。
    - [x] 构建：`build-media-index.mjs --audio-base` 输出绝对音频 URL（24,078 词音 / 3,343 例句音）；`prune-audio-core.mjs` 改为构建末尾删除 `dist/content/audio`；`vite.config.ts` SW 追加音频域 CacheFirst。
    - [x] 工具：`scripts/upload-audio-r2.mjs`（S3 SigV4 并发/ dry-run）、`scripts/set-r2-cors.mjs`；R2 桶 `ket2-cloud-packs` 公共访问 + 自定义域 `ket2-audio.supersu.ccwu.cc` + CORS `*`。
    - [x] 全量上传 31,108 个音频（391.8MB）到 R2：0 失败；R2 核对 w 24,080 / e2 5,252 / passage 1,545 / s 228 / e 3。
    - [x] `npm run check`（134 文件/790 项全过）、`NODE_OPTIONS= npm run build` 通过；`dist` 4,890 文件/150MB、无音频、最大 8.63MB。
    - [x] 部署生产 Pages：音频迁移 `8a4fc249`；UI/预取修复最终 `bbb5c589`（https://ket2.pages.dev）。同时修复另一会话遗留的 `build-changelog-json.mjs` 的 `export` 解析 bug、补构建 `404.html`。
    - [x] 真机反馈修复：词卡「听例句」仅在“有录音且与当前例句一致”时显示，点击显示播放中/失败反馈；词汇详情页补图片、单词发音、例句音频按钮；进入一轮学习后台预取本轮单词音频 + 音频域 preconnect。
  - 验收：R2 自定义域 200/audio-mpeg/CORS；抽样 URL 全部 200；`media-index` 全量引用；`dist` 无 `content/audio`、文件数 4,890 <20,000；iOS/安卓真机与离线待用户验证。
  - 证据：`https://ket2-audio.supersu.ccwu.cc/w/a.mp3` 200；上传日志 31,108/0 失败/391.8MB；`npm run check` 134/790；`npm run build` 通过；`dist` 4,890 文件/150MB；`dist/sw.js` 含音频域缓存；部署 `8a4fc249`/`bbb5c589`，`check:prod` 14/14；`npm run check` 136 文件/801 项。

### 2026-12-23 UI 设计盘点新增（T-201 / T-202 已完成并部署 0.1.53；原 T-203 已否决保留多彩）

> 来源：2026-12-23 对「UI 基础设计规范」提示词的适配盘点（10 页 × 手机/平板竖屏/平板横屏真实截图 + spec 14 / tokens.css 对照）。结论：多数原则已被 spec 14 + 门禁覆盖，**下列 2 条为有页面落点的真问题**；提示词的「同心圆角公式 / 卡片嵌套层级上限 / 8pt 栅格校验 / 去装饰标签检查」经评估不落为任务（与 4px 基准冲突 / 无实际违和 / 已被 check:ui 覆盖）。逐页评估样张见该会话产物 `design/preview/2026-12-23-prompt-audit/`（若已被清理，以本清单与下列源码行号为准）。**另：原拟「T-203 统计 KPI 四色收敛」经用户 2026-12-23 明确否决——用户偏好多姿多彩的配色、其他页面亦然，KPI 四色与各页多样配色保留现状，不收敛。**

- [x] **T-201 词库商店首屏筛选压缩（P1 / S；来源 2026-12-23 UI 设计盘点）** — DONE 2026-12-23（已部署 0.1.53）
  - 依据：spec 14 §1 原则 1「每页一个主焦点」、§2.6.1 三端骨架；D-222 / D-226 / D-227 已定商店分区形态。本任务只压缩控件层级，不改分区与数据源。
  - 现状：`PacksPage.vue` 首屏叠加 4 层筛选（`section-switch` 四分区 → 搜索框 → 全部/已安装/未安装 tab → 默认排序/名称/最近更新），412 / 768 竖屏首屏包卡被挤出（768 竖屏仅露约 2 行）。
  - 交付物：
    - [x] 排序（默认/名称/最近更新）收进单一「排序」按钮 + 下拉菜单（v-if，默认收起）；选中后收起
    - [x] 分区切换 / 搜索 / 状态 tab 保持不变；不动路由与 `listStorePacks` 数据源
    - [x] 412 首屏 ≥2 张 `.pack-card` 可见；768 首屏 ≥4 张（实测 5 / 8）
  - 验收：首屏内容可见性达标；`npm run check` 全过；`check:pages` 无横向溢出、`check:ui` 不回归。
  - 证据：`PacksPage.vue`（`.pack-toolbar` 搜索+排序一行、`sortOpen` / `sortLabel` / `pickSort`、`.pack-sort__menu` 下拉）+ `patterns.css`（`.pack-toolbar` grid `minmax(0,1fr) auto`、`.pack-sort__menu` 绝对定位，全令牌、check:css 通过）；临时构建 `$TMPDIR/dist-audit` + `vite preview` 5199 + 持久化夹具 profile 实测：412×915 首屏 `.pack-card` **5 张**（目标 ≥2）、768×1024 **8 张**（目标 ≥4）；排序 toggle「默认排序」44px、菜单默认不存在、点开 3 项（aria-pressed true/false/false）、选「名称」后菜单收起且 toggle 文案变「名称」；`npm run check` 134 文件 / 790 项全过（check:classes 450 类 0 未定义、check:css 跨层覆盖 0 / 裸 px 0）；定向 6 测试文件 37 项通过（filter-reset-policy / packs-four-sections / pack-update-ui / medium-wiring / design-quickfix-pages / ux-interaction-audit-fixes）。实测唯一 console error 为 preview 下 PWA 注册 SW 的固有噪声（serviceWorkers: block），非本次引入。**已部署生产 0.1.53**（deployment `ed8d5a94-0d35-45a9-92c5-d6f5697eb5d2`，`check:prod` 12/12、生产冒烟 28/28、快照 `tests/results/release-0.1.53-20261223-2021/`）。

- [x] **T-202 Part 列表进度去重 +「接下来学」词 chip 收敛（P1 / S；来源 2026-12-23 UI 设计盘点）** — DONE 2026-12-23（已部署 0.1.53）
  - 依据：spec 14 §1 原则 1（一屏一主角 / 同一信息不重复）、§3.6；D-205 Part 列表三端骨架。
  - 现状：`PartsPage.vue` 同一进度一屏出现 3 次（整体进度卡约 L199 / Part 卡约 L232「已学 p.seen/p.total·还差 N」/「接下来学」约 L256「已学 focusPart.seen/total」）；「接下来学」平铺约 9 个词 chip（available / project / …），装饰性标签堆砌、占底部半屏。
  - 交付物：
    - [x] 同一 Part 进度只出现 1 次：删「整体进度」卡、并入标题副标题「· 已学 20/82 词」；「接下来学」去掉进度条 / 已学计数；进度百分比只留在各 Part 卡（每 Part 各 1 次）
    - [x] 「接下来学」改为摘要（`focusGapText`「还剩 N 个新词没学」）+「查看词表」按钮（跳词汇表），不再平铺词 chip；移除 `preview` / `loadPreview` / `getEntry` 无用依赖
  - 验收：同一 Part 进度只出现 1 次（focusPart 不再在「接下来学」重复）；「接下来学」可点 chip 数 = 0；`npm run check` 全过。
    - 口径说明（2026-12-23 实测修正）：原验收写「一屏内进度百分比 ≤1 处」过严——各 Part 卡自己的进度是有效信息，实测一屏为 `49%`（Part 1）/`0%`（Part 2）两处、分属不同 Part；按「同一 Part 不重复」执行。
  - 证据：`PartsPage.vue`（删 `overallPct` / `focusPct` / `preview` / `loadPreview`；加 `viewWords` → `router.push({ name: 'vocab' })`；`topbar__sub` 并入整体进度）；临时构建 `$TMPDIR/dist-audit` + `vite preview` 5199 + 持久化夹具 profile 实测 412：百分比 token 仅 `49%` / `0%`（不同 Part）、无「整体进度」卡文字、`topbarSub` = "强化词 · KET Part1 必背核心词 · 多 Part · 已学 20/82 词"、「接下来学」chip 数 0 且有「查看词表」；定向 `parts-restart.test.ts` 4/4；`npm run check` 134 文件 / 790 项全过。**已部署生产 0.1.53**（deployment `ed8d5a94-0d35-45a9-92c5-d6f5697eb5d2`，`check:prod` 12/12、生产冒烟 28/28、快照 `tests/results/release-0.1.53-20261223-2021/`）。

- [x] **T-192 基础词汇知识库·数据资源下载与样本验证（D-242）** — DONE 2026-12-22（候选池 `2026.12.22.6` 与前端已实施、check/build 已测；已发布生产 Pages 0.1.45；100/50/30 人工抽检表用户已确认通过）
  - 依据：D-242；spec 16 §1/§6/§8；用户 2026-12-22 需求定稿。
  - 交付物：
    - [x] T-192a 数据资源下载与样本验证方案：Tatoeba 完整 links（28,781,310 条）已下载并全量导入（156,336 配对、8,472 词、14,342 例句）；ECDICT、word-atlas 已抽样导入；Kaikki（3.2GB）/OEWN 未抽样。2026-12-22，证据 `content/reports/examples-tatoeba-full-2026.12.22.json`
    - [x] T-192b 人工样本审核：100 个常见词 + 50 个多义词 + 30 个易混词；输出中文准确率/完整性/儿童可理解性/例句匹配报告。2026-12-22 用户已确认抽检表通过（`delivery/quality/2026-12-22-抽检样本表.html`）
    - [x] T-192c 核心数据导入：ECDICT + 现有 V1/教学层 + word-atlas + Tatoeba 全量已合成候选池 `2026.12.22.4`，保留全部 24,079 词条与 eid/sid；词库包/媒体索引/catalog 已重建、应用默认版本已切。2026-12-22
    - [x] T-192d 例句/关系/媒体/前端 + 视觉重设计：Tatoeba 全量清洗导入、词卡（玻璃浮片词图 + 中文多义项/考纲/词形/例句语义色图标锚点 + 考纲 chip 组 + 查看详情直达 + 继续按钮右对齐）、词汇表（平板首字母 avatar 五列 + 详情全字段合并标签卡 + 删 FSRS 技术字段 + 复习时间条件化 + 横屏三栏右侧详情常驻）、首页底部玻璃查词入口与全池查词页、装包媒体预热、词音 edge-tts 全量补齐 24,078；高保真三端预览 `delivery/app-preview.html`。2026-12-22
  - 验收：样本门禁通过（中文准确率 ≥95%、完整率 ≥90%、儿童可理解率 ≥90%；例句目标词命中 100%、英中匹配 ≥95%；AI 标注 100%）；输出覆盖率、体积（≤12MB gzip）、重复率和质量报告；未通过不批量处理。
  - 证据：候选池 `2026.12.22.6`（gzip 8,242,518 B）、`content/reports/examples-tatoeba-clean-2026.12.22.json`、`content/reports/quality-sample-6.json`、`delivery/research/2026-12-22-Tatoeba配对测试报告.md`、`delivery/app-preview.html`；`npm run check` 实测 128 文件 / 743 项，741 passed、2 failed（`a2key-2022-sample` 在制品导致，用户已同意本轮不碰），typecheck/static 通过，`npm run build` 通过。**已发布生产 Pages 0.1.45（用户授权）**；T-192b 人工抽检用户已确认通过；词头 hero 背景已按「淡化几何、不同形状、字母优先」定稿。

- [x] **T-193 统计页重构：全词库范围 + Anki 式指标 + 图表库（D-246）** — DONE 2026-12-22（用户批准计划；“只有 1 天统计”按当前词库过滤根因修复）
  - 依据：D-246；`docs/spec/09` §1/§2、`docs/spec/15` §9.0.1；Anki 官方统计文档与 `rslib/src/stats/graphs` 源码（只参考口径，不复制 AGPL 代码）；Chart.js 4.6.3（MIT）。
  - 交付物：
    - [x] T-193a 只读诊断片段与静态根因结论：`delivery/research/2026-12-22-统计诊断.md`（Console 只读脚本；真实设备执行待用户回填）
    - [x] T-193b 多词库/切库回归测试：全词库聚合保留历史，单包筛选只返回该包
    - [x] T-193c `services/stats.ts` 数据层：全量 reviews + 可选词库筛选 + 范围分桶 + 真实学习日连续天数 + StatsAnalytics
    - [x] T-193d `StatsPage.vue` + `StatsChart.vue`：今日条、范围 KPI、堆叠柱、12 个月热力、到期预测、留存、答题分布、间隔/稳定性
    - [x] T-193e 验证：`npm run check`、`npm run build`、`node scripts/check-pages.mjs --page stats`、多端截图
  - 验收：切词库后旧历史仍在趋势/热力/日历；今日与范围数字不混用；新指标可追溯到 `reviews/events/cards`；空数据不出空图；全量门禁通过。
  - 证据：`npm run check` **129 文件 / 763 项全过**（含 typecheck/static，2026-12-22 实测）；`npm run check:css` 通过；`node scripts/check-pages.mjs --page stats` **5 档 0 失败**（`tests/results/pages-2026-12-23.json`、`tests/results/screenshots/pages-2026-12-23/`）；Playwright 夹具实测统计页 5 个 canvas、无 `正在汇总`、0 console error、1024/768/375 截图正常；`NODE_OPTIONS= npm run build` 通过（v0.1.48，**未部署**）；只读诊断 `delivery/research/2026-12-22-统计诊断.md`。真实设备 Console 诊断待用户回填；生产部署需用户明确授权。

- [x] **T-199 KET 阅读题库扩充：导入开源题库 ehames/a2-mocktest（MIT，1048 题，D-255）** — DONE 2026-12-23
  - 依据：用户 2026-12-23「全部下载 GitHub 真题库看能不能用」+「考虑 Cloudflare 限制（单文件 25MiB、单部署 20,000 文件），符合就直接做」；D-107、D-243、D-244；评估 `delivery/research/2026-12-23-GitHub真题库下载评估.md`（38 仓库下载约 758MB）。
  - 交付物：
    - [x] `content/scripts/build-quiz-source-a2mocktest.mjs`：a2-mocktest Part 1–5 → 我们的 `mc3`/`set-stem`/`cloze` schema（P4/P5 `(n) ___`→`[[n]]`，带占位符/答案/选项校验）；生成 `content/source/data/questions-a2mocktest.json`（784,323 B，991 对象 / 1048 可答题）。
    - [x] 内容包 `a2-mocktest` / `2026.12.23.1`：`public/content/quiz/a2-mocktest/2026.12.23.1` 与 `public/content/packs/a2-mocktest/2026.12.23.1`（`pack.json` 608,102 B，无 media）；`check-quiz-pack` **51 项 0 警告**。
    - [x] 登记 `QUIZ_PACK_SOURCES`（quiz-source.ts）并同步 `quiz-source.test.ts` / `store-source.test.ts` / `quiz-new-packs.test.ts`；`content/source/NOTICE-a2mocktest.md`（MIT 原文 + 署名）；`DECISIONS.md` D-255。
    - [x] Cloudflare Pages 限制评估：新增 4 文件；dist 16,150 → 约 16,154 文件（< 20,000）；pack.json 608KB（< 25MiB）；最大单文件 8.63MB（pool gz）→ **无需 R2**。
  - 验收：`check-quiz-pack` 全过；`npm run check` **133 文件 / 785 项全过**；`npm run typecheck` 通过；定向 11/11；**已发布生产 Pages 0.1.51**（deployment `fed07b15-b41d-445b-8fef-ae8dcb052c89`，`check:prod` 12/12、生产冒烟 28/28、线上新包 manifest/pack 200）。
  - 证据：`content/reports/quiz-source-a2mocktest.json`、`content/reports/quiz-pack-build-a2-mocktest-2026.12.23.1.json`、`content/reports/quiz-pack-check-a2-mocktest-2026.12.23.1.json`；`npm run check` 133/785（2026-12-23）；发布快照 `tests/results/release-0.1.51-20261223-1430/`（`RELEASE.md` / `release.json` / `smoke.json` 28/28 / `check-prod.json` 12/12）；回滚目标 0.1.50 `01bf1120-808d-4f16-b22c-cf895a4fa3ca`。

- [x] **T-200 三模块任务页统一设计：移除本轮数字卡与常驻答题卡、练习答对自动下一题（D-256）** — DONE 2026-12-23（用户反馈；未部署生产）
  - 依据：D-256；用户 2026-12-23 反馈真题页面「横屏答题卡占三分之一、不知道有啥用；答对了不会自动下一题；竖屏上面一大堆数字占大部分空间」，并要求背课文（读课文）/ 真题 / 口语统一设计（已看 768/1024 真实截图并实测：768 竖屏 `.learn-rail` 高 464px，把题目推到 y=732）。
  - 交付物：
    - [x] `ExamSessionPage.vue`：删除 `.learn-rail` 本轮数字卡与 `aside.col-b--detail` 答题卡常驻右栏（答题卡统一顶栏按钮 → Sheet）；练习模式答对后约 0.8 秒（`AUTO_NEXT_MS`）自动下一题，答错停留看解析，模拟考不自动；手动翻题 / 跳过 / 重新加载 / 切题 / 卸载清理计时器
    - [x] `SpeakingSessionPage.vue`：删除 `.learn-rail` 本轮数字卡；横屏参考表达窄栏保留（`minmax(0, 1fr) minmax(200px, 240px)`）
    - [x] `ReadingReaderPage.vue` + `patterns.css`：阅读器 `content--reader`，横屏 `1.7fr / 0.8fr / minmax(200px, 240px)`，正文占主区、查词保持窄栏（窄屏仍走 Sheet）
    - [x] `patterns.css` / `components.css`：删除 `.learn-rail` 规则；`1024 横屏 .learn-col:has(> .qcard)` 两栏（题干卡 | 选项/解析，无 `.opts` 的完形仍单栏）
    - [x] `scripts/check-layout3.mjs`：结构签名新增 `learnColTracks`（把横屏主卡横向化纳入三端结构判定）
    - [x] 同步 `DECISIONS.md` D-256、`docs/spec/14` §2.6.1 三端骨架表三行；更新 `ux-interaction-audit-fixes.test.ts` 对 `.learn-rail` 的旧断言，新增 `exam-reading-speaking-unify.test.ts`
  - 验收：`npm run check` 7 步全过；练习答对自动下一题 / 答错停留 / 模拟考不自动；竖屏无本轮数字卡；横屏无常驻答题卡；`git diff --check` 无空白错误。浏览器门禁（check-layout3 / check-ui / check-pages）本轮未运行（本地 dev server 不稳定），不标通过。
  - 证据：`npm run check` **134 文件 / 790 项全过**（2026-12-23 实测：check:version v0.1.51 / check:layout 5963 paths OK / check:classes 43 Vue 447 类未定义 0 / check:inline 0 违规 / check:css 0 债、声明块 1147 / typecheck 0 / test 134 文件 790 项）；定向 `exam-reading-speaking-unify.test.ts` 5/5、`ux-interaction-audit-fixes.test.ts` 10/10、`card-reading-followup.test.ts` 7/7、`speaking-pages-wiring.test.ts` 9/9。复查清理：删除 `SpeakingSessionPage.vue` 已无引用的 `lastScore` computed（去掉临时 `void` hack），复跑 `npm run check` 仍 **134 / 790 全过**。浏览器门禁（`check-layout3` / `check-ui` / `check-pages`）本轮未跑通：本地 `vite dev` 被 `delivery/`（约 1.2GB / 2 万文件）watcher 拖死、夹具 `seed()` 反复超时，非本次改动引入；三端结构差异已按 CSS 规则静态核对（exam 靠 `learnColTracks` 2 栏、speaking 靠 `:has(.col-b--detail)`、reading 靠 `content--reader` 三栏，375/768/1024 两两不同）。`design/preview/2026-12-23-prompt-audit/` 为其他会话遗留截图，非本次产物，未越界处置（会让 `check:layout` 报该路径，需该会话按 D-255 自行归档）。未部署生产。

- [x] **T-198 拼写「看一眼」改为按住显示、松手隐藏（D-254）** — DONE 2026-12-23（用户反馈「应该是按住就显示字母，放开手就消失」）
  - 依据：D-254（取代 D-166 的限时显示形态）；`docs/spec/01` §3.5、`docs/spec/12` §4.10、`docs/spec/14` 拼写关。
  - 交付物：
    - [x] `SpellPage.vue`：`peek` / `unpeek` 改为按住显示；指针路径 `@pointerdown` 显示，`@pointerup` / `@pointerleave` / `@pointercancel` / `@blur` 隐藏；键盘路径 Space / Enter 的 `keydown`（`.prevent`）显示、`keyup` 隐藏
    - [x] 删除 `PEEK_MS` / `peekTimer` / `clearPeekTimer` 与 `onBeforeUnmount`；换词 `resetPerWord()` 直接复位 `peeked`
    - [x] 去掉 `:disabled="peeked"`（`.btn:disabled` 带 `pointer-events: none`，会吞掉 `pointerup` 导致拼写永不消失），按钮文案改「按住看拼写」
    - [x] `components.css` 新增 `.btn--hold`（`touch-action: manipulation` + `user-select` / `-webkit-touch-callout: none`）屏蔽移动端长按选词与复制气泡；`.btn--hold:active` 与 `.meta.is-peeked` 表达按住态
    - [x] 同步 `spelling-tile-wiring.test.ts`（新增 D-254 用例，不删既有断言）、`DECISIONS.md` D-254、`docs/spec/01` / `12` / `14`
  - 验收：按住期间显示完整拼写、松手/拖出/失焦立即隐藏；不计错次、不评 FSRS；移动端长按不触发系统选词；全量门禁通过。
  - 证据：`npm run typecheck` 通过；`npx vitest run src/ui/pages/spelling-tile-wiring.test.ts` **6/6**；`npm run check:classes` 43 文件 / 447 类名未定义 0；`npm run check:css` 通过（裸 px 0、未登记 `!important` 0、跨层覆盖 0、非标准断点 0）；全量 `npm run check` **133 文件 / 784 项全过**；`NODE_OPTIONS= npm run build` 通过（入口 `index-K4q0HKEe.js`）；**先经 preview 分支 `preview-0150`（`3d1f647c`）真实浏览器实测**：默认 `w······` → `pointerdown` 后 `website`（类 `meta center is-peeked`、色 `rgb(13, 59, 46)`）→ `pointerup` 后回 `w······`，`showsFullWordWhileHeld` 与 `hiddenAfterRelease` 均为 true，`.btn--hold` 计算样式 `touch-action: manipulation` / `user-select: none`；已部署生产 deployment `01bf1120`，`npm run check:prod` **12/12**、生产冒烟 **28/28**（0 console error，奖励页通过），深度点击 22/23（唯一失败「结果页→奖励」与 `release-0.1.49` 同名同因，`errors: 0`、`badResponses: []`，非本次回归），快照 `tests/results/release-0.1.50-20261223-1220/`。

- [x] **T-197 全站响应式密度分档与学习页额度入口收敛（D-252 / D-253）** — DONE 2026-12-23（用户反馈 + ui-ux-pro-max / M3 / Apple HIG 调研；已随 0.1.49 部署生产 `ec5affab`）
  - 依据：D-252；用户 2026-12-23 截图反馈「顶部两行字乱堆、下方高度太大」，并明确 +1/−1 不应在每个单词里显示、应归到背词设置；随后要求全站逐页盘点，移动端收紧行高、平板端放宽且左右上下都考虑到。
  - 交付物：
    - [x] 学习壳彻底移除 `−1/+1` 与额度弹层，改为单行只读 `.learn-status`；额度调整统一归背词设置；服务层 `adjustQuota` 保留不改
    - [x] 学习壳顶部状态条与底部操作区收紧，手机档解除 `.learn-body` / `.card--word` 撑满与垂直居中，保留 412 原型受检属性与 44/52/62px 触控下限
    - [x] 词卡手机档词图 104/80、内边距与 gap 收紧，中文多义项默认前 2 条 +「看全部 N 条」复用「更多义项」弹窗，修正「看例句」文案；平板 ≥768 词图 160/136、展示完整义项列表
    - [x] 全站 `<640` 窄手机 8px 节奏收紧 `.content` / `.card` / `.list__item` / `.lightbar` / 学习壳，≥768 平板放宽内边距与行距并继续用多列/侧栏铺满上下左右
    - [x] 追加 D-253：窄手机学习页底栏 `.learn-foot > .btn` 52→44px（仍达 `--tap-min`）、上下 padding 8/12→4/4px；平板与大字体档不变；412 基线按 D-122 决策 5 逐页登记豁免
    - [x] 同步 `DECISIONS.md` D-252 / D-253、`docs/spec/01` §2.1/§5.2、`docs/spec/12` §4.8、`docs/spec/14` §2.6.1/§3.6.3/§4.2、`docs/spec/15` §5.2；更新额度 UI 测试与词卡密度/底栏按钮回归测试
  - 验收：`npm run check` 7 步全过、0 横向溢出、0 console error；412 原型基线除 D-253 登记豁免外不动；真机音标倒置疑点单独记录待复核。
  - 证据：`npm run check` **133 文件 / 783 项全过**（2026-12-23 实测，含 static/typecheck/test；新增词卡密度与 D-253 底栏按钮回归 2 项）；`npx vitest run src/ui/pages/card-reading-followup.test.ts` 7/7；`NODE_OPTIONS= npm run build` 通过；`npm run check:pwa` 通过；`npm run check:prod` **12/12**；生产浏览器冒烟 **28/28**（0 console error，412/768/1024 零横向溢出）；深度点击冒烟 22/23，唯一失败「结果页→奖励」与历史记录相同（`hasReward=false` 条件分支，非本次回归）。已部署生产 deployment `ec5affab`（版本 0.1.49），快照 `tests/results/release-0.1.49-20261223-1155/`，回滚目标 `5de3ecaf`。音标 `əˈvəʊ` 截图疑见倒置但代码侧 `.stem__ph` 无翻转变换、`--font-ipa` 字体栈正常，证据不足不改代码；浏览器视觉门禁 `check-ui` 全量未取得完整通过报告，不标通过。

- [x] **T-196 统计页信息架构与可读性修正（D-251）** — DONE 2026-12-23（用户反馈 + ui-ux-pro-max 审计）
  - 依据：D-251；用户 2026-12-23 反馈与截图（「词汇表为什么放在统计页」、热力空白、48% 层级）。
  - 交付物：
    - [x] 热力卡不再被同排「需要关注」拉伸；12 个月网格 53 列自适应只读；每日详情由学习日历（`StatsDayDetail`）承担
    - [x] 移除统计页独立「词汇表」入口与宠物卡/宠物小屋 Sheet；词汇掌握卡改为「掌握率 / 已掌握 / 学习中 / 未学习」，旧 tint 居中只作用于 `.empty`
    - [x] 文案去术语（答错/答对、短期/熟练、日均、记忆稳定性）；趋势摘要；到期全部逾期不画空图；banner 按钮不折字
    - [x] 关注卡 2×2 紧凑（78px，修复旧 `.stats .card` 132px/24px 规则）；非单词模块页 768/1024 单列铺满（`.content--stats--module`）
  - 验收：真实页面 375/768/1024 × 背单词/真题/读课文/口语/空态/全部范围逐页核对；0 横向溢出、0 console error；全量门禁通过。
  - 证据：`npm run check` **133 文件 / 781 项全过**（2026-12-23 实测）；`node scripts/check-pages.mjs --page stats` **5 档 0 失败**（`tests/results/pages-2026-12-23.json`）；Playwright 真实页面逐页量测/截图（热力卡高 178px 原 597、关注卡高 78px，无词汇表入口/宠物卡/FSRS/Again/Good，空态 0 图表全部文案正确）；**已随 0.1.48 部署生产**（deployment `bfb374c3`，`check:prod` 12/12、冒烟 28/28，快照 `tests/results/release-0.1.48-20261223-0102/`）。

- [x] **T-194 KET 阅读题库扩充（官方样卷 + 课文自动完形 + 开源真题库搜索）** — DONE 2026-12-22（D-243 / D-247；D-245/D-246 已先后被统计会话占用，故改用 D-247）
  - 依据：用户 2026-12-22「增加真题库、多搜索开源项目，我们有 GitHub 的 API」；D-107（家庭自用）、D-243、D-247；调研 `delivery/research/2026-12-22-KET阅读题库与开源方案调研.md`。
  - 交付物：
    - [x] 开源真题库搜索（GitHub API token）：30+ 查询、37 仓库筛选；确认 `ehames/a2-mocktest`（MIT，A2 Key R&W 全 7 Part：schools Part1 100 题 / Part2–5 各 30 sets / 写作 35 prompts）为最优先候选；许可与分级见调研报告 §8。
    - [x] 官方样卷：A2 Key 2022 Sample Test 阅读 Part 2–5 共 24 题 → 新内容包 `a2key-2022-sample/2026.12.22.1`（D-243；Part 1 告示为纯图片，未导入）。
    - [x] 课文自动完形：127 篇 A2 课文 → 901 对象（Part 4 117 套 + Part 5 121 篇）→ 新内容包 `cloze-passages-a2/2026.12.22.1`（脚本 `content/scripts/build-cloze-from-passages.mjs`，D-247）。
    - [x] 兼容用例与登记：`src/services/content/quiz-new-packs.test.ts`（4 项）；`quiz-source.test.ts` / `pack-files.test.ts` / `store-source.test.ts` 同步；`QUIZ_PACK_SOURCES` 已登记两个新包。
  - 验收：`check-quiz-pack` 46/36 项 0 warnings；`npx vitest run` 定向（quiz-new-packs / quiz-source / store-source / pack-files）全过；`npm run check` **129 文件 / 763 项全过**（2026-12-22 实测，含 typecheck/static；统计会话在途期间曾失败，其完成后再跑已绿）；`NODE_OPTIONS= npm run build`：vite build、prepare-pool-gz、prune-audio-core 各阶段均实测成功过（`converted:11`，之后 prune 保留 w 323 / e2 4210 / 其他 543）；其后整次 build 遇另一会话的 Vite build 进程锁 / 并发 prune 竞争，未在无并发时再整跑一遍（如实记录）；**未发布生产 Pages**。
  - 证据：`content/reports/quiz-pack-check-a2key-sample-2026.12.22.1.json`（46 checks）、`content/reports/quiz-pack-check-cloze-passages-2026.12.22.1.json`（36 checks）、`content/reports/quiz-pack-build-cloze-passages-2026.12.22.1.json`、`content/source/data/questions-a2key-sample.json`、`content/source/data/questions-cloze-passages.json`、`delivery/research/2026-12-22-KET阅读题库与开源方案调研.md` §8；`DECISIONS.md` D-243 / D-247。

- [x] **T-195 阅读与互通增强：生词状态机高亮 + 课文词汇难度 + Anki CSV 导出（D-248 / D-249 / D-250）** — DONE 2026-12-22
  - 依据：用户 2026-12-22 批准计划「借鉴开源阅读功能（增强读课文 / 真题）」；调研 `delivery/research/2026-12-22-KET阅读题库与开源方案调研.md` §2 / §6。
  - 交付物：
    - [x] T-195a 生词状态机 + 阅读高亮（D-248）：`src/core/reading-word-status.ts`、`src/services/reading/word-status.ts`（`meta` 单条记录 `readingWordStatus`，不进 backup/sync 白名单）；`ReadingWordCard.vue` 三档按钮（学习中 / 已知 / 忽略）；`ReadingReaderPage.vue` token `is-learning` / `is-ignored` 高亮；`components.css` 两条样式；`word-status.test.ts` 4 项 + wiring 断言。
    - [x] T-195b 课文词汇难度（D-249）：`src/core/reading-difficulty.ts`、`src/services/reading/difficulty.ts`；阅读器侧栏「词汇难度」卡片（估计难度 / 词池覆盖 / 生词密度 / 高频未掌握可点查词）；core 4 项 + service 2 项 + wiring 断言。
    - [x] T-195c Anki CSV 导出（D-250）：`src/services/anki-csv.ts`（`#separator:Comma` / `#columns` 头 + RFC 4180 转义）；`MePage.vue`「导出当前词库 CSV」「导出错词 CSV」；`anki-csv.test.ts` 4 项 + wiring 断言。
  - 验收：`npm run check` **133 文件 / 780 项全过**（含 typecheck/static）；`npm run check:css` 通过；定向测试全过；**未发布生产 Pages**。
  - 证据：`npm run check` 实测（2026-12-22）；`src/core/reading-word-status.ts`、`src/services/reading/word-status.ts`、`src/core/reading-difficulty.ts`、`src/services/reading/difficulty.ts`、`src/services/anki-csv.ts` 及其测试；DECISIONS.md D-248 / D-249 / D-250。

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

- [x] **T-188 门禁调用口径对齐与浏览器门禁分级/提速（D-231 / D-232）** — DONE 2026-12-18（用户拍板按推荐全部实施）
  - 依据：D-231 / D-232；用户 2026-12-18 要求；`docs/spec/11` §3.6；调研 `delivery/research/2026-12-18-门禁提速与轻量方案调研.md`。
  - 交付物：
    - [x] 文档层（2026-12-18）：`DECISIONS.md` D-231；`docs/spec/11` §3.1 / §3.6（门禁分级）；`docs/spec/14` §8.5（四道门禁归属与 `check:pages` 口径）；`ENGINEERING.md` §3/§4/§5（check 7 步、测试数 124/725、`check:browser` 归属）；`TASKS.md` §1 状态口径。
    - [x] 阶段 1 内循环提速（2026-12-18，用户确认）：`package.json` 新增 `test:affected`（`vitest run --sinceLastRun`）；`AGENTS.md` §六 两句；`ENGINEERING.md` §3 补命令。实测首次 32s → 无改动 4s → 改 1 文件 9s（7 文件 / 38 项）。
    - [x] 阶段 2/3（2026-12-18，D-232）：`tsconfig.json` 增 `incremental: true`；`scripts/lib/page-audit.mjs` 增 `readFilterArg` / `filterTargets`；`check-pages` / `check-font-lg` 支持 `--page`、`--device`，`check-ui` 的 `--page` 支持逗号，`check-layout3` / `check-portrait-density` 支持 `--page`（未知/空选集退出 1）；`package.json` 增 `check:static` 并将 `check` 改为 `concurrently@10.1.0` 三路并行；同步 spec 11 §3.6 / ENGINEERING §3。不改阈值/判定/基线/豁免。
  - 验收：文档口径一致；`npm run check` 全过；定向参数与失败路径实测通过。
  - 证据（2026-12-18 实测）：并行 `npm run check` **49s** rc=0（三路 static/typecheck/test 均 exit 0；124 文件 / 725 项；layout 5160 paths OK；原串行 1m46s）；`typecheck` 增量首轮 32s → 二轮 11s（tsbuildinfo 已忽略）；`concurrently` 失败路径 rc=1 且终止其余；dev server 下五门定向冒烟全 rc=0：`check-pages --page home --device 412`（1 组合失败 0）、`check-font-lg --page home --device 412`、`check-ui --page home`（不变量通过）、`check-layout3 --page home`（三端结构不同）、`check-portrait-density --page home`；`check-pages --page nope` rc=1（未知页面拒绝）；冒烟产物已清理；完整 `check:browser` 全量本轮未跑。

- [x] **T-189 背单词体验修复：识别关音效/去图/中英随机、已完成 Part 重学、平板 Part 布局（D-233 / D-234）** — DONE 2026-12-21（用户反馈 6 项 bug 审核后按批准计划实施）
  - 依据：用户反馈；D-233（识别关体验：音效/去图/中英随机）、D-234（已完成 Part 重学）；`docs/spec/12` §4.7 / §4.5。
  - 交付物：
    - [x] 识别关：答对播放 WebAudio 合成「叮」提示音（`src/ui/composables/feedbackSound.ts`，点击同步栈解锁、无音频静默降级）；移除词图 `<img>` 并放大题干（`.card--stem--quiz`，字号用 `--fs-*` / `--lh-*` token）；新词按稳定 `seedKey` + FNV-1a 雪崩哈希在 `en2zh`/`zh2en` 随机（`core/recognition.ts`）。
    - [x] 已完成 Part「重学这个 Part」按钮走 drill 全量 eids（零 FSRS、不结算）；卡片改外层容器避免 button 嵌套；侧栏「接下来学」在 done 时同走重学（`PartsPage.vue` / `patterns.css`）。
    - [x] 平板 Part 布局：`content--parts` 在 ≥768 改整宽单列，Part 网格用整页宽度多列铺满、侧栏信息底部通栏（5 类选择器压过 1024 横屏三栏规则）。
    - [x] 测试：`recognition.test.ts`（+1 随机稳定/混合）、`recognition-variant-wiring.test.ts`（+3 去图/随机/音效）、`parts-restart.test.ts`（新增 4）。
  - 验收：`npm run check` **125 文件 / 733 项全过**（rc=0）；dev 下 `check-pages --page parts` 五档失败 0、`check-ui --page parts` 15 项 OK + 页面级不变量通过；768/1024 真实词包截图确认 Part 网格铺满、通栏均衡。
  - 证据（2026-12-21 实测）：上述命令终端输出；截图 `tests/results/screenshots/pages-2026-12-21/{768,1024}/parts.png`。

- [x] **T-190 平板/手机学习页排版优化（D-235）** — DONE 2026-12-21（用户反馈，参考设计规范）
  - 依据：用户 UI/UX 反馈；D-235；`docs/spec/14`。
  - 交付物：
    - [x] `LearnShell.vue`：删除右侧写死的「按步完成 / 操作提示」说明栏；左侧三张大统计卡改为顶部一行紧凑状态栏，今日新词增减降为 ghost 小按钮；`slot` 包入 `.learn-body`。
    - [x] `patterns.css`：`.learn-body` 用 `justify-content: safe center`（内容少居中、溢出退贴顶）；学习列平板单列；词卡两栏仅横屏。
    - [x] `CardPage.vue`：无配图不再渲染空占位框（有图 `<img v-if="media?.image">` 保留）。
    - [x] `changelog.ts` 0.1.38；D-235 决策；spec14 同步。
  - 验收：`npm run check` 125/733 全过；1440×900 与 390×844 三关实机截图核对；`check:prod` 12/12；生产浏览器冒烟 28/28（0 console error）。
  - 证据（2026-12-21）：dev 截图；发布 `tests/results/release-0.1.38-20261221/`；部署 `c4f47b51`。

- [x] **T-191 词卡无图隐藏图片框 + 背单词首页去重（D-236）** — DONE 2026-12-21（用户反馈）
  - 依据：用户反馈；D-236。
  - 交付物：
    - [x] `CardPage.vue`：词卡关无配图直接隐藏图片区（不显示占位框/兜底图），有图 `<img v-if="media?.image">` 正常显示。
    - [x] `WordsPage.vue`：删除侧栏重复的「本关设置」卡，把「更多背词设置」入口并入「本次关卡」卡；顶部 hero 设置图标保留。
  - 验收：`npm run check` 125/733；768 实机截图核对（available 无图隐藏、project 有图显示、首页无重复卡）；`check:prod` 12/12；生产浏览器冒烟 28/28。
  - 证据：截图；发布 `tests/results/release-0.1.39-20261221/`；部署 `0910c4bd`。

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
