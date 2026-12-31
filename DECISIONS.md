# 小S英语 V3 · 决策记录（活跃）

> **地位**：唯一决策入口；只追加，不改写已生效决策。D-225 起旧条目原文整体归档到 `docs/archive/`，本文件保留全量索引（§1）+ 最近窗口正文（D-190 起，§2）。
>
> **冲突**：按 `ENGINEERING.md` §2 冲突优先级（D-080 单一真源）；归档只读，仅用于追溯。
>
> **日期**：2026-12-31　**总数**：D-001～D-364（活跃正文 D-190～D-364；D-001～D-189 索引见 §1）。

---

## 1. 决策索引

### 1.1 D-001～D-058（全文：`docs/archive/决策记录.md`）

| ID | 结论 | 状态 |
|---|---|---|
| D-001 | 第一阶段产品范围 = 背词闭环 | 已冻结 |
| D-002 | 未来模块保持独立边界，不预建插件系统 | 已冻结 |
| D-003 | 家庭自用定位，不做商业化平台 | 已冻结 |
| D-004 | 界面只暴露「词库」一个概念 | 已冻结 |
| D-005 | 多设备同步是 V3 首发目标，不是无限期延后 | 已冻结 |
| D-006 | 本地优先：本地是日常学习的直接数据来源 | 已冻结 |
| D-007 | 存储诚实：persist + estimate + 导出，不承诺永不丢失 | 已冻结·细节待验证 |
| D-008 | 同步模型：家庭学习空间 + 加密快照 + 条件写 + 离线补传 | 已冻结·**加密部分由 D-074 废止** |
| D-009 | 同一张卡并发复习：reviews 并集 + 确定性重放，双记录保留 | 已冻结·细节待验证 |
| D-010 | 设备身份：deviceId / familyId / deviceLabel | 已冻结 |
| D-011 | 备份与同步是两种能力，不得混称 | 已冻结 |
| D-012 | 按包独立进度；同包同词默认一卡；task 显式分卡 | 已冻结 |
| D-013 | FSRS 行为冻结：算法、参数、映射不擅自改 | 已冻结 |
| D-014 | cards 是调度真源，reviews 是历史与合并依据 | 已冻结 |
| D-015 | card + review 同事务；必要关联 event 同事务；页面不直写 | 已冻结·细节待验证 |
| D-016 | 每局每词首答单评分点；重选/跳过重练不评分 | 已冻结（practice 口径由 D-072 修订） |
| D-017 | 新词、复习、自由练习使用同一首答评分规则；browse 零写入 | 已冻结（practice 口径由 D-072 修订） |
| D-018 | 会话四类边界：new / review / practice / browse | 已冻结（practice 由 D-072 改为 drill） |
| D-019 | 48 小时续练：只存剩余词，过期或失配作废 | 已冻结 |
| D-020 | 复习软上限 + 溢出入口 + 积压可见；背词不引入 Part 上限 | 已冻结 |
| D-021 | 错词本口径：拼写关错 5 入、连对 2 出、跳过强制入 | 已冻结（MVP-1 继续有效；扩展见 D-071） |
| D-022 | 结算与奖励：星级 80/60、能量 +12/+6/−8、连签；只计 new+review | 已冻结·细节待验证 |
| D-023 | 宠物最小化：只保留能量/星级/连续天数 | 已冻结（L8 解锁见 D-075） |
| D-024 | 第一阶段统计最小口径；无 ability；不估算时长 | 已冻结 |
| D-025 | eid 是基础词条的稳定身份；slug 降为别名 | 已冻结 |
| D-026 | senseId 在词条内稳定；不参与卡身份 | 已冻结 |
| D-027 | 词库包只引用 eid，不重复保存基础词条本体 | 已冻结 |
| D-028 | 词池不可变版本 + SHA 校验；整池下发 | 已冻结 |
| D-029 | 本地只维护一份当前有效词池 + 历史快照（取代「多版本并存」建议） | 已冻结·细节待验证（S2.1 注：第 2 条“覆盖所有已装包”已被 D-049 修订；更新回滚见 D-073） |
| D-030 | 历史释义快照：存在事实记录内，不保存整套旧池 | 已冻结 |
| D-031 | 迁移身份优先：不批量合并相似词条；legacy 卡允许无 reviews | 已冻结 |
| D-032 | 内容生产：AI 只产候选，脚本分配 ID，结构与质量双门禁 | 已冻结 |
| D-033 | 第一阶段不建 ability 能力数据系统 | 已冻结 |
| D-034 | reviews 记 FSRS 作答，events 记其他重要行为；module 必填 | 已冻结 |
| D-035 | 事件命名空间继承历史：words/pet 现用，quiz/passage/speaking/writing 预留 | 已冻结 |
| D-036 | 不建事件总线；append-only 表 + 只读消费者 | 已冻结 |
| D-037 | opId 统一幂等：一次操作一个 opId | 已冻结 |
| D-038 | 拼写 phase1：字母块 + 系统键盘；26 键/红绿校对延后 | 已冻结 |
| D-039 | 朗读评分：讯飞客户端直连；密钥留设备；降级不假造 | 已冻结 |
| D-040 | 隐私口径：评测音频送讯飞/Workers AI，我们的云不存原始录音 | 已冻结 |
| D-041 | 技术栈冻结：Vue 3 + Vite + Tailwind 4 + Nuxt UI 4 + IndexedDB + Cloudflare | 已冻结 |
| D-042 | 四份文档是唯一基线；改需求先改决策记录 | 已冻结 |
| D-043 | 测试先行与验收门禁 | 已冻结 |
| D-044 | ket 只读：不 import、不抄运行时代码、资产走转换 | 已冻结 |
| D-045 | V1 继续运行；V3 独立库 xiaos3；验收后切换，不长期双写 | 已冻结 |
| D-046 | 媒体策略：词音默认预取；例句音按需；不做引用计数 | 已冻结 |
| D-047 | 识别关方向 phase1：英→中 + 听音选义变体；其余方向延后 | 已冻结（S2.1 注：zh2en 已由 D-055 增补进 phase1） |
| D-048 | 官方考试结构标签与内容来源：未来真题约束，phase1 不实现 | 已冻结（未来约束） |
| D-049 | 单池选择：以新包自身 eid 覆盖为门槛，旧包缺 eid 不阻塞 | 已冻结（修订 D-029 第 2 条部分措辞） |
| D-050 | 内容服务与学习数据所有权：内容操作不写 cards/reviews/events | 已冻结（修订契约 §3.2 的 archived 语义与 F02「归档」措辞） |
| D-051 | 宠物结算边界：words 不 import pet，由上层编排调用 pet 服务 | 已冻结（补充 D-022/D-023） |
| D-052 | 续练、日额度、拼写会话与 deviceId 口径澄清 | 已冻结（澄清 D-010/D-019/D-021/D-038） |
| D-053 | 恢复合并固定规则：设置导入方；宠物事件优先、无事件取较新快照 | 已冻结（修订契约 §5.2 的「或提示选择/或较新」） |
| D-054 | V1→V3 内容转换身份稳定：eid/sid 注册表 | 已冻结（S3 前置） |
| D-055 | phase1 识别方向：en2zh + zh2en；系统 26 键拼写 | 已冻结（增补 D-047；澄清 D-038） |
| D-056 | S3/S4/S5 阶段门禁与真实接口要求 | 已冻结（流程） |
| D-057 | Cloudflare V3 独立命名空间 | 已冻结（资源已创建；Worker 未部署） |
| D-058 | V1 无 senses 词条的最小回退义项 | 已冻结（S3 内容管线必须显式报告） |

> 详细正文、理由、影响范围、验证方式见 `docs/archive/决策记录.md` 对应条目。


---

### 1.2 D-059～D-189（全文：`docs/archive/决策记录-D-059-D-189.md`）

> 按编号排序；原文中 D-189 排在 D-188 之前（归档保留原顺序）。D-104 编号未使用（见 D-105 编号说明）。

| ID | 结论 |
|---|---|
| D-059 | MVP-1 范围：phase1 全量保留，朗读与两种拼写必做 |
| D-060 | 双设备同包已确认：保留 D-009 精确合并，S5 前设时间盒 |
| D-061 | eid 继续随机 + 注册表；补齐可复现输入与备份 |
| D-062 | 仓库私有；真实夹具保留但限定用途 |
| D-063 | 文档压缩：现在执行，活跃文档收敛为 5 份 |
| D-064 | 时间盒 B：2026-12-13 纵切，2026-12-20 全量 MVP-1 |
| D-065 | 审计修正采纳清单（不改变产品方向） |
| D-066 | S3 生产测试与门禁：测产品，不测双实现 |
| D-067 | S3 开工前契约收口（第五轮审计） |
| D-068 | V1/V2 基础素材归档：源数据入库，超大音频本地保留 |
| D-069 | `src/core` 允许纯第三方依赖（FSRS） |
| D-070 | V3 总蓝图采纳与阶段命名 L0–L10 |
| D-071 | 背词练习与纠错拍板 |
| D-072 | drill 会话与 FSRS 评分边界 |
| D-073 | 内容包优先、Part 结构与更新回滚 |
| D-074 | 同步改为普通云存储（不做端到端加密） |
| D-075 | 文档、架构、身份与范围收口 |
| D-076 | 文档治理与目录契约：现行契约 + 自动检查 + 归档救援 |
| D-077 | S3-3 核心契约实现口径 |
| D-078 | 底座服务完成与 Stitch UI 设计输入 |
| D-079 | AI 编程基准与上下文审计治理 |
| D-080 | 规则单一真源、门禁如实与治理冻结 |
| D-081 | UI 视觉方向开放，Stitch 自主提案 |
| D-082 | 根 TASKS.md 为唯一执行任务清单（D-080 例外） |
| D-083 | PWA 采用 vite-plugin-pwa + Workbox，壳与业务缓存分层 |
| D-084 | 设计工具本地输出目录 vibe_images/ 本地忽略 |
| D-085 | 视觉方向冻结为「苍翠墨玉 + 图文并茂」 |
| D-086 | UI 令牌单源与组件规范，页面零硬编码 |
| D-087 | 首页四模块入口采用「锁定橱窗」呈现 |
| D-088 | 首页头部不承载模块专属信息 |
| D-089 | 首页补词库商店与词汇表入口；背词模块首页补设置入口 |
| D-090 | 首页定位为统一模块入口，去掉今日任务卡 |
| D-091 | AI 工作区 .workbuddy/ 本地忽略 |
| D-092 | 执行状态对齐：文档状态层以实测为准，不新增范围 |
| D-093 | 删除早期冒烟页 `StartPage.vue` |
| D-094 | 首启只装基础词池，不自动装任何默认包 |
| D-095 | Part 词表支持 eids 列表（一词可属多个 Part） |
| D-096 | 删除学习说明页；背词首页可选关卡；词卡补全词图与释义 |
| D-097 | UI 打磨第一批：状态块、返回连续性、意图驱动与危险操作 Sheet |
| D-098 | 开源方案优先研究机制 |
| D-099 | 备份导入增加记录级校验（不引入 schema 库） |
| D-100 | 词库商店阶段/分类/简介数据契约（catalog schema v2） |
| D-101 | 词库商店按 V2 五大类分组（catalog schema v3） |
| D-102 | 内容包下载复用已装词池与串行队列 |
| D-103 | 下一阶段（L5–L8）路线、优先级与开源复用结论 |
| D-105 | 统计页仪表盘与四模块预留（提前交付） |
| D-106 | 更新提示、首页快捷卡与本地列表体验 |
| D-107 | 内容使用边界：家庭自用，不以版权顾虑阻塞开发 |
| D-108 | PWA 更新机制修正：新 SW 立即接管，页面自己刷新 |
| D-109 | 内容包“安装 ≠ 使用”：当前词库只在用户确认时切换 |
| D-110 | 子页面导航与底栏密度 |
| D-111 | 词汇表/词卡详情结构与字段分层 |
| D-112 | 内容安装与备份导入的分批写入 |
| D-113 | 学习体验回归 V2：词库弹窗、拼写自动判定、朗读停顿评分、词卡孩子说 |
| D-114 | 拼写字母块的完整性：重音归一化与词组改键盘 |
| D-115 | 拼写退格改为点输入槽字母 |
| D-116 | Service Worker 注册与检查更新修复 |
| D-117 | UI 对齐 v3：原型渲染基线 + 样式层收编 |
| D-118 | 词组拼写首次进入即切键盘 |
| D-119 | 首页 hero 恢复整图背景（对齐原型 v3） |
| D-120 | 学习页导航口径写进规范（取代 D-117 决策 4 的解释性条款） |
| D-121 | 新增 `design/` 顶层目录（UI 对齐 v3 的视觉基线与差异清单） |
| D-122 | UI 对齐 v3 收口：hero 整图全面落地、结构对齐与门禁豁免 |
| D-123 | 图标尺寸令牌化（消除裸 px 图标字号） |
| D-124 | 应用身份一致性：图标、主题色与 PWA 外壳形态 |
| D-125 | 视觉层级基线：一屏一主角、主数值优先、焦点收敛 |
| D-126 | 可点组件触控基线：chip 拆两类、44px 硬下限 |
| D-127 | 设计验收门禁扩展（不新增检查器，扩展现有） |
| D-128 | 图标字重口径：彩色图标块内一律实心（fill） |
| D-129 | Part 列表返回背单词首页；包参数变化必须重新加载 |
| D-130 | 布局契约：上浮页不参与垂直居中，且溢出必须安全 |
| D-131 | 视觉基线升级：原型是下限而非上限，允许突破性优化 |
| D-132 | 打开背单词时自动升级当前包的旧版本 |
| D-133 | 识别关音频主责、词卡例句音、首页直接选 Part |
| D-134 | 发音按钮单例化与识别关右上入口 |
| D-135 | 版本号与发布冒烟规范 |
| D-136 | 识别关不显示任何词义相关图片 |
| D-137 | 例句可信度、开始学习与选 Part 语义、识别关去“继续” |
| D-138 | 识别卡显示当前词真实图片（取代 D-136） |
| D-139 | 首词发音增加音频解锁与被拦截后补播 |
| D-140 | 跳过按钮只在拼写关保留轻量入口 |
| D-141 | 短句拼写默认键盘但允许本词内切回字母块 |
| D-142 | 组件路线回归 Nuxt UI，解除 D-117 单轨限制 |
| D-143 | 例句内容回填与新版内容发布 |
| D-144 | 剩余 238 条无源例句人工撰写 |
| D-145 | Nuxt UI 组件化的守护链边界（补充 D-142） |
| D-146 | 统计/我的页结构对齐与数值对齐（补充 D-145） |
| D-147 | check-ui 取数时机修复（等待数据就绪，不放宽阈值） |
| D-148 | 背单词页信息架构重构（T-147，解除 D-088 的暂缓） |
| D-149 | 删除 patterns.css 的向下覆盖标题（T-148 首项，恢复首页主卡锚点） |
| D-150 | 移动端排版密度档：字号降一档 + 行高回到 spec 档 |
| D-151 | 导航栏视觉升级：磨砂玻璃 + 薄荷胶囊激活态 |
| D-152 | 卡面统一质感：所有卡片带内高光（全站） |
| D-153 | 统计页重叠修复 + 色彩层次（图标块渐变 / 列表行光晕） |
| D-154 | 列表行圆角：修「四方框」 |
| D-155 | 拼写关推进时 packId 缺失导致路由抛错 |
| D-156 | 词库商店重设计：单行紧凑 + 去掉手动更新 |
| D-157 | 词汇详情页重做：从文字堆砌到四段层次 |
| D-158 | 词库商店去掉手动更新入口（推翻 D-132 决策 3 的「商店手动更新保留」） |
| D-159 | 内容一律贴顶 + 「我的」补导航 + 识别关图片修正（推翻 D-125 的「短内容页居中」） |
| D-160 | 弹窗（Sheet）统一规范：面板高度上限 + 可见标题 + 多义项展示 |
| D-161 | 图标块内 SVG 尺寸缺失修复（T-148 两项维度审计收尾） |
| D-162 | 拼写关三项修复：模式持久化 + 词组分段 + 作答区贴底 |
| D-163 | 内联样式门禁：页面只许写 CSS 自定义属性 |
| D-164 | PWA 更新加速：立即检查 + controllerchange 自动接管 + 全量词库静默更新 |
| D-165 | 拼写关按参考布局重构：显式模式入口 + 虚线槽 + 词段分组 + 胶囊发音 |
| D-166 | 「看一眼」改为限时显示 + dev 环境不注册 Service Worker |
| D-167 | 三端独立设计铁律细化：页面级结构签名（排除全站外壳） |
| D-168 | 平板竖屏视觉密度：隐藏辅助栏不得占位，主卡吸收纵向空间 |
| D-169 | 竖屏密度度量的两次修订：禁止拉伸填白，改按栏轨扫描（修订 D-168 决策 2 与验收口径） |
| D-170 | MVP-1 收口：错词本阈值 3 次、备份提醒与复习变体接线 |
| D-171 | 学习目标可选项口径对齐实现 |
| D-172 | 任务编号唯一化：2026-12-11 四项与两处历史重号 |
| D-173 | Service Worker 首次接管不得自动刷新页面 |
| D-174 | 下一阶段施工顺序变更为「真题 → 阅读 → 口语 → 同步与备份 → 统计/宠物」 |
| D-175 | 三模块内容包契约与身份口径：包记录共用、内容分 store、沿用 q:/r:/sp: 且不建 FSRS 卡 |
| D-176 | 三模块内容口径：题库以 questions.json 为真源、本轮只做阅读题、课文标题人工维护、弯引号规范化 |
| D-177 | 三模块 hero 各自出图：按 hero 渲染尺寸出图，不生成大图再缩小 |
| D-178 | 题目配图登记独立尺寸档 `--ill-question`（200px） |
| D-179 | 底部导航由五项改为六项（口语进导航） |
| D-180 | 完形填空用行内输入，不设独立输入框 |
| D-181 | 横屏三列顶对齐与「按钮内短文本必须居中」：生产 CSS 修正 |
| D-182 | 三模块 D-098 调研结论：只复用 3 个 MIT 库，其余自研；六项导航与 M3/HIG 的 5 项上限冲突已记录 |
| D-183 | 真题服务层定稿（T-151）：题目按版本物化、计时字段、计分单位与统计口径 |
| D-184 | 真题页面侧定稿（T-152）：可用题库来源、模拟考抽题、配图离线口径与导航占位 |
| D-185 | 去除三模块 hero 图上的「AI生成」标识（用户明确授权） |
| D-186 | 真题页面登记门禁与 768 竖屏信息可达（T-153） |
| D-187 | 阅读内容管线口径：逐句音频路径、keyWords 形状、包头字段与人工确认入口（T-154） |
| D-188 | MVP-1 审计修复与契约澄清（2026-12-15，用户授权按审计推荐修复） |
| D-189 | 阅读服务层口径：课文表、查词归一化、完成幂等与统计适配（T-155） |

---

## 2. 活跃决策正文（D-190～D-364）

#### D-190　课文完成的结算口径：首次读完 2 星 +6，重读不结算
- **状态**：已生效（2026-12-15，用户授权拍板；取代 D-189 第 6 条）
- **背景**：`docs/spec/04` §4/§10.5 要求读完一篇按 `09-统计与奖励.md` 的统一数值结算星星/能量、不按阅读时长估算；但 spec 09 §3.3 的星级表按正确率分档且写「结算只计 new+review」，`core/reward.canSettle` 也只认 new/review。阅读没有正确率（读完即完成，跟读可选且不影响完成），星级档位无法从正确率推导，D-189 第 6 条把它留作待拍板。
- **决策**：
  1. **首次读完一篇 = 2 星 +6 能量**：星级取统一数值表的中档（与背词 60–79% 正确率同档）；能量 +6、能量 0–100、连签按本地自然日（当天首次有效结算 +1、同日不重复、断一天归 1），与背词一致。
  2. **重读已完成的篇不结算**（spec 04 §4「已完成不重复计」）：只有 `readingProgress.completedAt` 首次写入时结算；这也堵住反复读简单课文刷能量。
  3. **跟读评分不影响星级**：跟读可选（§4），评分只进 `events(passage/read-aloud)` 与统计。
  4. **不按阅读时长估算**（§10.5）：结算输入只有 `completed = 1`，不带时长。
  5. **宠物关闭时**与背词一致：结算仍返回星级/能量供完成反馈展示，不写 pet。
  6. **实现**：`core/reward` 增加 `passage` 结算种类与 `rewardForPassage()`（固定 2 星）；`services/pet/settle` 的 `settleSession` 接受 `kind: 'passage'`、`accuracy` 可缺省（事件里记 `null`）。页面在 `completeReading` 首次成功（`alreadyCompleted === false`）后调用；结算 opId 用完成事件 opId 加 `_settle` 后缀——同 opId 幂等，且不能与完成事件共用 opId（`settleSession` 遇到非 pet 事件会报 `opId conflict`）。
- **理由**：阅读没有正确率，固定中档既不惩罚也不奖励过度；与背词同档，能量经济不被刷。
- **影响**：`src/core/reward.ts`、`src/services/pet/settle.ts`、`docs/spec/09` §3.1/§3.3；T-155、T-156。
- **关联**：D-022、D-189 第 6 条；`docs/spec/04` §4/§10.5、`docs/spec/09` §3；T-155、T-156。

#### D-191　阅读页面层口径：路由与解锁、译文开关、点词与高亮、无结果、句子级跟读与课文包来源（T-156）
- **状态**：已生效（2026-12-15，T-156 实施时定稿；用户已授权自主拍板）
- **背景**：D-187 / D-189 / D-190 定到内容管线、服务层与结算口径，页面层还有六件事没有口径：① 路由与导航（读课文 tab 何时解锁、完成反馈是否单列路由）；② 译文开关的状态与持久化；③ 点词查词的切词与重点词高亮规则（包里的 `keyWords` 只带词头 `w`）；④ 查词无结果时「收藏」能不能点；⑤ 跟读的句子级评测（`platform/ise.ts` 只有 `read_word`，T-155 留待 T-156 核实）；⑥ 模块首页在没装课文包时怎么装。D-098 要求先调研同类 App 与开源实现再定。
- **决策**：
  1. **路由与导航**：`/reading`（模块首页，显示底栏）与 `/reading/passage/:packId/:passageId`（阅读器，沉浸页不显示底栏）；**完成反馈是阅读器页内的视图切换，不新增路由**——结算结果不需要跨页传递，刷新后按进度与宠物状态如实展示。读课文 tab / 横屏 rail / 首页入口随 T-156 解锁；口语保持锁定（`locked`）。进度键需要 `packId`，所以阅读器路由带 `packId`。
  2. **译文开关**：默认关（`docs/spec/04` §3.1「默认关闭或按设置」取默认关闭），只在本次阅读内生效、**不持久化**——不为一个小开关改 `settings` 契约。
  3. **点词与重点词高亮**（纯函数 `core/reading.tokenizeSentence`）：按 `[A-Za-z0-9']+` 取词，与内容管线 `matchKey` 同口径（忽略大小写、弯引号折成 ASCII、连字符视为空格、去首尾撇号）；对**已确认**重点词按词头 `w` 贪心最长匹配（D-187 第 2 条「前端按词头高亮」），所有格 `xxx's` 同时尝试 `xxx`；同一匹配键对应多个 eid（歧义词头）不高亮；未确认候选不高亮、不进重点词列表（§10.4）。命中短语整段作为一个可点片段。**不引入分词依赖**：`Intl.Segmenter`（原生）与 [unicode-segmenter](https://www.npmjs.com/package/unicode-segmenter)（MIT，2026-07 发布）本轮已核实可用，但高亮必须与内容管线的候选生成同口径，否则「重点词列表」与正文高亮会不一致；英文 ASCII 文本下两者行为一致，取管线口径即可。
  4. **查词无结果**：显示「暂无释义」+「自建词库还没开放」提示，**收藏按钮禁用**——词池里没有的词没有 eid，无法按目标词库身份收藏（`setFavorite` 要求 eid 被目标词库覆盖），不假造成功。查到的词按目标词库身份收藏 / 加入背词，失败可见、可重试。
  5. **句子级跟读评测**：`platform/ise.ts` 新增 `evaluateSentence`（题型 `read_sentence`，试卷首行 `[content]`），依据讯飞官方《[语音评测试题格式及结果说明](https://www.xfyun.cn/doc/voiceservice/ise/ise_protocol.html)》· 英文句子评测；官方限制（每句 ≤100 词、≤1024 字节、单词 ≤31 字节）超限直接返回 `invalid-text`，不送评。无密钥 / 离线 / 48195 / 拒权一律「未评分」，只记一次尝试（`recordReadAloud scored=false`），不阻断完成。已发布课文包实测 1739 句：最长 50 词 / 314 字节 / 最长单词 22 字节，全部在限内。**真实讯飞句子评测未跑**（本轮无密钥环境），链路按官方文档实现，请求形状有单测覆盖。
  6. **课文包来源**：`services/content/reading-source.ts` 登记 `ket-passages-2026@2026.12.15.1`（与真题 `quiz-source.ts` 同构）；模块首页空态给安装 / 更新入口，安装仍走 `installReadingPackFromUrl`（manifest → sha256 → 契约 → 入库）。
  7. **服务层补充**：`services/reading/progress.listReadingProgress(db, packId)`（只读，按 `packId` 索引取全部进度、按更新时间倒序），供模块首页的「继续上次」与列表状态使用；页面不直读 IDB。
  8. **组件登记**：`.passage` / `.sent` / `.sent__zh` / `.kw` / `.reader-bar` 由原型提案层迁入 `components.css`；新增 `.sent__w`（可点词：行内按钮，继承正文排版）并登记进 `docs/spec/14` §3.14。播放条的平板 / 横屏宽度跟随内容列（`patterns.css`）。
  9. **完成触发**：正文末尾的「读完了，完成这一篇」按钮（点「完成」）；不做滚动到结尾自动完成，避免短课文一打开就结算。
- **理由**：页面层口径尽量沿用已定决策与原型，不新增依赖、不改既有契约；点词高亮与内容管线同口径是「重点词列表」与正文一致的前提；跟读可选且失败不阻断，与 §3.2 / §4 一致。
- **影响**：`src/core/reading.ts`、`src/services/reading/progress.ts`、`src/services/content/reading-source.ts`、`src/platform/ise.ts`、`src/ui/pages/{ReadingHomePage,ReadingReaderPage}.vue`、`src/ui/components/{ReadingWordCard,AppTabbar}.vue`、`src/ui/App.vue`、`src/ui/pages/HomePage.vue`、`src/shell/router.ts`、`src/ui/{components,patterns}.css`、`src/ui/pages/{reading-pages-wiring,stats-page}.test.ts`、`docs/spec/14` §3.14；T-156、T-157。
- **关联**：D-098、D-175、D-176、D-177、D-179、D-187、D-189、D-190；`docs/spec/04` §3/§4/§7/§10、`docs/spec/14` §3.14；T-154、T-155、T-156、T-157。

#### D-192　阅读门禁登记口径：登记哪些页、阅读夹具、baseline 与阅读器的密度门禁例外（T-157）
- **状态**：已生效（2026-12-15，T-157 实施时定稿；用户已授权自主拍板）
- **背景**：T-157 要把阅读页登记进 `page-audit` / `check-ui` / `check-layout3` / `check-portrait-density` 的页面清单、baseline 与豁免（做法照搬 T-153）。三件事没有口径：① 登记哪些页（完成反馈是页内视图，没有独立路由）；② 门禁跑的时候阅读页处于什么数据态；③ 阅读器在 768 竖屏要不要受 D-168 的 160px 空白阈值约束。
- **决策**：
  1. **登记三页**：模块首页 `reading`（`/reading`）、有逐句音频的阅读器 `reading-passage`、音频缺失的阅读器 `reading-noaudio`。完成反馈不单列——它是阅读器页内的视图切换（D-191 第 1 条），没有路由可直达，与真题的答题卡 / 提交确认 Sheet 同口径；改由一次性验收脚本量测并截图留证。
  2. **阅读夹具**：`scripts/lib/fixture-seed.mjs` 新增 `seedReading`——装 `ket-passages-2026@2026.12.15.1` + 三篇固定进度（`cefr-a2-1-s2` 读到第 3 句、`cefr-a2-1-s1` 刚打开停在第 1 句、`cefr-a2-1-s3` 今天已读完）。开始 / 完成用固定 opId（重复注入命中已有事件），句位每次写回同一值，幂等。`check:pages` / `check:font-lg` 只在访问 `fixture: 'reading'` 的页面前注入，其余页「不注入夹具」的口径不变。
  3. **baseline**：`snapshot-prototype.mjs` 的第二来源（三模块原型）增加阅读三屏（`reading-home` / `reader[plain]` / `reader[noaudio]`），重生成 `design/baseline-412.json`——只新增 3 屏，既有 22 屏取值逐项不变。
  4. **豁免**：阅读 hero 的 4 项（`backgroundImage` / `backgroundSize` / `backgroundPosition` / `minHeight`）按 D-177 登记「整图铺底 vs 原型渐变」的有意差异，不放宽任何阈值；其余 23 项全部一致。
  5. **阅读器不纳入 `check:portrait-density`**（D-168 的例外）：实测 768 竖屏、6 句课文时 `col-a` 空洞 468px、`col-b` 162px 且页面不滚动，按阈值判失败。D-168 给的修法是「用真实信息填充」，而竖屏阅读器没有可补的真实信息（查词走 Sheet、`.col-b--detail` 按设计隐藏、重点词在已发布包里 0 条确认），塞内容等于编造信息；空洞来自「课文就这么短」，正文之下留白是阅读页的正常形态。模块首页照常纳入（实测 maxBand 222px，页面可滚动，按 D-168 修订二只要求超半屏的辅助栏 sticky）。阅读器的三端结构由 `check:layout3` 约束，溢出 / 触控 / 字号 / 主按钮由 `check:pages` 与 `check:font-lg` 约束。
  6. **本轮发现但不改的两处**（不在 T-157 范围，记录待处理）：① 离线播放未缓存的句子时，页面提示是「这一句的音频放不出来，可以先读文本。」而不是 `audioHintOf('offline')` 的「还没缓存」——`getPassageSentenceAudio` 的 `offline` 分支仍带 `url`，页面按可播放处理，最终走 `<audio>` 的 `onerror`；② 查词卡收藏失败时页面直接展示服务层 `message`（「没能收藏：eid not covered by pack: …」），与 `docs/spec/15` §0「不要直接展示 message」的约定不符。
- **理由**：门禁登记只做「让真实页面被量到」，不为了让门禁变绿去改页面或放宽阈值；阅读器的 768 留白是内容长度决定的形态问题，不是 D-168 要治的「空荡荡」，因此以例外登记并把三端结构与渲染下限交给既有门禁。
- **影响**：`scripts/lib/{page-audit,fixture-seed}.mjs`、`scripts/{check-pages,check-font-lg,check-ui,check-layout3,check-portrait-density,snapshot-prototype}.mjs`、`design/{baseline-412.json,ui-exemptions.json}`、`docs/spec/14` §2.6.1、`docs/spec/15` §10/§11.6/§12.1/§14；T-157。
- **关联**：D-167、D-168、D-177、D-186、D-191；`docs/spec/04`、`docs/spec/14` §2.6.1、`docs/spec/15`；T-153、T-156、T-157。

#### D-193　图标本地化：`icon.clientBundle.scan` 把 `i-ph-*` 打进应用，运行时不再请求 Iconify API（T-165）
- **状态**：已生效（2026-12-15，T-165 清理技术债时定稿；用户已授权自主拍板）
- **背景**：T-165 复跑 `check-ui` 时出现 44 条 `net::ERR_CONNECTION_CLOSED` console error，定位到 `@nuxt/ui` 的 `UIcon` 在**运行时**向 `api.iconify.design` / `api2.iconify.design` 请求图标数据（`ph.json?icons=…`）。`@nuxt/ui` 默认只打包它自己的图标；应用用到的 `i-ph-*` 全部走运行时 API。后果有三：① 离线（这是离线优先 PWA）图标全空；② 墙内 / API 抖动时图标时有时无；③ 门禁的「0 console error」会被外网抖动搞成假失败。
- **决策**：
  1. 用 `@nuxt/ui` 官方提供的 `icon.clientBundle.scan`（与 `@nuxt/icon` 的 client bundle 同源）在**构建期**把源码里用到的图标打进应用，运行时不再发任何图标请求；图标数据来自已安装的 `@iconify-json/ph`（devDependency），**不新增依赖**。
  2. 扫描 glob 显式写成 `src/**/*.{vue,ts}`——默认 glob（`**/*.{vue,jsx,tsx,md,mdc,mdx,yml,yaml}`）不含 `.ts`，而本项目的图标名有一半写在 `.ts` 里。
  3. 未解析到的图标名：生产构建直接报错（hard fail），开发期 warn——新增图标忘记装集合时不会悄悄退回运行时请求。
  4. 不自己写 SVG 组件、不做运行时兜底：官方 client bundle 就是这条路的成熟实现。
- **理由**：离线优先应用不该依赖第三方图标 API；官方能力零依赖成本，且把「图标是否齐全」变成构建期可验证的事。
- **影响**：`vite.config.ts`（`ui({ icon: { clientBundle } })`）；生产预缓存 63 → 74 项 / 1652.33 → 1746.22 KiB；实测 0 个图标请求、0 console error、图标正常渲染；T-165。
- **关联**：D-192；`docs/spec/14` §7（Nuxt UI 主题映射）；T-165。

#### D-194　真题包 / 课文包的卸载口径：删什么、留什么（T-165）
- **状态**：已生效（2026-12-15，T-165 清理「没有卸载入口」时定稿；用户已授权自主拍板）
- **背景**：T-152 / T-153 记录「真题包与课文包没有词包的卸载 / 更新暂存 / 回滚入口（`update.ts` 是词包专用），模块首页只提供安装 / 更新」。用户要求把未覆盖项清掉。词包卸载（`uninstallPack`）的口径是「只删包文件，学习记录保留」，模块包要按各自的数据结构定「删什么、留什么」。
- **决策**：
  1. **真题包**（`uninstallQuizPack`）：删 `packs` + 该包**全部版本**的 `quizQuestions` + 该包的 `quizSessions` / `quizResults`。会话与成绩必须一起删——它们按 `packId@version` 回读题目，题目没了就打不开，留着只会变成点进去报错的死条目。`events(quiz/submit)` 不动，错题本按事件聚合、卸载后仍在。
  2. **课文包**（`uninstallReadingPack`）：删 `packs` + `readingPassages`；**保留** `readingProgress` 与事件——进度按 `packId:passageId` 记，重装同版本后「读到第 N 句 / 已读完」原样回来（与词包卸载保留学习记录同口径）。
  3. 卸载后模块首页回到空态（可重新安装）；入口在模块首页 hero 顶栏的垃圾桶图标，危险操作走 Sheet 并写明影响与可恢复方式（spec 14 §3.9）。
  4. **不做**更新暂存 / 回滚：模块包版本不可变，新版本直接覆盖安装，没有「旧版保留可回滚」的中间态可做。
- **理由**：卸载的价值是腾空间与重来；把「打不开的死条目」留着不算保留数据。课文进度是学习记录，按词包口径保留。
- **影响**：`src/services/content/{quiz,reading}.ts`（新增卸载函数）、`src/services/content/{quiz,reading}.test.ts`（各 +2 项）、`src/ui/pages/{ExamHomePage,ReadingHomePage}.vue`（卸载入口 + Sheet）、`docs/spec/15` §6.5/§14.1/§11.6；T-165。
- **关联**：D-175、D-189、D-191；`docs/spec/02` §7、`docs/spec/04` §7、`docs/spec/15`；T-151、T-152、T-155、T-165。

#### D-195　重点词确认规则（数据驱动）+ 课文源数据体检口径（T-165）
- **状态**：已生效（2026-12-15，T-165 清理「重点词 19,790 条全部 pending」时定稿；用户已授权自主拍板）
- **背景**：已发布课文包的重点词候选 19,790 条**全部 pending**，真实数据上 `.kw` 高亮与「重点词」列表永远是空的（T-154 / T-156 / T-157 均记录）。候选按「词池命中且出现在本句」原样生成，功能词占绝大多数（the 826 句 / and 588 / to 577 / a 449 / in 415 …），T-154 记录「是否加功能词过滤或限定词表需拍板」。调研：停用词表有 [stopwords-iso](https://www.jsdelivr.com/package/npm/stopwords-iso)（MIT）与 [NLTK stopwords](https://www.nltk.org/book/ch02.html)，关键词抽取的通行做法是「候选 → 停用词过滤 → 阈值筛选」；但本项目词池**自带 ECDICT 词频 `frq` 与来源词包 `src`**，直接用数据比再引一张停用词表更准、也更可解释。
- **决策**：
  1. **确认规则**（`content/scripts/draft-passage-keywords.mjs` 生成 `content/source/data/passages-keywords.json`）：① eid 必须在 KET 官方词库 `ket-1500` 里（「加入背词」才真的加得进去）；② 词池 `frq` ≥ 500（排掉最高频功能词；实测候选 71% 落在这个区间）；③ 每句 ≤3 个、每篇 ≤8 个，句内按 `frq` 降序（越不常见越优先）再按词长降序，结果确定可复现。**不手写停用词表**。
  2. **人工抽检后发新版本**：规则产出 1,256 句 / 2,230 个重点词，抽检 12 处（ill / nurse / hospital / cinema / unusual / cheque …）后发布 `ket-passages-2026@2026.12.15.2`（348 篇 / 1739 句，sha `340c6f18…`，`check-reading-pack` 22 项 0 告警）；`READING_PACK_SOURCES` 与门禁夹具同步升版，旧版本目录保留不动（内容版本不可变）。
  3. **上游切段问题只体检、不改数据**：新增 `content/scripts/lint-passages.mjs`（只报告）——实测疑似串篇 1 篇（`cefr-a2-1-s2` 篇中开始另一篇课文）、「No Title」句首 5 处、句级碎片 63 处（时间 / 缩写被按句号切开，如「2 p.m.」→「m.」）。**不改**：逐句音频按句号对齐，改文本或合并句子都要重配音频；音频目录按 `passageId` 跨版本共享，拆分会把已发布版本的音频改坏。修它们需要「重新切段 + 重配逐句音频」，属内容管线下一轮的事，报告已落盘备查。
- **理由**：重点词的价值是「可加入背词、值得记」，词库覆盖 + 词频阈值两条数据就能把功能词和超纲词一起排掉；不引停用词表少一份要维护的清单。上游切段问题不动是因为改它必然破坏已发布版本的音频，与「内容版本不可变」冲突。
- **影响**：`content/scripts/{draft-passage-keywords,lint-passages}.mjs`（新增）、`content/source/data/passages-keywords.json`（1,256 句）、`content/reports/{reading-keywords-draft,passages-lint,reading-pack-build-2026.12.15.2,reading-audio-alignment-2026.12.15.2}.json`、`public/content/packs/ket-passages-2026/2026.12.15.2/`、`src/services/content/reading-source.ts`、`src/services/content/reading-source.test.ts`、`scripts/lib/fixture-seed.mjs`、`docs/spec/04` §10.4；T-154、T-157、T-165。
- **关联**：D-187、D-191、D-192；`docs/spec/04` §10.4；T-154、T-157、T-165。

#### D-196　口语包内容管线口径：音频映射核验、场景图随包、口语包契约前移（T-158）
- **状态**：已生效（2026-12-15，T-158 实施时定稿；用户已授权自主拍板）
- **背景**：D-176 第 7 条把口语音频字段留作「先核实再补」；`docs/spec/03` §10.1/§10.2 已定稿场景分组与字段，但没有音频映射、没有图片落点。T-158 要出构建 / 校验脚本并发布包，而已发布包会被 `pack-files.test.ts` 全量扫描——`core/pack.ts` 当时不认识 `speaking` 模块，直接发布会把 `npm run check` 弄红。
- **决策**：
  1. **音频映射用数据核验后写入**：`prompt → s/<id>.mp3`、`sample → s/<id>-a.mp3`、`Part 2 追问 → s/<id>-f<n>.mp3`。依据：文件数与题目结构一一对应（108 / 108 / 12），且「文本长度 vs 音频字节数」正相关（prompt 0.93、followup 0.97；sample 0.40——样本含拼读字母等慢速内容，逐条核对样本音频均不小于题干音频）。轮次新增 `sampleAudio` 字段（示范回答），缺失为空串。
  2. **`reply-*.mp3`（7 个）不入包**：源数据里没有对应文本，语义未核实；报告里列出，留给内容侧确认。
  3. **图片随包发布**：Part 2 的 12 张场景图复制进包内 `img/<name>.jpg`（源 `assets/legacy/img/speaking/`），与真题包 `media/` 同口径；音频仍在包外（`/content/audio/s/`）。
  4. **口语包契约前移**：`core/pack.ts` 新增 `SpeakingPack` / `SpeakingPackManifest` / `hasSpeakingModule` / `assertSpeakingPack*`，并接入 `assertPack` / `assertPackMatchesManifest` 分派；`pack-files.test.ts` 增加口语分支（核对场景图齐全）。这是 T-159 交付物第 1 条的前移——不前移就无法在 T-158 发布包并保持 `npm run check` 全绿，**不做 skip**。
  5. **分组按 §10.1 原样执行**：`topic` 命名不一致（家人朋友与宠物 / 家人朋友 / 家庭 …）本轮**不合并**，只按原样分组。
- **理由**：音频映射没有文档可查，只能靠结构 + 数据核验；不核实就写字段等于把猜测写进内容包。契约前移是让「已发布包必须可被门禁校验」这条铁律成立。
- **影响**：`content/scripts/{build-speaking-pack,check-speaking-pack}.mjs`、`content/reports/{speaking-pack-build-2026.12.15.1,speaking-pack-check,speaking-audio-verification}.json`、`public/content/packs/ket-speaking-2026/2026.12.15.1/`（51 场景 / 120 轮次 / 12 图）、`public/content/audio/s/`（228 个音频）、`src/core/pack.ts`、`src/core/pack-speaking.test.ts`、`src/services/content/pack-files.test.ts`、`docs/spec/03` §10.2；T-158、T-159。
- **关联**：D-175、D-176 第 7 条；`docs/spec/03` §10；T-158、T-159。

#### D-197　首页「词库」区重设计：工具箱宫格 + 真实数字 + 状态感知（用户 2026-12-15 需求，T-166）
- **状态**：已生效（2026-12-15，用户明确要求「重新设计」，并授权自主拍板）
- **背景**：用户反馈首页「词库」块「总觉得很奇怪，不够协调」。原实现是 `.card.list.list--compact` 里三行 `.list__item`（着色图标块 + 名称 + 说明 + 右箭头）：① 读起来是设置菜单，与上方深色主行动卡不是一套视觉语言；② 与右列下方的「Part 进度」同构，两个行列表上下堆叠；③ 首启未选词库时仍摆着「词汇表 / 错题本」两个没有数据的死入口（违背 D-087）；④ 词汇表的说明文案是 `metaLine`（「82 词 · 2 个 Part」），与主卡副标题逐字重复（D-148 的「不重复数字」精神）。调研：同类背单词 App（单词鸭、百词斩、墨墨背单词）的首页功能入口都是**图标宫格**，列表形态留给「我的 / 设置」。
- **决策**：
  1. **宫格工具箱**：`.card.vocab-card` → `.tools`（`repeat(3, minmax(0, 1fr))`）→ 三个 `.tool`（图标块 + 名称 + 数字）。不再使用行列表。
  2. **真实数字**：词汇表 = 「已学 N 词」（`packDetail.overall.seen`，已加载的当前包详情）；错题本 = 「N 个错词 / 没有错词 / 查看错词」（`listWrongBook(db).length`，读失败降级为「查看错词」，不报错）。删除与主卡重复的 `metaLine`。
  3. **状态感知**：未选词库时只渲染「词库商店」，并改成整行行动条（`.tools--single` + `.tool--row` + 右箭头）+ 一行提示「选好词库后，这里会出现词汇表和错题本。」；不摆死入口（D-087）。
  4. **窄列适配**：≥768 起首页分栏，词库卡落在窄列（col-b ≈276px，每格内容宽实测 65.5–71.6px）。四字名称在 `--fs-body` 下实测 64px、贴格边，大字体档（19px）必折行；故 `.tool` 横向内边距降到 `--space-1`、名称在 `@container app (min-width: 768px)` 降到 `--fs-meta`（靠字重与颜色区分主次）、加 `text-wrap: balance` 兜底大数字或更大系统字号。断点只用标准值（`check-css` §4 白名单），不自造容器宽度断点。
  5. **表头只留标题**：原表头右侧的包名与主卡副标题重复，去掉。
- **理由**：工具入口要一眼可扫，宫格比行列表更省空间、层级更轻；数字让入口带上状态，取代「换一个词库学」这类没有信息量的文案；首启态少摆两个点进去是空页的入口。窄列适配是实测逼出来的（768/1024 首版截图里「词库商店」被挤成「词库商 / 店」）。
- **影响**：`src/ui/pages/HomePage.vue`、`src/ui/components.css`（新增 `.vocab-card` / `.tools` / `.tools--single` / `.tool` / `.tool--row` / `.tool__text` / `.tool__name` / `.tool__meta`）、`src/ui/pages/home-library-visual.test.ts`（旧契约「用原型三行列表」改写为新契约，不是放宽：仍锁三个导航目标与真实数字）、`docs/spec/14` §3.15；T-166。
- **关联**：D-087、D-148、D-168、D-098；`docs/spec/14` §3.15；T-166。

#### D-198　口语服务层契约：会话 / 轮次 / 录音生命周期 / 评分汇总（T-159）
- **状态**：已生效（2026-12-15，T-159 实施时定稿；用户已授权自主拍板）
- **背景**：T-158 发布了口语包并把 core 契约前移（D-196 第 4 条）。`docs/spec/03` §10.3 定了 store 与键、§10.4 定了降级与完成判定，但没定：① 录音生命周期放在哪一层（页面直调 ISE 已有先例：阅读跟读）；② 评测失败时轮次算不算完成；③ 未完成会话怎么续；④ 场景版本更新后旧会话怎么办（§10.3 的键是 `sceneId`，只留最新版本）；⑤ 卸载删什么留什么；⑥ 统计怎么接。调研：录音 → 16k PCM → 讯飞 ISE 的链路**已存在**（`platform/recorder.ts` 源自 V1 线上实现，`platform/ise.ts` 的 `evaluateSentence` 由 T-155 落地），会话 + 事件幂等的范式也有真题与阅读两个成熟实现——本任务按「A 直接复用」处理，不引新依赖、不造新轮子。
- **决策**：
  1. **分层**：`core/speaking.ts`（纯函数：会话 / 答案契约 / 评分汇总 / 降级原因映射 / 弱词提取）；`services/content/speaking.ts` + `speaking-source.ts`（安装 / 卸载 / 场景读取，与课文同构）；`services/speaking/session.ts`（会话 + events）；`services/speaking/record.ts`（录音 → 自动送评 → 写轮次或降级；平台函数可注入以便单测）；`services/speaking/playback.ts`（PCM → WAV → Blob URL，`release()` 即删除）。页面不直写 IDB、不直碰录音与 ISE。
  2. **回答模型**：三种回答——`speech`（评到分才写答案）、`text`（文字替代，不评分但算完成）、`skip`（不评分，`reason` 记主动跳过或降级原因）。**评测失败不写轮次**：只写 `degrade` 事件并返回 `unscored`，页面给「重试 / 文字替代 / 跳过」——不假造分数、不阻断任务（§7 / §10.4）。
  3. **完成判定**：预设轮次全部有答案即完成（不要求满分、不要求全部评分）。`score` = 已评分轮次平均分（0..100 四舍五入），一轮都没评到分则为 `null`（明示未评分）；`unscored[]` 列出未评分轮次；结果逐轮物化 `prompt / sample / tip`，卸载后仍可查看。**不写 cards / reviews**（AC-S05）。
  4. **续练**：同场景已有 `active` 会话且场景版本未变时，`start` 直接续用（§7「可重开 / 续练」）；同 `opId` 幂等。
  5. **场景版本**：按 §10.3 的键（`sceneId`，只留最新版本），会话记 `packVersion`；完成时版本不一致即报错（`speaking scene version mismatch` → 「这个场景刚更新过，重新开始就能继续练」），不做多版本共存。
  6. **卸载口径**（与 D-194 同源）：删 `packs` + `speakingScenes` + `speakingSessions`（进行中的会话没了场景就打不开）；**保留** `speakingResults` 与事件——成绩是评分汇总（分数、时间、场景 / 轮次），属学习记录。
  7. **事件**：`module='speaking'`，类型 `start / turn / skip / degrade / complete`，`opId` 幂等；降级原因统一用 `SpeakingDegradeReason` 词表（录音侧 4 种、评测侧 4 种、TTS 1 种）。
  8. **统计适配**：`services/stats.ts` 注册 `speaking` 适配器（完成对话数、平均评分、降级次数），事实只来自 `events(speaking/*)`；统计页怎么展示归 T-105。
  9. **库版本 3 → 4**：新增 `speakingScenes` / `speakingSessions` / `speakingResults`（`speakingSessions` 建 `sceneId` / `packId` / `status` 索引），升级测试同步。
  10. **错误文案**：`speaking *` 前缀映射进 `errorText.ts` 与 `docs/spec/15` §10。
- **理由**：录音与评测是平台能力，页面只该编排「说什么 / 给什么选项」；把生命周期收进服务层后，AC-S02～S04 可以用注入的假录音 / 假评测做单测，而不是靠真机手测。评测失败不写轮次是 spec §7「不假造分数」的直接落地。
- **影响**：`src/core/speaking.ts`（+测试）、`src/services/content/{speaking,speaking-source}.ts`（+测试）、`src/services/speaking/{session,record,playback}.ts`（+测试）、`src/platform/{idb,recorder}.ts`、`src/services/stats.ts`、`src/ui/composables/errorText.ts`、`docs/spec/15` §10；T-159、T-160、T-105。
- **关联**：D-175、D-176、D-194、D-196；`docs/spec/03` §10.3/§10.4、`docs/spec/15` §10；T-158～T-160、T-105。

#### D-199　口语页面口径：两段式录音入口、轮次页布局、录音内存交接与导航解锁（T-160）
- **状态**：已生效（2026-12-15，T-160 实施时定稿；用户已授权自主拍板）
- **背景**：T-159 交付的服务层里 `recordSpokenTurn` 是「开始录音 → 立刻停止 → 送评」一步到位，页面拿不到「录音中」状态（`docs/spec/03` §3 第 3 条要求点录音申请权限、停止后自动提交）；结果页是独立路由（成绩要能从模块首页回看），而原始录音不能落库（§5）；六项导航里口语仍是锁定占位（D-179 第 2 条）。首版页面还暴露两个实测问题：375×667 上麦克风按钮被底栏挡住一半；离开结果页时录音没删掉。
- **决策**：
  1. **两段式录音入口**：`services/speaking/record.ts` 新增 `beginSpokenTurn(db, input)` → `{ status: 'recording', recording: { stop(), cancel(), elapsedMs() } }` 或 `{ status: 'unscored', reason }`；`stop()` 才停止录音 → 自动送评 → 写轮次或降级（重复调用返回同一结果），`cancel()` 离开页面时丢弃且不写事件。`recordSpokenTurn` 保留为「begin + 立刻 stop」的薄封装，既有调用与测试不变。页面仍不直碰录音器与 ISE（D-198 第 1 条）。
  2. **轮次页布局**：学习壳 + 气泡列表 `.bubbles`（页内滚动，换轮滚到最新一条）+ 贴底回应区 `.respond`（固定在拇指区）。实测首版把参考表达卡放在气泡与回应区之间，375×667 麦克风被底栏挡住一半——主操作不在视野里，故改为「列表自己滚、回应区不滚」。
  3. **参考表达**：横屏常驻右侧辅助栏（`.col-b--detail`，原型口径）；竖屏 / 手机在当前气泡里点「看参考表达」弹 Sheet（与真题答题卡的 Sheet 同口径），不在列内再堆一张卡。
  4. **录音内存交接**：新增 `src/ui/composables/speakingRecordings.ts`（模块级内存，不落库）：会话页 `rememberSpeakingRecording(sessionId, turnId, pcm)`，结果页 `createSpeakingPlayback` 回听，离开结果页 `release()` + `releaseSpeakingRecordings`。**卸载钩子里不能读 `route.params`**——路由已切走，参数变空串会删不掉录音（首版实测漏删）；页面用加载时记下的 `shownId`。
  5. **场景图**：Part 2 场景图（800×600，4:3）用 `.scene-img` 按原比例整幅展示，不沿用 `.ill--scene`（104px + cover 会压成窄条，spec 14 §2.9）。
  6. **导航解锁（D-179 第 2 条）**：底部导航与横屏 rail 的口语去掉 `locked`；`/speaking` 与场景说明显示底栏，对话轮次与统一反馈是沉浸页隐藏。首页「更多模块」里口语改为可点入口；六项全部上线后不再保留锁定占位代码（`locked` 分支已删）。
  7. **不做结算**：口语完成不写宠物结算（`core/reward.ts` 的 `canSettle` 只有 new / review / passage），结果页不显示奖励卡；口语是否结算归后续决策（与 T-105 一并）。
  8. **TTS 降级**：对方台词 / 示范音频取不到时显示文本并允许跳过，同一轮只写一次 `events(speaking/degrade, reason='tts-unavailable')`。
  9. **门禁夹具**：`scripts/lib/fixture-seed.mjs` 新增 `seedSpeaking`（口语包 + 一个进行中会话 + 一份已完成成绩，固定 opId 幂等）；页面登记进 `check:pages` / `check:ui` 等清单归 T-161。
- **理由**：录音与评测是平台能力，页面只编排「说什么 / 给什么选项」；把生命周期拆成两段后页面才有「录音中」可显示，又不必直碰录音器。列表自滚 + 回应区固定是聊天类界面的通用做法（微信 / Duolingo 的输入区都固定在底部），比整页滚动更符合拇指区。参考表达走 Sheet 是沿用真题答题卡的既有口径，不新增组件。
- **影响**：`src/services/speaking/{record,audio}.ts`（+测试）、`src/ui/composables/speakingRecordings.ts`（+测试）、`src/ui/pages/Speaking{Home,Scene,Session,Result}Page.vue`、`src/ui/components/SpeakingRefCard.vue`、`src/ui/components.css`（`.bubbles` / `.bubble*` / `.respond` / `.scene-img`）、`src/shell/router.ts`、`src/ui/components/AppTabbar.vue`、`src/ui/App.vue`、`src/ui/pages/HomePage.vue`、`src/ui/pages/{speaking,reading,stats}-*test.ts`、`scripts/lib/fixture-seed.mjs`、`docs/spec/14` §3.14、`docs/spec/15` §15.3；T-159、T-160、T-161、T-105。
- **关联**：D-175、D-179、D-186、D-194、D-198；`docs/spec/03` §3/§5/§7/§10.4、`docs/spec/14` §3.14、`docs/spec/15` §15.3；T-159～T-161、T-105。

#### D-200　口语门禁登记：四页进五道浏览器门禁、基线与豁免、竖屏密度两处处置（T-161）
- **状态**：已生效（2026-12-15，T-161 实施时定稿；用户已授权自主拍板）
- **背景**：T-160 交付了口语四页，但没有登记进任何浏览器门禁（`check:pages` / `check:font-lg` / `check:ui` / `check:layout3` / `check:portrait-density`），回归只能靠人工截图。T-153 / T-157 已给出模块门禁的登记范式（页面清单 + 原型基线 + 豁免登记）。
- **决策**：
  1. **页面清单**：口语四页（模块首页 / 场景说明 / 对话轮次 / 统一反馈）登记进 `scripts/lib/page-audit.mjs` 的 `PAGES`（`fixture: 'speaking'`）、`check-ui` / `check-layout3` / `check-portrait-density` 各自的清单；`check:pages` / `check:font-lg` 访问口语页前单独调 `seedSpeaking(page)`，其余三道门禁通过 `seed()` 统一注入（口语包 + 进行中会话 + 已完成成绩）。
  2. **基线**：`scripts/snapshot-prototype.mjs` 的 `MODULE_PAIRS` 增加口语四屏（`speaking-home` / `speaking-brief` / `speaking-turn[idle]` / `speaking-result`），重新生成 `design/baseline-412.json`；实测其余 26 屏与探针定义零变化。口语模块首页 hero 的 4 项差异（整图铺底 / cover / right center / 196px）按 exam、reading 的同口径登记豁免（D-177）。
  3. **竖屏密度两处处置**：① 场景说明页右列（录音说明 / 可用词）是辅助栏，主列滚动时它必须跟随——`.content--brief > .col-b` 在 768–1023 竖屏 `position: sticky`（同词汇表筛选栏口径）；② 结果页 `column-hole` 登记豁免：内容量由轮次数决定（Part 2 两轮时整页不足一屏），右列短于左列属正常形态，且没有可补的真实信息（奖励卡不结算、原始录音离开即删、评分口径与逐轮明细已在右列）。
  4. **留证**：`AC-S01`～`AC-S07` 的页面侧证据沿用 T-160 的真实浏览器状态截图与单测（`tests/results/speaking-2026-12-15/`），门禁证据写进本任务。
- **理由**：门禁登记是「不靠人盯」的回归手段；基线必须取自原型而不是生产自己（自己跟自己比只能防回归）。竖屏密度两条规则分别对应「辅助栏要跟随滚动」与「短页不许硬塞内容」，前者改页面、后者登记豁免，都不靠放宽阈值。
- **影响**：`scripts/lib/{page-audit,fixture-seed}.mjs`、`scripts/{check-pages,check-font-lg,check-ui,check-layout3,check-portrait-density,snapshot-prototype}.mjs`、`design/baseline-412.json`、`design/ui-exemptions.json`（+4）、`design/portrait-density-exemptions.json`（+1）、`src/ui/patterns.css`（`.content--brief`）、`src/ui/pages/SpeakingScenePage.vue`；T-160、T-161。
- **关联**：D-168、D-177、D-192、D-199；`docs/spec/10` §3、`docs/spec/14` §2.6.1/§8.2；T-153、T-157、T-160、T-161。

#### D-201　同步层协议与白名单定稿：记录模型、游标队列、冲突报告、三模块进白名单（T-104a）
- **状态**：已生效（2026-12-15，T-104a 实施时定稿；用户已授权自主拍板）
- **背景**：D-103 给出「C 级自研薄同步层、不引入 Dexie/RxDB/PouchDB/TinyBase/Yjs」的初步结论；T-104 要求开工前补协议细节与双设备测试方案；真题/阅读/口语三模块数据结构已定稿（T-150～T-161），同步与备份白名单需定稿。D-098 五项调研见 `delivery/research/2026-12-15-同步层调研.md`（候选 8 项、对比、推荐级别 C、复用边界、自研理由；TinyBase 许可证与 RxDB 当前版本标「未核实」）。
- **决策**：
  1. **复用级别 C，不引入依赖**：参考 RxDB 复制协议的 `pull/push + checkpoint` 形状自研薄层；沿用现有 `opId` / `reviews` / `events` 与 D-009 重放；服务端（T-104b）直接用 R2 条件写（`If-None-Match: *` / `If-Match`，Workers API `onlyIf`）。
  2. **记录模型**：同步单元是记录 `(kind, id, data)`；`kind ∈ review / event / card / pet / setting / wordDay / partProgress / readingProgress / quizSession / quizResult / speakingSession / speakingResult / pack`。服务端只按 `(kind, id, canonical(data))` 去重追加并分配 `seq`，**不合并、不算 FSRS、不判分**；同 `(kind, id)` 不同内容都保留，由客户端按 spec 08 §4.2/§4.5 合并。
  3. **游标与本地队列**：reviews / events 按 `(ts, opId)` 全序游标增量扫描（复用已有 `ts` 索引）；cards 按 `(updatedAt, key)` 游标（DB v5 给 `cards` 补 `updatedAt` 索引，所有写卡路径均已写 `updatedAt`）；其余小集合（settings / pet / wordDay / partProgress / 三模块记录 / pack 清单）按「上次确认的 canonical 指纹」跳过未变化记录。脏记录以**引用**形式进 `sync` 店待同步队列（`q:<kind>:<id>`，发送时读当前值），失败按指数退避重试，不阻塞学习；增量扫描结果与店计数不一致时回退整店扫描（防时钟回拨漏记录）。
  4. **合并口径**：reviews / events 按 opId 并集，同 opId 不同内容按 canonical JSON 字典序保留一条 + 冲突报告，被丢弃的一方不参与重放/结算；cards 有 reviews 时 FSRS 字段一律由 `(ts, opId)` 排序重放（`fsrsVersion` / `baseRef` 不一致则拒绝自动重放、保留双方 + 报告），业务字段按 spec 08 §4.5；pet 有结算事件则重放，否则取较新快照；wordDay 取大；partProgress 按 partId 合并（`doneAt` 取较早、`lastAt` 取较新）；settings 不自动合并、只报告；已装包只报告、不自动安装。
  5. **白名单（同步与备份一致）**：在 cards / reviews / events / pet / settings / wordDay / partProgress 之外，新增 `readingProgress`、`quizResults`、`speakingResults` 与**终态会话**（`quizSessions.status='submitted'`、`speakingSessions.status='completed'`；真题成绩报告需要会话与成绩同时存在）。草稿/进行中会话、`drillSession`、`device`、`secrets`、`backups`、池 / entries / 包体、录音与媒体**不同步不备份**。备份格式升 `version 2`（新分区可选，`version 1` 仍可导入）。
  6. **单写者与诚实文案**：多标签页用 `sync` 店租约锁保证只有一个写者发起同步；产品文案只说「普通云端存储、访问受控」，不宣称 E2E（D-074）。
  7. **双设备测试方案**：T-104a 用 fake IDB + 内存 transport 离线覆盖「同卡并发复习 / 乱序到达 / 重复上传 / 中断恢复」四类；T-104c 在两台真实设备绑定同一家庭空间后交替学习同一词包与不同词包，比对两端 reviews / events 并集、cards 重放结果与冲突报告。
- **理由**：合并协议已冻结并有参考模型，换库等于重写契约；六个候选都不提供「FSRS 重放 + 业务字段分治」语义，引入后仍要自写合并层；记录量与交替使用模型远小于这些库的适用规模。
- **影响**：`src/core/sync-merge.ts`（新增）、`src/platform/idb.ts`（DB v5：`sync` 店 + `cards.updatedAt` 索引）、`src/services/sync/*`（新增）、`src/services/backup.ts`（version 2 + 新分区）、`docs/spec/07` §2.1/§8、`docs/spec/08`；T-104a/b/c、T-023。
- **关联**：D-009、D-010、D-011、D-053、D-060、D-074、D-098、D-099、D-103、D-174。

#### D-202　Part 进度口径与「为什么不是 100%」：已首答新词数 ÷ Part 词数，没到 100% 必须说清原因
- **状态**：已生效（2026-12-15，用户 2026-12-15 提问「练习完新单词为啥还是 87%，是要熟悉之后才 100%？」）
- **背景**：用户学完一轮新词后 Part 仍显示 87%。排查结论：进度分母是 Part 全部词，分子是「已首答过（`card.seen > 0`）」的词；新词队列受**每日新词额度**限制（`buildNewSessionPlan` 按 `remainingNewQuota` 截断），额度用完会话就结束，Part 剩下的词还没首答，所以停在 87%——与「熟悉 / 复习过」无关。词池实测 0 个 deprecated、全部 83 个包 0 个缺 eid，排除「词学不了」这一类原因。
- **决策**：
  1. **口径写死并对外说明**：Part 进度 = 这个 Part 里**已经首答过的新词数 ÷ 全部词数**；答对答错都算，复习不重复计；与「掌握度」（统计页另算）无关。Part 列表页与背单词主卡都写明这句口径。
  2. **没到 100% 必须给原因**：新增纯函数 `partGapReason(part, remainingQuota)` → `done | quota | left`；主卡与 Part 行显示「已学 X/Y · 还差 N 个」，主卡再补一句「今日新词额度已用完，Part N 还剩 N 个新词」或「还剩 N 个新词没学」。
  3. **给出路**：额度用完且本 Part 未完成时，主卡出现「今日加学 N 个」（N = min(5, 未学数)），把每日额度临时调高并立即可继续学。
  4. **不引入「熟悉度」口径**：不把复习次数 / 正确率混进 Part 进度，避免与 D-024 的统计口径打架。
  5. **修订「Part 卡不显示总词数」**：为解释进度，Part 卡与主卡改为显示「已学 X/Y · 还差 N 个」。**本条取代** D-073 第 2 条、PRODUCT §2.3、spec 01 §5.3、spec 06 §3.4、spec 12 §4.5、spec 14 §3.12、spec 15 中「不显示总词数」的写法；「不显示预计时间」继续有效。理由：百分比本身无法回答「为什么不是 100%」，剩余词数是解释的最小必要信息。
- **理由**：百分比本身不解释问题；用户要的是「为什么」和「怎么办」。口径不变，只补解释与出口。
- **影响**：`src/core/part.ts`（`unseen` + `partGapReason`）+ 测试、`src/ui/pages/{WordsPage,HomePage,PartsPage}.vue`、`docs/spec/01` §2.2（口径注记）。
- **关联**：D-024、D-059、D-077、D-094。

#### D-203　中文→英文（zh2en）作答前不提供任何单词音频
- **状态**：已生效（2026-12-15，用户指出「中文识别英文时点一下就发声等于作弊」）
- **背景**：识别关三个变体共用同一套音频入口（题干喇叭、壳层「重播单词发音」、进入自动播、首个手势补播）。zh2en 的题干是中文、答案是英文，作答前给音频等于直接报答案。
- **决策**：
  1. 新增纯函数 `wordAudioPolicy(variant, answered)`：`zh2en` 作答前 = `hidden`、答对后 = `reinforce`；`en2zh` / `listening` = `prompt`（不变）。
  2. `hidden` 时：题干喇叭按钮隐藏、壳层重播按钮隐藏、进入 / 换词 / 切题型的自动播全部跳过；换词或切题型时调用 `audio.stop()`，取消等待手势的补播（否则用户点选项时会补播泄题）。
  3. `reinforce`：答对后播一次发音做强化，资源缺失 / 被拦截时静默，不弹提示。
  4. 题干补一句「选出英文后再听发音」，解释入口为什么不在。
- **理由**：Anki 通行做法——「阅读卡：文字在正面、音频在背面；听力卡：音频在正面、文字在背面；声音会泄露答案时不要在作答前播放」（见 `delivery/research/2026-12-15-识别关音频与平板布局调研.md`）。
- **影响**：`src/core/recognition.ts`（`wordAudioPolicy`）+ 测试、`src/ui/pages/QuizPage.vue`、`src/ui/pages/recognition-variant-wiring.test.ts`。
- **关联**：D-047、D-055、D-133、D-170。

#### D-204　首启自动准备学习资源：不需要用户点按钮，只显示进度
- **状态**：已生效（2026-12-15，用户要求「首次进去应该自动下载所需资源，首页没必要让用户确认，出现等候进度条」；**取代 D-094 第 2/4 条**）
- **背景**：D-094 规定首启只装池、且必须用户点「下载基础词池」才下载，装完还要用户自己去商店选词库。用户反馈：首次进入就该自动下载所需资源。
- **决策**：
  1. **自动准备**：新增 `services/system/first-run.ts` 的 `prepareFirstRun(db)`——没有词池就下载 + 校验 + 写入；没有任何已装词包就装入门词包 `ket-core-parts@2026.12.11.3`（走 `downloadPack`，复用已装词池，**不再下载第二遍 13MB**）。`useApp.boot()` 调用一次并把进度交给首页。
  2. **只显示进度，不弹确认**：首页显示「正在准备学习资源」+ 阶段文案（下载词池 / 写入词库 / 准备入门词库）+ 真实百分比；失败显示错误 + 「重试」。
  3. **压缩**：传输压缩由 Cloudflare Pages 自动完成——实测生产 `GET /content/pool/2026.12.11.3.json` 返回 `Content-Encoding: br`，下载 3,740,296 字节（原始 13,580,621 字节），应用侧不做二次压缩。进度分母改用 manifest 的 `rawBytes`（解压后字节数），避免用压缩后的 `content-length` 当分母导致进度条瞬间顶满。
  4. **保留商店与引擎分离**：用户仍可在词库商店换词库；只有本机**一个词包都没有**时才自动装入门词包。
- **理由**：下载基础资源是使用前提，不是需要用户决策的事；确认按钮只增加一次点击和一次「卡住」的可能。
- **影响**：`src/services/system/first-run.ts`（新增）+ 测试、`src/services/content/install.ts`（`onWriteProgress` + 进度分母）、`src/services/content/starter.ts`（导出 `STARTER_PACK_ID/VERSION`）、`src/ui/composables/useApp.ts`、`src/ui/pages/HomePage.vue`；D-094 第 2/4 条不再适用（D-173 的 SW 首次接管不刷新继续有效）。
- **关联**：D-094、D-102、D-173、T-008。

#### D-205　平板横竖屏审计与 Part 列表三端重设计
- **状态**：已生效（2026-12-15，用户要求「平板横屏竖屏要不同设计，不能只设计一个让另一个自适应」）
- **背景**：用真实数据夹具在 768×1024 与 1024×768 逐页量测「主内容最后一块底部到容器底部的空白」（16 页 × 2 档，证据 `tests/results/tablet-audit-2026-12-15/`）。结论：首页 / 背单词 / 统计 / 词汇表 / 词库 / 我的 / 真题 / 阅读 / 口语各页在两档都填满或自然滚动（spec 14 §2.6.1 的三端铁律与 `check:layout3` 已在起作用）；**唯一的大片空白是 Part 列表页**——两档都是同一份单列布局，内容止于 350px（竖屏空 610px、横屏空 418px）。
- **决策**：
  1. **Part 列表三端各自成立**：竖屏 / 手机 = 单列（规则卡 → 整体进度卡 → Part 卡片网格（带进度条与计数）→ 「接下来学」详情内联）；横屏 = 主区（同上）+ **右侧常驻辅助栏**（「接下来学」详情 + 今日额度）。横屏辅助栏内容在竖屏用 `.detail-inline` 内联，两侧互斥，不重复显示。
  2. **只放真实信息**：详情卡显示当前 Part 的进度、未学数、前 8 个真实词条与「学这个 Part」按钮；不编造装饰内容。
  3. **登记门禁**：`parts` 页加入 `check:layout3`（三端结构）与 `check:portrait-density`（竖屏密度），防止回退成单列拉宽。
  4. **其余页面不改**：审计未发现第二处大片空白；不为「看起来不同」而改已成立的三端结构。
  5. **竖屏密度豁免（parts）**：示例包只有 2 个 Part，768 竖屏两栏内容都在 700px 左右收尾（col-a 空洞 270px、col-b 空洞 234px）。这一页没有可补的真实信息（整体进度 / 每 Part 已学未学 / 当前 Part 前 8 个词 / 今日额度都已在页面上），再塞内容只能重复数字（D-148）或编造；Part 数多的包会自然滚动填满。按 `check:portrait-density` 的豁免机制登记（`design/portrait-density-exemptions.json`），不拉伸卡片、不放宽阈值。
- **理由**：用户要的是「不要空白 + 横竖屏各有设计」，不是全站重做；先修审计出的真实空洞，再让门禁守住。
- **影响**：`src/ui/pages/PartsPage.vue`、`src/ui/patterns.css`（`.parts-grid > .card` 左对齐）、`scripts/check-layout3.mjs`、`scripts/check-portrait-density.mjs`、`tests/results/tablet-audit-2026-12-15/`。
- **关联**：D-143、D-167、D-168、D-186、D-192；spec 14 §2.6.1。

#### D-206　每日新词额度与复习上限不设最高值，允许手动填写
- **状态**：已生效（2026-12-15，用户要求「学习新词和复习的数量，不能限制最高，允许手动填写」）
- **背景**：额度与复习上限在「我的 / 背词设置」里只有固定预设（`wordPerDay` 10/15/20/30/50；`revLimit` 20/40/80/不限）。家长想一次学更多时没有入口，只能在任务内用 +/- 临时加。服务层本身只校验「正整数」，上限是 UI 预设造成的，不是业务规则。
- **决策**：
  1. 预设芯片保留为快捷选项，同时提供数字输入框，可手动填写**任意正整数**；**不设最高值**（不写 `max`，解析只接受纯数字正整数，超出安全整数范围按非法处理）。
  2. 复习上限手动填写留空 = 不限（`null`）；新词额度留空 = 非法，提示「每日新词额度要填一个正整数。」
  3. 服务层不变：`services/settings.ts`、`services/learning/quota.ts` 仍只校验正整数（无上限）；前端解析放 `src/ui/composables/learningOptions.ts`，只做「文本 → 正整数」，不替代服务层校验。
  4. 输入框用 `.input--num`（登记进 spec 14 §3.7），失焦或回车提交；非法输入显示错误并回填当前值。
- **理由**：Anki 的「New cards/day」「Maximum reviews/day」都是无上限的自由数字输入（[Anki Manual · Deck Options](https://docs.ankiweb.net/deck-options.html)，2026-12-15 查阅）；家庭自用场景下学习节奏由家长决定，固定档位只会逼出「任务内临时加额度」这种绕路操作。
- **影响**：`src/ui/composables/learningOptions.ts` + 测试、`src/ui/pages/{MePage,WordSettingsPage}.vue`、`src/ui/components.css`（`.input--num`）、`docs/spec/01` §2.2/§2.3、`docs/spec/14` §3.7。
- **关联**：D-024、D-052、D-089、D-126；spec 01 §2.2/§2.3、spec 15 §5。

#### D-207　T-104b 云同步服务端：Worker `ket2-cloud` + R2（head 条件写 + revision 分片）
- **状态**：已生效（2026-12-15，用户授权「T-104b 授权部署」）
- **背景**：T-104a 已交付本地增量队列与合并（`src/services/sync/*`、`src/core/sync-merge.ts`），传输层只有接口。spec 08 §3.2 规定绑定规则（24h 一次性绑定码、独立设备令牌、撤销不远程清空），§4.8 规定服务端只按 `(kind, id, canonical(data))` 去重追加并分配 `seq`，§6 给出接口草案；spec 11 §4.4 要求「Worker 名 `ket2-cloud`；R2 绑定 `BACKUP_BUCKET`/`PACKS_BUCKET`；发布前快照必须含 R2 条件写/412 与双设备收敛结果」。实测（2026-12-15）：R2 桶 `ket2-cloud-backup`/`ket2-cloud-packs` 已存在；Worker `ket2-cloud` 未创建；workers.dev 子域 `sulcr-hotnews`。
- **决策**：
  1. **只用 Worker + R2**，不引入 D1 / KV / Durable Objects（文档计划内资源，不新建资源类型）。Worker 源文件放 `cloudflare/worker/`（`src/*.ts` + `wrangler.toml`），同步更新 `docs/layout.manifest.json` 与 `docs/spec/00` §2。
  2. **存储布局**（全部在 `ket2-cloud-backup`）：
     - `fam/<familyId>/head.json`：家庭空间唯一可变状态（`seq`、设备表、绑定码哈希与过期时间、去重窗口）。所有变更走「读 → 改 → 条件写」（`If-Match: <etag>`；首次创建 `If-None-Match: *`），条件写失败即 revision 已前进。
     - `fam/<familyId>/rev/<seq 12 位>.json`：一次推送的记录分片，不可变；`seq` 连续，`pull` 从 `since+1` 顺序读，读不到即结束。
     - `fam/<familyId>/backup/<sha256>.json` + `backup/index.json`：备份对象内容寻址，索引 `{ latest, prev }` 条件写，只保留两份（§5.1）。
     - `bind/<sha256(绑定码)>.json`：绑定码 → `familyId` 的一次性索引。
  3. **去重窗口（§4.8 的落地口径）**：head 保留最近 **2,000** 条记录的 `(kind, id, canonical(data))` SHA-256，窗口内重复不再追加；窗口之外（如时钟回拨触发的整店重扫）会再次追加，由客户端 opId 并集吸收（`AC-Y01`「只处理一次」由客户端合并保证）。理由：R2 没有事务，精确全局去重要么把索引塞进 head（随记录数线性膨胀、每次推送读写数 MB），要么引入新资源类型；家庭两设备交替的体量下，窗口足以覆盖「ack 丢失 / 条件写冲突重传 / 短时离线重推」三类真实重复。
  4. **revision 冲突 = HTTP 412**：`baseRev` 落后于 head，或 head 条件写失败，响应 `412 { error: 'conflict', rev }`；客户端传输层抛 `SyncRevisionConflictError`，引擎按既有逻辑先拉取合并再重传一次。
  5. **鉴权与绑定（§3.2）**：设备令牌 = `<familyId>.<secret>`，服务端只存 `sha256(secret)`；绑定码 24 小时有效、一次性（成功后清空 `head.bind` 并删索引）；`POST /v1/family/revoke` 撤销设备（保留其本地数据，不远程清空）；`POST /v1/family/bindcode` 重新生成/失效绑定码；`POST /v1/family/rotate` 轮换本机令牌。令牌失效或设备被撤销一律 `401`，客户端停止同步并提示重新绑定。
  6. **接口（相对 §6 草案的补充）**：`PUT /v1/backup`（上传备份，§5.1 自动备份所需）、`POST /v1/backup/restore { which: 'latest' | 'prev' }`、`POST /v1/family/bindcode`、`POST /v1/family/rotate`。`DELETE /v1/family/data` 必须带 `confirm: <familyId>` 二次确认，删除后本地数据保留。
  7. **限额与批量**：按 Workers Free 限额设计（每请求 ≤50 次 R2 子请求、10ms CPU）：单次 `push` ≤200 条；单次 `pull` ≤40 个 revision 分片并返回 `hasMore`，客户端循环拉取。
  8. **日志**：只记方法、路径、状态、条数、耗时；不记录明文学习内容、令牌、绑定码。
  9. **CORS**：只放行 `https://ket2.pages.dev`（含预览子域）与本机开发地址；鉴权靠令牌，CORS 不是安全边界。
  10. **客户端**：`services/sync/http-transport.ts`（`fetch` + `Authorization`）、`services/sync/family.ts`（创建 / 绑定 / 撤销 / 轮换 / 删除云端数据）、`services/sync/cloud-backup.ts`（自动备份与恢复）；绑定信息存 `secrets(k='sync')`，不进导出、不进同步；`services/sync/engine.ts` 支持 `hasMore` 分页与 `SyncAuthError`（停止同步）。服务端地址常量 `https://ket2-cloud.sulcr-hotnews.workers.dev`。
  11. **部署**：`npx wrangler@4.173.1`（钉版本；wrangler 是部署工具，不进 `package.json`）；`ket2-cloud.tizifree.ccwu.cc` 自定义域本次不绑定（该域 `tizifree.ccwu.cc/*` 已被 V1 路由占用，保持计划状态）。
  12. **验证**：Worker 单测用内存假 R2（含条件写语义）并入 `npm run check`；`wrangler dev` 本地自测；生产双浏览器 profile 冒烟（创建 → 绑定 → 推送 → 拉取 → 412 重传 → 撤销 → 删除云端数据）。
- **理由**：R2 条件写是文档既定方案（spec 08 §6、spec 11 §4.4），且官方保证条件头与写入原子评估（[R2 · Conditional operations](https://developers.cloudflare.com/r2/api/s3/conditional-operations/)，2026-12-15 查阅；Workers API 失败码 `(10031)`，见 [R2 · Error codes](https://developers.cloudflare.com/r2/api/error-codes/)）。「不可变分片 + 可变 head 指针」是对象存储上做追加日志的最小结构：分片写完再条件提交 head，失败时分片不可见、随后被同 `seq` 覆盖，不需要回滚。
- **影响**：`cloudflare/worker/`（新增）、`cloudflare/README.md`、`docs/layout.manifest.json`、`docs/spec/00` §2、`docs/spec/08` §4.8/§6/§8、`docs/spec/11` §4.4、`src/services/sync/*`、`src/ui/pages/MePage.vue`、`vitest.config.ts`（纳入 Worker 单测）。
- **关联**：D-074、D-103、D-201；spec 08、spec 11 §4.4；T-104。

#### D-208　Worker 自定义域绑定 `ket2-cloud.tizifree.ccwu.cc`（`workers.dev` 在本机网络不可达）
- **状态**：已生效（2026-12-15，修订 D-207 第 11 条）
- **背景**：`ket2-cloud` 首次部署到 `https://ket2-cloud.sulcr-hotnews.workers.dev`（Version `31dd3fe8-fb47-433a-b3de-31fd5e185999`）后，实测本机 DNS 把 `*.workers.dev` 解析到非 Cloudflare 地址（`80.87.199.46`），连接超时；同一网络下 `ket2.pages.dev`（200）与 `tizifree.ccwu.cc` 正常。平板和手机与本机同网，`workers.dev` 地址不可用。
- **决策**：
  1. 按 `cloudflare/README.md` 的原计划绑定 Worker 自定义域 `ket2-cloud.tizifree.ccwu.cc`（Custom Domain，为该主机名新增 DNS 记录；不改 V1 的 `tizifree.ccwu.cc/*` 路由，绑定后复测该地址响应不变）。
  2. 客户端服务端地址常量改为 `https://ket2-cloud.tizifree.ccwu.cc`；`workers.dev` 地址保留为备用（`workers_dev = true`）。
- **理由**：功能必须可达才有用；自定义域是文档既定方案（`cloudflare/README.md`「待 Worker 首次部署时绑定」），且只在用户自有域下新增一个主机名，可随时移除。
- **影响**：`cloudflare/worker/wrangler.toml`、`src/services/sync/http-transport.ts`、`cloudflare/README.md`、`docs/spec/08` §6。
- **关联**：D-207；T-104。

#### D-209　T-105 统计与奖励扩展：四模块统计、月历与每日详情、宠物解锁、真题/口语结算
- **状态**：已生效（2026-12-15，用户授权「按推荐执行 T-105」）
- **背景**：spec 09 §1.1 的仪表盘已提前交付（T-115 / D-105），`services/stats.ts` 已有真题/阅读/口语三个适配器，但统计页对应 Tab 仍显示「即将开放」占位（三模块 T-149～T-161 已上线）；完整月历、每日详情、宠物装饰与动作解锁仍缺；spec 09 §3.1 写「每次完成学习任务都有奖励反馈」，而 §3.3 的结算清单只有 new/review 与课文完成。
- **决策**：
  1. **四模块 Tab 全部开放**：去掉「即将开放」占位；真题 Tab 显示完成套数、正确率、各题型得分与薄弱题型；阅读 Tab 显示读完篇数与跟读平均分；口语 Tab 显示完成对话、平均评分与降级次数。全部来自 `events` 的真实事实，范围选择器四模块通用；不新增图表库。
  2. **月历 + 每日详情**：统计页新增「学习日历」——当月整月网格，可回看最近 12 个月（对应 §2.3 保留周期），每天一格按当日学习动作数分 0–4 级（相对当月最大值）；点某天打开每日详情：完成模块、新学/复习/正确率、真题套数与正确率、口语完成与平均分、读完篇数、各模块实测时长（没计时的显示「未计时」，不估算）。「学习动作数」= 单词首答 + 真题作答 + 课文完成 + 口语轮次，只用于活跃度分级，详情里分模块列出，不混算成「学了多少」。
  3. **宠物解锁（§3.4）**：星星解锁装饰、能量解锁动作/表情，各 4 个预设；**门槛式解锁、不扣减**——累计星星达到门槛即可解锁装饰，当前能量达到门槛即可解锁动作（解锁后永久保留，即使能量回落）；不做商店、不做余额。装饰用「徽章图标 + 宠物卡配色」表达（Phosphor 图标，不新增插画资产），动作/表情复用现有 `lumi-idle` / `lumi-win` 两张立绘加一句台词。宠物状态新增 `unlocked: { deco, acts }` 与 `equipped`；同步合并取并集，装扮取较新快照。
  4. **真题与口语结算（修订 §3.3）**：完成一套真题（已作答 ≥ 1 题）按正确率走 D-022 星级；完成一次口语对话（全部轮次已作答）固定 2 星 +6（与课文完成同档，评分不影响星级）。结算 `opId = <sessionId>_settle`（幂等，报告页可重复读取）；两者都计入连签。
  5. **奖励展示**：真题报告页与口语结果页显示一行奖励（星星 / 能量 / 连签），不播放动画、不自动跳转（§3.2）。
- **理由**：Anki 的统计页就是「每天一格、颜色越深数量越多、点开看当天学了什么」的热力日历（[Anki 论坛 · Check Daily Review Record](https://forums.ankiweb.net/t/check-daily-review-record/47976)，2026-12-15 查阅）；GitHub 贡献图的 7 列月格 + 5 档深浅是通用做法，开源实现有 `react-calendar-heatmap`（MIT，但只支持 React）与 `cal-heatmap` 4.2.5（MIT，2026-12-10 发布）——本项目 spec 09 §1.1 已定「不引入图表库」，故按 C 级自研 CSS 网格。奖励方面 Duolingo 用宝石解锁吉祥物装扮（[Oulu 学位论文 · Keeping the Streak Alive](https://oulurepo.oulu.fi/bitstream/handle/10024/54117/nbnfioulu-202502121605.pdf?sequence=1)），与「星星解锁装饰」一致；门槛式解锁避免了两台设备各花各的导致余额对不上的合并问题。
- **影响**：`src/services/stats.ts`（月历与每日详情）、`src/core/{reward,pet-unlocks}.ts`、`src/core/sync-merge.ts`（宠物合并）、`src/services/pet/*`、`src/ui/components/{StatsCalendar,PetHouse}.vue`、`src/ui/pages/{StatsPage,HomePage,ExamReportPage,SpeakingResultPage,ExamSessionPage,SpeakingSessionPage}.vue`、`src/ui/components.css`、`docs/spec/09`、`docs/spec/14`、`docs/spec/15`。
- **关联**：D-022、D-023、D-075、D-105、D-190；spec 09。

#### D-210　首页去掉「Part 进度」卡：首页只做统一入口，不承担背单词任务
- **状态**：已生效（2026-12-16，用户明确要求：「首页的最底部的那个part几去掉，首页不承担背单词功能哦」）
- **背景**：D-168 为填充平板竖屏右列，在首页 col-b 最底部加了一张「Part 进度」卡（列出未完成 Part 的已学/总数与百分比，点击跳 Part 列表）。用户认为 Part 进度属于背单词模块，首页不应承担该功能。
- **决策**：
  1. 删除首页 `HomePage.vue` 的「Part 进度」卡片与 `partRows` 计算；Parts 列表跳转只在背单词页 / 词库包内提供（D-109 首页不直接跳 Part 列表）。
  2. 背单词页 `WordsPage.vue` 的 Part 进度卡保留（D-202 口径不变）。
  3. 首页仍保留背单词主行动卡（仅展示整体进度与进入入口）与词库工具箱、宠物卡；D-168 的竖屏填充目标改由词库工具箱、宠物卡按内容高度自然排布，不再为填白新增首页模块专属内容。
  4. **竖屏密度豁免**：去掉 Part 进度卡后，768×1024 平板竖屏右栏（词库工具箱 + 宠物卡）低于左栏，栏轨空洞 336px > 160px。按 D-168 的口径，首页已无可补的真实信息（不为填白加模块专属内容或编造数据），在 `design/portrait-density-exemptions.json` 登记 `home::column-hole` 豁免并写明 D-210 依据；其余密度判定照常。
- **理由**：首页定位是统一入口（D-090），模块专属进度放在模块页内；去掉后首页只保留跨模块入口与工具箱。
- **影响**：`src/ui/pages/HomePage.vue`、`design/portrait-density-exemptions.json`、`docs/spec/12` §4.1。
- **关联**：D-090、D-109、D-168、D-197、D-202；spec 12 §4.1。

#### D-211　性能修复：词汇表首批缩小 + 前缀读卡 + 共享排序器；统计/首页查询并发；首启分批 500
- **状态**：已生效（2026-12-16；用户授权按 T-169 推荐顺序自主修复）
- **背景**：T-169 生产服务器实测（`tests/results/perf-2026-12-16/`）：SW/网络不是主因（温加载 188–238ms、0 长任务），瓶颈在主线程数据加载与渲染。最重为 `/words/list`：1280@1× settle 883ms / task 455ms / 长任务 106ms；412@4× settle 1.0–1.5s / task 1.0–1.5s / 长任务 341ms，滚动 22–26fps。`/stats` 4× task 626ms；`/words/settings`、`/words/wrong`、`/` 4× task 276–327ms；首启全新 profile 8–14s、14 个长任务（最大 343–530ms）。
- **决策**：
  1. **词汇表首批 120 → 40（修订 D-106 第 5 条）**：`VocabPage.vue` 的 `PAGE_SIZE = 40`；筛选、搜索、字母计数仍作用于全量 items，显示更多每次 +40。D-106 的其余约定（`getMany` 批量读 entries、`content-visibility:auto`、显示更多）保留。`docs/spec/12` 与 `docs/spec/14` 同步改为 40。
  2. **`listVocabulary` 数据侧**：`cards` 用 `IDBKeyRange.bound('w:<packId>:', 'w:<packId>:\uffff')` 只读当前包卡片；排序使用模块级缓存 `Intl.Collator('en')`（并列按 eid 比较）；每个候选只算一次 `masteryBucket`。错题本/收藏沿用同一比较器。
  3. **大快照改 `shallowRef`**：`VocabPage.items`、`WrongbookPage.items/detail`、`StatsPage.dashboard/pet`、`StatsCalendar.calendar/detail`、`HomePage.pet` 只整体替换，避免 Vue 深度代理数百/上千对象。
  4. **列表行估算尺寸**：`.vlist__row` 的 `contain-intrinsic-size` 由固定 `44px`（D-150）改为 `auto 65px`（实测 412 档行高约 65px）；`auto` 记住已渲染行的真实高度，避免滚动中逐行改高重排（消融实验：4× CPU 基线 22fps → 该修正 + 40 行）。
  5. **统计与首页查询并发**：`stats.ts` 的 `getStatsDashboard` 将 reviews / 当前包 cards / events / pet 并行读取，`attachWords` 改一次 `getMany` 事务，`getMinimalStats` 并行 reviews+pet；`HomePage` 的剩余额度与到期队列并行；`WordsPage.load` 的 settings / resume / 计划 / gate 并行。口径与返回结构不变。
  6. **首启分批 500**：`install.ts` 的 `writeEntriesInBatches` 默认 2000 → 500，保持同一事务原子性（D-112），缩短单次 pump 主线程任务。**首启 JSON.parse 的 Worker 化本轮未做**（需新增 worker 构建入口与目录清单变更，风险更高），留待后续按 T-169 数据再评估。
  7. **不新增依赖**：虚拟列表方案有 `@tanstack/vue-virtual`（MIT，3.14.0，npm 近期发布，GitHub: TanStack/virtual；VueUse `useVirtualList` 文档也建议优先用它），但本轮无需引入即可先削减首批 DOM 与数据读取；若 40 行 + 本轮优化后仍不达标，再按 D-xxx 评估引入。
- **理由/外部依据**：
  - CSS Containment Level 2 规定 `content-visibility: auto` 会跳过离屏内容渲染，需配合 `contain-intrinsic-size` 防止滚动条跳动（[CSSWG · CSS Containment Module Level 2](https://drafts.csswg.org/css-contain-2/#far-away-from-the-viewport)）；`auto <length>` 会记住上次渲染尺寸（[MDN · contain-intrinsic-size](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/contain-intrinsic-inline-size)）；web.dev 也明确需用 `contain-intrinsic-size` 缓解滚动条高度变化（[web.dev · content-visibility Baseline](https://web.developers.google.cn/blog/css-content-visibility-baseline)，2026-12-16 查阅）。
  - 虚拟列表开源方案：[@tanstack/vue-virtual (npm)](https://www.npmjs.com/package/@tanstack/vue-virtual) 3.14.0（MIT，2026-12-16 查阅）；[VueUse · useVirtualList](https://vueuse.org/core/usevirtuallist/) 明示如需更多能力建议用 @tanstack/vue-virtual。
- **影响**：`src/services/learning/library.ts`、`src/ui/pages/{VocabPage,WrongbookPage,StatsPage,HomePage,WordsPage}.vue`、`src/ui/components/StatsCalendar.vue`、`src/services/stats.ts`、`src/services/content/install.ts`、`src/ui/components.css`、`src/services/learning/library.test.ts`、`src/ui/pages/perf-wiring.test.ts`、`docs/spec/12`、`docs/spec/14`。
- **关联**：D-106（首批数量被本决策修订）、D-112、D-150、D-209、T-169。
- **验证（2026-12-16，0.1.25 deployment `f44b08e9-cfeb-456d-8712-b26f7ec259c2`）**：`npm run check` 112 文件 / 649 项全过；`check:browser` 五项全绿；`check:prod` 12/12、生产浏览器冒烟 28/28；生产性能复测 `tests/results/perf-2026-12-16/comparison.json`：词汇表 1280@1× settle 883→403ms、task 455→237ms、长任务 106→0ms、节点 1375→575；412@4× 滚动 26.2→53.3fps、>50ms 帧 15→0；首启长任务 14→3。**遗留**：4× CPU 下词汇表进入仍约 1.2s task（1711 entries 全量读 + 页面渲染），首启 JSON.parse 仍在主线程；待后续评估虚拟列表（如 @tanstack/vue-virtual）或 Worker/懒加载详情。

#### D-212　性能收口：词汇表虚拟滚动（@tanstack/vue-virtual）+ 词表/池安装/池解析 Worker 化 + entries 缓存
- **状态**：已生效（2026-12-16；用户要求「完成未完成的内容，不要自己造轮子，要搜索成熟的解决方案……不要保留技术债」）
- **背景**：T-170 / D-211 遗留（`tests/results/perf-2026-12-16/comparison.json`）：412@4× CPU 下进入 `/words/list` 仍约 1.2s task、3 个长任务（1711 entries 全量读取 + 40 行渲染），滚动 53.3fps；首启仍有 3 个长任务，含 13.58MB pool JSON.parse 在主线程（343–347ms）；D-211 的 `contain-intrinsic-size: auto 65px` 估算有误——`measure-row.mjs` 实测生产 0.1.25 标准档行高 61px（412/768/1280），412 大字体档 66.4px。
- **决策**：
  1. **词汇表虚拟滚动（修订 D-106 / D-150 / D-211 的首批与行估算口径）**：引入 `@tanstack/vue-virtual@3.14.1`（精确锁定）；`VocabPage.vue` 以页面滚动容器 `.content` 为 `getScrollElement`，用 `scrollMargin` 把虚拟坐标对齐到列表在 `.content` 中的偏移，`.vlist__spacer` 以 `totalSize` 撑高、行绝对定位 `translateY(virtualRow.start - scrollMargin)`；`estimateSize: () => 61`，动态测高按官方 dynamic 示例用 v-for 数组 ref 收集行元素、在 `onMounted`/`onUpdated` 统一 `measureElement`（配合虚拟器 ResizeObserver，覆盖大字体 66.4px 及其他档位），不在每行挂载瞬间读 `getBoundingClientRect`（避免新行逐行强制同步布局），`getItemKey` 用 eid；移除 `PAGE_SIZE=40 / visibleLimit / visibleItems / 显示更多`，全量筛选结果都可滚动；筛选变化收起详情并滚回列表顶部；保留 `shallowRef<VocabularyItem[]>`、行结构/类名/role=button/收藏按钮/详情 Sheet。`.vlist__row` 移除 `content-visibility:auto` 与 `contain-intrinsic-size`（虚拟化只渲染可见行+overscan，不再需要离屏跳过；D-150 的固定 44px 估算不再适用）；行加 `contain: layout paint style` 限制挂载/卸载的样式与绘制扩散，键盘焦点环改内缩（`outline-offset` 负值）避免被 paint containment 裁剪；末行去底线改用 `--last` 类，不再用 `:last-child`（避免兄弟行样式失效集扩大）。spec 14 §4.3「单列表超过 200 条必须虚拟滚动」的「行高固定」改为「行高可固定或动态测量」。
  2. **词表 Worker + entries 缓存**：新增 `src/services/learning/vocab.worker.ts`（Vite module worker，持有单条 DB 连接，按 id 调用 `listVocabulary`）与 `vocab-worker-client.ts`（单例 Worker、`canUseVocabWorker()`、请求异常/中断清理；`VocabPage.load()` 优先 `listVocabularyInWorker()`，失败或无 `Worker` 环境回退主线程 `listVocabulary(db)`）。`library.ts` 增加按 DB 连接的 `WeakMap` entries 缓存：key = `packId | pack.version | pack.poolRef.ver/sha | meta.pool.ver/sha | pack.words.length`，按 eid 只补缺失项；cards 每次仍按当前包键前缀读取（收藏/掌握/错题变化即时生效），pool/包版本变化自动失效。
  3. **首启池安装整体 Worker 化**：新增 `src/services/content/content.worker.ts` + `content-worker-client.ts`。`prepareFirstRun` 在 `typeof Worker !== 'undefined'` 时经 worker 执行完整 `installPoolFromUrl`（manifest/pool 下载、rawBytes/sha256 校验、JSON.parse、assertPool、entries 分批写入、meta.pool 全部在 worker 内完成），进度按 100ms 节流回传主线程并映射到 `pool` / `pool-write` 阶段；Node/vitest 无 Worker 仍走原 `installPoolFromUrl(db, ...)`。消除首启 13.58MB JSON.parse 与 24k entries 写入的主线程长任务。
  4. **`downloadPack` 非 reusePool 路径 Worker 化**：主线程维持已装/网络/空间检查、manifest 读取与 pack 下载解析（体积小）；`!reusePool` 且可用 Worker 时，把 pool 下载（进度 + AbortSignal 取消）、rawBytes/sha256 校验、JSON.parse、assertPool 以及 `deferApply` 暂存（写 `backups.pendingUpdate:*`）或 `installPackData` 安装交给 content worker，进度映射为 `pool` / `entries`；取消时客户端立即以 `AbortError` 拒绝并发送 `abort` 消息，worker 在解析/安装前检查 signal，不开始安装事务；无 Worker 走原主线程路径。`reusePool` 保持原主线程轻量安装。`installPackFromUrl` / `ensureStarterPack` 是遗留测试路径（应用启动走 `prepareFirstRun`），本轮不改。
  5. **`platform/http.ts` 的 `fetchBytes` 增加可选第三参 `signal?: AbortSignal`**（向后兼容），供 worker 池下载取消。
  6. **不引入 Comlink / 不依赖 scheduler.yield**：仅两个简单消息通道，Vite 原生 Worker 消息协议足够；`scheduler.yield` / `postTask` 非 Baseline（Safari/iOS 不支持）。
  7. **范围**：新文件均位于 `src/services/**`（manifest 允许），不新增顶层目录/文件；测试同步更新 `perf-wiring.test.ts`（虚拟列表与 worker 接线）并新增 `library.test.ts` entries 缓存命中/失效用例；随 0.1.26 发布。
- **理由/外部依据**（2026-12-16 查证）：
  - `@tanstack/vue-virtual` 3.14.1：npm registry（MIT；unpackedSize 20,579；依赖 `@tanstack/virtual-core@3.21.1`；peer `vue ^2.7.0 || ^3.0.0`）https://registry.npmjs.org/@tanstack/vue-virtual/3.14.1 ；仓库 https://github.com/TanStack/virtual ；Vue 文档 https://tanstack.com/virtual/latest/docs/framework/vue/vue-virtual 。
  - Vue 官方性能指南明确建议 Virtualize Large Lists 与大型不可变结构用 shallowRef：https://vuejs.org/guide/best-practices/performance.html 。
  - Vite Worker 官方写法 `new Worker(new URL('./x.worker.ts', import.meta.url), { type: 'module' })`：https://v4.vite.dev/guide/features （Vite 8 构建输出 worker chunk 到 `assets/`，由现有 Workbox `assets/**/*.{js,css}` 预缓存）。
  - Comlink 4.4.2（Apache-2.0，npm 记录 2024-11 后无新版）：https://www.npmjs.com/package/comlink ，不引入。
  - MDN `Scheduler.yield()` 标注 Limited availability（Safari/iOS 不支持）：https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield ，不依赖。
  - 原 `content-visibility` 依据（D-150/D-211）：https://drafts.csswg.org/css-contain-2/#far-away-from-the-viewport 。
- **影响**：`package.json`、`package-lock.json`、`src/ui/pages/VocabPage.vue`、`src/ui/components.css`、`src/services/learning/{library.ts,library.test.ts,vocab.worker.ts,vocab-worker-client.ts}`、`src/services/content/{content.worker.ts,content-worker-client.ts,download.ts}`、`src/services/system/first-run.ts`、`src/platform/http.ts`、`src/ui/pages/perf-wiring.test.ts`、`src/shell/changelog.ts`、`docs/spec/{12,14,15}`、`TASKS.md`。
- **关联**：D-106、D-150、D-211、D-112、T-169、T-170、T-171。
- **验证**（2026-12-16）：
  - 门禁：`npm run check` **112 文件 / 651 项全过**（含 `library.test.ts` 新增 entries 缓存命中/失效用例与 `perf-wiring.test.ts` 虚拟列表/Worker 接线断言）；`NODE_OPTIONS= npm run build` 入口 `assets/index-CEuM-noJ.js`，worker chunks `assets/content.worker-D0fjeKeJ.js` / `assets/vocab.worker-CK1YjU4W.js`；`check:pwa` 84 项通过；`check:browser` 五项全绿（pages 160/0、font-lg 160/0、ui 30 页 0 失败 + 不变量通过、layout3 20 页、portrait-density；日志 `tests/results/release-0.1.26-20261216-1500/browser-gates.log`）。
  - 生产：0.1.26 部署 `58c22a3e-38ef-476c-be8b-61f44bd51d8b`（https://ket2.pages.dev，入口 `assets/index-CEuM-noJ.js`），`npm run check:prod` **12/12**、生产浏览器冒烟 **28/28**；回滚目标 0.1.25 `f44b08e9-cfeb-456d-8712-b26f7ec259c2`。证据 `tests/results/release-0.1.26-20261216-1500/`。
  - 性能（同种子 1711 词 ket-1500，`tests/results/perf-2026-12-16-0126/`）：412@4× `/words/list` 第二遍 settle **1191→350ms**、task **1163→296ms**、长任务 **2 个 [111,198] → 1 个 [148]**、DOM 节点 590→310；1280@1× 第二遍 **387→236ms / 190→63ms**、节点 590→360。首启 412@4× 长任务 **3 个（最大 309ms）→ 2 个（最大 118ms）**，task 2841→1143ms；1280 首启长任务 **3 个 [89,62,347] → 2 个 [81,72]**、task 3152→854ms。
  - 功能（生产 1711 词，`vocab-functional.json`）：首屏只渲染 12 行（非 1711）；滚到底精确渲染第 1711 行且与 spacer 底对齐 `delta=0`；索引 850 附近定位（845..868）；筛选、详情 Sheet 打开/Esc 关闭、收藏切换且列表滚动位置保持（30→30）；大字体行高 66.4px 且滚到底正常；console error 0。`/words/list` 生产 profile 出现 worker `onmessage` 调用（`e.onmessage`），确认词表 Worker 生效。
  - 已知边界（如实记录）：滚动性能同脚本「1.6s 余弦扫过整段 scrollHeight」在 0.1.25 只滚 40 行（scrollHeight≈2.9k），0.1.26 可滚 104,371px（约 200k px/s），量级不可直接比较；同距离测量 412@1× 2000/20000/103997px = **61 / 61 / 51.1fps**（p95 33.4ms），412@4× 2000px = **30fps**、全量扫动 4.2fps。invalidationTracking 证实 4× 慢主因是虚拟行插入/移除触发 `.content` 上 `:has()` 选择器整块样式失效（`Affected by :has() @ DIV.content.content--split` 70 次）+ headless 软件渲染；**该 `.content` `:has()` 主因已由 D-213 / 0.1.27 根治（412@4× 2000px 30→45.2fps、recalc 586→135ms），4× 大跨度扫动仍受行创建/重绘限制**。另：`downloadPack` 非 reusePool 的 Worker 成功/取消分支未在真实浏览器换池场景验证（ket-1500 为 reusePool；主线程回退分支由现有测试覆盖）。

#### D-213　消除 `.content` 上的 `:has()` 结构选择器，修复虚拟滚动行增删触发整块样式失效
- **状态**：已生效（2026-12-16；T-171 收口后继续处理 D-212 记录的滚动性能边界，用户要求「继续完成任务」）
- **背景**：D-212 实测 412@4× 固定 2000px 滚动 30fps、全量扫动 4.2fps；`invalidationTracking` 显示每帧 `StyleRecalcInvalidationTracking: Affected by :has() @ DIV.content.content--split`。原因是分栏布局在 `.content`/`.content--split` 上用 `:has(> .col-b ...)`、`:has(.pack-group)` 等结构选择器判断页面形态；虚拟列表每帧增删行都会让 Blink 把整个 `.content` 子树标脏重算样式。运行时删除这 13 条含 `.content` 的 `:has()` 规则后，同脚本 412@4× 2000px 滚动从 **27.1→50.8fps**、样式重算耗时 **586→201ms**（仅删除这 13 条即生效；其余 `.learn-*`/`.list__item` 等 `:has()` 不影响词汇表滚动）。
- **决策**：
  1. 把分栏页面的形态判断从 CSS `:has()` 改为页面根上的显式状态类（不改视觉、不改业务契约、只改 CSS 钩子）：
     - `content--col-b-plain`：`.content` 有直接子级 `.col-b` 且不是 `.col-b--detail`（对应 `:has(> .col-b:not(.col-b--detail))`）
     - `content--col-b`：有直接子级 `.col-b`（含 `.col-b.col-b--detail`，对应 `:has(> .col-b)`）
     - `content--detail`：有直接子级 `.col-b--detail`（对应 `:has(> .col-b--detail)`）
     - `content--packs`：后代含 `.pack-group`（对应 `:has(.pack-group)`，商店页）
     - `col-a--alpha`：`.col-a` 内含 `.alpha-bar`（对应 `.col-a:has(> .alpha-bar)`）
  2. 替换 `patterns.css` 中 13 条 `.content` 相关规则（825/838/847/855/885/987/995/1121/1125/1129/1135/1139/1147 行）；所有带 `col-b`/`col-b--detail`/`pack-group`/`alpha-bar` 的页面根（及 VocabPage 的 `.col-a`）补对应类。PacksPage 的 `.col-b.col-b--detail` 同时具备 `content--col-b` 与 `content--detail`（与旧 `:has()` 语义一致，不含 `content--col-b-plain`）。
  3. `.learn-main > .learn-wrap:has(> .col-b--detail)`、`.learn-foot:has(...)`、`.list__item:has(...)`、`.card--stem:has(...)` 不在 `.content` 上、与虚拟滚动无关，本轮不改（避免扩大 diff）。
  4. 不改模板结构/文案/路由；布局由现有 `check:layout3`、`check:portrait-density`、`check:pages`、`check:font-lg`、`check:ui` 五项门禁回归。
- **理由/依据**：CSS `:has()` 在 Blink 中对祖先做保守失效，DOM 高频变更（虚拟滚动）会把整块子树拉入样式重算；用显式状态类把匹配范围缩到页面根，属于移除不必要结构选择器的标准优化（不引第三方依赖）。D-212 的滚动边界已完成根治，保留极端全量扫动受行创建/绘制限制的客观说明。
- **影响**：`src/ui/patterns.css`、`src/ui/pages/{VocabPage,HomePage,WordsPage,MePage,PacksPage,PackPage,PartsPage,ExamHomePage,ExamPackPage,ExamReportPage,ReadingHomePage,ReadingReaderPage,ResultPage,RewardPage,SpeakingHomePage,SpeakingScenePage,SpeakingResultPage,WordSettingsPage}.vue`、`src/ui/pages/perf-wiring.test.ts`、`TASKS.md`、`src/shell/changelog.ts`、版本 0.1.27。
- **关联**：D-212、T-171、T-172。
- **验证**（2026-12-16）：
  - 门禁：`npm run check` **112 文件 / 652 项全过**（含 `perf-wiring.test.ts` 断言 `src/ui/patterns.css` 无 `.content...:has(` 且 5 个状态类存在）；`NODE_OPTIONS= npm run build` 入口 `assets/index-AMcoBPy7.js` / 样式 `assets/index-CzosvN5Z.css`，precache 84 项，`check:pwa` 通过；`check:browser` 五项全绿（pages 160/0、font-lg 160/0、ui 30 页 0 失败 + 不变量通过、layout3 20 页、portrait-density；日志 `tests/results/release-0.1.27-20261216-1608/browser-gates.log`），证明状态类与原 `:has()` 布局等价。
  - 生产：0.1.27 部署 `29419413-5e13-472f-92e1-e05b80a76add`（https://ket2.pages.dev，入口 `assets/index-AMcoBPy7.js`，`v0.1.27`），`check:prod` **12/12**、生产浏览器冒烟 **28/28**；回滚目标 0.1.26 `58c22a3e-38ef-476c-be8b-61f44bd51d8b`；快照 `tests/results/release-0.1.27-20261216-1608/`。
  - 性能（生产 1711 词，412×915，同种子/脚本/profile；先清理旧 SW 缓存确认加载 0.1.27，样式表无 `.content :has()`、状态类 21 处）：412@4× `/words/list` 2000px **45.2fps / recalc 135ms**（0.1.26 30fps / 586ms；运行时删 13 条 `:has()` 实验 50.8fps / 201ms）；8000px **19.2fps**（0.1.26 13.5）、20000px **13.8fps**（0.1.26 11）；412@1× 2000/20000/104000px = **60.7 / 57.4 / 50.2fps**（p95 ≤33.4ms，无 ≥50ms 帧）。首次复测因 profile 的 SW 缓存 0.1.26 得到 28.4fps/612ms，已作废并在清缓存后复测。日志 `vocab-scroll-cpu4.log` / `vocab-scroll-cpu1.log`。
  - 功能（`vocab-functional.json` ok=true）：首屏 12 行、滚到底第 1711 行 delta=0、索引 850 中间定位、筛选匹配、详情 Sheet 开/Esc 关、收藏切换滚动保持 30→30、大字体行高 66.4px 且滚到底正常、console error 0。
  - 边界：4× CPU 下 8000/20000px 大跨度扫动仍 13.8–19.2fps（虚拟行创建/重绘与 headless 软件绘制限制）。

#### D-214　UI/UX/PWA/性能评审 16 项修复：对比度、无障碍、安全区、图标与设计令牌收口
- **状态**：已实施（2026-12-16，用户拍板全部按推荐执行）
- **来源**：2026-12-16 设计/无障碍/PWA/性能评审（16 项，P0/P1/P2）；用户要求按推荐顺序落地，仅改文档范围内内容，不部署、不混入无关修改。
- **决策内容**：
  1. **热力对比度（P0）**：学习热力统一走语义令牌 `--color-heat-0..4`（neutral-100 → mint-200 → mint-400 → brand-500 → brand-700），组件不再直接引用 `--c-mint-*`。五档文字对比：0 用 `--color-text-subtle`（5.23:1），1–2 用 `--color-on-primary-container`（11.95:1 / 7.21:1），3–4 用 `--color-on-primary`（7.45:1 / 12.48:1，按 WCAG 2.2 相对亮度公式计算）。学习日历对 `data-level≥1` 增加数字下方圆点非颜色编码，图例从 `aria-hidden` 改为 `role="img"` + `aria-label`。
  2. **控件描边（P1）**：新增语义 `--color-control-border: var(--c-neutral-500)`（#87948D，白底 3.16:1，满足 WCAG 2.2 SC 1.4.11 ≥3:1）。仅用于交互控件：`.search`、`.input*`、`.opt`、`.tile`、`.switch::before`（关）、`.chip--outline`、`.btn--secondary`、`.audio--label`、`.checkbox`、`.asheet__no`、`.qcard__gap`、`.stepper button`；`--color-line-strong` 保留给非交互边界（锁定卡、槽位、图例色块等）。
  3. **金色（P1）**：`--color-accent-gold` 改 `var(--c-amber-700)`（#A66314，白底 4.76:1，≥3:1）；新增 `--color-accent-gold-bright: var(--c-gold-500)` 仅供深底装饰。金色仍不得作为正文色。
  4. **Manifest 方向（P1）**：`orientation` 由 `portrait-primary` 改为 `any`，与平板横屏侧栏布局一致（W3C Web App Manifest 允许 `any`）。
  5. **Maskable 图标（P1）**：重做 `public/icons/icon-maskable-{192,512}.png`：`--c-brand-700` 全幅底、主体缩至 66%（338/512）居中并加圆角，确保字标与角色落在中心 80% 直径安全区内；与普通图标字节不同（普通图标保持不变）。方案不引入新依赖，复用本地 Python+Pillow 临时脚本生成（脚本不入库）。调研记录：web.dev maskable 页面抓取返回空（**未核实**具体条文），安全区按评审给定 80% 直径与 Android 自适应图标通行规则执行；WCAG 1.4.11 已抓取原文确认 ≥3:1（https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html）。
  6. **Landmark 与跳转（P1）**：`App.vue` 增加 `.skip-link`（跳到 `#main`）；RouterView 包入 `<main id="main" class="app__main" tabindex="-1">`，`.app__main` 保持原 flex 高度链；侧栏按钮补 `aria-current="page"`；两个导航 `aria-label` 区分「侧边主导航」「底部主导航」。
  7. **横屏安全区（P1）**：在 `@container app (min-width: 1024px) and (orientation: landscape)` 内：`.rail` 宽度/左内边距叠加 `env(safe-area-inset-left)`；`.content`/`.learn-main` 叠加底部与右侧安全区；`.learn-foot` 叠加底部与右侧安全区。
  8. **性能残留项（P1）**：评审引用的 0.1.25 `comparison.json` 已被 D-212（词表 Worker + 虚拟滚动 + entries 缓存）与 D-213（去 `:has()`）覆盖，本轮核对 0.1.27 代码与 T-171/T-172 证据后**不新增代码**，避免重复改造。
  9. **字体（P2）**：从 `--font-sans` 移除未加载的 `"Inter"`，不新增字体依赖。
  10. **色彩模式（P2）**：仅浅色主题，`index.html` 增加 `<meta name="color-scheme" content="light">`，`base.css` `:root { color-scheme: light; }`。
  11. **行高令牌（P2）**：新增 `--lh-flat:1`、`--lh-num:1.08`、`--lh-tight:1.25`、`--lh-body:1.55`、`--lh-reading:1.65`、`--lh-prose:1.8`；CSS 中 27 处原始行高映射到令牌（`inherit` 保留）。阅读课文正文保留 1.8（`--lh-prose`）：压到 1.65 会使 768 竖屏密度门禁 `reading-passage` 栏轨空洞从 462px 升到 486px 越过 480px 阈值，也降低儿童长文可读性。
  12. **间距文档纠偏（P2）**：原型与生产令牌均为 `--space-1..6`、`--page-pad:20px`（平板内容列左右 28px 为规则覆盖）；修订 spec 14 §2.5/§5 文案，不新增未使用令牌。
  13. **统计 hero 元信息（P2）**：`heroMeta` 移除范围文案（范围由页内选择器承担），`.hero__meta` 增加 `text-wrap: pretty`。
  14. **日历加载态（P2）**：`StatsCalendar` 增加 `aria-busy`、`role="status"` 文案「正在加载学习日历…」；换月保留旧网格并加 `.is-loading`（opacity .55）。
  15. **图片加载（P2）**：非首屏 `<img>` 补 `loading="lazy" decoding="async"`，固定尺寸插画补 `width/height`；首页首屏 logo/主卡保持 eager；动态媒体图仅加 lazy/async（不猜尺寸）。
  16. **规范漂移（P2）**：spec 14 §3.7 步进器改 44×44（`--tap-min`）；§3.8 去掉 `🔊` emoji 示例；§3.11 增补 landmark/跳转/导航命名；§2.12 maskable 与 orientation 描述同步。
- **影响**：`src/ui/tokens.css`、`base.css`、`components.css`、`patterns.css`、`App.vue`、`components/{StatsCalendar,AppTabbar,PetHouse}.vue`、`pages/*.vue`（图片属性、StatsPage 元信息）、`index.html`、`vite.config.ts`、`public/icons/icon-maskable-{192,512}.png`、`docs/spec/14-UI设计规范.md`、`TASKS.md`。不新增依赖、不改业务契约、不部署。
- **关联**：D-085、D-086、D-098、D-124、D-212、D-213；T-173（P0/P1）、T-174（P2）。
- **验证**（2026-12-16，实际执行）：`npm run check` 113 文件 / 662 项全过；`NODE_OPTIONS= npm run build` 通过；`npm run check:browser` 五项全过（pages 160/0、font-lg 160/0、ui 30 页 0 失败 + `design/ui-exemptions.json` 3 条 D-214 控件描边豁免、layout3 20 页、portrait-density 通过）；headed Playwright 冒烟 5 视口 × 4 页 0 失败 0 console error（证据 `tests/results/ux-review-2026-12-16.json`）。未部署生产（无明确授权）。

---

#### D-215　词库商店纳入三模块内容包 + 讯飞配置粘贴识别增强
- **状态**：已实施（2026-12-16，用户反馈「词库商店只有背单词的，没有真题 / 读课文 / 口语」「讯飞服务填写内容无法识别、按钮不可按」）
- **背景**：三模块内容包（D-175）此前只在各自模块首页提供安装入口，词库商店只有词包；讯飞配置页原解析只认行首 `KEY=VALUE`，控制台复制的 `APPID：xxx`、标签/值分行、JSON 等内容无法识别，导致保存按钮一直禁用。
- **决策**：
  1. **商店统一列表**：新增 `services/content/store-source.ts` 的 `listStorePacks(db)`，合并 `listAvailablePacks` + `listAvailableQuizPacks` + `listAvailableReadingPacks` + `listAvailableSpeakingPacks`，返回统一 `StorePack`（词包 `module` 为空，模块包 `module: 'quiz' | 'reading' | 'speaking'`）。`listAvailablePacks` 仍只返回词包，不改语义（背词侧自动更新等继续使用）。
  2. **商店展示与操作**：词库商店新增「专项练习」分组（真题 / 读课文 / 口语），描述由服务层算好（题数 + Part / 篇数 + 句数 / 场景数 + 轮数）；未装 →「安装」调用各自 `install*PackFromUrl`；已装 →「打开」进入对应模块首页（`exam` / `reading` / `speaking`）；有新版本 →「更新」。整卡点击模块包同样进入模块首页；词包安装 / 使用 / 学习逻辑不变。
  3. **讯飞配置识别**：`src/ui/composables/ise-config.ts` 的 `parseIseConfig` 兼容 `KEY=VALUE`（可带 `export` / `const` / 引号 / 行尾注释）、`KEY: VALUE`（含全角冒号与 `=`）、空白分隔、JSON、以及「标签一行、值下一行」的整页复制；`XunfeiPage` 增加「识别不了？手动填写」三个密码输入兜底（手动值优先于自动识别），任一项缺失时给出提示且手动填写可直接启用保存按钮。
- **理由/依据**：用户明确要求从词库商店能装三模块内容；D-175 第 1 条已定「商店 / 安装链路复用」；`listAvailablePacks` 被背词侧多处依赖，不能把模块包混进词包契约。讯飞配置修改同时修复了原解析对控制台复制格式不兼容、没有手动兜底的问题。
- **影响**：`src/services/content/store-source.ts`、`src/ui/pages/PacksPage.vue`、`src/ui/composables/ise-config.ts`、`src/ui/pages/XunfeiPage.vue`、新增两份单测、`docs/spec/12` §4.3、`docs/spec/15` §6.3.2/§11.4/§11.6、`TASKS.md`。不新增依赖、不改数据表结构、不改模块安装契约。
- **关联**：D-100、D-101、D-175、D-194、D-198；T-175。
- **验证**（2026-12-16，实际执行）：`npm run check` 115 文件 / 670 项全过；`NODE_OPTIONS= npm run build`（v0.1.28）通过（precache 88 项）；headed Playwright 412×915 本地预览冒烟 17/17 通过、0 console error（证据 `tests/results/t175-store-xunfei-20261216/report.json` 及 4 张截图）。`npm run check:browser` 五项全绿（pages 160/0、font-lg 160/0、ui 30 页 0 失败 + 不变量通过、layout3 20 页、portrait-density 通过）。已部署生产：deployment `7ba06746-2d81-4561-b19c-184e50feda93`，入口 `assets/index-BVkd5x6P.js`，`check:prod` 12/12、生产浏览器冒烟 28/28、线上功能冒烟 6/6，快照 `tests/results/release-0.1.28-20261216-2023/`，回滚目标 0.1.27 `29419413-5e13-472f-92e1-e05b80a76add`。

#### D-216　maskable 图标生成脚本归档 + 0.1.28 发布受阻记录
- **状态**：脚本已归档；0.1.28 部署因本机外网（Cloudflare API TLS）不可达暂未上线（2026-12-16）
- **来源**：用户 2026-12-16 要求归档 maskable 图标生成脚本，并授权部署 0.1.28 + 冒烟回归。
- **决策/执行**：
  1. 生成脚本归档到 `content/scripts/build-maskable-icons.py`（Python 3 + Pillow；默认源 `public/icons/icon-512.png`，输出 `public/icons/icon-maskable-{192,512}.png`；全幅 `--c-brand-700` 底、主体 66% 居中、圆角 20%）。已实跑，产物与 D-214 归档的图标文件哈希完全一致。`NOTICE-generated-images.md` 与 spec 14 §2.12 记录命令与位置。
  2. 版本号升至 `0.1.28`（含 T-173/T-174 与并行完成的 T-175），changelog 顶部 0.1.28 汇总两批用户可见变更；`npm run check` 115 文件 / 670 项全过，`NODE_OPTIONS= npm run build` 通过（入口 `assets/index-MNwfG28C.js`、样式 `assets/index-DcBgE2d4.css`，precache 88 项）；`npm run check:browser` 五项全过（pages 160/0、font-lg 160/0、ui 0 失败、layout3 20 页、portrait-density 通过）；headed Playwright 本地冒烟 5 视口 × 4 页 0 失败 0 console error。
  3. 部署尝试 `wrangler pages deploy dist --project-name=ket2 --branch=main --commit-dirty=true` 两次（含加载 `.env` 凭据与关闭沙箱重试）均失败：`fetch failed`；本机到 `api.cloudflare.com`、`ket2.pages.dev`、`github.com`、`registry.npmjs.org` 的 HTTPS 握手均超时（`curl (35)`），国内站点 `baidu.com` 正常；系统代理 `127.0.0.1:7897`（verge-mihomo）CONNECT 可达但隧道 TLS 不返回，Clash 日志显示订阅/外网同样失败。未修改用户代理/网络配置，未上线、未产生 deployment；生产仍为 0.1.27（`29419413`）。
  4. 发布快照 `tests/results/release-0.1.28-20261216-2018/` 记录候选构建、本地 headed 冒烟与门禁；待网络恢复后重新执行部署 + `check:prod` + `prod-smoke` + 生产快照，再更新 T-023。
- **影响**：`content/scripts/build-maskable-icons.py`、`assets/generated/NOTICE-generated-images.md`、`docs/spec/14-UI设计规范.md`、`package.json`、`package-lock.json`、`src/shell/changelog.ts`、`DECISIONS.md`、`TASKS.md`、`tests/results/release-0.1.28-20261216-2018/`。不改业务逻辑、不改依赖。
- **关联**：D-214、D-215；T-173、T-174、T-175、T-023。

#### D-217　设计系统体检 + 快改样板（列表页 / 设置页）
- **状态**：已实施（2026-12-16，用户拍板「设计系统体检 + 快改清单，先拿列表页和设置页做样板」）
- **背景**：用户提出的「设计系统级界面升级规划」经评审方向合理但范围过大（全站换皮、换组件库、重画插画、改三端骨架）。拍板先做低风险快改，用两页样板验证规则后再推广。
- **决策/快改清单**：
  1. **范围**：只做设计系统体检 + 快改；不改令牌值、不改组件基调、不动三端骨架、不新增依赖、不新建治理文档（D-080）。样板页 = 列表页 `VocabPage.vue`（`/words/list`）+ 设置页 `MePage.vue`（`/me`）；其余页面（错题本、背词设置、词库商店等）另开任务推广，不顺手改。
  2. **设计系统层（`components.css`）**：
     - 补齐交互状态矩阵：`@media (hover: hover)` 下为主/次/幽灵/列表按钮、`iconbtn--plain`、`.list__item`、`.vlist--rows .vlist__row`、`.wrong-row`、未选中 `.chip--outline`、未选中 `.segmented button` 增加 hover 反馈（语义令牌，不硬编码）；禁用态补 `cursor: not-allowed`。触摸端不触发 hover，避免粘滞。
     - 新增 `.list-summary` 列表摘要条（登记 spec 14 §3.6.8）：列表列顶部显示「共 N 词 / 筛选后 X / 共 N 词」+ `清空筛选`（`.link`，≥44×44），不新增卡片层级、不承载主按钮。
     - `.card--tint .banner--ok` 补白底 + 薄荷描边：同色系着色卡内成功反馈不能与卡底融为一体。
     - 新增 `.banner--stack`（纵向堆叠）：多行提示块（说明 + 选项 + 操作）不再直接放进默认横排 `.banner`，修掉待确认导入提示被压成窄列并横向溢出的既有布局缺陷。
  3. **列表页样板（`VocabPage.vue`）**：
     - 顶部摘要条替代底部重复计数；筛选态显示筛选后/总数并给一键清空筛选；错误态补 `role="alert"`。
     - 加载错误与操作错误分离：收藏切换失败只在页内/Sheet 内显示 `.banner--error`（`role="alert"`），不再用错误空态顶掉整张列表。
     - 筛选 / 字母 chip 补 `aria-pressed`；虚拟行补聚合 `aria-label`（词 + 释义 + 状态 + 收藏）。
     - 保持 `@tanstack/vue-virtual`、Worker 读取、筛选单例与全部性能测试关键字不变。
  4. **设置页样板（`MePage.vue`）**：
     - 保存反馈改用 `.banner--ok/--error` + 图标 + `role="status"/"alert"`；失败用错误容器并保持可见（不再与成功反馈共用无色 `.meta`）；成功提示 1.5s 自动收起且不被旧定时器误清。
     - 存储申请结果、导入错误/摘要补 `role="status"/"alert"`；额度与复习上限预设 chip、导入模式 chip 补 `aria-pressed`。
     - 待确认导入时不再出现第二个 `.btn--primary`（D-125）：合并确认用 `.btn--list`、完整替换确认用 `.btn--danger`（危险操作语义），`导出备份文件` 仍是页面唯一主焦点；待确认导入块改用 `.banner--stack` 纵向排布。
  5. **回归测试**：新增 `src/ui/pages/design-quickfix.test.ts` 锁定上述规则；`check:ui` 不新增豁免、不修改 baseline。
- **影响**：`src/ui/components.css`、`src/ui/pages/VocabPage.vue`、`src/ui/pages/MePage.vue`、`src/ui/pages/design-quickfix.test.ts`、`docs/spec/14-UI设计规范.md`、`DECISIONS.md`、`TASKS.md`、证据快照 `tests/results/design-quickfix-20261216/`。不改业务契约、不改数据表、不升级版本号、不部署。
- **关联**：D-080、D-125、D-126、D-143、D-214；T-173、T-176。
- **验证**（2026-12-16，实际执行）：`npm run check` **116 文件 / 674 项全过**；`npm run check:browser` 五项全过（pages 160/0、font-lg 160/0、ui 30 页 553 项 0 失败 + 不变量通过 + 不新增豁免、layout3 20 页、portrait-density 通过）；headed 本地冒烟 412/768 两视口通过、0 console error（证据 `tests/results/design-quickfix-20261216/smoke.json` 与 10 张截图）。未部署、未升级版本号。

#### D-218　设计系统快改推广到其余页面（第 2 批：状态语义与反馈一致性）
- **状态**：已实施（2026-12-16，用户要求「继续完成其他页面的设计和修改」；`npm run check` 117 文件 / 680 项全过、`check:browser` 五项全过、headed 冒烟两视口通过）
- **背景**：D-217 完成列表页（VocabPage）与设置页（MePage）样板后，其余页面仍存在同类缺口：错误空态无 `role="alert"`、动态操作反馈只有无色 `.meta` 或无角色 `.banner`、切换/排序 chip 缺 `aria-pressed`、模块页安装/卸载错误只有 `.meta`、部分保存/清理反馈与成功提示无区分。
- **决策/范围**（延续 D-217 快改，不改令牌值、不改默认态视觉、不动三端骨架、不新增依赖、不新建治理文档）：
  1. **错误态语义**：所有页面加载/结果/安装错误的状态块补 `role="alert"`（`WrongbookPage`、`PacksPage`、`PartsPage`、`PackPage`、`WordsPage`、`StatsPage`、`ResultPage`、`ExamHomePage`、`ExamPackPage`、`ExamReportPage`、`ReadingHomePage`、`ReadingReaderPage`、`SpeakingHomePage`、`SpeakingScenePage`、`SpeakingResultPage`、`ExamSessionPage`、`SpeakingSessionPage`、`QuizPage`、`CardPage`、`ReadPage`、`SpellPage`）；清晰空态与 loading 状态保持原语义不变。
  2. **动态反馈语义**：
     - `WordSettingsPage` 保存/失败反馈补图标与 `role="status"/"alert"`；
     - `XunfeiPage` 的 `message` 由无色 `.meta` 升级为 `.banner--ok/--warn/--error` + 图标 + 角色，测试结果与顶部状态条补角色，手动填写入口补 `aria-expanded`；
     - `PacksPage` 的 `notice` 区分 ok/error/info 并补角色与对应图标，首次使用提示补 `role="status"`；
     - `StatsPage` 空记录提示、`ExamReportPage`/`SpeakingResultPage` 奖励条、`QuizPage`/`SpellPage` 作答反馈补 `role="status"`；`SpellPage` 提交失败补 `role="alert"`；
     - `ExamHomePage`/`ReadingHomePage`/`SpeakingHomePage` 的安装错误与 Sheet 内卸载错误补 `role="alert"`（Sheet 内错误升级为 `.banner--error`）；
     - 各页信息/降级类 `.banner--warn` 补 `role="status"`（不打断操作，仅读屏播报）；共享组件 `CloudSyncCard` / `PetHouse` / `StatsCalendar` / `ReadingWordCard` 的动态反馈补 `role="status"/"alert"`。
  3. **切换控件状态**：`WrongbookPage` 排序 chip、`PacksPage` 排序 chip、`WordSettingsPage` 作用范围 / 拼写方式 / 字号分段按钮与额度、复习上限 chip 补 `aria-pressed`；`WordSettingsPage` 上移/下移 `aria-label` 补关卡名；`WordsPage` 关卡调整链接补 `aria-expanded`。
  4. **不改动**：`HomePage`、`MePage`、`VocabPage` 默认态已符合本批规则（Home 已有 `role=alert`/`role=status`、`PetHouse` 等；不改结构）；不新增/修改 `.btn--primary` 数量；不改任何已有测试锁定的文案与关键字；`check:ui` 不新增豁免、不改 baseline。
  5. **回归测试**：新增 `src/ui/pages/design-quickfix-pages.test.ts` 锁定本批语义规则；headed 本地冒烟覆盖 `WrongbookPage`、`WordSettingsPage`、`PacksPage`、`XunfeiPage` 的错误/反馈状态与截图。
- **影响**：上列页面 `.vue` 文件、新增测试文件、`docs/spec/14-UI设计规范.md` §6 状态语义口径、`DECISIONS.md`、`TASKS.md`、证据快照 `tests/results/design-quickfix-pages-20261216/`。不改业务逻辑、数据契约、不升级版本号、不部署。
- **关联**：D-080、D-125、D-126、D-143、D-214、D-217；T-176、T-177。
- **验证**（2026-12-16，实际执行）：`npm run check` **117 文件 / 680 项全过**（`check:layout` 4532 paths OK、`check:classes` 375 类名未定义 0、`check:inline` 违规 0、`check:css` 0 违规、`typecheck` 通过）；`npm run check:browser` 五项全过（`check:pages` 160/0、`check:font-lg` 160/0、`check:ui` 30 页 553 项 0 失败 + 页面级不变量全过 + 豁免仍 61 项且未改 baseline、`check:layout3` 20 页通过、`check:portrait-density` 通过）；headed 本地冒烟 412/768 两视口全部通过、0 console error（证据 `tests/results/design-quickfix-pages-20261216/smoke.json` 与 12 张截图，脚本 `smoke.mjs`）：错题本/商店排序 chip `aria-pressed` 切换、背词设置保存成功 `.banner--ok[role=status]` 与非法输入 `.banner--error[role=alert]` 均带图标、讯飞页顶部状态条 `role=status`、手动填写 `aria-expanded` 切换且三项填完启用保存。人工看 412/768 截图排版正常；全站五档截图门禁通过。未升级版本号、未构建发布、未部署。

#### D-219　剩余技术债清理：favicon 品牌色对齐 + AC-T05 一年期明细清理
- **状态**：已实施（2026-12-16，用户要求「还有啥未完成的和技术债吗？有就完成他们」）
- **背景**：TASKS / spec 09 遗留两项可在本机完成的技术债：① `public/favicon.svg` 底色仍为 `#1f4d3f`，与 `--color-primary` 品牌主色 `#0D3B2E` 不一致（T-128 备注）；② spec 09 `AC-T05`「详细答题日志保留 1 年，一年后清理，清理不删 FSRS 当前状态」仍未实现（T-105 证据 / spec 09 §6–§7）。
- **决策/实施**：
  1. **favicon**：`public/favicon.svg` 底色改 `#0D3B2E`（`--c-brand-700`）、字形改 `#CFE7DB`（`--c-mint-200`），与品牌令牌同源；不新增依赖、不改图标生成链路。
  2. **保留清理**：新增 `src/services/system/retention.ts` 的 `runRetentionCleanup(db, now)`：
     - 保留期 365 天；启动后在 `useApp.boot` 后台执行，每天最多一次（`meta.retention` 记日期），失败静默不阻断学习；
     - 仅清理 `events` 中超过 1 年的**过程明细**（如 `quiz/answer`、`quiz/start`、`speaking/start`、`passage/lookup`、`words/drill` 等）；
     - 保留 `cards`、`reviews`（FSRS 与同步重放需要）、宠物状态、`pet/settlement`，以及统计/日历需要的汇总事件（`words/session`、`words/spelling`、`quiz/submit`、`passage/complete`、`passage/read-aloud`、`speaking/complete`、`speaking/turn`、`speaking/degrade`）；
     - 不清理 `quizResults` / `speakingResults` / `readingProgress` 等汇总；学习日历 12 个月范围限制沿用 `services/calendar.ts`。
  3. **文档**：spec 09 §2.3 记录落地口径、§6 标记 `AC-T05` 已覆盖、§7 移除该未决项；新增 `src/services/system/retention.test.ts`（2 项）与 favicon 回归断言（`ux-review-fixes.test.ts`）。
- **影响**：`public/favicon.svg`、`src/services/system/retention.ts`、`src/services/system/retention.test.ts`、`src/ui/composables/useApp.ts`、`src/ui/pages/ux-review-fixes.test.ts`、`docs/spec/09-统计与奖励.md`、`DECISIONS.md`、`TASKS.md`。不改数据表结构、不改同步/备份契约、不新增依赖。
- **关联**：D-209、D-217、D-218；T-105、T-128、T-178。
- **验证**（2026-12-16，实际执行）：`npm run check` **118 文件 / 683 项全过**（`retention.test.ts` 2 项 + favicon 断言通过）。

#### D-220　0.1.29 发布与单任务收尾
- **状态**：已实施（2026-12-16，用户授权部署与 push）
- **内容**：
  1. 版本号升至 `0.1.29`，`src/shell/changelog.ts` 顶部新增 0.1.29 条目（汇总 T-176 / T-177 用户可见变化 + favicon + 一年期明细清理）。
  2. 单任务状态归位：T-023 完成 0.1.29 发布记录并勾选；T-104 因 T-104c 需真实两台设备改为 `BLOCKED`（不再占 `DOING`）；T-106 保持 `BLOCKED`；当前无 `DOING`/`TODO` 任务。
  3. 本机全量门禁、生产构建、PWA 检查、浏览器门禁、Cloudflare Pages 部署、`check:prod`、生产冒烟与 Git push 的实际结果记录在 `TASKS.md` T-023 / T-178 与 `tests/results/release-0.1.29-*`。
- **关联**：D-216、D-217、D-218、D-219；T-023、T-104、T-106、T-176、T-177、T-178。
- **验证**（2026-12-16，实际执行）：`npm run check` **118 文件 / 683 项全过**；`check:browser` 五项全过（pages 160/0、font-lg 160/0、ui 30 页 553 项 0 失败 + 不变量通过、layout3 20 页、portrait-density 通过）；`NODE_OPTIONS= npm run build` 通过（入口 `assets/index-CsqGPFIZ.js`、样式 `assets/index-Bc-XqvGK.css`，precache 88 项）；`check:pwa` 通过；Cloudflare Pages 部署 deployment `715611f9-d5f4-4c74-a936-561acf49ed84`；`npm run check:prod` **12/12**（版本 v0.1.29、入口一致）；生产浏览器冒烟 **28/28**；快照 `tests/results/release-0.1.29-20261216-2320/`。Git 提交 `56e33e0` 并推送成功：分支 `feat/s3-foundation` 由 `4dbcb18` 更新到 `56e33e0`（`git -c http.version=HTTP/1.1 push origin feat/s3-foundation`，无 force；本机 GitHub HTTPS 需强制 HTTP/1.1）。

#### D-221　识别关答对不显示正确提示，直接进入下一关
- **状态**：已实施（2026-12-17，用户反馈「背单词-识别卡，选择正确之后，不需要显示正确提示，直接进入下一关」）
- **决策**：
  1. 识别关答对后不再设置 `feedback = 'ok'`、不渲染「答对了，继续下一个。」banner，也不等待 1400ms 定时器；保存首答成功后立即调用 `goNext()` / `advanceGate()` 进入下一关（或结果页）。
  2. 答错反馈保留（`.banner--error[role=status]`「答错了，再试一次。」），不显示正确答案、允许继续选、同词只提交一次首答的规则不变；首答保存失败仍显示错误条 + 重试且不推进。
  3. 同步修订 spec 01 §3.2、spec 12 §4.7、spec 14 §4.1；`recognition-variant-wiring.test.ts` 增加断言，`design-quickfix-pages.test.ts` 去掉 QuizPage 的 ok banner 断言。
- **影响**：`src/ui/pages/QuizPage.vue`、`src/ui/pages/recognition-variant-wiring.test.ts`、`src/ui/pages/design-quickfix-pages.test.ts`、`docs/spec/01`/`12`/`14`、`DECISIONS.md`、`TASKS.md`。不改判分/FSRS 写入、不改其它关卡反馈。
- **关联**：D-133、D-140、D-203；T-179。
- **验证**（2026-12-17，实际执行）：`npm run check` **118 文件 / 684 项全过**；`NODE_OPTIONS= npm run build` 通过（入口 `assets/index-BNzTa5Ba.js`、样式 `assets/index-Bc-XqvGK.css`，precache 88 项）；`check:pwa` 通过；headed 本地冒烟选对后 126ms 跳转到下一关、无「答对了」提示、0 console error（`tests/results/release-0.1.30-20261217-0009/smoke-recognition.json`）；Cloudflare Pages 部署 deployment `85a11393-60b5-4ae0-954f-5af4d137e9cc`，`check:prod` **12/12**、生产浏览器冒烟 **28/28**；`check:pages` 160/0、`check-ui --page quiz` 19 项 OK（单页逻辑改动使用定向门禁，未等待全量 `check:browser`）。Git 提交 `59ee53f` 已推送 `origin/feat/s3-foundation`（`a0d6c62..59ee53f`，无 force）。

#### D-222　UX 交互审计问题修复（2026-12-17，ux-interaction-audit 诊断 Top 5 + 次要项）
- **状态**：已实施（2026-12-17，用户要求修复 UX 诊断报告列出的全部问题）
- **来源**：2026-12-17 用户要求「把诊断的问题都修复，做好文档管理和更新」；诊断见 `delivery/ux-audit-20261217/小S英语前端UX诊断报告-2026-12-17.md`（9 层评分 76/100：可用但需优化；报告与截图/量测数据按 `docs/spec/00` §4 归档于 `delivery/`，不进 Git）。
- **决策**：
  1. **工程术语清除（P1）**：错题本底部、背词设置、我的页、学习页跳过提示、口语与模块页文案改为人话。用户可见文案不得再出现 `MVP-1`、`唯一评分点`、`讯飞评分，失败可降级`、`申请持久化` / `尚未持久化` / `自检`、`讯飞密钥` 等工程词（规则见 `ux-interaction-audit-fixes.test.ts`）；动作与判定规则不变。
  2. **我的页不折叠高级项**：原报告建议把存储 / 自检 / 语音服务折叠进默认关闭的「高级设置」。768×1024 实测当前两栏内容底距 tabbar 仅约 24px（`col-a` / `col-b` 底 936、tabbar 顶 960），折叠存储（161px）或语音服务（205px）任一都会让栏轨空洞越过 160px（D-168 门禁），且页面没有可补的真实增量信息；按 D-168「不为填白编造内容」，本轮只改文案、不改结构。
  3. **阅读器逐词热区（P1）**：`--lh-prose` 1.8 → 2.2（仅 `.passage__para` 使用）；`.sent__w` 增加 `padding: 6px 3px; margin: -6px 1px`，把行内词按钮命中高度从 27px 提到 45–46px，同时保持行内排版（margin box = 行高）；横向仍受行内文本约束（窄词最窄约 14px，WCAG 2.5.8 行内文本例外），靠竖向放大 + 词间 2px 空隙降低误触。不改查词 / 逐句音频 / 高亮能力。
  4. **口语对话唯一主操作（P2）**：空闲与录音中只保留回应区麦克风（开始 / 停止），底栏不再渲染第二个 `.btn--primary`（原「开始说 / 停止并提交」）；文字回答、降级、全部完成时底栏主按钮照旧；空闲 / 录音中「跳过这一轮」独占底栏并 `.grow`。`primary()` / `primaryLabel` 去掉重复分支；不改录音 / 评分 / 降级流程。
  5. **模块首页卸载入口可理解（P2）**：真题 / 读课文 / 口语首页右上角由 44×44 纯图标（`iconbtn iconbtn--plain` + `i-ph-trash`）改为带文字的 `btn btn--secondary btn--sm`（垃圾桶图标 + 「卸载」），`aria-label` 保留「卸载题库 / 课文包 / 口语包」；卸载确认 Sheet 与影响说明不变。
  6. **词汇表首字母筛选折叠（P2）**：默认只显示一个 `button.chip`「首字母：全部/当前字母」（`aria-expanded` + `aria-controls="vocab-alpha-bar"`）；点击展开原 `.alpha-bar`（A–Z 全部可见、命中区 44×44、不横滑），选字母或「全部」后收起。D-126「全部可见、不横滑、不缩小命中区」在展开态保持；解决默认态 4 行字母把一屏压到 6 个词的问题。筛选状态仍走 `useVocabFilters` 单例（返回页面保留）。
  7. **词库商店状态词统一 + 标题不截断（P2）**：tab、卡片状态 chip 与分组计数统一为「已安装 / 未安装 / 使用中」（原「已下载 / 可下载 / 正在使用」）；空态提示同步为「安装状态」；`.pack-card__main .pack__name` 取消单行省略，允许完整换行（spec 14 §3.6.5 ① 对词库商店卡片登记例外：多个词库名前缀相同，截断后无法区分）。不改安装 / 排序 / 自动更新逻辑。
  8. **额度按钮补名词（P3）**：学习页「减 1 / 加 1」→「今日新词 −1 / 今日新词 +1」，该行加 `row--wrap` 防窄屏溢出；aria-label 与 `session.adjustQuota` 不变。
  9. **跳过提示统一（P3）**：`LearnShell` 的 `#learn-skip-hint` 与 `SpellPage` 的 `#spell-skip-hint` 统一为「跳过会把这个词放进错题本，先不算答错；不影响本次进度。」；保留 `aria-describedby` 与无确认跳过契约。
  10. **阅读器进入页从顶部开始（P2，修大字体门禁暴露的问题）**：去掉 `load()` 末尾的 `scrollToCurrent()`，进入阅读页不再自动滚到「当前句」（375 大字体 × 行高 2.2 时会把标题滚到吸顶栏后面，读者从第 3 句开始看）；手动切句 / 播放时的滚动跟随保留（`goSentence` 内 `nextTick(scrollToCurrent)`）。spec 04 §3 同步。
  11. **不改（按既有决策）**：学习页“上重下空”不做垂直居中 / 拉伸填白（D-159、D-169 与 `check:ui` 短内容页贴顶不变量）；我的页不折叠（D-168，第 2 条）；不改数据 / 同步 / FSRS / 内容包 / 依赖 / 版本号，不部署。
  12. **门禁与测试**：新增 `src/ui/pages/ux-interaction-audit-fixes.test.ts` 锁定上述规则；更新受影响的旧断言（`ux-review-fixes.test.ts` 的 `--lh-prose` 期望）；不新增豁免、不改 baseline。
- **影响**：`src/ui/pages/{WrongbookPage,WordSettingsPage,MePage,SpeakingSessionPage,ExamHomePage,ReadingHomePage,SpeakingHomePage,VocabPage,PacksPage,SpellPage,ReadingReaderPage,ReadPage}.vue`、`src/ui/components/LearnShell.vue`、`src/ui/tokens.css`、`src/ui/components.css`、新增测试与旧断言更新、`docs/spec/12`/`14`/`04`、`DECISIONS.md`、`TASKS.md`。
- **关联**：D-126、D-159、D-168、D-169、D-206、D-214、D-217、D-221；T-180。
- **验证**（2026-12-17，实际执行）：`npm run check` **119 文件 / 694 项全过**（含新增 `src/ui/pages/ux-interaction-audit-fixes.test.ts` 10 项）；`npm run check:browser` 五项全过——`check:pages` 160/0、`check:font-lg` 160/0（首轮 375 reading-passage 暴露载入自动滚到当前句导致「首块被吸顶栏裁切」，改为进入页从正文顶部开始后复测通过）、`check:ui` 30 页 547 项 0 失败 + 页面级不变量全过 + 豁免仍 61 项且未改 baseline（未参与比对 24 项，含 `speaking-session.btnPrimary` 生产不可见，已人工确认由麦克风承担唯一主操作）、`check:layout3` 20 页通过、`check:portrait-density` 通过（既有豁免 3 项）。本地浏览器实测（`delivery/ux-audit-20261217/data/verify-fixes.json` + `shots/mobile-after/`，412×915 / 375×667，0 console error）：阅读 76 个词按钮命中高 45px；口语对话页可见 `.btn--primary` 0 个、无「开始说」；三模块首页卸载按钮 83×44 且文字「卸载」；词汇表折叠态可见 14 行（原 6 行）、展开 21 个字母 44px、选字母后收起并筛选；词库商店旧状态词 0 处、长标题完整换行；跳过提示双处一致；额度按钮 115×44；375 四页 0 溢出。未升版本、未构建、未部署。

#### D-223　平板端 UX 诊断与布局修复（2026-12-17，768 竖屏 / 1024 横屏 / 1280）
- **状态**：已实施（2026-12-17，用户指出「平板端也要做诊断，不能只做移动端」）
- **来源**：2026-12-17 用 `ux-interaction-audit` 框架补拍 768×1024 / 1024×768 共 21 页（截图 `delivery/ux-audit-20261217/shots/tablet/`），全部 0 横向溢出、0 console error；但发现 6 处平板专属布局缺陷。
- **决策**：
  1. **统计页洞察区单列（P1）**：`@container app (min-width: 768px)` 把 `.stats-insights` 分成 `1.15fr / 0.85fr` 两列，而统计主列实际只有 360–430px，导致「学习趋势」仅 200–240px 宽、`最近 30 天` 仅 148–178px 宽（标题竖排折成三行、热力格过小）。改为洞察区始终单列（趋势、热力各占满主列）；`stats-trend` 150px 高度保留。
  2. **词汇表列宽重分配（P1）**：768 下筛选栏 395px + 列表 293px、1024 下 339 + 275 + 226，主列表反而最窄，`vlist__meta` 被压到 36–54px（释义显示成 `adj.…`）。VocabPage 的 `.content` 增加 `content--vocab` 类名：768 竖屏 `minmax(220px,250px) minmax(0,1fr)`（实测筛选 250 / 列表 438）；≥1024 横屏 `minmax(180px,220px) minmax(0,1fr) minmax(220px,240px)`（实测 1024：筛选 220 / 列表 380 / 详情 240；1280：220 / 424 / 240）。`col-a--alpha` sticky 规则不变。
  3. **词库商店横屏空列（P1）**：PacksPage 的 `.content` 带 `content--col-b content--detail` 但只有 `col-a` 与 `col-b--detail`，≥1024 命中的是「主区 + 侧栏 + 辅助栏」三列模板 → `col-a` 只占第 1 列 339px，中间 275px 是空列。新增 ≥1024 横屏 `.content--packs` 规则：两列 `minmax(0,1fr) minmax(220px,260px)`（列表 596 + 辅助栏 260），卡片保持单列（实测 2 列卡片会把「A2–B1 阅读课文」折成两行、「KET 口语场景」从词中间折断）。
  4. **首页宠物卡折行（P2）**：768 竖屏右栏 293px 下「宠物小屋」被折成两行；`.pet-card .btn { white-space: nowrap; flex: 0 0 auto; }`；同时隐藏装饰星标 `.stars`（`aria-hidden`）把空间还给「Lumi 陪着你」与按钮（修复标题被折成「Lumi 陪 / 着你」）。
  5. **我的页品牌卡标题粘连（P2）**：`小S英语` 与 `我家的私人英语教练 · v0.1.30` 两个 `span` 行内相连（实测同一行粘连），外层 `.grow` 改 `grow stack stack--sm` 纵向排布。
  6. **词汇表筛选 chip 换行（随第 2 条）**：筛选栏收窄到 220–250px 后 4 个状态 chip 会横向溢出（已掌握被裁切），筛选行改 `row row--wrap`（375 一行、平板两行）。
  7. **统计页今日条对比度（随第 1 条）**：1024 横屏 `.content--float` 上浮到 hero 上，`.stats-today` 直接压在深色插画上；1024 横屏给它 `.card` 同款表面底 + 描边 + 内边距。
  8. **学习页竖屏列高不拉伸（P2）**：≥768 `.learn-wrap` 为 grid 且 `align-items: start`，`.learn-col` 不占满高度，口语对话页 `respond` 的 `margin-top:auto` 失效 → 回应卡下方出现约 330px 空白。改 `align-items: stretch`，`.learn-rail` 显式 `align-self: start`（sticky 不变）；各学习页内容仍 `justify-content: flex-start` 贴顶（D-159），只把空白移到聊天气泡与回应区之间（回应区贴底拇指区）。
  9. **不改**：不动三端骨架规则（D-167/D-168）、不改 `check:ui` baseline/豁免、不改业务契约/依赖/版本号、不部署。
- **影响**：`src/ui/patterns.css`、`src/ui/components.css`、`src/ui/pages/VocabPage.vue`、`src/ui/pages/MePage.vue`、`src/ui/pages/ux-interaction-audit-fixes.test.ts`、`docs/spec/14`、`DECISIONS.md`、`TASKS.md`。
- **关联**：D-159、D-167、D-168、D-169、D-222；T-180。
- **验证**（2026-12-17，实际执行）：同 T-180 证据；`npm run check` 119 文件 / 694 项；`npm run check:browser` 五项全过且 baseline / 豁免未改；本地实测（`delivery/ux-audit-20261217/scripts/tablet-measure.mjs`、`shots/tablet/after-*.png`，768/1024/1280，0 溢出 0 console error）：统计 `.stats-insights` 宽 430/360/404（原 240/200/225）；词汇表列宽 250+438 / 220+380+240 / 220+424+240，`vlist__meta` 162/131/154（原 54/36/50）；词库商店 1024 列表 596 + 辅助栏 260（原 339 + 空列 275）；首页宠物按钮 75×44 单行、标题单行；我的页标题与副标题上下两行（top 442 / 481）；768 口语回应卡贴底。未升版本、未构建、未部署。

#### D-224　PWA 更新机制改回官方 virtual:pwa-register + 0.1.31 发布（2026-12-17）
- **状态**：已实施并上线（2026-12-17，用户反馈「点更新没啥反应、更新记录也没有、是不是没按部署文档部署」，并要求「参考成熟 PWA 更新机制、更新秒速且无痕迹、不要自己造轮子」）
- **事实核查**：
  1. 线上 `https://ket2.pages.dev` 仍是 0.1.30（入口 `assets/index-BNzTa5Ba.js`，与 T-179 发布记录一致）；T-180（`84ec397`）只做了本地提交，**没有升版本、没有写更新记录、没有部署**——所以点「检查更新」只会得到「已是最新版本 v0.1.30」，「更新记录」也只有到 0.1.30。
  2. 线上实测：点「检查更新」约 1 秒后提示「已是最新版本 当前 v0.1.30」并 2.6 秒收起；「更新记录」Sheet 正常打开（v0.1.30 + 可展开的「历史版本（30）」）——按钮本身没坏，是**没有新版本可更**。
  3. 但现行 `src/shell/pwa.ts` 仍手写 `register()` / `updatefound` / `controllerchange` / `hadController` / `hasNewHtmlBuild` 兜底，且自动刷新只允许 `home/words/stats/exam` 四页：用户停在「我的 / 词汇表 / 阅读器」等页面时新 SW 即使接管也不会生效，更新慢且时不生效；自动刷新还会弹「正在更新」提示，不够无感。
- **调研（2026-12-17，真实链接）**：
  - vite-plugin-pwa 官方 Auto Update：https://vite-pwa-org.netlify.app/guide/auto-update —— `registerType:'autoUpdate'` 强制 `skipWaiting+clientsClaim`，页面入口用 `registerSW({ immediate: true })`，由 workbox-window 在 `activated(isUpdate)` 时刷新；
  - vite-plugin-pwa 官方 Periodic SW Updates：https://vite-pwa-org.netlify.app/guide/periodic-sw-updates —— `onRegisteredSW(swUrl, r)` 中先 `fetch(swUrl,{cache:'no-store',headers:{cache:'no-store','cache-control':'no-cache'}})`，状态 200 再 `r.update()`；`r.installing` 或离线时跳过；
  - Chrome Workbox 更新处理：https://developer.chrome.com/docs/workbox/handling-service-worker-updates —— `skipWaiting` 后监听接管事件再刷新，避免旧壳混用。
  - 结论：**A 直接复用**——`vite-plugin-pwa@2.0.0` 已内置 `virtual:pwa-register` 与 `workbox-window@7.4.1`，不新增依赖、不升级插件主版本（D-083 第 5 条）。
- **决策**：
  1. **`src/shell/pwa.ts` 重写为官方虚拟模块薄封装**：`registerSW({ immediate: true, onNeedReload, onRegisteredSW, onRegisterError })`；删除手写 `navigator.serviceWorker.register()`、`controllerchange`、`hadController` 守卫、`hasNewHtmlBuild` HTML hash 兜底与 `waitForInstalled`。首次安装不触发更新由 workbox-window 的 `isUpdate` 原生保证（D-173 意图保留）。
  2. **检查时机**：官方周期片段 60 秒 + 回到前台（`visibilitychange`）+ 窗口聚焦（`focus`）+ 恢复联网（`online`）+ SPA 路由切换（`App.vue` 监听路由）+ 已受控页面注册后 300ms 立即探测一次；后台探测 5 秒节流；手动「检查更新」走同一 `probe()`（6 秒超时，超时返回 `pending`；`update()` resolve 后再等 450ms 观察 `updatefound`，避免把刚发现的更新误报成 latest）。
  3. **刷新策略（更新秒速且无痕迹）**：`App.vue` 自动刷新由「四页白名单」改为「排除法」`AUTO_APPLY_BLOCK = 学习页（quiz/card/read/spell/examPractice/examMock）+ speakingSession + result + reward + readingPassage + packs + pack`；其余页面在新 SW 激活后 **400ms** 静默 `location.reload()`，**不再弹「正在更新」提示**（仅失败提示）；被排除页面等用户回到安全页面再刷新。手动「检查更新」仍由设置页提示「发现新版本 → 正在为你更新」。
  4. **发布与更新记录**：版本升至 **0.1.31**，`APP_CHANGELOG` 顶部追加 0.1.31（汇总 T-180 界面/平板修复 + 本次更新机制优化），解决“没有更新记录”；按 `docs/spec/11` §4.8 完整发布（快照 → 构建/门禁 → `wrangler pages deploy` → `check:prod` → 生产浏览器冒烟 28 项 + 更新实测 → 回滚目标 0.1.30 `85a11393-60b5-4ae0-954f-5af4d137e9cc`）。用户 2026-12-17 的追问即部署授权依据。
  5. **构建与缓存（更新秒速的关键）**：实测线上 0.1.30 的 SW 在本机网络下安装 >75 秒只缓存 39/88 个条目——Vite 默认按路由拆成 75 个 JS chunk，Workbox 需逐个请求，且 Cloudflare Pages 默认 `Cache-Control: max-age=0, must-revalidate` 使重复校验也走网络；旧客户端点「检查更新」6 秒超时后还可能误报。
     - `vite.config.ts` 增加 `build.rollupOptions.output.inlineDynamicImports: true`：单入口 JS（826KB → 约 300KB gzip）替代 75 个 chunk，预缓存条目 88 → 17（单 JS + CSS + 2 个 Worker + 图标/manifest/根 HTML）；首屏多下载约 180KB gzip（PWA 安装后由 SW 缓存兜底），换取新 SW 安装/切换只需少数请求。Worker 仍独立文件（`content.worker` / `vocab.worker`）。
     - 新增 `public/_headers`（Cloudflare Pages 原生支持的响应头文件）：`/assets/*` 与 `/workbox-*.js` → `public, max-age=31536000, immutable`；`/sw.js` → `no-cache, must-revalidate`。带哈希的资源可被浏览器 HTTP 缓存复用，SW 预缓存与页面加载不再重复回源，更新检查永远拿到最新 sw.js。
     - 仍不改 `vite.config.ts` 的 `registerType:'autoUpdate'` / `skipWaiting` / `clientsClaim` / Workbox 预缓存范围（只缓存应用壳，D-083）；不新增依赖、不升级依赖。
- **影响**：`src/shell/pwa.ts`、`src/shell/pwa.test.ts`、`src/ui/App.vue`、`vite.config.ts`、`public/_headers`、`package.json`、`package-lock.json`、`src/shell/changelog.ts`、`docs/spec/14` §3.9、`docs/spec/10` §4.1/§10.7、`docs/spec/11` §4、`DECISIONS.md`、`TASKS.md`、`tests/results/release-0.1.31-*`。
- **关联**：D-083、D-106、D-108、D-164、D-173、D-222、D-223；T-181、T-023。
- **验证**（2026-12-17，实际执行；快照 `tests/results/release-0.1.31-20261217-1238/`）：
  - `npm run check` **119 文件 / 694 项全过**（`check:version` v0.1.31 / changelog 32 条、`check:layout` 4873 paths、`check:classes` 376 类名、`check:inline`/`check:css` 0 违规、`typecheck` 通过）；`NODE_OPTIONS= npm run build` 通过（入口 `assets/index-GdGfsjhQ.js` / 样式 `assets/index-CvhM4M3I.css`，precache **17 entries / 1821.63 KiB**，原 88 entries）；`npm run check:pwa` 通过。
  - 部署：`wrangler pages deploy dist --project-name=ket2 --branch=main`（去掉失效本地代理后成功）→ deployment `e4313f44-08fa-46f6-8ec7-9e3ff4c0bc8e`；`npm run check:prod` **12/12**（入口一致、版本 v0.1.31）；生产浏览器冒烟 **28/28**、0 console error；生产响应头 `/assets/*` 为 `public, max-age=31536000, immutable`、`/sw.js` 为 `no-cache, must-revalidate`。
  - 真实旧客户端（持久化 Chrome profile，初始 v0.1.30 / `index-BNzTa5Ba.js` / SW activated / 83 缓存）：重新打开生产首页后 **5863ms** 自动静默切到 `index-GdGfsjhQ.js`（loads 2、同 hash、0 toast、0 console error）；「我的」显示 v0.1.31，更新记录顶部为 0.1.31 条目（`prod-old-client-update.json`）。
  - 新版本生产实测（全新 Chrome profile）：SW 注册到 activated + 接管 **3137ms**（旧 88 条版本在同一慢网环境 >75 秒仅缓存 39/88 未激活）；「检查更新」**778ms** 返回「已是最新版本 当前 v0.1.31」；更新记录显示 0.1.31（`prod-new-sw-check.json`）。
  - 本地更新端到端（真实构建产物 + 改写 sw.js 模拟发版）：安全页 `#/me` 聚焦后 **1558ms** 静默刷新（0 toast）；排除页 `#/packs` 不刷新、切回首页 **540ms** 自动刷新；手动检查 **1333ms** 完成刷新并出现「发现新版本」提示；全新安装 loads=1 不自动刷新；0 console error（`pwa-update-e2e2.mjs`）。
  - 未验证：`wrangler rollback` 未演练；真机 T-106 仍 BLOCKED。已部署 0.1.31；回滚目标 0.1.30（`85a11393-60b5-4ae0-954f-5af4d137e9cc`）。

---

#### D-225　文档整理与分层：历史滚动归档 + 状态单一真源（2026-12-17，用户要求「整理文档，太长了」）
- **状态**：已实施（2026-12-17，用户要求整理杂乱过长的文档）
- **问题**（2026-12-17 实测）：
  1. 根文档过长且混入历史日志：`DECISIONS.md` 2420 行 / 378KB、`TASKS.md` 1870 行 / 282KB、`ENGINEERING.md` 443 行含 28 节历史纵切。
  2. 发布状态多处各抄一份且过期：`README.md` 版本徽章停 0.1.23；`PRODUCT.md` §7 停 0.1.23（2026-12-14）；`BLUEPRINT.md` §11.2 停 0.1.23；`ENGINEERING.md` §8 停 2026-12-08；`docs/spec/11` §4E 停 0.1.4、§5 停 0.1.27。
  3. 结构缺陷：`docs/spec/14` 缺 `## 5` 标题（五档响应式表格悬空在 §4.3 下）且有一句重复的实现口径；`DECISIONS.md` 章节标题仍写「D-059～D-069」而实际写到 D-224；D-189 排在 D-188 之前。
  4. 用户 2026-12-17 明确要求整理；按 `AGENTS.md` §四「删除/合并需 D-xxx + 用户确认，先归档再移除」，本次以用户指令为确认，D-080 治理冻结仅临时解冻一次用于文档整理，不新增流程/检查器。
- **决策**：
  1. **历史滚动归档（只移不改）**：已完成任务、历史决策、阶段进度原文移入 `docs/archive/`，活跃文档只留索引与指针。
     - `TASKS.md`：T-001～T-181 全部已完成任务（141 项）原文 → `docs/archive/TASKS-已完成-2026-12-17.md`；活跃文件保留使用规范、状态总览、2 条阻塞（T-104 / T-106）、归档索引、阶段复盘（依据 `TASKS.md` 原 §0.1/§6 规则「已完成项移到已完成归档，仍保留证据」）。已完成查询命令改为指向归档文件。
     - `DECISIONS.md`：D-059～D-189（130 条）全文 → `docs/archive/决策记录-D-059-D-189.md`；活跃文件保留 §1 全量索引（1.1 D-001～D-058 原表；1.2 D-059～D-189 一行索引）与 §2 活跃正文 D-190～D-225。后续新决策继续递增；窗口满后再按同样方式滚动。
     - `ENGINEERING.md`：§9～§36（S3 纵切与内容管线阶段记录）→ `docs/archive/阶段进度记录-2026-12-17.md`；活跃文件保留 §1～§8 + §9 归档指针。
     - `BLUEPRINT.md` §11.2：历史里程碑原文并入 `docs/archive/阶段进度记录-2026-12-17.md`；§11.2 只留当前状态摘要与指针。
  2. **状态单一真源**：版本号、deployment、入口脚本、门禁/冒烟结果只在根 `TASKS.md` 顶部「当前」一行维护；`PRODUCT.md` §7、`BLUEPRINT.md` §11.2、`ENGINEERING.md` §8、`docs/spec/11` §4E 改为当前摘要 + 指向 `TASKS.md`，不再各自抄写发布 ID 与测试数。`README.md` 版本徽章随发布更新（当前 0.1.31）。
  3. **修复结构缺陷**：`docs/spec/14` 补 `## 5. 响应式与三端适配` 标题、删重复句并加目录；`docs/spec/15` 加目录；`docs/spec/12` 头部去掉与已冻结视觉矛盾的旧表述（范围/视觉两行）；`docs/spec/00` §4 增补「滚动归档」「状态单一真源」两条规则并在 §4.1 登记 3 个新归档文件；`BLUEPRINT.md` §14 文档地图补归档与交付物说明。
  4. **不改**：不改代码、测试、依赖、配置；不改写任何历史条目/任务原文（只移动）；不删任何决策、任务或证据；不新增检查器或流程文档；已有归档（`决策记录.md`、`S2.1-审计收敛报告.md` 等）保持不动。
- **影响**：`TASKS.md`、`DECISIONS.md`、`ENGINEERING.md`、`BLUEPRINT.md`、`PRODUCT.md`、`README.md`、`docs/spec/00`、`docs/spec/11`、`docs/spec/12`、`docs/spec/14`、`docs/spec/15`；新增 `docs/archive/TASKS-已完成-2026-12-17.md`、`docs/archive/决策记录-D-059-D-189.md`、`docs/archive/阶段进度记录-2026-12-17.md`。
- **关联**：D-063（文档压缩）、D-076（文档治理与目录契约）、D-080（治理冻结）、D-082（TASKS 唯一）；用户 2026-12-17 要求。
- **验证**（2026-12-17，实际执行）：
  1. **数据无损**：归档前后逐项核对——`TASKS` 已完成任务（`^- \[x\] \*\*T-`）141 → 141 条，原文在 `docs/archive/TASKS-已完成-2026-12-17.md`，活跃文件只剩 2 条阻塞（T-104 / T-106）；`DECISIONS` 索引 58 + 130 条、活跃正文 D-190～D-225 共 36 条，编号连续（D-104 为原文件已注明未使用）；`ENGINEERING` §9～§36 与 `BLUEPRINT` §11.2 历史里程碑原文全文进 `docs/archive/阶段进度记录-2026-12-17.md`。
  2. **体量**：`TASKS.md` 1870 → 96 行；`DECISIONS.md` 2420 → 805 行（约 378KB → 92KB）；`ENGINEERING.md` 443 → 250 行；`BLUEPRINT.md` 469 → 442 行；`docs/spec/14` 补目录与 §5 标题、删重复句（1286 → 1302 行），`docs/spec/15` 补目录（1336 → 1342 行）。
  3. **结构与门禁**：活跃文档相对链接扫描 0 失效；`docs/spec/14` 章节 1～9 连续；`npm run check:layout` 4885 paths OK；`node scripts/check-version.mjs` v0.1.31 / changelog 32 条 OK；`npm run check` **119 文件 / 694 项全过**。

---

#### D-226　词库商店按四模块分区（2026-12-17，用户要求「商店分四个模块、四个功能」）
- **状态**：已实施并部署（2026-12-17；0.1.32 起生效）
- **问题**：D-215 已把词包 + 真题 / 读课文 / 口语三类模块包并入同一个词库商店，但只有一个混合列表，「专项练习」组把三模块挤在一起；用户看不出「四个模块、四个不同功能」。代码并非「没有四模块」，而是缺少清晰的四入口分区。
- **决策**：
  1. 商店页顶部加四个等宽分区入口「背单词 / 真题 / 读课文 / 口语」，各带独立功能说明；一级筛选从「全部 / 已安装 / 未安装」改为分区切换在上、安装状态在下。**2026-12-17 审计修订**：用户反馈大说明卡占首屏且与导航重复，D-227 将入口改为紧凑玻璃分段（图标 + 短名、52px 一行），功能说明改由按钮 `title` 与模块分组头承载，不再放在按钮内；spec 12/15 已同步此口径。
  2. 背单词分区显示词包（沿用五大类 + 其他分组与推荐 / 安装 / 使用 / 学习）；三个模块分区各只显示对应模块包（安装 / 更新 / 打开，描述由服务层算好，D-215）。
  3. 分区状态为页面内 `ref`，重进商店恢复默认「背单词」，不落 localStorage、不进共享 store（延续 D-082 filter-reset 口径）。
  4. **不改**：不改路由与底部导航、不改 `store-source.ts` 契约与安装链路、不改四大学习模块本身、不加独立商店页（用户已选「商店内四分区」而非「四个独立商店页」）。
- **影响**：`src/ui/pages/PacksPage.vue`、`src/ui/components.css`（新增 `.section-switch*`）、`docs/spec/12` §4.3、`docs/spec/14`、`docs/spec/15` §11.4、`DECISIONS.md`、`TASKS.md`。无新依赖、无 D-xxx 之外的契约变更。
- **关联**：D-100 / D-101（商店分组与目录契约）、D-215（三模块包入店）、D-222（状态词）、D-080（治理冻结，本条属产品规格增长，允许）；用户 2026-12-17 拍板「商店内四分区」。
- **验证**（2026-12-17，实际执行）：`npm run check` **121 文件 / 713 项全过**（含新增四分区接线单测 6 项）；四分区接线与文案断言见 `src/ui/pages/packs-four-sections.test.ts`。随 0.1.32 部署（deployment `1e735a2d-834d-4242-9c10-65d5023dee83`），生产四分区核验 11/11、截图见 `tests/results/release-0.1.32-20261217-1715/`。

---

#### D-227　视觉材质升级：Liquid Glass 液态玻璃（2026-12-17，用户选定方向并授权「先做设计规范，再提升优化」）
- **状态**：已实施并部署（2026-12-17，按「先规范、再实现、后验证」执行；0.1.33 起生效，deployment `428c2dfb-9ec3-4969-a41a-b4a12e987637`）
- **问题**（诊断 `tests/results/depth-audit-20261217/` + 调研 `delivery/research/2026-12-17-立体感-玻璃拟态-SVG调研.md`）：界面整体偏平——`--shadow-card` 从建站起过弱（等效几乎不可见）；tint 卡按 D-152 禁外阴影只有 1px 内高光；统计页 15 卡中 9 张 tint；hero 压暗 .95→.68 遮住 3D 主体；0.1.32 四分区卡片纯平。用户明确反馈「全部都是平板（扁平）设计，没有立体感」，要求参考 2026 流行设计、要立体感强 + 更多 SVG 与半透明。
- **调研与选型**：对比 2026 四个公开流行方向（Liquid Glass / Claymorphism / Modern Skeuomorphism / Spatial Depth），产出可切换 HTML 原型 `design/preview/2026-12-17-depth/index.html`（单文件自包含，4 方向 × 首页/统计/词库商店/组件总览）。用户 2026-12-17 选定 **Liquid Glass（Apple iOS 26 风）**，并要求先落设计规范再实现。
- **决策**：
  1. **材质语言 = Liquid Glass（浅色，品牌墨玉绿不变）**：卡片统一升级为玻璃材质——斜向玻璃填充（半透明白渐变）+ 斜向 gloss 高光（并入 `background` 多层，不新增伪元素层）+ 1px 白色高光边（上沿更亮）+ 上沿内高光 + 下沿内暗边 + 落地阴影。`--shadow-card` / `--shadow-float` 重新定值（更强可见）。
  2. **彩色卡（tint）台阶化**：改「同色系半透明玻璃渐变 + 白色玻璃边 + 同色系轻外阴影（`--shadow-tint-*`）+ 内高光/内暗边」，**废止 D-152「彩色卡无外阴影」**（保留其内高光初衷）；禁止单色平涂。
  3. **深色主卡 `.card--primary`**：墨玉渐变 + 玻璃斜向高光 + 更强内高光 + `--shadow-float`。
  4. **环境层**：`.app` 底层铺静态「极光光斑」背景（`--ambient-bg`：右上薄荷 / 左下天蓝 / 右下淡紫三团低饱和 radial-gradient，无动画）；玻璃卡与导航透出环境色形成通透感。不新增 DOM 节点、不改布局。
  5. **实时模糊边界（性能红线）**：`backdrop-filter` 只用于**外壳与浮层**——`.tabbar`、`.rail`、`.lightbar`（如启用）、`.sheet__panel`、hero 内 `.iconbtn`；**内容卡不用实时 backdrop-filter**（其背后是静态环境渐变，模糊无视觉收益、只耗 GPU），用半透明玻璃渐变 + 高光边实现同等观感。禁止对 `backdrop-filter` 做动画。
  6. **导航形态**：`.tabbar` 升级为**悬浮玻璃胶囊**（左右/下 10px 外边距、圆角 `--radius-card`、四边玻璃边 + 内高光 + 上浮阴影、实时模糊；高度仍 `--tabbar-h: 64px`，安全区改用下外边距叠加 `env(safe-area-inset-bottom)`）；横屏 `.rail` 强化玻璃边与阴影（宽度仍 88px）。不改导航项数量/顺序/路由/文案。
  7. **hero 露出 3D**：新增 `--hero-scrim-strong/medium/subtle`（0.84 / 0.48 / 0.14），仅替换全部 hero 变体渐变；`--color-overlay-*` 保持给 sheet 背板/hero 内按钮用，避免联动。文字对比仍以实测为准（必要时回退）。
  8. **按钮 / 图标块 / 分段 / 弹层**：主按钮保留 `--color-primary` 实底（不改底色），加内高光 + 双层阴影；次按钮加柔影；`.tileicon` 加 1px 玻璃边 + 更深的图标阴影 + 下沿内暗边；`.segmented` 容器改玻璃凹槽、选中项深墨玉玻璃胶囊；`.sheet__panel` 顶部圆角玻璃面板（实时模糊 + 玻璃边 + 内高光）。
  9. **不改**：不改令牌语义名（只新增 Liquid Glass 令牌 + 重定阴影/hero scrim 值）、不改布局骨架 / 信息架构 / 路由 / 字号 / 触控尺寸 / 文案 / 功能；不新增依赖；不加指针追踪眩光 JS（静态 gloss 即可）；不做 SVG 折射滤镜（Chromium-only，留作后续增强）。
  10. **基线**：`design/baseline-412.json` 的材质属性（`boxShadow` / `backgroundColor` / `backgroundImage` / `borderTopColor` / `borderRadius` 等）按 D-227 重新定基线（只更新受本决策影响的属性，布局与尺寸属性仍以原型为准）；豁免不新增。spec 14 同步新增 §2.13 与修订 §2.5/§2.10/§3.3/§3.11/§6/§9。
- **影响**：`src/ui/tokens.css`、`src/ui/components.css`、`src/ui/patterns.css`、`docs/spec/14-UI设计规范.md`、`design/baseline-412.json`、`DECISIONS.md`、`TASKS.md`；证据 `tests/results/release-0.1.32-*/` 之外新增 `tests/results/liquid-glass-20261217/`。
- **关联**：D-117 / D-121 / D-143（令牌与视觉基线）、D-151（底栏玻璃先例）、D-152 / D-153（层次条款，材质部分由本条修订）、D-217 / D-218（设计系统快改）、D-222 / D-223、D-226；T-184。
- **验证**（2026-12-17，实际执行）：见 `TASKS.md` T-184 证据行（`npm run check`、`check:ui` 重新定基线后结果、五档 `check:pages`、截图与对比度实测）；发布与生产冒烟证据 `tests/results/release-0.1.33-20261217-1833/`。**对抗性审计修订（同日）**：补 `.stats-today` 玻璃化、hero 图标按钮模糊令牌化、分段选中项深墨玉玻璃、`--glass-fill*` 不透明度下限、补登记 `--glass-tab-on-bg`；见 `delivery/audit-2026-12-17-liquid-glass.md`。

#### D-228　对抗性审计修复：材质下限、模块包可见性、录音竞态与平板统计分区（2026-12-17）

- **状态**：已实施并部署（0.1.34 起生效）
- **背景**：用户要求对 D-227 / 0.1.33 做对抗性审计，并追加三项反馈：平板横竖屏「格子乱堆、没有主次」；朗读关配好讯飞密钥后仍提示「没有录到声音」且不出现权限提示；词库商店安装真题 / 读课文 / 口语后模块页像没有内容。
- **决策**：
  1. **材质下限按规范补齐**：`--glass-fill` 最低白度 .30 → .62、tint .50 → .78（spec14 §2.13 可读性下限）；hero 图标按钮模糊改 `--glass-blur-nav`；分段选中项改深墨玉玻璃胶囊；1024 横屏 `.stats-today` 从实底 + 深色描边改玻璃配方；补登记 `--glass-tab-on-bg`。
  2. **模块包可见性**：商店模块分区的 `section-*` 分组不在初始 `expanded` 表里，旧模板 `v-if="expanded[g.id]"` 让「共 1 个内容包」却没有卡片。改为 `isExpanded()` 默认展开（显式折叠才隐藏），安装 / 打开链路不变，仍是「服务器下载 → 本机入库 → 模块页读取」。
  3. **录音竞态修复**：VAD / 超时自动停止时，`hardStop()` 先调 `recorder.stop()` 再同步触发 `onAutoStop`，页面立刻 `stop()` 时 recorder 已 inactive，旧 `finish()` 直接 resolve，漏掉尚未派发的 `dataavailable` → 误报「没有录到声音」。改为所有停止入口共用 `ensureStopped()`：先挂 `onstop`、再调 `stop()`，页面回调与 `finish()` 等同一个 Promise。
  4. **平板统计分区（T-185）**：≥768 统一为「通栏控制条 → 主区 / 侧区」两栏网格；≥1024 主区再分「今日概览 + 2×2 指标」与「趋势 / 热力」两栏，右侧为词汇掌握 / 需要关注，保持与竖屏的结构差异（spec14 §2.6.1）。大字体档 768 日历卡头允许换行，不新增豁免。
  5. **文档口径**：D-226 / D-227 的状态与验证行同步到已部署事实；审计过程见 `delivery/audit-2026-12-17-liquid-glass.md`，模拟证据见发布快照。
- **影响**：`src/ui/tokens.css`、`src/ui/components.css`、`src/ui/patterns.css`、`src/ui/pages/{PacksPage.vue,ux-interaction-audit-fixes.test.ts,packs-four-sections.test.ts}`、`src/platform/recorder.ts`、新增 `src/platform/recorder.test.ts`、`docs/spec/14`、`DECISIONS.md`、`TASKS.md`。
- **验证**：`npm run check` 122 文件 / 716 项全过；`check:ui` 0 不符；`check:pages` 160/160；`check:font-lg` / `check:layout3` / `check:portrait-density` 全过。模拟验证：Chrome 假麦克风 WAV + `routeWebSocket` 模拟讯飞，`ReadPage` 从旧版「没有录到声音」变为 100 分，口语轮次 100 分，内容音频可解码；浏览器 0 console error。模拟脚本与截图归档在发布快照。
- **关联**：D-152 / D-215 / D-226 / D-227、D-167 / D-168；T-185。

#### D-229　平板布局与讯飞评分明确化：按成熟方案收敛（2026-12-17）

- **状态**：已实施并部署（0.1.35 起生效）
- **背景**：用户连续反馈：① 读课文 / 口语 / 真题首页横屏右侧两块说明卡多余；② 统计页平板下拉后左右不对称；③ 词卡单释义在手机/平板没一屏看完、多释义适配差；④ 词库商店横屏一列且莫名钉着「强化词」卡；⑤ 朗读关讯飞评分慢且不够细，要求对齐 ket V1 成熟实现；⑥ 横屏只有一列不好看，先评估再动手。
- **调研**：讯飞开放平台《语音评测（流式版）》官方文档（wss ise-api.xfyun.cn/v2/open-ise；read_word / read_sentence / read_chapter；word→syll/phone 返回字段；read_word 未开通 48195 降级 read_sentence）；V1 `speech.js` 的背压推流与三级解析、`pron-view.js` 的三级展示；成熟后台/应用商店做法（12 栏/多列网格、KPI 行、同卡同行等高、`auto-fit minmax` 卡片列、默认不钉详情栏）。
- **决策**：
  1. **评分明细（对齐官方 + V1）**：`platform/ise.ts` 解析补齐 `tag/category/isRejected/coverage`、词级 `accuracy/error(dp_message)/syllables(syll_score, serr_msg, syll_accent)/phonemes(dp_message)` 与句级分项分；跳过 `sil/fil` 伪词；`read_word` 收到 48195 时自动降级 `read_sentence` 并记忆，避免重复试错。`core/pronunciation.ts` 提供分级与 ≤2 条纠音建议（只依据真实失败字段）。`PronDetail.vue` 复用在朗读关与课文跟读，展示总分之外的四维分、词/音节/音素与建议。
  2. **统计页**：改为「通栏控制条 → 同卡同行等高」的网格区：今日概览、4 个等宽指标、趋势/掌握度、热力图/关注项、日历/侧栏；768 两栏、1024 十二栏，同一行卡片拉伸等高，下拉到底左右边界对齐。保留 D-167 三端结构差异（门禁通过）。
  3. **词卡**：结构改为 `wordcard__body`（左词+音标+图 / 右释义等），单释义在 375/412/768/1024 均一屏看完；多释义直接列在主卡内（去掉与主释义重复的「服务」），手机可下拉，平板两列收纳；词卡 / 朗读页关闭 LearnShell 右侧重复步骤提示栏。
  4. **词库商店**：移除默认选中时钉在右侧的 260px 详情栏（不再出现莫名的「强化词」卡）；横屏 2 列（每列 ~432px，避免 3 列挤爆标题），1280 起 3 列，竖屏 2 列；页面网格 1024 保留 3 轨骨架以维持三端结构差异。
  5. **模块首页**：删除真题 / 读课文 / 口语横屏右侧的说明栏；说明统一收进顶部「?」按钮（SheetShell），不再常驻占位；题库 / 课文 / 场景列表在横屏用 `auto-fit minmax(320px)` 两列排布；真题的「最近成绩」数据（非说明）保留在横屏内联，纯说明「两种模式」只在帮助弹层显示。
- **不改**：不改数据契约、路由、学习流程与评分口径（仍只把汉字/英文分给既有字段）；不引入依赖。
- **验证**：`npm run check` 123 文件 / 720 项全过；浏览器五档门禁全过；模拟讯飞假麦克风朗读 100 分并渲染四维分与词级明细；截图与脚本归档在 `tests/results/release-0.1.35-*`。
- **关联**：D-152 / D-215 / D-226 / D-227 / D-228；T-186。

#### D-230　词卡页二轮重排 + 读课文流程修复 + 模块首页横屏网格修正（2026-12-17）

- **状态**：已实施并部署（0.1.36 起生效）
- **背景**：用户反馈 ① 词卡页竖屏底部空荡、文字挤在一起，横屏下方也空、安排不合理（单释义应一屏展示，多释义手机可下拉、平板适配）；② 读课文流程走不下去，「点击读就显示结束了」；③ 要求其他流程一并检查。
- **根因**：
  1. 词卡：`.learn-col > .card--stem { flex: 0 0 auto }` 让卡片按内容高度贴顶，单释义只剩一半屏高、下方留 200–300px 空带；信息块 padding 8–10px、`孩子说` 标签内联、搭配/场景是裸 meta 行，视觉挤成一团。
  2. 读课文：已读完的篇目重读恢复 `sentenceIndex` 停在最后一句，点播放只播最后一句就结束；末句时底栏没有下一步；完成页的「继续下一篇 / 回课文列表」在手机端落在 1500px 长页最底（被 7 个重点词复习推到视口外）。
  3. 模块首页：0.1.35 去掉 `content--col-b/content--detail` 后，1024 横屏只剩 flex 列（`display: grid` 原本只写在带这两个类的规则上），主区与侧栏纵向堆叠、侧栏掉到 348 篇列表下方，实测 col-a / col-b 均 872px 宽。
  4. 读课文首页「今日阅读」对已读完篇目仍显示「新篇」。
- **决策**：
  1. **词卡页**：`.learn-col > .card--word { flex: 1 1 auto }` 让卡片吃满学习区；`.wordcard__body` 垂直居中、手机纵向 / 平板 `0.8fr 1.2fr` 两栏；其他义项 / 例句改为 `.card card--tint wordcard__block` 独立块，标签（`wordcard__label`）与正文分层，搭配 / 场景独立 `wordcard__meta` 行；字号用 `--fs-h1`、行高只用五档令牌（`--lh-num/tight/body/reading`），单释义 375/412/768/1024 一屏且居中，多释义手机可滚动、768/1024 完整容纳。
  2. **读课文**：`completedAt` 已存在的篇重读从第 1 句开始；`current >= lastIndex` 时底栏用「完成本篇」替换状态文字（375 宽度实测 4 项 327px 无溢出）；完成页把「继续下一篇 / 回课文列表」移到结果卡下方；今日阅读 chip 使用 done→已读完 / reading→继续 / 其它→新篇。
  3. **模块首页**：`.content--split.content--module-home` 在 1024 横屏显式 `display: grid` + 3 轨（col-a 跨 2 轨、col-b 第 3 轨，保留 768 两轨 vs 1024 三轨的三端结构差）；列表 `auto-fit minmax(min(100%, 240px), 1fr)`，题库包（`.packs`）保持整行。
- **验证**：`npm run check` **124 文件 / 725 项全过**（新增 `card-reading-followup.test.ts` 5 项）；五档浏览器门禁全过；实测 1024 模块首页 grid 3 轨（col-a 576 / col-b 280，课文列表 282+282），词卡单释义 375/412/768/1024 分别为 629/729/838/578px 且不滚动，读课文完成页「继续下一篇」y=369（375）/373（1024）可见，已读完篇重读回到第 1 句；口语会话→结果、真题练习→提交→报告、背词识别→朗读→拼写流程复测通过，0 console error。
- **关联**：D-229 / T-186；T-187。

---

#### D-231　门禁调用口径对齐与浏览器门禁分级（2026-12-18，用户要求「先做文档」）

- **状态**：文档层已实施（2026-12-18）；脚本层未实施（待用户确认后另开任务）
- **问题**（2026-12-18 实测）：
  1. `npm run check` 实测 7 步串行 **1m46s**（version 3s / layout 2s / classes 4s / inline 5s / css 5s / typecheck 36s / test 48s），**124 文件 / 725 项全过**，`check:layout` 5098 paths OK——`check` 本身不是「几十分钟」的瓶颈。
  2. 文档与代码口径不一致，执行者只能「全跑保险」：
     - `ENGINEERING.md` §3/§5 把 `npm run check` 写成「layout + typecheck + test」三步，实际 `package.json` 为 7 步（另有 `check:version` / `check:classes` / `check:inline` / `check:css`）。
     - `docs/spec/14` §8.5 写「四道自动门禁（缺一不可，全部在 `npm run check` 链内）」，但表中第 4 道 `check:pages` 实际不在 `check` 链内：它属 `check:browser`，需先 `npm run dev` 且有 playwright-core + Chromium；缺环境时脚本 `skip` 并以 0 退出（skip 不计通过）。
     - `ENGINEERING.md` §4 写「生产测试 46 文件 / 171 项」、`TASKS.md` §1 状态口径写「当前 121 文件 / 713 项」，实际为 124 文件 / 725 项。
  3. 成本结构：`check:browser` 五项（`check:pages` 5 档 × 32 页 = 160 组合；`check:font-lg` 160 组合；`check:ui` 30 页逐属性；`check:layout3`；`check:portrait-density`）每页含 networkidle + `SETTLE_MS=1800ms` + 多次 8s 等待 + 截图；历史 signoff 记「三项约 8 分钟」（当时 85 组合），当前 160 组合的耗时**本轮未实测**。发布轮次另加 build / `check:pwa` / `check:prod` / 生产冒烟 28 项 / Worker 冒烟 19 项 / 快照落盘。仓库体量（`tests/results/` 大量 png）不影响 `npm run check`（layout 2s、vitest 只 include `*.test.ts`），只影响 git 操作与快照复制。
  4. 判断：门禁本体各有 D 编号与踩坑依据，不判「过度设计」；错配在**触发粒度**（改文案 / 单页样式也全量 160×2）与**文档口径**（check 链成员写错），不在阈值。
- **决策**：
  1. **门禁执行分级（不改任何阈值 / 判定，只定触发范围）**：写入 `docs/spec/11` §3.6。
     - A 级（每次改动提交前必跑）：`npm run check` 7 步。
     - B 级：仅改文档 / 纯逻辑（不碰 `.vue`、CSS、令牌、路由结构）→ 浏览器门禁可跳过，证据注明「未运行」；只改某页文案 / 非布局样式 → 仅跑该页相关项（定向参数待脚本层实施）。
     - C 级（发布前；页面结构 / 布局 / 断点 / 令牌变更；新增页面）：`check:browser` 五项全量。
     - 硬约束：不得下调阈值；skip/unrun 不计 pass；新页面仍必须五档全量（spec14 §8.2 第 11 条、§8.5 不放松）。
  2. **文档口径对齐**：`ENGINEERING.md` §3/§4/§5 改正 check 7 步、测试数 124/725、补 `check:browser` 不在 check 链内与分级指针；`docs/spec/14` §8.5 改正四道门禁归属（前 3 道在 check 链内，`check:pages` 在 `check:browser`）并指向 §3.6；`docs/spec/11` §3.1 补实际 7 步与 `check:browser` 说明、新增 §3.6；`TASKS.md` §1 状态口径改 124/725 并登记 T-188。
  3. **脚本层（阶段 B，未实施）**：为 `check:browser` 增加按项 / 按页 / 按档的定向参数与分档输出，不改判定与阈值；是否并行提速另行评估。实施前另开任务，不随本条直接改脚本。
  4. **不改**：不改任何门禁阈值、脚本判定逻辑、基线、豁免；不改业务代码 / 依赖 / 测试；不新增流程 / 治理类文档（D-080 治理冻结；本条按用户 2026-12-18 明确指令，仅新增决策 + 修订既有规范条款）。
- **影响**：`DECISIONS.md`、`docs/spec/11-工程运行规范.md`、`docs/spec/14-UI设计规范.md`、`ENGINEERING.md`、`TASKS.md`（§1 状态口径、§2 T-188）。
- **关联**：D-066 / D-080（治理冻结）/ D-117 / D-127 / D-163 / D-225（状态单一真源）；用户 2026-12-18 指令；T-188。
- **验证**（2026-12-18，实际执行）：修改前实测 `npm run check` 7 步 1m46s、124 文件 / 725 项全过、`check:layout` 5098 paths OK；文档修改后复跑 `npm run check` 全过。`check:browser` 本轮**未实测**（需 dev server + 真浏览器），不标「已验证」。

---

#### D-232　门禁提速阶段 2/3：typecheck 增量 + 浏览器门禁定向参数 + check 并行（2026-12-18，用户拍板按推荐执行）

- **状态**：已实施（2026-12-18；用户拍板按推荐执行，文档先行、按本条范围实施）
- **背景**：D-231 + `delivery/research/2026-12-18-门禁提速与轻量方案调研.md` 给出阶段 2（typecheck 增量 + `check:browser` 定向）与阶段 3（`check` 并行）；阶段 1（`test:affected` + AGENTS 两句）已落地。本条为阶段 2/3 的文档化范围，实施严格限定于本条所列文件与行为。
- **决策**（不改阈值 / 判定 / 基线 / 豁免；无参数时行为与原来完全一致）：
  1. **typecheck 增量**：`tsconfig.json` 的 `compilerOptions` 增 `"incremental": true`（`npm run typecheck` 仍为 `vue-tsc --noEmit`，不加新命令；`*.tsbuildinfo` 已在 `.gitignore`）。不改 `include` / `paths` / `strict` 等任何既有配置。
  2. **浏览器门禁定向参数**（仅用于 D-231 的 B 级；C 级仍全量；仍需先 `npm run dev`）：
     - `scripts/lib/page-audit.mjs` 新增共享 helper：`readFilterArg(args, name)`（`--page` / `--device`，逗号分隔，缺值退出 1）与 `filterTargets(all, wanted, label)`（未知 id 或过滤后为空 → 退出 1，禁止「0 项 0 失败」假通过）。
     - `scripts/check-pages.mjs`、`scripts/check-font-lg.mjs`：支持 `--page <id[,id]>` 与 `--device <id[,id]>`；只遍历选中组合；报告的 devices/pages 计数与汇总行按选中数输出。
     - `scripts/check-ui.mjs`：`--page` 由单值扩展为逗号分隔（原单值用法向后兼容）。
     - `scripts/check-layout3.mjs`：只加 `--page <id[,id]>`，**不提供 `--device`**（三端 375/768/1024 结构比较必须齐全，裁设备会破坏判定）；仍遍历全部三档。
     - `scripts/check-portrait-density.mjs`：只加 `--page <id[,id]>`（固定 768 竖屏）。
     - 以上 5 个脚本头部「用法」注释补定向参数示例。
  3. **check 并行**（D-231 A 级 7 步一个不少）：
     - 新增 devDependency `concurrently@10.1.0`（MIT；npm 2026-12-14 更新；精确版本，`package-lock.json` 同步）。
     - `package.json` 新增 `"check:static": "npm run check:version && npm run check:layout && npm run check:classes && npm run check:inline && npm run check:css"`。
     - `"check"` 改为 `concurrently` 三路并行：`check:static` / `typecheck` / `test`；任一路失败即非 0 退出并终止其余，默认全部成功才算成功；输出带路名前缀。
  4. **文档同步**：`docs/spec/11` §3.6 补定向参数用法与「空选集拒绝」口径；`ENGINEERING.md` §3 补 `check:static` 与定向命令示例；`TASKS.md` T-188 记阶段 2/3 交付与证据。
- **不改**：所有门禁阈值 / 判定逻辑 / 基线 / 豁免；`src/**` 业务代码与测试；`AGENTS.md`；其他脚本；`docs/layout.manifest.json`（未新增文件）。
- **影响**：`DECISIONS.md`、`tsconfig.json`、`scripts/lib/page-audit.mjs`、`scripts/check-pages.mjs`、`scripts/check-font-lg.mjs`、`scripts/check-ui.mjs`、`scripts/check-layout3.mjs`、`scripts/check-portrait-density.mjs`、`package.json`、`package-lock.json`、`docs/spec/11-工程运行规范.md`、`ENGINEERING.md`、`TASKS.md`。
- **关联**：D-231、T-188；调研 `delivery/research/2026-12-18-门禁提速与轻量方案调研.md`。
- **验证**（2026-12-18，实际执行）：
  1. `npm run check` 并行 **49s** rc=0（原串行 1m46s）：`check:static` / `typecheck` / `test` 三路均 exit 0；124 文件 / 725 项全过；`check:layout` 5160 paths OK。
  2. `typecheck` 增量：首轮 32s → 二轮 **11s**（`tsconfig.tsbuildinfo` 217KB，`git check-ignore` 命中 `.gitignore:30`）。
  3. `concurrently` 失败语义：一败（exit 1）一千睡 8s → rc=1、耗时 7s（终止其余生效）。
  4. 浏览器门禁定向冒烟（先 `npm run dev`，完成后已停服务并清理产物）：`check-pages --page home --device 412` 1 组合失败 0；`check-font-lg --page home --device 412` 1 组合失败 0；`check-ui --page home` 不变量通过；`check-layout3 --page home` 三端结构均不同；`check-portrait-density --page home` 通过；`check-pages --page nope` rc=1（未知页面拒绝）。完整 `check:browser` 全量本轮未跑。

#### D-233　识别关体验调整：去词图 + 新词中英随机 + 答对提示音（2026-12-21，用户反馈 6 项 bug 审核后修复）

- **状态**：已实施（2026-12-21）
- **背景**：用户反馈识别关三点体验问题——① 答对后无声、跳转突兀；② 识别卡显示词图，孩子可看图猜义；③ 新词全是「英文→中文」，缺少中英双向。
- **决策**：
  1. **答对提示音**：识别关答对时播放一声 WebAudio 合成的短促上行「叮」（约 200ms、音量克制），不依赖音频素材；随后仍按 D-221 直接进入下一关。音频上下文在点击同步栈内解锁（iOS 必需），无 AudioContext 时静默降级、不报错。实现见 `src/ui/composables/feedbackSound.ts`。
  2. **识别关去词图**：移除识别题干卡的词图 `<img>`，避免看图猜义；题干单词/中文放大（`--fs-word` / `--fs-h1` 各约 1.16–1.18 倍）并垂直居中。**本条取代 D-138（识别卡显示词图）**；词卡关的词图（`.ill--stem`）不受影响。
  3. **新词中英随机**：`new` 会话不再恒为 `en2zh`，改为按词的稳定 key + 序号做 FNV-1a 哈希、在 `en2zh` / `zh2en` 间确定性二选一（约各半、同词同次会话内稳定）。`review`（reps 奇偶 + 听音）与 `drill` 逻辑不变；无 `seedKey` 时回退 `en2zh`。
- **不改**：识别关其余交互（答错柔和红、无跳过、答对不显示正确提示、zh2en 作答前静音等）与四关串联、FSRS/写入链路。
- **影响**：`src/core/recognition.ts`、`src/ui/pages/QuizPage.vue`、`src/ui/composables/feedbackSound.ts`（新增）、`src/ui/components.css`、`src/core/recognition.test.ts`、`src/ui/pages/recognition-variant-wiring.test.ts`、`docs/spec/12-前端UI设计.md` §4.7。
- **关联**：D-133、D-138（被取代）、D-170、D-203、D-221。
- **验证**：recognition 单测 + 识别关 wiring 测试 + `npm run check` 全量（证据记入 TASKS 本轮任务）。

#### D-234　已完成 Part 的「重学这个 Part」：drill 重练、零 FSRS（2026-12-21，用户选择「只在已完成 Part 增加按钮」）

- **状态**：已实施（2026-12-21）
- **背景**：用户反馈「已学过 Part 点进去只能复习，想从头再来很麻烦」。根因：`PartsPage.openPart()` 固定 `kind:'new'`，而 new 队列会过滤已学词 → 已完成 Part 队列为空、落到空态引导复习。
- **决策**（用户选「只在已完成 Part 上增加『重学这个 Part』按钮」，不弹窗）：
  1. 已完成 Part（`p.done`）卡片增加「重学这个 Part」按钮；点击取该 Part `partWords` 全量 eids，路由 `quiz?kind=drill&eids=...`。
  2. 走 `drill` 而非 `new`：drill 只写 `events(words/drill)`，**零 FSRS、不结算、不改掌握度/复习排期**，实现安全可逆的「从头重练一遍」。
  3. 未完成 Part 行为不变（进入走 `new` 学新词）；侧栏「接下来学」在 `focusPart.done` 时同走重学。
  4. 卡片结构改为「外层 `div.part-item` + 主点击 `button.card` + 重学 `button`」以避免 button 嵌套；用 `parts-grid--restart` 限定，ExamPack / ReadingHome / Speaking 的 parts-grid 不受影响。
- **不改**：new/review 队列与 FSRS 语义、Part 进度口径（D-202）、四关串联。
- **影响**：`src/ui/pages/PartsPage.vue`、`src/ui/patterns.css`、`src/ui/pages/parts-restart.test.ts`（新增）、`docs/spec/12-前端UI设计.md` §4.5。
- **关联**：D-202、D-119、D-095；问题 4。
- **验证**：`parts-restart.test.ts` + `npm run check`。

#### D-235　平板学习四关布局：去说明栏堆砌 + 内容居中 + 词卡竖屏单列（2026-12-21，用户反馈，0.1.38）

- **状态**：已实施（2026-12-21）
- **背景**：用户反馈平板学习页「四个关卡下面一大片空白」「右侧两个说明卡毫无意义、是文档式堆砌，app 不是说明文档」。根因：四关共用 `.learn-col { justify-content: flex-start }` 贴顶（D-159 / D-165 为手机窄屏），平板高度充裕就露半屏空白；`LearnShell` 的 `showAside` 默认渲染横屏 `.col-b--detail` 两张写死说明卡（且文案是拼写关的，套在识别关文不对题）；词卡关竖屏强制 0.8fr/1.2fr 两栏，`available` 被硬断、词图占位尴尬。
- **决策**：
  1. 删除 `LearnShell` 横屏 `.col-b--detail` 说明栏（两张写死说明卡）；`showAside` prop 仅兼容保留、不再渲染。
  2. 学习页左侧三张大统计卡改为顶部一行紧凑状态栏（本轮 / 已完成 / 已跳过 + 今日新词额度），今日新词增减降为 ghost 小按钮；`slot` 包入 `.learn-body`。
  3. `.learn-body` 用 `justify-content: safe center`：内容不溢出时垂直居中（消除上方 / 底部大空白），超高时自动退回贴顶可滚（不裁切，保留 D-159）。平板与手机一致。
  4. 拼写关平板取消强制贴底（D-165 拇指口径仅针对窄屏手机）；手机仍贴底。
  5. 词卡关两栏仅限平板横屏（≥1024 landscape）；竖屏单列，单词完整、图文上下排布。
  6. 词卡关无配图的词不再渲染空占位框（有图 `<img v-if="media?.image">` 保留，图功能不丢）。
- **取代/修订**：D-223「学习页内容贴顶」口径由本条修订为平板居中；spec14 §2.6.1「学习四关」横屏结构去掉「右侧步骤提示/操作辅助栏」。
- **不改**：手机端布局（贴顶）、四关业务逻辑、FSRS/写入链路、`.learn-rail` 本轮信息栏（保留，有用）。
- **影响**：`src/ui/components/LearnShell.vue`、`src/ui/patterns.css`、`src/ui/pages/CardPage.vue`、`src/shell/changelog.ts`（0.1.38）、`docs/spec/14-UI设计规范.md`。
- **关联**：D-159、D-165、D-223（修订）、D-233、D-234。
- **验证**：`npm run check` 125 文件 / 733 项全过；dev 下 768 竖屏 / 1024 横屏逐关截图核对；发布时 `check-pages` / `check-ui` 定向。

#### D-236　词卡关无图隐藏图片框 + 背单词首页设置去重（2026-12-21，用户反馈，0.1.39）

- **状态**：已实施（2026-12-21）
- **背景**：① 用户反馈词卡关「没图片」——实为约 12% 词（如 available / possible）本身无配图，用户希望「无图就隐藏，避免误以为图片没导入」；② 背单词首页「本次关卡」与「背词设置」两块都带「关 / 设置」字样，易被当成重复。
- **决策**：
  1. 词卡关无配图时**直接隐藏图片区**（不渲染任何占位框或兜底插画）；有配图 `media.image` 仍正常显示，不做统一假图。
  2. 删除背单词首页侧栏重复的「本关设置」卡，把「更多背词设置（拼写方式 · 自动发音 · 每日额度）」入口并入「本次关卡」卡底部；顶部 hero 设置图标入口保留。
- **不改**：图片 / 音频数据与 media-index；学习流程 / FSRS；四关业务。
- **影响**：`src/ui/pages/CardPage.vue`、`src/ui/pages/WordsPage.vue`、`src/shell/changelog.ts`（0.1.39）。
- **关联**：D-233、D-235；问题「词卡要图 / 首页重复」。
- **验证**：`npm run check` 125/733；768 实机截图（available 无图隐藏、project 有图显示、首页无重复卡）；`check:prod` 12/12；生产浏览器冒烟 28/28。

---

#### D-237　背词设置页去无关导航 + 平板两列铺满（2026-12-21，用户反馈，0.1.40）

- **状态**：已实施（2026-12-21）
- **背景**：用户反馈设置页右栏放了「词库商店 / 词汇表 / 错题本」等无关导航和「设置怎么生效」说明卡，属说明文档式堆砌。
- **决策**：删除整块右栏（无关导航 + 说明卡）；平板/桌面 ≥768 用 `column-count: 2` 两列铺满，`section { break-inside: avoid }`。
- **影响**：`src/ui/pages/WordSettingsPage.vue`、`src/ui/patterns.css`（`content--settings`）。
- **关联**：D-236、D-238。

#### D-238　首页 Bento 卡片网格（2026-12-21，用户反馈，0.1.40）

- **状态**：已实施（2026-12-21）
- **背景**：用户反馈平板首页右侧大片空白、布局不均衡；要求参考 2026 主流做法（Bento Box Grid），不要拍脑袋。
- **决策**：HomePage 容器改 `content content--home content--bento`，≥768 用 grid 两列：主卡 / 分区标题跨整宽，模块卡自适应，词库｜宠物并排，`col-b--detail` 隐藏。**纯 CSS `display:contents` 方案已验证失败并回退**，改为调整模板结构。
- **影响**：`src/ui/pages/HomePage.vue`、`src/ui/patterns.css`（`.content--bento`）。
- **关联**：D-236、D-237。

#### D-239　识别关新词偏「英→中」+ 图片/音频运行时缓存（2026-12-22，用户反馈，0.1.42）

- **状态**：已实施（2026-12-22）
- **背景**：用户反馈识别关「很多词没自动发音」——因新词中英随机约一半是「中文→英文」，该变体作答前不发音（D-203 防报答案）；另反馈图片加载变慢。
- **决策**：
  1. 识别关 `new` 新词变体由 50/50 改为**「英文→中文」为主（约 3/4，进入自动发音），偶尔「中文→英文」（约 1/4）**做双向练习。
  2. Workbox 新增**运行时缓存** `/content/(images|audio)/`（CacheFirst，cacheName `content-media-v1`，maxEntries 8000、30 天）：图片/音频首次访问后本地缓存、重复访问秒开。**修订 D-083**：「content 不进 Workbox」只约束**预缓存**，允许对已访问的图片/音频做运行时缓存（不进预缓存、不影响 SW 安装体积）。
- **影响**：`src/core/recognition.ts`、`vite.config.ts`、`src/shell/changelog.ts`。
- **关联**：D-083、D-203、D-233。
- **验证**：`npm run check` 125/733；`check:prod` 12/12；生产浏览器冒烟 28/28。

#### D-240　词库图片/音频后台预下载（2026-12-22，用户反馈，0.1.43）

- **状态**：已实施（2026-12-22）
- **背景**：D-239 的 CacheFirst 只在「访问过」时缓存，用户要求装完词库后**后台把整库图片/音频预下载**、离线秒开。
- **调研**（research 子代理，官方文档）：`generateSW` 下 `warmStrategyCache` / 动态 precache 都需切 `injectManifest` 在 SW 内执行；Background Fetch 非 Baseline（实验性）。**官方推荐的最小可行做法 = 页面侧标准 Cache Storage API**（`caches.open('content-media-v1')` + 逐条 `fetch`/`cache.put`），与现有 CacheFirst 同 cacheName 即命中。
- **决策**：
  1. 新增 `src/services/content/media-warm.ts`：`prefetchPackMedia(db, packId)` 取该词库全部词的 `image / wordAudio / exampleAudio` URL，去重后并发 5、分批（每批后 `setTimeout` 让出）、只存 `status 200`、逐条 `match` 后 `put`（**不用 `cache.addAll`**），离线跳过；同 packId 幂等。
  2. WordsPage `load()` 完成后用 `requestIdleCallback`（无则 `setTimeout`）后台触发。
  3. 沿用 D-239 的 `content-media-v1` 缓存与 `maxEntries 8000`；当前词库约 82 词 × ≤3 媒体 ≈ 246 条，远低于上限。
- **不改**：SW 构建策略（仍 generateSW）、学习流程 / FSRS / 数据。
- **局限**：页面侧预取在 App 打开期间进行，关闭页面会中断（需关页续传才上 injectManifest，本次不做）。
- **影响**：`src/services/content/media-warm.ts`（新增）、`src/ui/pages/WordsPage.vue`、`package.json`、`src/shell/changelog.ts`。
- **关联**：D-083、D-239。
- **验证**：`npm run check` 125/733；`check:prod` 12/12；生产浏览器冒烟 28/28。

#### D-241　模块首页未装包改跳词库商店 + 词汇表 / 内容包详情 / 口语去冗余（2026-12-22，用户反馈，0.1.44）

- **状态**：已实施（2026-12-22）
- **背景**：用户反馈① 新用户进真题 / 读课文 / 口语，未装包时点进去就直接安装了一个默认包，应跳词库商店自选；② 词汇表「筛选提示」是废话卡；③ 内容包详情平板左列下方死白；④ 口语首页重复「录音不留存」块。
- **决策**：
  1. 三页未装包空态按钮由「安装第一个默认包」改为 `router.push({ name: 'packs', query: { section: 'quiz' | 'reading' | 'speaking' } })` 跳商店；PacksPage 用 `useRoute` 按 `?section=` 初始化分区（默认仍 `words`）。
  2. 词汇表删横屏「筛选提示」说明卡。
  3. 内容包详情 `content--pack > .col-a` 改 flex column + 末卡 `margin-top: auto`，与右列底部对齐。
  4. 口语首页删重复「录音不留存」块（隐私说明仍在「模块说明」弹层）。
- **不改**：装包 / 学习业务逻辑、FSRS、数据。
- **影响**：`src/ui/pages/ExamHomePage.vue`、`ReadingHomePage.vue`、`SpeakingHomePage.vue`、`PacksPage.vue`、`VocabPage.vue`、`src/ui/patterns.css`、`src/shell/changelog.ts`。
- **关联**：D-236、D-237、D-238、D-109。
- **验证**：`npm run check` 125/733；`check:prod` 12/12；生产浏览器冒烟 28/28。

#### D-242　基础词汇知识库：中文优先、多源融合与展示分层（2026-12-22，需求定稿；已实施候选池与前端，未发布）

- **状态**：已实施（2026-12-22）：候选池 `2026.12.22.6`（24,079 条，gzip 8.24MB）已生成（ECDICT 中文 + Tatoeba 全量清洗例句 + word-atlas + 全池 opencc 简体统一，繁简残留 0），词库包已重建、应用默认池与 starter 版本已切到 `2026.12.22.6`，词卡（玻璃浮片词图 + 中文多义项/考纲/词形/例句语义色图标锚点 + 考纲 chip 组）、词汇表（平板首字母 avatar 五列 + 详情全字段合并标签卡 + 删 FSRS 技术字段 + 复习时间条件化）、全池查词前端已实施，缺词按需补池脚本 `content/scripts/pool-add-words.mjs` 已实现并 dry-run 验证，音频已用 edge-tts 生成词音 24,078 条；发布时**只预存核心高频词（CEFR A1–B2 约 5,278 词）的发音**（受 Pages 单部署 20,000 文件上限约束，见 D-244），非核心词运行时优雅降级为「暂无发音」，不进 precache；`npm run check` 全绿、`npm run build` 通过。**已发布到生产 Pages（0.1.45，用户授权）**：池以 gzip 分发绕 Pages 单文件 25MiB 上限、音频剪核心词绕 20,000 文件上限（见 D-244），生产 bundle 已验证含 0.1.45 更新记录；100/50/30 人工准确率门禁样本表已生成并经用户确认通过。
- **背景**：用户确认保留现有 24,079 词条和 eid/sid，建设本地优先的基础词汇知识库；中文释义优先、英文辅助；例句、音频、图片、词汇关系按可用性逐步补全，不以字段覆盖率牺牲质量。
- **决策（定稿）**：
  1. **词库范围（不倒退 + 按需扩容）**：保留现有全部 24,079 词条，**只增不减**（不缩小为 Oxford 3000/KET 子集，也不删除已有词条）；核心高频词建全（实测 Oxford 3000 覆盖 95.8%、Collins 5 星 98.3%）；**新词按真实需求补入**——当某词库包/阅读遇到池中不存在的词时，自动补进池、发新 eid、升池版本（见第 7 条），不预先无脑收录 ECDICT 全量（77 万词 gzip 92–276MB，PWA 装不下且长尾质量差）；扩容受体积门禁约束（第一阶段 gzip ≤12MB，超出需另行评估）；保留 eid/sid 与既有学习记录兼容；新版本不可变，旧版本可回退。
  2. **中文释义（最高优先级）**：现有人工教学层 > ECDICT 中文词典 > 其他补充。完整保留有学习价值的多义项，按词性与常用程度排列；**不机械限制 5–6 个义项**；只清理明确重复、乱码、无效标记，禁止过度归并或误删不同词义；英文释义仅辅助。
  3. **例句**：**下载 Tatoeba 完整 links 与英中句子文件并实际测试导入**；真实英中配对优先；现有可信 KET/PET 教学例句保留；word-atlas 仅辅助且 AI 内容必须标注；例句必须匹配具体词义，目标词/合理词形命中；无可靠中文翻译或无法确认词义的不进入正式数据。
  4. **音频/图片**：优先复用现有 4,500 词媒体（图片 3,211、词音 3,704、例句音 3,343）；**不追求全部词都有**；保留 `prefetchPackMedia` 按词库包预热，评估触发时机与缓存上限；TTS/开放图片资源后续再做。
  5. **词汇关系**：保留词形、词族、搭配、同义词、反义词；同反义必须尽量绑定具体词义/词性，无法可靠匹配的不显示。
  6. **数据源与溯源**：ECDICT、现有教学层、Tatoeba 为优先；Kaikki/OEWN 经实际字段抽样后再定；word-atlas 不作权威主源；每条数据保留来源，区分真实语料与 AI 生成。
  7. **体积/架构**：第一阶段接受 gzip **≤12MB** 候选池；媒体不入池；继续 JSON 池 + IndexedDB + media-index，不引入 SQLite 或额外复杂架构；不为理论完整性增加工程。
  8. **前端展示**：词卡 = 中文主释义 + 多义项 + 考纲 + **词形** + 可信例句；词汇表列表简洁、详情完整；查词支持整个基础池，未收录于当前学习包的词只读；空字段隐藏；不改变原有学习流程。
  9. **质量**：字段覆盖率 ≠ 准确率；必须先做小样本人工对照再批量处理：**100 个常见词 + 50 个多义词 + 30 个容易混淆词**，检查中文准确性、完整性、儿童可理解性、英中例句匹配；AI 数据不得冒充真实词典/语料；不得为提高覆盖率填低质内容；输出覆盖率、体积、重复率与质量抽检报告。未通过样本门禁前，不批量生成剩余词库。
  10. **当前工作**：本轮只更新文档和规格，先完成**数据资源下载与样本验证方案**，再拆分实施任务；**不改应用代码、不切换默认池、不重建正式词库包、不发布**。
- **不改**：学习/FSRS、eid/sid 身份、单当前池与版本不可变、内容操作不写 cards/reviews/events。
- **关联**：D-028、D-058、D-098、D-107、D-239、D-240、D-241；详细调研见 `delivery/research/2026-12-22-数据资源调研报告.md`，审计见 `delivery/audit/2026-12-22-现有词库与半成品审计报告.md`。
- **下一步**：数据资源下载与样本验证方案（T-192a），通过前不进入词库生成/重建/前端开发。

#### D-243　KET 阅读题库扩充：剑桥 A2 Key 2022 官方样卷导入与题源授权边界（2026-12-22，已实施未发布）

- **状态**：已实施（2026-12-22）：新增独立真题内容包 `a2key-2022-sample` / `2026.12.22.1`（阅读 Part 2–5 共 **24 题**），源数据 `content/source/data/questions-a2key-sample.json`，产物落 `public/content/quiz/a2key-2022-sample/2026.12.22.1` 与 `public/content/packs/a2key-2022-sample/2026.12.22.1`；`check-quiz-pack` **46 项检查全部通过 / 0 警告**；已登记 `src/services/content/quiz-source.ts` 的 `QUIZ_PACK_SOURCES`。**未发布到生产 Pages**。
- **背景**：用户 2026-12-22 要求「更多真题库内容」，扩充 KET 阅读题库；调研见 `delivery/research/2026-12-22-KET阅读题库与开源方案调研.md`。
- **决策**：
  1. **题源**：剑桥官方 *A2 Key 2022 Sample Test*（paper-based sample tests `504342-a2-key-2020-sample-tests.zip`）中的 Reading and Writing 试卷 + 官方 answer key；**仅取阅读 Part 2–5**（Part 6/7 属写作，不属真题阅读范围）。Part 1（6 题）告示为纯图片、pdftotext 无文本层，且本机无 OCR/图片渲染工具，本轮**未导入**，后续可补图或人工对照。
  2. **授权边界**：依 **D-107** 家庭自用、不对外分发、不商业化；剑桥材料版权归剑桥，仅限家庭内部学习使用；若未来对外分发需重新评估授权。
  3. **质量**：每题保留 `src` / `sourceUrl`；答案经官方 answer key 逐题校核（`answerVerified: true`）；Part 2 姓名↔段落对应经语义与 key 双重核对。
  4. **不可变版本**：新包为不可变版本；后续扩充另起 `version`。
- **不改**：现有 `ket-reading-2026` 包、FSRS/学习逻辑、`quiz-source` 契约结构（仅追加一个常量条目）。
- **关联**：D-107、D-176、D-242；T-192。
- **验证**：`build-quiz-pack` 输出 22 对象（24 可答题）/warnings 0；`check-quiz-pack` 46 checks pass / 0 warnings。

#### D-244　Pages Free 限制下的词池与音频分发架构（2026-12-22，已实施）

- **状态**：已实施（2026-12-22，随 0.1.45 发布到生产 Pages）。
- **背景**：完整基础词池 `.6` 原始 JSON 26.66MiB，超过 Cloudflare Pages Free 单文件 25MiB 上限；且 dist 含 31,108 个音频文件，超过 Pages Free 单部署 20,000 文件上限。二者都会让 `wrangler pages deploy` 直接失败。
- **决策**：
  1. **池 gzip 分发**：build 后置脚本 `scripts/prepare-pool-gz.mjs` 把 `dist/content/pool/*.json` 压成 `.json.gz`（最大 8.23MiB）并删除原始 `.json`，对应 manifest 加 `encoding:"gzip"`。前端 `install.ts` / `content.worker.ts` 池下载按 `encoding` 取 `.gz`，用原生 `DecompressionStream('gzip')`（`http.ts` 的 `gunzip`）透明解压，**校验仍对解压后的原始字节**（rawBytes/sha256 语义不变）。public 保留原始 `.json`（无 encoding），dev 与测试走原路径不受影响。
  2. **只预存核心词音频**：`scripts/prune-audio-core.mjs` 按 CEFR A1–B2（约 5,278 词）裁剪 dist 词音/例句音并同步裁 media-index 引用，使 dist 降到 16,144 文件（< 20,000）。非核心词运行时 `getWordAudio` 以 media-index 为权威，无音频直接返回 missing、不 fetch，优雅降级为「暂无发音」，不产生 404。
  3. **media-index 为音频权威**：`word-audio.ts` 的 `getWordAudio` 先查 media-index，仅当索引不可用才回退按 slug 拼 URL。
  4. **build 链**：`npm run build` = sync → vite build → prepare-pool-gz → prune-audio-core --apply，产物一致、可复现。
- **预留迁移**：`prepare-pool-gz.mjs` 含体积告警（`.gz` > 20MiB 时提示原始池接近 ~250MiB，应迁 R2 + Pages Function）；`prune-audio-core.mjs` 核心口径可复现可调。全量音频恢复的可行变体是按字母/哈希把全局音频切成几个 <25MiB 的 zip（需前端 zip 解压库），列为后续单独任务。
- **代价（如实）**：CEFR C1/C2 及无分级词线上无发音——这是 Pages Free 文件数限制下的取舍，家庭自用可接受，未来迁 R2 可恢复。
- **关联**：D-242、D-240、D-243；spec 11 §发布、spec 16 §4.4。

#### D-247　课文自动完形生成器：从 A2 课文生成 KET 阅读 Part 4/5 专项练习包（2026-12-22，已实施未发布）

- **状态**：已实施（2026-12-22）：新增脚本 `content/scripts/build-cloze-from-passages.mjs`，从 A2 课文 127 篇生成源 `content/source/data/questions-cloze-passages.json`（901 对象）与内容包 `cloze-passages-a2` / `2026.12.22.1`（Part 4 117 套 + Part 5 121 篇），产物落 `public/content/quiz/` 与 `public/content/packs/`，已登记 `QUIZ_PACK_SOURCES`。`build-quiz-pack` 0 warnings；`check-quiz-pack` **36 项全通过**。**未发布到生产 Pages**。
- **背景**：用户 2026-12-22 要求「专门的阅读题」，调研结论（`delivery/research/2026-12-22-KET阅读题库与开源方案调研.md`）：大规模 KET 真题不可自由下载，课文自动完形是零版权风险的可持续扩题路径。
- **决策**：
  1. **只借原文不改原文**：答案取自课文原词，机械正确（`answerVerified:true` 指与原文一致，不代表人工审定）。
  2. **Part 4（选词填空）**：挖实词（n/v/adj 唯一词性），干扰项取词池同词性、同词尾形态（`-ing/-ed/-s/原形`）、词频接近、词长接近的常见词，且避开本篇出现的词；跳过句首大写词与同篇重复词；每篇最多 6 空。
  3. **Part 5（开放完形）**：挖功能词（`FUNC` 表），答案为原词，`accept` 覆盖大小写；每篇最多 6 空。
  4. **可复现**：确定性地按课文顺序生成（FNV 哈希排序选项），重跑结果一致；源数据/包版本不可变。
  5. **质量边界**：自动生成、未人工逐题审定；作为专项练习可用，若质量验收不通过可整包下架，不影响原有真题包。需人工抽检后再决定是否扩大。
  6. **授权**：课文源自 `UniversalCEFR/cambridge_exams_en`（CC BY-NC-SA 4.0，上游 Cambridge）与现有双语课文，依 D-107 仅家庭自用、不对外分发、不商业化。
- **不改**：既有 `ket-reading-2026` / `a2key-2022-sample` 包、FSRS/学习逻辑、`quiz-source` 契约结构（仅追加常量条目）。
- **关联**：D-107、D-176、D-242、D-243。
- **验证**：`node content/scripts/build-cloze-from-passages.mjs` → 127 篇/901 对象；`build-quiz-pack` rawBytes 469,126 / warnings 0；`check-quiz-pack` 36 checks pass / 0 warnings；`quiz-source` 定向测试通过。

#### D-246　统计页重构：全词库范围、真实学习日连续天数与 Anki 式指标（2026-12-22，实施中）

- **状态**：已实施（2026-12-22，v0.1.48；2026-12-23 已部署生产 deployment `bfb374c3`；真实设备诊断待用户回填；T-193）。
- **背景**：用户反馈“做了好多天，只有 1 天的统计”。已核实根因：`services/stats.ts` 与 `services/calendar.ts` 只统计当前词库（`cardKey` 前缀 `w:<packId>:`），切换/重装词库后旧包历史被整段过滤；连续天数取 `pet.dayStreak`（依赖当天结算）；“今日”与所选范围混用；“全部”范围仍只画 30 天趋势；缺少间隔重复应用最核心的到期预测、真实留存与答题结果分布。依据：`delivery/research/2026-12-22-统计诊断.md`。
- **调研**：Anki 官方统计文档（<https://docs.ankiweb.net/stats.html>）与 `rslib/src/stats/graphs` 源码（AGPL-3.0，**只参考公开口径，不复制代码**）；Mnemosyne 统计页的多页签 + 懒加载结构；Chart.js 4.6.3（MIT）。
- **决策**：
  1. **统计范围**：默认**全部已安装词包**，`packId` 只作可选筛选；全部模式接受无 `w:` 前缀的旧 review，切库不丢历史。掌握度/薄弱/易忘/错题/间隔与稳定性按选中词包合并；单包筛选只返回该包。
  2. **范围语义**：`today/7d/30d/all` 决定范围 KPI 与趋势分桶；今日条永远独立于范围；`all` 的汇总覆盖全部历史，趋势最多回看 12 个月并按月分桶（今日按小时、7/30 天按天）。
  3. **连续学习天数**：由 `reviews` 首答日 + `quiz/submit`、`passage/complete`、`speaking/complete` 的日期并集推导；“今天还没学”不立刻归零（保留昨天以前的连续记录）。宠物 `pet.dayStreak` 行为不变，统计页不再用它冒充学习连续天数。
  4. **新增指标**（全部可追溯到 `reviews/events/cards`）：
     - 答题结果分布：Again/Good × 新学/复习/成熟；
     - 真实留存率：今日/7 天/30 天/全部 × 年轻/成熟；同一卡同一天只算首答；成熟 = 复习后 `scheduled_days ≥ 21`，旧记录缺该字段时回退到卡片当前间隔；
     - 未来 14 天到期预测：`cards.due` 按本地日分桶，逾期单独计；每日负载 = `Σ 1/max(1, scheduled_days)`；
     - 间隔/稳定性直方图；
     - 学习时长：只取 `words/session.dur` 与 `quiz/submit.payload.durationMs` 实测值，缺失不估算。
  5. **图表库受控例外**：仅统计页引入 `chart.js@4`（MIT），按需注册 `BarController/BarElement/CategoryScale/LinearScale/Tooltip/Legend`；**不引入 vue-chartjs**；热力网格仍用 CSS；其他页面不得引入图表库。`ENGINEERING.md` 中“不用图表库”由一刀切改为“除统计页 `chart.js` 受控例外外不用图表库”。
  6. **不复制 Anki 代码**：仅采用公开文档与算法口径；Anki 为 AGPL-3.0，本项目不引入其源码。
  7. **空数据诚实**：不返回伪造零值图；`analytics` 用空数组/`null`，页面显示空态；`accuracy` 等无数据时为 `null` 而非 0。
  8. **保留**：四模块 Tab、既有 Sheet、学习日历与宠物入口；统计数字可点击进入详情/专项训练。
- **影响**：`src/services/stats.ts`、`src/services/calendar.ts`、`src/ui/pages/StatsPage.vue`、新增 `src/ui/components/StatsChart.vue`、`src/ui/components.css`、`package.json`、`docs/spec/09-统计与奖励.md`、`docs/spec/15-服务层UI契约.md`、`ENGINEERING.md`、`TASKS.md`、本文件。
- **代价（如实）**：全量 `reviews` 读取在数万条量级需实测；旧记录缺 `scheduled_days` 时成熟度只能近似；引入 Chart.js 增加约一个图表库的包体。
- **关联**：D-024、D-105、D-209、D-211、D-219、D-245；T-193。
- **验证**（2026-12-22 实测）：`npm run check` **129 文件 / 763 项全过**（static + typecheck + test）；`npm run check:css` 通过；`node scripts/check-pages.mjs --page stats` **5 档 0 失败**（`tests/results/pages-2026-12-23.json`）；Playwright 夹具实测统计页 5 个 canvas、无 loading、0 console error，1024/768/375 布局正常；`NODE_OPTIONS= npm run build` 通过（v0.1.48）。未部署生产。

#### D-248　阅读生词状态机 + 正文高亮 + 点词面板标记（LUTE 范式；R-1 借鉴开源阅读）（2026-12-22，已实施）

- **状态**：已实施（2026-12-22）。新增 `src/core/reading-word-status.ts`（纯函数）与 `src/services/reading/word-status.ts`（`meta` 单条记录 `readingWordStatus` 持久化）；`ReadingWordCard.vue` 点词面板新增「学习中 / 已知 / 忽略」状态按钮（再点一次取消）；`ReadingReaderPage.vue` 载入状态并在正文给 token 加 `is-learning` / `is-ignored` class；`components.css` 新增两条状态样式；`reading-pages-wiring.test.ts` 新增 wiring 断言；`word-status.test.ts` 4 项。
- **决策**：
  1. **状态**：`learning`（正文高亮，主色实线底）/ `known`（不高亮）/ `ignored`（弱化划线）；无记录=未标注。按词形键（`readingWordKey`：去首尾空白、小写、弯撇号折 ASCII）存储，跨篇共用（同一个词全库生效）。
  2. **持久化**：`meta` store 单条记录 `{k:'readingWordStatus', items:{[key]:{state,at}}}`；**不进 backup / sync 的 meta 白名单**（当前只导出 `wordDay:` / `partProgress:`），即只在本机保存；后续若要随导出/云同步，需另加决策并改白名单。
  3. **交互**：「加入背词」沿用现有 `addPassageWordsToPack`（`w:` 卡）；状态标记只动 `readingWordStatus`，**不写 cards/reviews/events、不计 FSRS**。点词查词本身仍不写学习数据。
  4. **不用新依赖、不改 DB 版本**（沿用 `meta` store）。
- **关联**：D-107、D-187、D-242、LUTE v3（`LuteOrg/lute-v3`，MIT，只参考词状态机与高亮思路，不复制代码）；调研 `delivery/research/2026-12-22-KET阅读题库与开源方案调研.md` §2/§8。
- **验证**（2026-12-23 实测）：`npm run check` **133 文件 / 781 项全过**（含 typecheck/static）；`word-status.test.ts` 4 项 + `reading-pages-wiring.test.ts` 7 项 + `design-quickfix-pages.test.ts` 6 项定向 17/17 通过；已随 0.1.48 部署生产（deployment `bfb374c3`）。

#### D-249　课文词汇难度与高频未掌握清单（本地 CEFR + 词频算法）（2026-12-22，已实施）

- **状态**：已实施（2026-12-22）：新增 `src/core/reading-difficulty.ts`（纯函数：词池覆盖率、生词密度、CEFR 估计难度、按词频升序的 topUnknown）、`src/services/reading/difficulty.ts`（查词池 `cefr`/`frq` + 读 D-248 生词状态）；阅读器侧栏新增「词汇难度」卡片（估计难度 / 词池覆盖 / 生词密度；高频未掌握词可点查词）；新增 `src/core/reading-difficulty.test.ts`（4 项）与 `src/services/reading/difficulty.test.ts`（2 项），`reading-pages-wiring.test.ts` 补 wiring 断言。
- **决策**：
  1. **本地算法，无外部 API / 新依赖**：词次按 `tokenizeSentence` 口径；生词 = 词池查不到或 CEFR 高于课文等级；估计难度 = 命中词 CEFR 均值四舍五入（A1…C2）；高频未掌握 = 词池有 `frq` 且未标 `known` / `ignored` 的词按词频升序取前 8。
  2. **只读**：不写任何学习数据；不改变阅读进度与既有流程。
  3. 数据来自当前词池 `entries` 的 `cefr` / `frq` 与 D-248 的 `readingWordStatus`（meta）。
- **关联**：D-186、D-187、D-242、D-248；调研 `delivery/research/2026-12-22-KET阅读题库与开源方案调研.md` §6（P1「词覆盖率/难度统计」）。
- **验证**（2026-12-23 实测）：`npm run check` **133 文件 / 781 项全过**；`reading-difficulty.test.ts` 4 项 + `difficulty.test.ts` 2 项 + wiring 定向 14/14 通过；已随 0.1.48 部署生产（deployment `bfb374c3`）。

#### D-250　Anki 互通：当前词库 / 错词本导出 CSV（2026-12-22，已实施）

- **状态**：已实施（2026-12-22）：新增 `src/services/anki-csv.ts`（`toAnkiRows` / `csvField` / `buildAnkiCsv`）、`src/services/anki-csv.test.ts`（4 项）；`MePage.vue` 备份卡新增「导出当前词库 CSV」「导出错词 CSV」两个按钮（`doExportAnkiCsv`），调用现有 `listVocabulary(db)` / `listWrongBook(db)`，不在页面直接读 IDB；`me-storage-wiring.test.ts` 补 wiring 断言。
- **决策**：
  1. **先做 CSV**（`.apkg` 暂不做，留待需要时再评估）；文件头两行 `#separator:Comma` / `#columns:Word,Phonetic,Meaning,Example` 是 Anki 识别的注释，之后每行一条笔记；RFC 4180 转义（逗号 / 引号 / 换行）。
  2. **只导词形·音标·释义·例句**：`w` / `ph` / `zh` /（例句优先 `examples[].en`，否则 `kidEx.en`）；**不含 FSRS / 学习进度 / 收藏状态**，不做学习数据迁移。
  3. 导出**只读**：不改任何 IDB 记录、不写 events；不新增依赖。
- **关联**：调研 `delivery/research/2026-12-22-KET阅读题库与开源方案调研.md` §2（Anki 互通 P2）、§6（P2「Anki CSV 导出互通」）。
- **验证**（2026-12-23 实测）：`npm run check` **133 文件 / 781 项全过**；`anki-csv.test.ts` 4 项 + `me-storage-wiring.test.ts` 3 项定向 7/7 通过；已随 0.1.48 部署生产（deployment `bfb374c3`）。

#### D-251　统计页信息架构与可读性修正（2026-12-23，用户反馈 + ui-ux-pro-max 审计）

- **状态**：已实施（2026-12-23，随 0.1.48 已部署生产 deployment `bfb374c3`）。
- **背景**：用户反馈统计页「一看就很多问题」，并质疑「词汇表为什么放在统计页」。用 `ui-ux-pro-max` 逐项审计真实页面（375/768/1024）后确认：
  1. 热力卡被同排「需要关注」拉扯 + `justify-content: space-between`，标题与格子间出现 478px 空白；12 个月格子固定 10px 且可点，触碰目标过小。
  2. 侧栏遗留独立「词汇表」入口与 Lumi 宠物卡，属于导航/宠物而非统计；词汇掌握卡的 48% 无标签且与 KPI 数值同级，且被旧 `.content--stats .card--tint` 居中。
  3. 用户可见文案混入 FSRS / Again / Good / scheduled_days / 成熟 等内部术语。
  4. 到期预测全部逾期、未来 14 天无到期时仍画 0–1 空图；KPI 卡重复「所选范围」；趋势图上下各一套图例；空态横幅按钮被挤成两行。
  5. 真题/读课文/口语模块页无侧栏，在 768/1024 落入词表 `grid-template-areas` 被挤成窄列。
- **决策**：
  1. **统计页只放统计与数据下钻**：移除独立「词汇表」入口与宠物卡/宠物小屋 Sheet（宠物入口保留首页/奖励）；错题本/词汇表只在「需要关注」Sheet 中出现；词汇掌握卡作为只读统计保留，文案为「掌握率 / 已掌握 / 学习中 / 未学习」，去掉「词汇表」导航语义。
  2. **热力卡**：`justify-content: flex-start`；≥768 网格布局下 `align-self: start` 不再被同排卡片拉伸；12 个月网格改 53 列 `minmax(4px, 1fr)` 自适应；热力格改只读 `<span>`（不再承诺点击），每日详情统一由下方学习日历（`StatsDayDetail`，44px 格）承担；副标题显示「X 天有学习 · 单日最高 Y 次」。
  3. **文案去技术化**：答错/答对、短期/熟练（mature）、新学/复习/熟练、日均（dailyLoad）、距离下次复习的天数、记忆稳定性；全页不出现 FSRS / Again / Good / scheduled_days；趋势卡只保留 Chart.js 底部图例，并显示日均/月均文字摘要。
  4. **视觉层级与空态**：掌握率降为 `--fs-h2` 并带「掌握率」标签；旧 `.content--stats .card--tint` 居中只作用于 `.empty.card--tint`；旧 `.content--stats .stats .card` 的 132px 高/24px 内边距不再套用关注卡（`.content--stats .stats .card.stats-attention` 高 78px、2×2 紧凑，副说明在 ≥768 收起进 title/aria-label/Sheet）；KPI 去掉重复提示；到期预测无未来到期时显示文字提示（已逾期 X 张）不画空图；横幅 `flex-wrap` + 按钮不换行。
  5. **非单词模块页**：`.content--stats--module` 在 ≥768 保持单列 flex 铺满，KPI 用 `auto-fit`，不再套词表栅格区域。
  6. **测试同步**：`stats-page.test.ts` / `t105-wiring.test.ts` / `stats.test.ts` 按新信息架构与「熟练」标签更新；不删测试，只改期望。
- **影响**：`src/ui/pages/StatsPage.vue`、`src/ui/components.css`、`src/ui/patterns.css`、`src/services/stats.ts`（mature 标签「成熟」→「熟练」）、`src/ui/pages/stats-page.test.ts`、`src/ui/pages/t105-wiring.test.ts`、`src/services/stats.test.ts`、`docs/spec/09`、`docs/spec/14`、`docs/spec/15`、`src/shell/changelog.ts`。
- **代价（如实）**：统计页不再提供宠物小屋入口（改在首页/奖励），词汇表通过关注项 Sheet 或底部导航进入；热力格只读、每日详情改由日历打开。
- **关联**：D-209、D-246；T-193、T-194。
- **验证**（2026-12-23 实测）：`npm run check` **133 文件 / 781 项全过**；`node scripts/check-pages.mjs --page stats` **5 档 0 失败**（`tests/results/pages-2026-12-23.json`）；Playwright 真实页面 375/768/1024（words/exam/reading/speaking、空态、全部范围）0 溢出、0 console error，热力卡高 178px（原 597）、关注卡高 78px（原 132），无词汇表入口/宠物卡/FSRS/Again/Good。未部署生产。

#### D-252　全站响应式密度分档与学习页额度入口收敛（2026-12-23，用户反馈 + ui-ux-pro-max / M3 / Apple HIG 调研）

- **状态**：已实施并部署生产（2026-12-23，版本 0.1.49，deployment `ec5affab`）。
- **背景**：用户给出词卡关手机截图并反馈「顶部两行字乱堆、行距高、挤压空间；下方高度太大」，并明确 +1/−1 不该在每个单词里显示，应归到背词设置；随后要求「全站逐页盘点，移动端收紧行高、紧凑页面，平板端相反且左右上下都考虑到」。
- **方法依据**：参考 Material 3 / Android 窗口尺寸类（compact `<600dp` / medium `600–839dp` / expanded `≥840dp`，宽高分别判定）、Apple HIG size class 与 ≥44pt 命中区、`ui-ux-pro-max` 的 4/8dp 节奏与「行高由 `min-height`/`padding` 主导、降字号换不来密度」结论。项目已有 `@container app` 与标准断点 640/768/1024/1280（D-143 / `check:css`），按此分档而非新增断点。
- **决策**：
  1. **额度入口彻底移出学习页**：删除 `LearnShell.vue` 的 `−1/+1` 与 `SheetShell` 弹层、`.learnbar__quota-btn`、`.learn-quota`；学习页只保留一行只读 `.learn-status`（「共 N 词 · 已完成 x · 已跳过 y · 今日新词 剩 a/b」）。每日额度调整统一在背词设置页；服务层 `adjustQuota` / `adjustNewSessionQuota` 保留不改。代价：中途加词需退出→设置改额度→重新开始本轮；48h 续练按已保存 `session.items` 还原，不自动补词/裁词。
  2. **移动端（`<768`）紧凑档**：8px 节奏；收紧 `.learn-main` / `.learn-col` / `.learn-body` / `.learn-foot` / `.card--word` / `.wordcard__*` 的 gap 与内边距，解除手机档 `.learn-body` 与 `.card--word` 的撑满和垂直居中（贴顶、按内容高度）；词图框 132→104、内图 104→80；中文多义项默认前 2 条 +「看全部 N 条」复用「更多义项」弹窗，修正原「看例句」文案；通用顶栏 `.lightbar` 与 `.content` 底边距、`.learn-status` 行高同步收紧。412 原型基线受检属性（`.learnbar minHeight:60px`、`.btn--primary minHeight:52px`、`.card padding:18px`、`.hero` 高度与内边距、`.content rowGap:14px`、`.opt minHeight:62px`、`.chip padding:4px 10px`、`.tabbar minHeight:64px`）不动；触控下限 `--tap-min:44px`、主按钮 `--tap-btn:52px`、选项 `--tap-opt:62px`、阅读正文 `--lh-prose:2.2`（D-222）不动。
  3. **平板端（`≥768`）舒展且铺满**：不沿用手机紧凑值；词图框放大到 160px / 内图 136px，卡片/列表/学习区内边距与 gap 按 8px 节奏放宽，`.content` 底部留足安全区；同时按 D-168 / D-223 保持多列拉伸、侧栏不塌缩、右侧空白带 ≤96px、栏轨空洞 ≤160px（`check-portrait-density`），避免「放松」变成半屏留白。
  4. **规格与测试**：`docs/spec/01` §2.1/§5.2、`docs/spec/15` §5.2、`docs/spec/12` §4.6/§4.8、`docs/spec/14` §2.6.1/§3.6.3/§4.2 同步；额度 UI 测试与词卡密度测试按新口径更新，不删既有断言。
- **影响**：`src/ui/components/LearnShell.vue`、`src/ui/pages/CardPage.vue`、`src/ui/components.css`、`src/ui/patterns.css`、`src/ui/pages/quota-ui-wiring.test.ts`、`src/ui/pages/ux-interaction-audit-fixes.test.ts`、`DECISIONS.md`、`docs/spec/01`、`docs/spec/12`、`docs/spec/14`、`docs/spec/15`、`TASKS.md`。
- **关联**：D-143、D-150、D-159、D-168、D-206、D-222、D-223、D-235、D-251；T-197。
- **验证**（2026-12-23 实测）：`npm run check` **133 文件 / 782 项全过**（新增词卡密度回归 1 项；7 步 `check:static` + `typecheck` + `test` 全过）；定向 `card-reading-followup.test.ts` 6/6 通过；音标 `əˈvəʊ` 截图疑见倒置：代码侧 `.stem__ph` 无翻转变换、`--font-ipa` 为常规 IPA 回退栈，未能复现，按「证据不足、不改代码」记录真机复核项。

#### D-253　窄手机学习页底部主按钮 44px（2026-12-23，用户反馈）

- **状态**：已实施并部署生产（2026-12-23，版本 0.1.49，deployment `ec5affab`）。
- **背景**：用户指出移动端「继续」按钮仍过高（截图红标），明确「平板无所谓」。D-252 已把主按钮守在 `--tap-btn: 52px`，但窄手机底部操作区仍有继续压缩空间。
- **决策**：补充 D-252 第 2 条，仅对 `@container app (max-width: 639px)` 的学习页底栏 `.learn-foot > .btn` 设 `min-height: var(--tap-min)`（44px），底栏上下 padding 由 `8px / 12px` 收到 `4px / 4px`；学习页底栏整体约 73→53px（不含安全区），仍满足 Apple HIG ≥44pt 与 `--tap-min: 44px` 触控下限。平板 `≥768` 与 412 原型基线档之外保持 52px；`body.font-lg` 大字体档仍保持 `--tap-btn: 58px`。
- **代价与门禁**：412 原型基线档视口 412 会命中 `<640`，`check-ui` 中受检学习页 `btnPrimary.minHeight` 由 52→44px（差 8px，超出 ±2px 容差），按 D-122 决策 5 在 `design/ui-exemptions.json` 逐页登记有意差异（reason/decision 齐全），不修改 `design/baseline-412.json`。
- **影响**：`src/ui/patterns.css`、`design/ui-exemptions.json`、`DECISIONS.md`、`docs/spec/12-前端UI设计.md`、`docs/spec/14-UI设计规范.md`、`TASKS.md`、回归测试。
- **关联**：D-122、D-143、D-150、D-252；T-197。

#### D-254　拼写「看一眼」改为按住显示、松手隐藏（2026-12-23，用户反馈）

- **状态**：已实施并部署生产（2026-12-23，版本 0.1.50，deployment `01bf1120`）。
- **背景**：用户反馈背词最后一关的「看一眼」交互不对——「应该是按住就显示字母，放开手就消失」。D-166 曾把它从「点一次看到下一词」改成「点击后限时 2.5 秒自动隐藏」，但定时显示仍是**系统替孩子决定能看多久**：手一慢答案就消失，孩子反而不敢边看边拼；按住不放又能一直看，等于绕过限制。交互的可预测性比「防作弊式限时」更重要。
- **决策**：拼写提示按钮改为「按住看拼写」，**按住期间显示完整拼写、松手立即隐藏**：
  1. **指针路径**：`@pointerdown` 显示；`@pointerup`（松手）、`@pointerleave`（拖出按钮）、`@pointercancel`（系统手势打断）、`@blur`（失焦）一律隐藏。
  2. **键盘路径等价**：Space / Enter 的 `keydown`（带 `.prevent` 屏蔽按钮默认 click）显示、`keyup` 隐藏；不允许做成只有鼠标可用的交互。
  3. **删除定时器**：移除 `PEEK_MS` / `peekTimer` / `clearPeekTimer` 与 `onBeforeUnmount`；换词 `resetPerWord()` 直接复位 `peeked`。
  4. **不用 `disabled` 表达状态**：`.btn:disabled` 带 `pointer-events: none`，按住时禁用会吞掉 `pointerup`，导致拼写永不消失；改用 `.btn--hold:active`（主色容器底）与 `.meta.is-peeked`（主色 + 粗体，D-143 强调档）表达。
  5. **屏蔽长按系统手势**：新增 `.btn--hold`（`touch-action: manipulation` + `user-select` / `-webkit-user-select: none` + `-webkit-touch-callout: none`），否则移动端长按会变成选中文字 / 弹复制气泡；保留 `manipulation` 而非 `none`，让页面仍可滚动，手指滑走触发 `pointercancel` 顺带隐藏属期望行为。
  6. **契约不变**：不计错次、不评 FSRS；每次按下 `recordHint` 一次，供结果页薄弱词判断。
- **取代**：D-166 中「看一眼改为限时 2.5 秒显示」的交互形态；D-166 其余内容（dev 环境不注册 Service Worker）不变。
- **影响**：`src/ui/pages/SpellPage.vue`、`src/ui/components.css`、`src/ui/pages/spelling-tile-wiring.test.ts`、`docs/spec/01` §3.5、`docs/spec/12` §4.10、`docs/spec/14` 拼写关、`DECISIONS.md`、`TASKS.md`。
- **关联**：D-115、D-143、D-166；T-198。
- **验证**（2026-12-23 实测）：`npm run typecheck` 通过；`npx vitest run src/ui/pages/spelling-tile-wiring.test.ts` **6/6**（新增 D-254 用例断言指针 + 键盘双向路径、无 `PEEK_MS`/`clearPeekTimer`、无 `:disabled="peeked"`、`.btn--hold` 含 `-webkit-touch-callout: none` 与 `touch-action: manipulation`）；`npm run check:classes` 43 文件 / 447 类名未定义 0；`npm run check:css` 通过（裸 px 0、未登记 `!important` 0、跨层覆盖 0、非标准断点 0）。

#### D-255　KET 阅读题库扩充：导入开源题库 ehames/a2-mocktest（MIT，1048 题）（2026-12-23，已实施并发布 0.1.51）

- **状态**：已实施并发布（2026-12-23，**0.1.51 部署生产** deployment `fed07b15-b41d-445b-8fef-ae8dcb052c89`）：新增内容包 `a2-mocktest` / `2026.12.23.1`（**991 个对象 / 1048 道可答题**，Part 1–5）；源 `content/source/data/questions-a2mocktest.json`（784,323 B，脚本 `content/scripts/build-quiz-source-a2mocktest.mjs`）；产物 `public/content/quiz/a2-mocktest/2026.12.23.1` 与 `public/content/packs/a2-mocktest/2026.12.23.1`（`pack.json` 608,102 B，无 media）；`check-quiz-pack` **51 项检查全部通过 / 0 警告**；已登记 `src/services/content/quiz-source.ts` 的 `QUIZ_PACK_SOURCES`；`content/source/NOTICE-a2mocktest.md` 记录来源、映射、MIT 许可原文与署名。
- **背景**：用户 2026-12-23 要求把调研列出的 GitHub 真题库全部下载评估（见 `delivery/research/2026-12-23-GitHub真题库下载评估.md`，38 个仓库约 758MB）；`ehames/a2-mocktest`（MIT）被评估为最推荐的可直接用题库。用户进一步要求按 Cloudflare Pages 限制（单文件 25MiB、单部署 20,000 文件）评估：**符合就直接做，不符合再考虑 R2**。
- **决策**：
  1. **题源**：`ehames/a2-mocktest`（MIT，Copyright (c) 2026 Edgardo Hames）的 `public/questions/schools/part1–5.json`（820 题）与 `docs/question-banks/general/part1–5.json`（228 题），**仅阅读 Part 1–5**（写作 Part 6/7 不做）。Part 1 131、Part 2 35 套×7=245、Part 3 36 套×5=180、Part 4 47 套×6=282、Part 5 35 篇×6=210。
  2. **映射**（脚本只做字段映射，不改题面文本）：P1 `items[]` → `mc3`（`text/prompt/opts/answer/rationale`）；P2 `people[3]+questions[7]` → `set-stem`（blocks）+ 7 个 `mc3`（options `Text A/B/C`）；P3 `paragraphs+questions` → `set-stem` + 5 个 `mc3`；P4 `paragraphs`（`(n) ___` → `[[n]]`）+ `questions` → `set-stem` + 6 个 `mc3`（prompt 自造 `Choose the best word for gap n`）；P5 `paragraphs` + `gaps[{accept,rationale}]` → `cloze`（`answer = accept[0]`，`accept` 原样保留）。每题保留 `src`/`sourceUrl`，`answerVerified: true`（结构校验，非人工逐题）。
  3. **许可**：MIT（保留版权声明与许可原文，见 `NOTICE-a2mocktest.md`）；依 D-107 家庭自用，MIT 亦允许再分发。
  4. **Cloudflare Pages 限制（D-244）**：新增仅 **4 个文件**（`quiz/` 与 `packs/` 各 `pack.json` + `manifest.json`），`pack.json` 608,102 B（< 25MiB）；构建后 `dist` 文件数 16,150 → **约 16,154**（< 20,000 上限）；最大单文件 8.63MB（pool `.json.gz`）< 25MiB。**完全符合 Pages 限制，无需 R2**。
- **不改**：现有 `ket-reading-2026` / `a2key-2022-sample` / `cloze-passages-a2` 包、FSRS/学习逻辑、`quiz-source` 契约结构（仅追加一个常量条目）。
- **关联**：D-107、D-176、D-243、D-244、D-247；T-194、T-199；评估 `delivery/research/2026-12-23-GitHub真题库下载评估.md`。
- **验证**（2026-12-23 实测）：`node content/scripts/check-quiz-pack.mjs --dir=public/content/packs/a2-mocktest/2026.12.23.1` **51 项 0 警告**；`npm run check` **133 文件 / 785 项全过**（含新增 `a2-mocktest` 兼容断言）；`npm run typecheck` 通过；定向 `quiz-source` / `store-source` / `quiz-new-packs` 11/11；`NODE_OPTIONS= npm run build` 通过（`dist` 16,154 文件、最大单文件 8.63MB）；**0.1.51 已部署生产**（`check:prod` **12/12**、生产浏览器冒烟 **28/28** 0 console error、线上 `a2-mocktest` manifest/pack 200；快照 `tests/results/release-0.1.51-20261223-1430/`，回滚目标 0.1.50 `01bf1120`）。另：另一会话遗留在 `design/preview/2026-12-23-prompt-audit/` 的 30 张截图已原样移至 `delivery/research/2026-12-23-prompt-audit/`（不进 Git）。

#### D-256　三模块任务页统一设计：移除本轮数字卡与常驻答题卡、练习答对自动下一题（2026-12-23，用户反馈）

- **状态**：已实施并部署生产（2026-12-23，版本 0.1.52，deployment `95695e0a`）。
- **背景**：用户 2026-12-23 反馈：真题页面「平板横屏答题卡占三分之一、不知道有啥用；答对了不会自动下一题；平板竖屏上面一大堆数字占大部分空间」，并要求对背课文（读课文）、真题、口语几个页面统一设计、从用户使用角度诊断（已看 768/1024 真实截图并实测：768 竖屏 `.learn-rail` 高 464px，把题目推到 y=732；1024 横屏 `160px 本轮 + 1fr 题目 + 240px 答题卡`）。
- **决策**：
  1. **移除「本轮」数字卡**：`ExamSessionPage.vue` 与 `SpeakingSessionPage.vue` 删除 `.learn-rail` 侧栏（进度统一看顶栏 `learnbar` 的「第 x / y」+ 进度条）；`patterns.css` / `components.css` 的 `.learn-rail` 规则一并删除；`LearnShell.vue` 早已移除。
  2. **真题取消常驻答题卡右栏**：`ExamSessionPage.vue` 删除 `aside.col-b--detail` 答题卡栏（含模拟考「提交试卷」按钮——顶栏答题卡按钮打开的 Sheet 内已有提交入口，底栏最后一题也有提交）；答题卡统一由顶栏按钮 → Sheet 打开。
  3. **真题横屏主卡横向化**：1024 横屏 `.learn-col:has(> .qcard)` 改为两栏（题干卡左 / 选项与解析右，`minmax(0, 1.05fr) minmax(0, 0.95fr)`；无 `.opts` 的完形仍单栏）；这是横屏独有的结构差异（`check-layout3` 签名新增 `learnColTracks`）。
  4. **练习模式答对自动下一题**：`pick()` 保存后若为练习模式且选对且不是最后一题，约 0.8 秒（`AUTO_NEXT_MS`）后自动 `goTo(index + 1)`；答错停留看解析；模拟考不自动；手动翻题 / 跳过 / 重新加载 / 卸载 / 切题时清理计时器。
  5. **口语**：删除「本轮」数字卡；横屏右侧「参考表达」窄栏保留（`minmax(0, 1fr) minmax(200px, 240px)`，去掉原 160px 本轮列）。
  6. **读课文**：阅读器 `content` 增加 `content--reader`；横屏三栏比例改为 `minmax(0, 1.7fr) minmax(0, 0.8fr) minmax(200px, 240px)`（正文占主区，句子/重点词收窄，查词保持窄栏；窄屏查词仍走 Sheet）。
  7. **规格**：`docs/spec/14` §2.6.1 三端骨架表对应行更新（真题练习/模拟考、阅读器、口语对话轮次）。
- **影响**：`src/ui/pages/ExamSessionPage.vue`、`src/ui/pages/SpeakingSessionPage.vue`、`src/ui/pages/ReadingReaderPage.vue`、`src/ui/patterns.css`、`src/ui/components.css`、`scripts/check-layout3.mjs`、`src/ui/pages/ux-interaction-audit-fixes.test.ts`、新增回归测试、`DECISIONS.md`、`docs/spec/14`、`TASKS.md`。
- **关联**：D-122、D-143、D-150、D-167、D-222、D-223、D-252、D-253；T-200。
- **验证**（2026-12-23 实测）：`npm run check` **134 文件 / 790 项全过**（v0.1.52；含 check:static 7 步与 typecheck）；新增 `src/ui/pages/exam-reading-speaking-unify.test.ts` 5/5；`ux-interaction-audit-fixes.test.ts` 10/10（旧 `.learn-rail` 断言改为 `:has(> .col-b--detail)` 两栏断言）。复查清理：删除 `SpeakingSessionPage.vue` 中已无引用的 `lastScore` computed（去掉临时 `void` hack）。**浏览器门禁本轮全部跑通**（清理 `delivery/` 1.2GB / 2 万文件后 dev server 恢复）：`check-layout3` 五页三端结构两两不同、`check-ui` 七页全 OK、`check-pages` 4 档 × 14 页 = 56 组合 0 失败。跑门禁时修掉两处遗留：① D-252 移除 `learn-rail` 后背词四关 `learn` 页 768/1024 结构同构 → 横屏把 `learn-status` 侧置为左栏（`check-layout3` 签名新增 `learnColTracks`）；② D-252 的 `<640` 段误给通用 `.card` 设 `padding: 12px 16px` 破坏 412 基线 `card.padding: 18px` → 移除该 padding 收紧；另 `check-pages` 的 `primaryLarge` 探针排除 `.learn-foot`，使 D-253 的 44px 底栏按钮不再误判为大 CTA。**已部署生产 0.1.52**（deployment `95695e0a`，`check:prod` 12/12、生产冒烟 28/28 0 console error，快照 `tests/results/release-0.1.52-20261223-1845/`，回滚目标 `fed07b15`）。

#### D-257　音频分发改为「预生成 MP3 + Cloudflare R2 按需分发」，全量词音/例句音迁出 Pages（2026-12-23，用户拍板）

- **状态**：已实施并**已部署生产**（2026-12-23；音频迁移 deployment `8a4fc249`，UI/预取修复最终 deployment `bbb5c589`，入口 `assets/index-D4ubblhs.js`，生产 https://ket2.pages.dev；同时修复了另一会话遗留的 `build-changelog-json.mjs` 的 `export` 解析 bug）。
- **背景**：Pages Free 单部署 20,000 文件 / 单文件 25MiB；全量音频约 31,108 个文件 / 约 392 MiB（`w/` 24,080、`e2/` 5,252、`passage/` 312、`s/` 228、`e/` 3），远超文件数上限，此前靠 `prune-audio-core.mjs` 只保留核心词音频，导致大量词/短句无发音。
- **决策**：
  1. **生产音频方案 = edge-tts 预生成 MP3 + R2 对象存储 + 按需单文件拉取**；不再在端上跑神经 TTS（Chotu 在 iOS 无法完成 WASM 初始化；Piper 89MB 且每次首点初始化慢，均仅留原型，不用于生产）。
  2. **访问方式 A：R2 公共桶 + 自定义子域**。桶 `ket2-cloud-packs`，自定义域 `ket2-audio.supersu.ccwu.cc`（zone `supersu.ccwu.cc`；**不改 V1 `tizifree.ccwu.cc/*`**）。CORS 允许 `GET/HEAD`、`Access-Control-Allow-Origin: *`，`Cache-Control: immutable`。
  3. **Pages 不再发布音频**：`dist/content/audio` 构建末尾整目录删除（`scripts/prune-audio-core.mjs` 改语义为「从 dist 移除音频」）；`public/content/audio` 只作上传源。
  4. **media-index 全量**：`build-media-index.mjs` 支持 `--audio-base`，输出绝对音频 URL（24,078 词音、3,343 例句音）；客户端 `wordAudioUrl` /`media.ts` / `readingAudioUrl` /`speakingAudioUrl` 统一走 `AUDIO_BASE`（`src/platform/audio-base.ts`，来自 `VITE_AUDIO_BASE`）。
  5. **SW 缓存**：`vite.config.ts` 的 `runtimeCaching` 在配置了 `VITE_AUDIO_BASE` 时追加对音频域的 CacheFirst（长缓存），保证离线与秒开。
  6. **上传工具**：`scripts/upload-audio-r2.mjs`（S3 SigV4、并发、dry-run）、`scripts/set-r2-cors.mjs`。
- **影响**：`DECISIONS.md`、`docs/spec/06` §2.4、`docs/spec/15` §8、`content/scripts/build-media-index.mjs`、`scripts/prune-audio-core.mjs`、新增 `scripts/upload-audio-r2.mjs` / `scripts/set-r2-cors.mjs`、`src/platform/audio-base.ts`、`src/services/audio/word-audio.ts`、`src/services/content/media.ts` / `reading.ts` / `speaking.ts`、`vite.config.ts`、`.env.example`、`TASKS.md`。
- **关联**：D-107、D-242、D-244、D-240、D-083、D-239。
- **验证**（2026-12-23 实测）：R2 桶 `ket2-cloud-packs` 自定义域 `https://ket2-audio.supersu.ccwu.cc` 返回 **200 / audio/mpeg / CORS `*` / immutable**；全量上传 **31,108 个、0 失败、410,796,598 B（391.8MB）**，R2 核对 `w 24,080 / e2 5,252 / passage 1,545 / s 228 / e 3`；抽样 `w/a.mp3`、`e2/a_0.mp3`、`passage/.../0.mp3`、`s/p1-01.mp3` 全部 200；`npm run check` **134 文件/790 项全过**；`NODE_OPTIONS= npm run build` 通过，`dist` **4,890 文件/150MB、无 `content/audio`**，最大单文件 8.63MB（pool gz）；`dist/content/media-index.json` 全量 24,078 词音 + 3,343 例句音指向 R2；`dist/sw.js` 含音频域 CacheFirst 规则；**已部署生产**（deployment `8a4fc249`，https://ket2.pages.dev）：生产 `content/media-index.json` 24,078 词音指向 R2、新入口 `assets/index-BQm5Uh-l.js` 200、`content/changelog.json` 200、`https://ket2-audio.supersu.ccwu.cc/w/apple.mp3` 200；`check:prod` 14/14；补充修复（词卡「听例句」仅在有匹配录音时显示并给播放反馈、词汇详情页补图片/发音/例句音频、本轮音频后台预取 + 音频域 preconnect、构建补 `404.html`）；`npm run check` **136 文件/801 项**；最终部署 `bbb5c589`（入口 `assets/index-D4ubblhs.js`）。

#### D-258　更新记录改为服务器分发 + 独立页面，「检查更新」改为版本号优先（2026-12-23，用户反馈）

- **状态**：已实施并部署生产（0.1.54，deployment `2be7c4e6-3a18-4492-b374-fedb455154d3`）。
- **背景**：用户 2026-12-23 反馈「我的 → 检查更新」点了没反应或等很久；更新记录太敷衍，希望放服务器上、打开就是最新、并按设计规范做成好看的页面。
- **根因**：
  1. 手动检查串行等待 `registration`（4s）、`probe()`（6s：先 `fetch(sw.js, no-store)` 再 `reg.update()`）、`updatefound` 窗口（450ms）、SW 激活（4s）；即使没有新版本也要走完整套 SW 探测。
  2. 新版本安装需要下载约 1.8MB precache，超过 4s 即返回 `pending`；`MePage.vue` 用 `durationMs: 3200` 提示「正在后台检查」，浮层很快消失 → 用户感知为没反应。
  3. 更新记录是打包进 JS 的静态数组 `APP_CHANGELOG`（`src/shell/changelog.ts`），旧客户端不升级就看不到新版本记录；版式仅为一段文字 + `<details>` 折叠的历史版本列表。
- **决策**：
  1. **服务器数据源**：新增 `scripts/build-changelog-json.mjs`，在 `vite build` 前把 `APP_CHANGELOG` 输出为 `public/content/changelog.json`（版本从新到旧）；真源仍是 `src/shell/changelog.ts`，`APP_CHANGELOG` 保留为离线回退；`/content/changelog.json` 在 `public/_headers` 设 `no-cache, must-revalidate`。
  2. **一致性校验**：`scripts/check-version.mjs` 校验 `public/content/changelog.json` 存在且首条版本与 `package.json`、`changelog.ts` 一致；`scripts/check-prod.mjs` 线上检查 `content/changelog.json` 200 且内容版本等于 `package.json`。
  3. **客户端取数**：`src/shell/changelog.ts` 增加 `fetchRemoteChangelog()`（`cache: 'no-store'`、短超时；失败返回 `null`，由调用方回退内置数据）与 `compareVersion()`。
  4. **检查更新提速**：手动检查（`force = true`）并行执行「拉取服务器 changelog 取最新版本号」与原有 `probe()`；判定优先级：远端版本 > 本地 → 立即进入「发现新版本，正在下载更新」并等待 SW 接管（激活等待放宽到约 15 秒，浮层持续显示，不再 3.2 秒消失），接管后自动刷新；远端版本 = 本地 → 立即返回 `latest`，不再等待 SW 安装；远端获取失败 → 退回原 SW 判定。`CHECK_TIMEOUT_MS` 6s → 2.5s、`REGISTER_TIMEOUT_MS` 4s → 1.5s。后台自动探测保持原有轻量逻辑不变。不新增「立即更新 / 稍后」按钮（D-103）。
  5. **共享检查入口**：从 `MePage.vue` 抽出 `runUpdateCheck()`（浮层提示 + 自动刷新），设置页与更新记录页共用。
  6. **更新记录独立页面**：新增 `src/ui/pages/ChangelogPage.vue` + 路由 `/me/changelog`（name `changelog`，`TAB_ROUTES` 与 rail 归属「我的」，与 `xunfei` 一致）；顶部 `.topbar` 返回「我的」+ 标题「更新记录」；版本概览显示本地当前版本与服务器最新版本，服务器较新时用 `.banner--warn`（新版本属 amber「待办/注意」，不是错误）+「检查更新」主按钮，沿用自动更新流程；最新版本大卡片（版本 chip、日期、标题、带图标条目），历史版本卡片列表分页展开；先用内置数据即时渲染，再以远端替换，并标注数据来源（服务器最新 / 内置回退）。
  7. **移除旧入口**：删除 `MePage.vue` 旧更新记录 Sheet、`logsOpen/latestLog/historyLogs` 与 `.update-log*` 样式，「更新记录」按钮改为跳转 `/me/changelog`；新样式只用 `components.css` 登记的 `.changelog-*` 类与既有令牌（不写 scoped），适配 375 / 768 / 1024。
- **影响**：`DECISIONS.md`、`docs/spec/14` §3.9、`docs/spec/10` §4.1/§4.3、`docs/spec/00`、`scripts/build-changelog-json.mjs`（新增）、`scripts/check-version.mjs`、`scripts/check-prod.mjs`、`scripts/lib/page-audit.mjs`、`public/_headers`、`public/content/changelog.json`（生成物）、`package.json`、`src/shell/changelog.ts`、`src/shell/changelog.test.ts`（新增）、`src/shell/pwa.ts`、`src/shell/pwa.test.ts`、`src/ui/composables/updateNotice.ts`（或新增 `useUpdateCheck`）、`src/ui/pages/MePage.vue`、`src/ui/pages/ChangelogPage.vue`（新增）、`src/shell/router.ts`、`src/ui/App.vue`、`src/ui/components.css`、`TASKS.md`。
- **关联**：D-103、D-106、D-160、D-217、D-224；T-205。
- **验证**（2026-12-23 实测）：`npm run check` **137 文件 / 807 项全过**（含 `changelog.test.ts` 5、`changelog-page.test.ts` 4、`pwa.test.ts` 6、`release-gate.test.mjs` 6）；`NODE_OPTIONS= npm run build` 通过（入口 `assets/index-rt61hu9Q.js` / 样式 `assets/index-CEqtJcdb.css`，precache 17 项，`dist/content/changelog.json` 55 条最新 v0.1.54）；`node scripts/check-pages.mjs --page changelog --base http://localhost:5201` 五档 5/5 0 失败（截图 `tests/results/screenshots/pages-2026-12-23/`，结果 `tests/results/changelog-page-audit-2026-12-23.json`）；本地 preview（dist + Playwright 临时脚本）：更新记录页「数据来源：服务器最新记录 · 最新 v0.1.54」0 console error、「我的 → 更新记录」进 `#/me/changelog`、无新版本点检查更新 **88ms** 返回「已是最新版本 当前 v0.1.54」、模拟服务器 0.1.55 显示「服务器已有新版本 v0.1.55，当前是 v0.1.54」+ 检查更新按钮且点击 **10ms** 出「发现新版本 正在下载更新，完成后自动刷新」、改写 `dist/sw.js` 触发新 SW 后页面自动刷新（reloaded=true，sw.js 已还原）。**已部署生产 0.1.54**（deployment `2be7c4e6-3a18-4492-b374-fedb455154d3`；`check:prod` **14/14**、生产浏览器冒烟 **28/28**，0 console error、0 badResponses；快照 `tests/results/release-0.1.54-20261223-2148/`）。

#### D-259　部署强制写更新记录：check-release 门禁与 npm run deploy（2026-12-23，用户要求）

- **状态**：已实施并部署生产（0.1.54，deployment `2be7c4e6-3a18-4492-b374-fedb455154d3`）。
- **背景**：用户 2026-12-23 指出很多会话部署不写更新记录。实测线上 `https://ket2.pages.dev` 当前入口 `assets/index-D4ubblhs.js` 与 `content/changelog.json` 顶部仍是 0.1.53（T-201/T-202 的旧记录），而部署已包含 T-205/D-258 代码——`check:version` 只校验版本/更新记录一致性，不检查「相比线上是否为新版本且写了新记录」。
- **决策**：
  1. 新增 `scripts/check-release.mjs`（npm `check:release`）：拉取线上 `${BASE}/content/changelog.json`（默认 `https://ket2.pages.dev`，`cache: no-store`、8s 超时，线上不可达即 fail-closed），要求：① `package.json` 版本严格高于线上顶部版本；② `APP_CHANGELOG` 顶部条目版本等于 `package.json`，标题非空、至少一条非空 items、日期合法且不早于线上顶部日期。不满足退出码 1 并打印修复步骤。
  2. 共享解析 `scripts/lib/changelog-source.mjs`（TS 转译读取 `APP_CHANGELOG`），`scripts/build-changelog-json.mjs` 改用同一实现；判定纯函数放 `scripts/lib/release-gate.mjs`，配单测 `scripts/lib/release-gate.test.mjs`。
  3. `package.json`：`build` 开头执行 `node scripts/check-release.mjs`（生产构建必须过门禁）；新增 `check:release` 与 `deploy`（`check:release` → `npm run check` → `npm run build` → `npx wrangler pages deploy dist --project-name=ket2 --branch=main`）。禁止直接 `wrangler pages deploy` 绕过。
  4. 文档：`docs/spec/11` §4.4/§4.8 部署命令改为 `NODE_OPTIONS= npm run deploy` 并登记门禁口径；`AGENTS.md` §五加入部署门禁硬约束。
  5. 本次把 T-205/D-258 补记为 0.1.54 候选（`package.json` 0.1.53→0.1.54、`APP_CHANGELOG` 顶部新增 0.1.54 条目、重新生成 `public/content/changelog.json`），本地验证通过后待用户授权再部署。
- **影响**：`package.json`、`scripts/check-release.mjs`（新增）、`scripts/lib/changelog-source.mjs`（新增）、`scripts/lib/release-gate.mjs`（新增）、`scripts/lib/release-gate.test.mjs`（新增）、`scripts/build-changelog-json.mjs`、`src/shell/changelog.ts`、`public/content/changelog.json`、`AGENTS.md`、`docs/spec/11`、`DECISIONS.md`、`TASKS.md`。
- **关联**：D-135、D-224、D-258；T-205、T-206。
- **验证**（2026-12-23 实测）：升版本前 `node scripts/check-release.mjs` 退出码 1（「本地版本 v0.1.53 未高于线上 v0.1.53」）；升 0.1.54 后 `npm run check:release` 通过（本地 v0.1.54 > 线上 v0.1.53）；`scripts/lib/release-gate.test.mjs` 6/6；`npm run check` 137 文件/807 项全过；`NODE_OPTIONS= npm run build` 开头门禁通过并成功构建（`dist/content/changelog.json` 55 条最新 v0.1.54）。本次 0.1.54 通过 `NODE_OPTIONS= npm run deploy` 完成生产部署（门禁通过；deployment `2be7c4e6-3a18-4492-b374-fedb455154d3`；`check:prod` 14/14、生产浏览器冒烟 28/28 0 console error）。

#### D-260　平板横屏背词四关恢复「本轮信息栏」+ 单词详情定点读取与「接下一个」按钮（2026-12-23，用户反馈）

- **状态**：已实施并部署生产（2026-12-23，版本 0.1.56，deployment `b62974ea`）。
- **背景**：用户反馈三点：① 平板横屏页面有问题（竖屏/移动端还行）；② 从背单词-词卡关进单词详情有时卡 1–2 秒；③ 详情底部除「加入复习」外应同一行加「接下一个」，直接进入下一关或下一个单词。实测 1024 横屏四关 `.learn-col` 被 D-256 的 `.learn-col:has(> .learn-status)` 两栏规则变成 `220px 644px`——左栏只有一行 40px 高状态文字、下方大片空白，内容被压窄到 644px（D-256 为过 `check-layout3` 同构判定硬塞的，设计失误），根因确认是 0.1.52 这部分。
- **决策**：
  1. **横屏背词四关恢复真正的「本轮信息栏」**：`LearnShell.vue` 加回 `aside.learn-rail`（本轮 / 已完成 / 已跳过 / 今日新词 竖排 4 项，仅 1024 landscape 显示）；`patterns.css` 删 `.learn-col:has(> .learn-status)` 两栏规则，改 `.learn-main > .learn-wrap:has(> .learn-rail)` 两栏（`minmax(160px, 200px) minmax(0, 1fr)`）+ 横屏隐藏顶部 `.learn-status`；手机 / 竖屏不变（仍用顶部一行 learn-status）。`check-layout3` 三端差异靠 `.learn-rail` 可见性（1024 `learnRail:1`，768/375 为 0）。
  2. **单词详情提速**：`listVocabulary(db, { eid })` 新增 `eid` 定点选项（candidates 循环按 eid 过滤，只 getMany 1 条 entry）；`WordDetailPage.load()` 改 `listVocabulary(db, { eid: id })` + `list[0]`，从词卡关进详情不再全量扫词库。
  3. **详情「接下一个」**：`CardPage.openFullDetail()` 传 `from=learn` + `packId` + 原 query（kind/part/skip/eids/resume）；`WordDetailPanel` 加 `showNext` prop 与 `next` emit，`showNext` 时底部 `.row` 两按钮（加入复习 + 接下一个）；`WordDetailPage` 加 `fromLearn` 与 `goNext()`（`router.push` 回 `card` 带 `autoNext=1` + 原 query）；`CardPage.load()` 末尾 `route.query.autoNext === '1'` 时 `await next()`（advanceGate 推进下一关 / 下一词）。从词汇表 / 查词进入不显示「接下一个」。
  4. **check-prod 音频检查走 R2**：0.1.54 音频迁 R2 后 `check:prod` 仍查站内 `content/audio/...` → 404；`scripts/check-prod.mjs` 改按 `VITE_AUDIO_BASE`（环境变量 → `.env.local` → 回退站内）拼音频 URL，缺失资源 404 也查音频域。
  5. 升版本 0.1.56（`package.json` + `changelog.ts` 顶部 0.1.56 条目 + 重新生成 `public/content/changelog.json` 57 条）。
- **影响**：`src/ui/components/LearnShell.vue`、`src/ui/components/WordDetailPanel.vue`、`src/ui/pages/CardPage.vue`、`src/ui/pages/WordDetailPage.vue`、`src/services/learning/library.ts`、`src/ui/patterns.css`、`scripts/check-prod.mjs`、`src/ui/pages/card-detail-shortcut.test.ts`、`src/ui/pages/exam-reading-speaking-unify.test.ts`、`package.json`、`src/shell/changelog.ts`、`public/content/changelog.json`、`DECISIONS.md`、`TASKS.md`。
- **关联**：D-167、D-242、D-252、D-256、D-257、D-259；T-200、T-207。
- **验证**（2026-12-23 实测）：`NODE_OPTIONS= npm run deploy` 过 check-release（本地 0.1.56 > 线上 0.1.54）+ `npm run check` **137 文件 / 807 项全过** + build（入口 `index-CdBkYohq.js` / 样式 `index-BMQypkdH.css`，precache 17 项 2084.31 KiB）+ wrangler 部署（deployment `b62974ea-ed90-42f1-a754-3af035f511ab`，经 Clash 代理）；`check:prod` **14/14**、生产浏览器冒烟 **28/28**（0 console error）；`check-layout3 --page learn,exam-practice,speaking-session` 三页通过（learn 1024 `learnRail:1`）；1024 横屏实拍确认四关左侧本轮信息栏饱满、内容不再被压窄。
- **补记（0.1.55）**：工作区在 0.1.54 之后由其他会话升到 0.1.55 并提交（`312d8c1`）；本 0.1.56 部署按 D-259 直接以 0.1.56 为版本（线上仍 0.1.54，check-release 通过）。

#### D-261　平板横屏学习页复刻参考布局 + 词卡「详情」按钮 + 本次关卡落库（2026-12-24，用户反馈）

- **状态**：已实施并部署生产（2026-12-24，版本 0.1.57，deployment `1fb3b4d3-0370-48d9-bdb7-192d1c273bd0`）。
- **背景**：用户反馈 1024 横屏学习页布局不对（给出两张参考图：识别关 = 左栏「本轮学习」统计 + 右大卡含题型 chip、居中大喇叭、2×2 选项；词卡关 = 左词卡 + 右文本列）；词卡「查看详情」只有 ⓘ 图标太隐蔽易被以为没了；背单词首页「本次关卡」调整后没反应、没保存。
- **决策**：
  1. **识别关横屏**（仅 `@container app (min-width:1024px) and (orientation:landscape)`）：`.learn-body:has(> .card--stem--quiz)` 作玻璃卡外壳，`.learn-body > .card--stem--quiz` 去壳改 `flex` 列（chips 贴顶、题干与喇叭 `margin-block:auto` 居中、`.opts` 2×2 落底）；喇叭 132px + mint 环；`.opt` min-height 84 / `--fs-h2` / 字母徽标 44px 圆；当前题型 chip 实心主色。
  2. **词卡关横屏**：`.learn-main > .learn-wrap:has(.card--word)` 单列 + 隐藏 `.learn-rail`；`.learn-body > .card--word` 两栏 grid（左 `.wordcard__main` 玻璃卡、head chip 居中图标靠右；右 `.wordcard__side` 纯文本分节、细分隔线、去彩色底块）。
  3. **横屏 rail**：`.learn-rail` 改白玻璃圆角卡；三项统计（词/已完成/已跳过）改淡彩玻璃块（`--glass-fill-mint/sky/amber` + `--shadow-tint-*`），`.stat--quota`（今日新词）不在 rail 展示（横屏块内用更高优先 `display:none` 覆盖）。
  4. **rail 回退规范**：按 spec14 §2.5/§3.11 恢复贴边玻璃（`border-right` + 内高光 + 实时模糊）；图标改 `var(--icon-md)`；宽度 `calc(var(--rail-w) - var(--space-3) * 2)`；补 `@media (hover:hover)` 悬停与 `:focus-visible` 焦点环；`App.vue` 用 `rail__gap` 让「我的」沉底（`<template v-for>` + 分隔节点）。
  5. **词卡「详情」入口**：`CardPage.vue` 由纯 ⓘ `iconbtn` 改 `btn btn--secondary btn--sm` 带文字「详情」（保留 `aria-label="查看详情"` 与 `@click="openFullDetail"`，单测断言不变）。
  6. **本次关卡落库**：`WordsPage.toggleGate` 改为写 `updatePackGateModules(db, packId, { ...(settings.byPack[packId] ?? {}), [gate]: next ? 'on' : 'off' })`（仅当前词库覆盖、不改全局），失败回滚并提示；`startReview()` / `continueLast()` 补 `...skipQuery()`。
- **影响**：`src/ui/patterns.css`、`src/ui/components.css`、`src/ui/App.vue`、`src/ui/components/LearnShell.vue`、`src/ui/pages/CardPage.vue`、`src/ui/pages/WordsPage.vue`、`package.json`、`src/shell/changelog.ts`、`public/content/changelog.json`、`DECISIONS.md`、`TASKS.md`。
- **关联**：D-096、D-151、D-227、D-253、D-260；T-208。
- **验证**（2026-12-24 实测）：`npm run check` 137 文件 / 807 项全过；`check-ui --page card,quiz,read,spell` 通过（5 项已登记豁免）；`check-layout3 --page learn,exam-practice,exam-mock,reading-passage,speaking-session` 通过（三端结构均不同）；有头 Chromium 1024×768 与 768×1024 截图复核（详情按钮 1024 宽 86px / 412 宽 83px、高 44px 可见可点）。

#### D-262　平板竖屏学习页贴顶排布与词卡紧凑（2026-12-24，用户要求）

- **状态**：已实施并部署生产（2026-12-24，版本 0.1.57，deployment `1fb3b4d3-0370-48d9-bdb7-192d1c273bd0`）。
- **背景**：用户要求平板竖屏也要检查与优化，不要只有横屏按参考图设计、其他尺寸完全不同。768×1024 有头实测：识别关卡片 `top=366`（上方空白 261px）、朗读关 `top=328`、拼写关 `top=245`（`.learn-body { justify-content: safe center }` 令内容垂直居中）；词卡关整卡高 1028px、超出容器 818px。其余页面（三模块首页/会话、背词首页、统计、我的、词汇表）无横向溢出。
- **决策**：
  1. 新增 `@container app (min-width:768px) and (orientation:portrait)` 块：`.learn-body { justify-content: flex-start }`，学习内容贴顶起排。
  2. 同断点竖屏词卡收紧：`.learn-main .card--word .wordcard__figure` 128px（内图 `.scene` 104px）、`.wordcard__main` gap `--space-3`；选择器加 `.learn-main` 前缀提高特异度，以覆盖文件后段 `≥768` 的平板放大档（160/136）。
  3. 375/412 手机与 1024 横屏不受影响（不碰 412 视觉基线与三端结构门禁）。
- **影响**：`src/ui/patterns.css`。
- **关联**：D-167、D-235、D-252、D-261。
- **验证**（2026-12-24 实测）：复拍 768 竖屏四关：卡片 top 由 366/328/245 变为 105/105/105；词卡整卡 1028→984px（仍可从 `.learn-main` 滚动区完整查看）；`npm run check` 全过、`check-ui` / `check-layout3` 通过。

#### D-263　背单词首页去掉「继续上次/重新开始」重复弹窗（2026-12-24，用户反馈）

- **状态**：已实施（2026-12-24，版本 0.1.58）。
- **背景**：用户反馈点「开始学习新词」会弹窗询问「继续上次/重新开始」，但页面下方已有「继续上次学到一半的进度」按钮，操作重复。
- **决策**：`WordsPage.startPrimary` 去掉 resumePrompt 分支，主按钮直接 `startNew()`/`startReview()`；删除 `resumePrompt`/`pendingAction`/`restartLearning` 与续练询问 `SheetShell` 及 `resetLearningSession` 导入。续练统一走页面下方独立入口「继续上次学到一半的进度」。
- **影响**：`src/ui/pages/WordsPage.vue`、`src/ui/pages/drill-eids-wiring.test.ts`（断言改为 not.toContain('resumePrompt')）。
- **关联**：D-096、D-260；T-210。

#### D-264　词卡横屏头部/侧栏修复 + 语义图标/喇叭图标 + 词池错配修正（2026-12-24，用户反馈）

- **状态**：已实施（2026-12-24，版本 0.1.58）。
- **背景**：用户反馈（1）平板横屏词卡「详情」「听例句」按钮过大且部分词挤爆；（2）词卡右侧内容多时无滚动；（3）标题与正文字号层级不清、部分区块缺 SVG 图标；（4）识别关大喇叭图标过小难看；（5）发现「at the age of」释义为「原因」的错配词条。
- **决策**：
  1. `patterns.css` 1024 landscape 词卡块：`.card--word` 改 `flex: 1 1 auto; min-height: 0; align-content: stretch`；`.wordcard__side` 改 `align-self: stretch; min-height: 0; overflow-y: auto`（内容多在栏内滚）；`.wordcard__head` 改三列网格（chip 居中/操作靠右，去掉绝对定位）；`.wordcard__head .btn--sm` 与 `.wordcard__block-head .btn--sm` 收紧为 `--fs-meta` + `--space-3` padding + `--radius-ctl`（仍 44px 触控高）。
  2. 词卡侧栏「搭配」「场景」「孩子说」补 `wordcard__icon` 语义图标（i-ph-link / i-ph-image / i-ph-chat-teardrop-text），`.kid-say__label` 改 inline-flex 对齐，`.wordcard__block-title` 统一 `--fs-meta` 粗体小标题层级。
  3. `.audio svg` 尺寸用 `--icon-md`(22px)，`.audio--lg svg` 用 `calc(var(--icon-lg) * 2)`(56px)（原默认 1em 在圆钮里过小难看）。
  4. 词池错配修复：全池 24079 条启发式扫描仅 1 条真错配（`e_4deoxuwy` `at the age of` 的 `zh` 与 `senses[0].zh` 误写为「原因」，源数据错误被历代词池继承，与选项生成无关）；改回「在…年龄的时候」，同步源词库 `content/source/pool/lex/2026.12.5.json`、`content/pool` 与 `public/content/pool` 的 2026.12.22.6 词池与 manifest，并更新引用该池 sha 的 83 个 pack 的 `poolRef.sha256` 与 pack manifest。
- **影响**：`src/ui/patterns.css`、`src/ui/components.css`、`src/ui/pages/CardPage.vue`、`content/source/pool/lex/2026.12.5.json`、`public/content/pool/2026.12.22.6.json`(+manifest)、`public/content/packs/**/2026.12.22.6/{pack,manifest}.json`（本地内容产物，部分 gitignored）。
- **关联**：D-242、D-261；T-210、T-211。
- **验证**（2026-12-24 实测）：`npm run check` 137 文件/807 项全过；`check-ui --page quiz,card` 通过；Playwright 1024×768 实测词卡 side `overflow-y:auto` 且高度填满、详情按钮 73×44（原 86×44）、`audio--lg` 132px 内 svg 56px、overflowX=0。

#### D-265　识别关「听发音」喇叭图标按设计规范自绘（2026-12-24，用户反馈）

- **状态**：已实施（2026-12-24，版本 0.1.59）。
- **背景**：D-264 只是把 Phosphor `speaker-high` 放大，用户仍觉得「难看、不是按设计规范做的」。
- **决策**：新增 `src/ui/components/SpeakerGlyph.vue`，自绘圆润实心喇叭主体 + 两道圆头声波弧，颜色 `currentColor` 继承主题色；尺寸走 `.speaker-glyph`（`--icon-md`）与 `.audio svg`(22px)/`.audio--lg svg`(56px) 令牌，不写裸色值/裸 px。识别关两个发音入口与 `LearnShell` 的 `right-icon='i-ph-speaker-high'` 均改用该组件。
- **影响**：`src/ui/components/SpeakerGlyph.vue`（新增）、`src/ui/pages/QuizPage.vue`、`src/ui/components/LearnShell.vue`、`src/ui/components.css`。
- **验证**（2026-12-24 实测）：`npm run check` 137 文件/807 项全过；有头 Chromium 实测 1024 小喇叭 svg 22px、大喇叭 svg 56px 居中。

#### D-266　首启入门词库的说明与一次性轻提示（2026-12-24，用户反馈）

- **状态**：已实施（2026-12-24，版本 0.1.59）。
- **背景**：用户质疑「新系统默认什么都没有，为什么一进来就有 82 词」。核实为 D-204 首启自动装入门包 `ket-core-parts`，并非 bug；但卡片未解释来源，用户困惑。
- **决策**（用户选 A）：保留 D-204 自动准备；① 背单词卡在当前用的是入门包（`packId === STARTER_PACK_ID`）时，常驻一行 `mod-main__hint`「入门词库 · 可在词库商店换成你自己的」；② 首页首次进入加一条可关闭 `.banner banner--ok` 轻提示，讲清来源并直达「词库商店」；关闭状态记 `localStorage['ket2:home-starter-hint-seen']`（纯 UI 偏好，不写 IDB / 学习数据）。
- **影响**：`src/ui/pages/HomePage.vue`、`src/ui/components.css`。
- **关联**：D-204。
- **验证**（2026-12-24 实测）：`npm run check` 137 文件/807 项全过；有头 Chromium 实测首页提示条与卡内说明显示正常、可关闭。

#### D-267　全站交互微动效体系 + 奖励页「一次性轻庆祝」（2026-12-24，用户反馈：动效要好玩、立体）

- **状态**：已实施（2026-12-24，版本 0.1.59，**未部署**；部署需用户明确授权）。
- **背景**：用户要求「按第一性原理构建好看的动效」，并指正此前 Toast 扁平、不像项目 Liquid Glass。全站交互审计结论：基线健康（`check-pages` 33 页 × 5 档无溢出/console error；静态扫描 0 空链接/假按钮/占位点击），真正缺口在动效与反馈质感。
- **决策**：
  1. **奖励页契约修订**（取代 spec14 §1 原则 6 / §2.7 / §3.13 / §4.2 / §9「奖励页必须静止」）：改为**一次性轻庆祝**——进入播放一次（星星逐个弹入 + 彩带粒子 + 星星数字滚动 + 宠物轻跳），**不循环、不自动跳转、关闭后不重看**，`prefers-reduced-motion` 归零。
  2. **页面过渡**：Vue `<Transition name="page" mode="out-in">` 包裹 `RouterView`（淡出/淡入 + 轻微位移，`--dur-base/--dur-fast`）。**放弃 View Transitions 守卫包裹方案**——实测 `startViewTransition` + 路由守卫放行在 hash 路由 + 异步组件 + 快速导航下超时 abort（33 页中 32 页 pageerror `Transition was aborted because of timeout in DOM update`）；CSS Transition 观感一致、零竞态、跨设备可靠。
  3. **统一轻量 Toast**：`src/ui/composables/appToast.ts` + `src/ui/components/AppToast.vue`（底部居中、四态、可点关、自动收起），视觉**完全套用 `.sheet__panel` 同一套 Liquid Glass 配方**（`--glass-gloss/--glass-fill-nav/--glass-border/--glass-border-strong/--glass-highlight/--glass-shade/--glass-blur` + `@supports` / `prefers-reduced-transparency` 降级）；接入 `LookupPage`/`ReadingReaderPage` 收藏提示。设置页保存类持久反馈仍用 `.banner`（D-217），职责不重叠。
  4. **好玩彩蛋 / 微交互**（纯增强、不改业务逻辑）：全站按钮 Ripple 涟漪（`useMotion.ts` 全局委托）、首页入口卡 3D 倾斜（仅桌面精细指针）、首页宠物点击彩蛋（轻跳 + 爱心/星星，`element.animate`）、学习答对弹入 / 答错轻摆（`.opt.is-correct/.is-wrong` 动画）、奖励彩带 + 数字滚动。二次挑选新增：进度流光 / 骨架微光（`.progress__fill` / `.skeleton`）、弹性开关（`.switch` 弹性过渡）、统计页掌握率圆环 + 数字滚动（`.mastery-ring` + `StatsPage` watch）、结果页打勾描边（`.result-check`，进入播放一次）。
- **原则**：只用 tokens.css 的 `--dur-*/--ease-*/--ease-spring/--glass-*` 令牌，不新增依赖、不引动画库；触屏与 `prefers-reduced-motion`、`prefers-reduced-transparency` 均降级；不改业务规则 / 数据结构 / 学习算法 / 离线 PWA。本轮新增代码内联注释中的 `D-xxx` 占位即本决策 D-267。
- **影响**：`src/ui/components.css`、`src/ui/App.vue`、`src/ui/composables/{appToast,useMotion}.ts`、`src/ui/components/AppToast.vue`、`src/ui/pages/{RewardPage,HomePage,LookupPage,ReadingReaderPage}.vue`、`src/shell/router.ts`（回退 View Transitions 钩子）、`docs/spec/14`。
- **关联**：D-217（banner 反馈）、D-227（Liquid Glass）、D-221（答对直接进下一关）。
- **验证**（2026-12-24 实测）：`npm run check` 137 文件 / 807 项全过；`check-pages` 33 页 × 412/1024 = 66 组合 0 失败；有头 Chromium 实测切页无 `next()` 弃用警告、宠物彩蛋 / glass Toast 生效；可视化样张 `design/preview/2026-12-24-motion/index.html`。

#### D-268　口语内容包契约放宽 + 读课文/口语多内容包（2026-12-24，用户需求：两个模块词库包太少，吸收开源方案）

- **状态**：已定稿·实施中（2026-12-24，本轮分阶段实施；验证证据在实施步骤回填）。
- **背景**：用户反馈「口语和读课文这两个模块，词库包太少」，要求先做开源方案调研、做好底座引擎与词库包适配、并调研可直接用的语料。实读代码确认：商店（`listStorePacks`）已能列多模块包，真正缺口在——① 口语契约把 KET 命名写死（`SCENE_ID=/^sp-p[12]-\d{2}$/`、`SPEAKING_ITEM_ID=/^p[12]-\d{2}$/` 等），接不了 ELLLO 等外部双人对话；② 可用包来源是 `READING_PACK_SOURCES`/`SPEAKING_PACK_SOURCES` 硬编码常量（各 1 条）；③ 模块首页只取第一个已装包；④ 构建脚本只产单包。调研与探针见 `delivery/research/2026-12-24-*`。
- **决策**（两个模块从「单包」升级为「多包 + 可切换」，并放宽口语契约以容纳外部来源）：
  1. **口语契约放宽**（`src/core/pack.ts`）：`SCENE_ID` → `/^sp-[a-z0-9][a-z0-9-]{1,40}$/`；`SPEAKING_ITEM_ID` → `/^[a-z0-9][a-z0-9-]{1,40}$/`；`SPEAKING_AUDIO` → `/^s\/[A-Za-z0-9_.-]+\.mp3$/`；`SPEAKING_IMG` → `/^img\/[A-Za-z0-9_/-]+\.(?:jpg|jpeg|png|webp)$/`。`mode` 仍限 `part1|part2`，`roles` 仍两条；`sample/tip` 允许空串、`tipErr` 允许 null、`audio/sampleAudio` 允许空串（现状已允许空 sample/tip，明确写入口径）。**旧包 `ket-speaking-2026` 全部字段落在放宽后规则内，零迁移**（补兼容单测）。设计细节见 `delivery/research/2026-12-24-契约变更设计草案.md`。
  2. **多包来源目录化**：`reading-source.ts`/`speaking-source.ts` 改为读取构建生成的 `public/content/reading-catalog.json` / `speaking-catalog.json`（保留常量作离线回退）；商店 `store-source`/`PacksPage` 与模块首页统一走同一来源。
  3. **模块首页多包 + 切换器**：`ReadingHomePage.vue`/`SpeakingHomePage.vue` 由「`find` 第一个已装包」改为「已装包列表 + 顶部切换器」；当前包持久化到 `settings`（新增 `currentReadingPackId`/`currentSpeakingPackId`，不覆盖词库指针 `currentPackId`）；阅读进度键 `packId:passageId`、口语成绩按 `sceneId` 保持不变，拆包时子包复用原 passageId/sceneId 以继承进度。
  4. **内容管线多包**：`build-reading-pack.mjs` 支持按 level/topic 切多个子包（首期用现有 348 篇出一个样板子包，保留原全集包）；`build-speaking-pack.mjs` 新增 ELLLO 源分支（双人对话 → `prompt=对方台词 / sample=孩子台词`，逐轮音频置空、纯文本流程）。
  5. **内容使用边界**：按 D-107 家庭自用、不对外分发；开源语料许可（StoryWeaver CC-BY 4.0、Simple English Wikipedia CC BY-SA 4.0 等已核实）与「未核实」项在调研报告中如实标注，未来对外分发再复核。
- **影响**：`src/core/pack.ts`、`src/services/content/{reading-source,speaking-source,store-source}.ts`、`src/ui/pages/{ReadingHomePage,SpeakingHomePage,PacksPage}.vue`、`src/services/settings.ts`、`content/scripts/{build-reading-pack,build-speaking-pack}.mjs`、`public/content/{reading,speaking}-catalog.json`（新增生成）、`docs/spec/03`/`04`/`06`、`TASKS.md`、`DECISIONS.md`。
- **关联**：D-107（内容边界）、D-175（包记录共用）、D-196（口语音频命名）、D-198（卸载保留成绩）、D-215（商店统一列表）、D-257（音频 R2）。
- **验证**（2026-12-24 实测）：`npm run check` **138 文件 / 813 项全过**；口语契约放宽旧包 `ket-speaking-2026` 兼容单测（`pack-speaking.test.ts` 6 项）、阅读/口语目录源+多包+store 单测（20 项）通过；Playwright 实测 5210——口语 ELLLO+KET 装 2/2 共存切换、阅读 A2(127 篇/109 音频)+B1(221 篇/203 音频) 装 2/2 共存切换且逐句音频保留、商店各模块包卡片显示一句话简介；`build-module-catalogs` 已接入 `npm run build`。正式 `npm run build`/部署受 D-259 check-release 版本门禁，待升版本 + 用户授权。

#### D-269　阅读/口语评测增强：读后小测 + 首页生词徽标 + 口语回答对照（2026-12-24，复用 D-248/D-249 既有能力）

- **状态**：已定稿·实施完成（2026-12-24；未部署，待授权）。
- **先调研现状**：①词状态着色（D-248 `reading-word-status` 三档）、②词汇难度（D-249 `reading-difficulty`，阅读器已展示估计难度/覆盖率/生词密度/高频未掌握）、④口语问题词/正确表达/改进建议（`SpeakingResultPage` 的 `weakWords`/`sample`/`tip`）**项目已实现**；本次只补真缺，不重造：
  1. **读后小测**（新增）：`ReadingReaderPage` 完成页用本篇确认重点词 `keyWordRows`（`entry.zh`）生成 2–3 道「选词义」选择题，纯前端判分；释义去重池 <4 时不出题（优雅降级）。
  2. **首页生词徽标**（增强）：`ReadingHomePage` 继续卡复用 `analyzePassageDifficulty` 算当前一篇 `newWordRatio`，显示「生词约 X%」；仅 1 篇、只读、失败静默。
  3. **口语结果对照**（增强）：`SpeakingResultPage` 逐轮显示「参考表达 / 你的回答」；`round.text` 仅文字回答有，语音显示「语音作答（未转写）」（与 §5 不保留转写一致）。
- **插入方式**：全部复用现有页面/服务，无新路由、无新 store、无新依赖、无契约变更；阅读器用 `keyWordRows`/`PoolEntry.zh`，首页用 `services/reading/difficulty`，口语用既有 `SpeakingRound.text`。
- **影响分析**：无持久化/FSRS/结算变更，不写 learning 数据；首页多一次单篇 difficulty 计算（只读、catch 静默）；展示只读，不影响成绩与录音生命周期；旧包/旧数据零迁移；`npm run check` 全绿。
- **测试方案**：① 门禁 `npm run check`（typecheck + 138 文件/813 项 + static）；② 用户流程 E2E 见 `TASKS.md` T-214：装 A2/B1 阅读包→切换→读一篇→完成→看到读后小测并作答；首页继续卡显示「生词约 X%」；口语装 ELLLO/KET→练一轮→结果页「参考表达 / 你的回答」。
- **关联**：D-248（三态词状态）、D-249（词汇难度）、D-268（多内容包/简介）、D-107（内容边界）。

#### D-270　竞品 P0 落地：报告趋势/只练标记题/Cloze 提示/首页切换入口（2026-12-24）

- **状态**：已定稿·实施完成（2026-12-24；随 0.1.62 发布）。
- **先调研现状**：A2 模考按 Part 明细（`QuizResult.byPart` + 报告页各题型得分/薄弱题型）**已存在**；A3 真题页已有「标记」；故只补缺：
  1. **报告趋势**：`ExamReportPage` 读同题库上一次成绩，逐 Part 显示「较上次 ↑/↓/持平」。
  2. **只练标记题**：`QuizResult` 增 `flagged` 快照（`gradeSession` 统计）；报告页新增「只练标记题（N）」→ `startQuizSession(qids)`。
  3. **Cloze 例句挖空**：融入拼写关（同为填目标词，复用评分/流程、不新增第 5 关/路由/配置）；`SpellPage` 从 `entry.examples` 取含目标词例句挖空展示，无例句不显示。
  4. **首页切换入口**：`ReadingHomePage`/`SpeakingHomePage` 切换区条件 `>1` → `>=1` 并加「＋ 更多内容包」跳商店，修单包无切换入口缺陷。
- **影响**：无新 store/依赖/契约；旧 `QuizResult` 无 `flagged` 时页面容错；纯展示或复用既有会话接口。`npm run check` 全绿。
- **未做/客观受限**：真题听力精听/跟读（`core/quiz` 明确本轮不做听力、题包无 audio）；词根词缀（词池无词根数据，以「我的助记」替代待办）。
- **关联**：D-248/D-249/D-268/D-269、D-107。

#### D-271　「例句填空（Cloze）」独立成第五关（2026-12-24）　【已被 D-274 取代】

- **状态**：~~已定稿·实施完成~~ → 已被 D-274 取代：改回四关，Cloze 改为识别关的「语境选词」变体（看例句挖空选 A/B/C），不再单独手写关。
- **背景**：D-270 的 Cloze 只是塞在拼写关里的一行提示，用户反馈「意义不大，想独立成一关」。
- **决策**：`LEARNING_GATES` 新增 `cloze`（顺序：识别 → 词卡 → 朗读 → 拼写 → 例句填空）；新增 `core/cloze.ts`（`buildClozePrompt` 取含目标词例句挖空、`isClozeCorrect` 同拼写口径判分）；新页面 `ClozePage.vue`（复用会话队列/推进/LearnShell：看例句填词、答对自动下一个、连错 4 次揭示、无对应例句自动跳过）；`GATE_ROUTES`、`useGateQuery` skip、路由 `/learn/:packId/cloze`、背词首页与关卡设置页开关、`GATE_PRESETS`/默认 `stepOrder` 同步；不写 FSRS、不新增 store/依赖。
- **兼容**：旧 `settings.stepOrder` 缺 cloze 时由 `normalizeStepOrder` 自动补到末尾；`recognition-only`/`recognition-spelling` 预设保持 cloze 关闭。
- **影响**：gates/settings/session/页面测试断言同步；`docs/spec/01` 关卡表更新。
- **验证**：`npm run typecheck`；`src/core/cloze.test.ts`、`gates.test.ts`、`settings.test.ts`、会话/wiring 测试全过。

#### D-272　我的助记 + Leech 顽固词（2026-12-24）

- **状态**：已定稿·实施完成。
- **我的助记**：`services/learning/mnemonic.ts` 存 `meta.wordMnemonics`（eid → 一句话），词卡页新增「我的助记」区块（写/改/保存），拼写关与 Cloze 关显示为提示；只落本机，不进备份/云同步白名单（如实口径同 readingWordStatus）。
- **Leech 顽固词**：`services/learning/library.ts` 新增 `listLeechWords`（`LEECH_THRESHOLD=4`：reviews 里 `rating='again'` 次数或 cards.lapses 达阈值）；错题本页新增「顽固词」区块 + 「练这些顽固词」（复用 drill）。
- **影响**：只读/本机 meta，不改 FSRS、不新增 store/依赖。

#### D-273　音频补齐：真题题目朗读 + 阅读缺篇 + 口语缺口（2026-12-24）

- **状态**：已定稿·实施完成。
- **真题**：契约放行 `audio`（仅 `q/<id>.mp3`，旧 `aud_*` 仍拒绝）；复用已有 `content/source/audio/q`（214 题）+ 新增 `gen-question-audio.py`（edge-tts，en-GB-SoniaNeural）为其余 3 个题库生成 1914 条；四个题库重建 2026.12.24.1（ket-reading 214 + a2key 22 + cloze 901 + a2-mocktest 991），R2 `q/` 共 2135 个（0 失败）；做题页新增「听题目」按钮（`AUDIO_BASE + audio`）。`upload-audio-r2.mjs` 增加 `--only=` 过滤。
- **阅读**：36 篇 `audio.status=none` 实为「句数 ≠ 音频数」；按当前句子 TTS 重生成 194 句、旧文件改名 `.bak` 保留、重建 A2/B1 2026.12.24.2（733 / 1006 句音频全齐）。
- **口语**：KET Part 2 追问示范音 12 个（`<id>-f<n>-a.mp3`）、ELLLO 14 轮（prompt + sample 28 条）经 `gen-speaking-audio.py` 生成；构建脚本 `AUDIO_PATH` 放宽、ELLLO 分支接入音频；两包重建 2026.12.24.2（KET 120 轮 audio+sampleAudio、ELLLO 14 轮 audio+sampleAudio）；`speaking-source.ts` 常量版本更新。
- **测试**：`core/quiz.test.ts` audio 断言改「接受 q/<id>.mp3、拒绝 aud_*」；`build/check-quiz-pack` 0 warnings；R2 URL 抽查 200。

#### D-274　修正：例句选词并入识别关变体 + 真题自动读题/开关 + 题目乱序 + 前端 E2E（2026-12-24）

- **状态**：已定稿·实施完成（取代 D-271 的「第五关手写 cloze」做法）。
- **背景**：用户反馈 D-271 把 Cloze 做成第五关手写关与拼写关重复（且页面空白多/字小/乱）；原型里 Cloze 是「例句挖空 + A/B/C 选项」，应与中文识别同级、作为识别关的可选变体。同时：真题要进题自动读题 + 有开关；真题/各题型包应乱序（查正规做法：Anki 提供随机 New Card Gather/Sort Order + fuzz，避免背题序；Quizlet/粉笔等页面 403 未核实）；并要求用 Playwright 做真实前端 E2E。
- **决策**：
  1. **撤销第五关**：`LEARNING_GATES`/`GATE_PRESETS`/默认 `stepOrder`/路由/开关/设置恢复四关；删除 `ClozePage.vue`；拼写关内嵌的「例句填空」提示也撤掉（避免与识别变体重复）。
  2. **识别关新增 `cloze` 变体**（`core/recognition.ts` + `QuizPage.vue`）：`RECOGNITION_VARIANTS` 增 `cloze`；new 会话按稳定哈希约 1/8 选到它，或点「切换题型」手动选；题干＝`buildClozePrompt` 例句挖空 + 中文、选项＝正确英文词 + 3 个干扰词（选项池同 zh2en）；无含目标词例句时 `applyClozeFallback` 回退 `en2zh`；`wordAudioPolicy('cloze')` 作答前 hidden（同 zh2en）。
  3. **真题自动读题 + 开关**：`LearningSettings` 新增 `quizAutoRead`（默认 true）；`ExamSessionPage` 进入/切换题目时自动播放题目音频（静默失败不弹提示）；题目卡新增「自动读题：开/关」开关按钮（`role=switch`），并写回设置；保留「听题目」手动播放按钮。
  4. **题目乱序**：`core/quiz.ts` 新增 `shuffleQids`；`startQuizSession` 在未显式传 qids 时（练习/按 Part）打乱题目顺序（会话 qids 落盘，续练顺序不变）；模拟考沿用 `sampleMockQids` 随机抽题；drill/错题显式 qids 保持原顺序。
  5. **前端 E2E**：~~新增 `scripts/e2e-user-flow.mjs`~~ → 已由 D-276 修正：**不另造 E2E runner**，前端验证统一走项目既有 Playwright 门禁（`scripts/check-pages.mjs` / `check-ui.mjs` / `check-layout3.mjs` + `scripts/lib/page-audit.mjs` 的 `loadChromium()/findChrome()`，支持 `--base` / `--headed` / `--page`），避免与既有门禁重复。
- **影响**：`core/recognition.ts`、`core/quiz.ts`、`ui/pages/QuizPage.vue`、`ExamSessionPage.vue`、`services/settings.ts`、`services/quiz/session.ts`；删除 `ClozePage.vue`；测试同步（gates/settings 回四关；quiz session 断言与顺序无关；recognition 增 cloze）。
- **关联**：D-271（被取代）、D-273（真题音频）、D-270。

#### D-275　语境选词按「例句可用性」参与分配 + 题目音频按 id 兜底（2026-12-24）

- **状态**：已定稿·实施完成（补充 D-274 的 2、3 两条）。
- **背景**：用户反馈 0.1.65 上线后「识别关没发现例句选词」「真题没有自动读题」。实测定位到两个真实缺陷：
  1. cloze 按 `h % 8` 分配（1/8），但**该词还必须有含目标词的例句**才不回退；量化词池 `2026.12.22.6`（24,079 条）：带 `examples` 的 10,337 条（42.9%），例句真正含目标词的 9,813 条（**40.8%**）。两者相乘实际出现率仅 ~5%，学十几个词碰不到一次。
  2. 题目音频此前完全依赖题库包写 `audio` 字段，而设备上是旧版 `2026.12.14.1`（`audio` 全为空串）；`v-if="current.audio"` 使「听题目」与「自动读题开关」**整块不渲染**（生产实测：进入做题页无任何 `/q/` 音频请求）。
- **决策**：
  1. **可用性参与分配，不再先选中再静默回退**：`VariantInput` 新增 `clozeAvailable`，由 `QuizPage` 以 `Boolean(clozePrompt)` 传入。new 会话在例句可用时按 `h % 3` 分配 cloze（约 1/3，整体出现率 ~13.6%，较此前提升约 2.7 倍）；例句不可用时**绝不**分配 cloze。review 会话在非听力位（听力仍占一半）按 `(index + reps) % 3` 也给 cloze，使复习也能遇到语境选词。`applyClozeFallback` 保留为兜底（手动切到 cloze 但该词无例句时回退 `en2zh`）。
  2. **题目音频按发布约定兜底推导**：`ExamSessionPage` 新增 `questionAudioPath(q)`——题库写了 `audio` 就用，没写则按 `q/<题目id>.mp3` 推导（R2 `q/` 前缀已覆盖全部题库 2,135 个文件）；模板与自动播放判断统一改用 `currentAudioPath`。**理由**：音频文件名本就是按题目 id 生成的确定性约定，缺文件时 `onerror` 自然降级，因此兜底不降低可靠性，却能让旧版本题库与更新前已开的旧会话立刻具备自动读题能力（会话锁版本是 AC-Q05 契约，不能改）。
- **影响**：`core/recognition.ts`、`ui/pages/QuizPage.vue`、`ui/pages/ExamSessionPage.vue`；`recognition.test.ts` 新增/改写 3 项断言（不可用时 0 分配、可用时约 1/3、review 非听力位可出现）。
- **关联**：D-274（被补充）、D-273（真题音频）、D-276（旧题库不自升的根因）。

#### D-276　自动更新范围补全：四类内容包统一静默升级（2026-12-24）

- **状态**：已定稿·实施完成（补全 D-132 / D-164）。
- **背景**：用户质疑「原设计不是自动更新系统和所有词库包等内容吗？怎么不会自动更新了」。核查确认这是**底座漏配**而非设计如此：D-164 的原文即「全量**词库**静默更新」，实现只有 `WordsPage.autoUpdateInstalledPacks()` 一处，调用 `listAvailablePacks(db)`——而该函数按 D-253「仍只返回词包」。`quiz/reading/speaking` 三个 source 都算出了 `needsUpdate` 状态，但全项目没有任何地方自动应用它，只有词库商店里的手动「更新」按钮；触发点也只有「打开背单词页」。后果：模块内容发新版后设备长期停在旧版（真题题库停在 `2026.12.14.1` 因而没有题目音频，即 D-275 背景 2）。
- **决策**：
  1. 新增 `services/content/auto-update.ts`：`autoUpdateInstalledPacks(db, { scopes, onProgress })` 基于 `listStorePacks`（唯一已合并四类的来源）筛选 `needsUpdate`，按 `module` 分派到 `downloadPack`（词包，沿用 reusePool 增量）/ `installQuizPackFromUrl` / `installReadingPackFromUrl` / `installSpeakingPackFromUrl`。
  2. **口径**：只升级**已安装**且有新版的包，绝不自动安装用户没装过的包（省流量、尊重选择）；单包失败静默跳过、不阻断其它包与当前操作；模块级 in-flight 锁保证同一时刻只跑一轮（App 启动与背词页同时触发不会重复下载）。
  3. **触发点**：`App.vue` `onMounted` 完成 boot 后 fire-and-forget 跑一轮（覆盖四类，不再依赖用户进某个模块）；`WordsPage` 改为复用同一服务（`scopes: ['word']` + 原有「正在更新词库…」提示），删除页面内的重复实现与失效的 `downloadPack` 导入。
  4. **不打断学习**：升级只落库；当前处于学习路由（`LEARNING_ROUTES`）时不重载 app 状态，下次进入页面自然读到新版。
- **影响**：新增 `services/content/auto-update.ts` + `auto-update.test.ts`（6 项）；`ui/App.vue`、`ui/pages/WordsPage.vue`。既有「商店手动更新」入口保留（作为即时手动触发）。
- **关联**：D-132、D-164（被补全）、D-253（`listAvailablePacks` 只返回词包）、D-275。

#### D-277　词汇配图落地：采纳 word-atlas 插画作为开放图源（2026-12-25，用户需求：补充图片非常重要）

- **状态**：已定稿（文档/规格）；实施见 `TASKS.md` T-219。**修订** D-242 第 4 条与 `docs/spec/16` §4.4/§7 第 4 条中「TTS/开放图源后续」「只做策略不实现」的媒体口径。
- **背景**：用户 2026-12-25 明确「english-dictionary-web 的词典数据不要了，反正现在都有了」；「word-atlas 要，补充图片非常重要」。只读实测（`$TMPDIR/analyze.py`）：word-atlas **7,298** 词条、**7,298** 张 512px WebP 插画（平均 26.5KB，合计 184.7MB）+ 7,298 缩略图；与本项目 KET-1500 匹配 **1458/1710（85.26%）**、PET-B1 **2621/2851（91.93%）**，匹配词均带插画与英/美音；现有图片仅 3,211 张（词池覆盖 13.3%，KET 1,422、PET 2,048）。
- **决策**：
  1. **数据源**：词汇配图以 word-atlas `public/atlas/img/<id>.webp`（512px）为开放图源，按 `w` 规范化匹配（**不用** slug/id 直比）；仅对「匹配成功且当前无图」的词补图，优先 KET/PET；不覆盖、不替换现有 `public/content/images/w` 图。
  2. **放弃 english-dictionary-web**：不导入其词典数据（词表专名/屈折/冷僻词噪声大，数据为 CC BY-SA 4.0，且与现有释义重复）；不新增该依赖。
  3. **许可与署名**：图片为 **CC BY 4.0**；发布包与文档必须署名 `Word Atlas contributors — CC BY 4.0` + 授权链接 + 说明「已修改（改名/转存/裁剪）」；AI 生成内容在词条/资源清单标 `aiGenerated:true`。
  4. **映射**：不改 `media-index.json` 结构，仍以 `slug` 为 key；对缺图词补 `image` 字段，值为新图资源 URL（见第 5 条），**不改**已有 `image` 值；词形以单词匹配为准，匹配不到留空不编造。
  5. **分发（受 D-244 Pages 20,000 文件上限）**：图片**不进 dist 预缓存**；复用现有 R2 分发链路（音频自定义域 `https://ket2-audio.supersu.ccwu.cc`）新增图片前缀（如 `img/<slug>.webp`），`media-index.image` 指向该 URL；前端沿用 `content-media-v1` CacheFirst 运行时缓存，并按词库包 `prefetchPackMedia` 预热匹配词图片；**永不整池推入 Pages**。
  6. **规模/体积**：优先 KET+PET 去重后匹配词（约数千张）；按包/按需引入，不一次性把 7,298 张全部放进仓库或部署；单包预取受缓存上限约束，超限降级为按需加载。
- **不改**：池 JSON 结构、eid/sid、FSRS/学习流程、现有 `images/w` 资源、media-index 既有字段语义（只补 `image`）。
- **关联**：D-242、D-244、D-107、D-259；`docs/spec/16` §9；`TASKS.md` T-219。发布/部署需用户授权（D-259 门禁）。

#### D-278　听音辨图练习：背词识别关新变体 + 专项入口（2026-12-25，用户需求）

- **状态**：已定稿（文档/规格）；实施见 `TASKS.md` T-220。
- **背景**：用户要求在背单词模块增加「听声音，选图片」练习；调研 magic-english-buddy（CC BY-NC-SA 4.0，**无真实词图**、用 emoji、静态课程题库）不可直接复用图片，仅可借鉴其交互（播放题目音→图片选项→判定→下一题）；word-atlas 图片 + 现有词音足以动态生成。
- **决策**：
  1. **形态**：识别关新增可选变体 `imageChoice`（听单词音、选对应图片），与 `en2zh/zh2en/listening/cloze` 同级；另在背词首页提供「听音辨图」专项入口（按当前词库包抽词组成练习）。
  2. **动态生成（不建固定题库）**：候选 = 当前词库包 `pack.json` 的 eid → 池 entry → slug → `media-index` **同时有 `image` 与 `wordAudio`** 的词；播放 `wordAudio`；正确图 = 该词 `image`；干扰项 = 同包随机 3 个「有不同 `image`」的词图；不足 4 项用可用项、不重复。
  3. **判定与 FSRS**：首答对 `Good`、错 `Again`，每词每局只写一条 review（沿用识别关唯一评分点 D-016）；重选不重复评分；专项入口同口径。
  4. **降级**：无图或无音的词**绝不分配** `imageChoice`（避免静默回退）；手动切到该变体但词不满足时回退 `en2zh` 并提示；图加载失败显示占位与词形，不假造。
  5. **数据**：不新增 store；只读 media-index + 池 + 词音频；图片走 D-277 分发/缓存。
- **不改**：四关结构、会话队列、FSRS 参数、错词本规则（识别错不入错词本，沿用）。
- **关联**：D-016、D-274、D-277；`docs/spec/01` §3.2/§3.6；`TASKS.md` T-220。

#### D-279　听力训练子模式：基于课文与逐句音频的精听/盲听/断点续学（2026-12-25，用户需求）

- **状态**：已定稿（文档/规格）；实施见 `TASKS.md` T-221。
- **背景**：用户希望增加简单「听力训练」，利用现有 348 篇双语课文与 `audio/passage` 逐句音频；调研 Echo-Loop（**PolyForm Noncommercial 1.0.0**、Flutter）不适合移植，仅借鉴其精听/盲听/复述流程、断点续学状态机（`LearningProgress`）、跟读词级 LCS 比对（`SpeechTranscriptMatcher`）。
- **决策**：
  1. **归属与边界**：作为**阅读模块下的「听力训练」子模式/子页**，不新增顶层模块或目录；复用 `services/reading`、`readingPassages`/`readingProgress` 与 `audio/passage` 逐句音频。
  2. **模式**：① 精听——逐句播放/循环/上一句/下一句、当前句高亮、每句可标「难句」；② 盲听——整篇连续播放、默认隐藏正文，可随时显示文本；③ 断点续学——记住当前句 index，下次续播（超过 7 天不恢复）。
  3. **难句收藏**：本地保存「passageId + 句 index + 文本」，可集中重听；不新增顶层 store（复用 reading 相关 store 或本地设置）。
  4. **评分/计分**：不做发音评分（无离线 ASR）与 AI 解析/意群/翻译；跟读仅示范 + 录音回放（可选，未来接 ISE），不评 FSRS；听力训练本身不写 FSRS。
  5. **完成与奖励**：完成一次可结算星星/能量（沿用 `docs/spec/09` 口径），不按时长估算、不重复结算。
  6. **不做**：不移植 Echo-Loop 架构/视频字幕编辑/AI 翻译/云同步；不引入在线 ASR。
- **不改**：四模块导航、阅读既有完成规则、FSRS、现有 store 目录结构。
- **关联**：D-248/D-249/D-269；`docs/spec/04` §13；`TASKS.md` T-221。

#### D-280　词汇配图改为 word-atlas 优先覆盖（2026-12-25，用户拍板：有就替代，没有保留现有）

- **状态**：已定稿（文档/规格）；实施见 `TASKS.md` T-219。**修订** D-277 第 1、4 条（由「仅补无图、不替换现有」改为「word-atlas 优先覆盖、无则保留现有」）。
- **背景**：用户 2026-12-25 对比现有图与 word-atlas 图后拍板：「匹配词统一换 word-atlas，word-atlas 优先，有就替代原来的，word-atlas 没有就保留我们现有的，等于做个覆盖」。对比实测（`$TMPDIR/cmp_samples.py` / `cmp2.py` + 看图）：word-atlas 为 512px 全彩场景插画、风格统一（apple / cat / teacher / garden 同词对照明显更好）；现有 3,211 张 = SVG 999 + 298×298 1010 + 299×299 176 + 500×500 239 + 72×72 787（低清 emoji 风）。
- **实测覆盖数字**（按 `w` 规范化匹配，`cmp2.py`）：
  - 现有有图 3,211：可匹配 word-atlas **2,391（74.5%）** → 以 word-atlas 图替换主图；不可匹配 **820** → 保留现有图（其中 SVG 319、298×298 196、299×299 31、72×72 255、500×500 19）。
  - 2,391 中可替换的低清 72×72 有 **532** 张；其余：SVG 680、298×298 814、299×299 145、500×500 220。
  - 无图词 20,868：word-atlas 可匹配 **4,661** → 补图；其余留空不编造。
  - 覆盖总量：**2,391 替换 + 4,661 补图 = 7,052 个词条（对应 7,045 个规范化词形）**。
- **决策**：
  1. **覆盖规则**：对每个池内词（slug）：`w` 规范化匹配 word-atlas → 有匹配则 `media-index.image` 指向 word-atlas 图（按 D-277 第 5 条走 R2/CacheFirst，不进 dist 预缓存）；无匹配则保留现有 `image`（现有 `/content/images/w/...` 路径不变）；无图且无匹配留空。
  2. **不删除**现有 `public/content/images/w` 原文件；只切换 `media-index.image` 指针，保留回退能力（`media-index` 版本化、旧版本可回退）。
  3. **许可/署名**沿用 D-277 第 3 条：`Word Atlas contributors — CC BY 4.0` + 授权链接 + 已修改说明；`aiGenerated:true` 标注；现有图许可不变。
  4. **不改**池字段、eid/sid、FSRS 与既有 UI；不整池 7,298 张全入库，只取覆盖池内匹配词（7,052 个词条），按包/按需分发与预热。
- **代价如实**：word-atlas 图平均 26.5KB（现有多 5–6.6KB），离线预热体积/流量上升；图片 AI 生成、未逐条审校；个别图义不符需抽样复核（发现后回退现有图/留空）。
- **关联**：D-277（第 1、4 条被修订）、D-242、D-244；`docs/spec/16` §9、`PRODUCT` §3.9、`TASKS.md` T-219。

#### D-281　读课文 A 方案（正文优先/辅助可收起/查词浮层）+ 真题答题参考图布局 + 正文加大 + 口语场景主按钮吸底（2026-12-25，用户拍板）

- **状态**：已实施（2026-12-25，版本 0.1.67）。
- **背景**：用户诊断读课文平板横屏三栏（正文 401/句子 189/查词 240）「辅助栏抢正文空间」，选 **A 方案**；给出真题答题参考图（横屏题目区约 48% / 选项区约 52%、选项单列）；要求「正文文字要更大、更明显、更突出」。
- **决策**：
  1. **读课文 A 方案**：横屏 `.content--reader` 改单栏、正文 `max-width: 46rem` 居中；句子/重点词/难度收进 `<details class="reader-aside">`「本课信息」，横屏默认收起（竖屏保持两栏展开）；查词三入口统一走 Sheet 浮层（`lookupOpen=true`），移除横屏常驻查词栏 `col-b--detail`。
  2. **真题答题布局**：横屏 `.learn-col:has(> .qcard)` 比例 1.05/0.95 → 0.96/1.04（题目 48% / 选项 52%）；真题选项 `.learn-col:has(> .qcard) > .opts` 单列舒展（识别关 `.card--stem` 的 2×2 不变）。
  3. **正文加大**：课文正文 `.passage__para` 与真题题干 `.qcard__text` 字号由 `--fs-body`(16) 提到 `--fs-h2`(20)（比值 1.25 合规，不新增令牌，行高沿用原令牌）。
  4. **口语场景主按钮吸底**：speaking-scene「开始对话」按钮移出「轮次预览」卡片到 col-a 末尾并 `sticky` 吸底（`.scene-cta`），不再被底部 tabbar 遮挡。
  5. **核实非 bug**：exam-pack「正在读取题库…」是线上首启下载词池未完成 / dev Vite 首次编译 hang 的测试假象；等首启完成后正常显示「题库不在本机」错误态。
- **影响**：`src/ui/pages/ReadingReaderPage.vue`、`src/ui/pages/SpeakingScenePage.vue`、`src/ui/patterns.css`、`src/ui/components.css`。
- **验证**（2026-12-25 有头 Chromium 实测）：阅读器横屏正文 736px（原 401）、查词栏 display:none、本课信息折叠 h53、overflowX=0；真题横屏 qcard 415 / opts 449（48/52）单列、竖屏单列；口语场景主按钮 870–922 在 tabbar(950) 之上。

#### D-282　听音辨图：专项入口纯练习不评 FSRS、不自动混入常规会话（2026-12-25，用户拍板）

- **状态**：已定稿（文档/规格）；实施见 `TASKS.md` T-220。**修订** D-278 第 1、3 条。
- **背景**：实现前评估确认：`useLearningSession.answer` 对 `drill` 走 `recordDrillAnswer`（零 review、不改 FSRS），只有 `new/review` 才写 `card+review`；用户拍板专项入口用纯练习，且听音辨图不自动混入 new/review。
- **决策**：
  1. **不自动混入**：`systemRecognitionVariant` **永不**返回 `imageChoice`；new/review 的系统变体分配保持 en2zh/zh2en/listening/cloze 不变。听音辨图只经①背词首页「听音辨图」专项入口、②当前词手动切换（`cycleVariant`）出现。
  2. **专项入口 = 纯练习**：以现有 `drill` 会话（`kind='drill'` + 指定 eids）运行，`recordDrillAnswer` **零 review、不改 FSRS**、不计新词额度、不结算（沿用 drill 口径）。
  3. **手动切换仍随会话评分**：在 new/review 会话内手动切到 `imageChoice`，作答仍走 `session.answer`（识别关唯一评分点），首答对 `Good`/错 `Again`；不改变评分口径。
  4. **候选**：仅「`media-index` 同时有 `image` 与 `wordAudio`」的词；无图/无音不出题、不静默回退（专项只取可用词）。
- **不改**：D-278 的交互/降级/数据口径；FSRS 引擎；四关结构。
- **关联**：D-278（第 1、3 条被修订）、D-280；`docs/spec/01` §3.2/§3.6、`PRODUCT` §3.9、`TASKS.md` T-220。

#### D-283　听音辨图收窄为可图词白名单（Conc≥4、名词/动词）+ 音频/图片一致性机制（2026-12-25，用户拍板：收窄是收窄，准确是准确）

- **状态**：已实施（2026-12-25，0.1.70）。
- **背景/调研**：imageability/concreteness（Brysbaert 2014，1–5 分；Wikipedia Imageability、Dual-coding theory）：儿童看图/听音选图更适合具象名词、可绘动作词，抽象词/功能词需降级。实测（本地 + Brysbaert CSV）：KET-1500 有图+有音 1,639，但 Conc≥4 仅 **543**、Conc<3 的抽象词 427（ability/advice/experience…）；PET 875/2763。用户反馈听音辨图“难度大、要匹配图和题目才适合”，并强调“准确最重要”。
- **决策**：
  1. **可图词白名单**：仅当词条满足 `media` 同时有 `image`+`wordAudio`、单词（无空格）、词性为名词/动词（`n./v./vt./vi.`）、Brysbaert `Conc.M ≥ 4.0` 时入选；构建脚本 `content/scripts/build-image-choice-words.mjs` 生成 `public/content/image-choice-words.json`（全池入选 645）。
  2. **候选来源**：听音辨图专项与手动切 `imageChoice` 都**只对白名单词可用**；非白名单词回退 `en2zh`。
  3. **干扰项**：优先同词性（名词/动词）、来自白名单/同包，减少跨类别歧义。
  4. **音频/图片一致性**：音频取该词条 `media.wordAudio`（本项目按词条生成），图片取该 `slug` 的 word-atlas 图；**不使用 word-atlas 音频**；同一 eid 绑定 → 音频=该词、正确图=该词。
  5. **准确性人工兜底**：AI 图无法自动保证图义；生成审核清单 `content/reports/image-choice-review.html`（图/词/释义/音频）供人工抽检，不符者从白名单剔除并重生成（后续可加一键反馈）。
- **不改**：FSRS/四关；drill 零评分不变。
- **关联**：D-278、D-282、D-280、D-277；`docs/spec/01` §3.6；`TASKS.md` T-220。

#### D-284　听音辨图改为 word-atlas 式「听音选词 / 看图选词」（2026-12-25，用户拍板：复刻成熟内容）

- **状态**：已实施（2026-12-25，0.1.71）。
- **背景**：经 Clash 代理 clone 两仓库源码核对：word-atlas `QuizKind = meaning|picture|listen|spell`（`picture`=看图补句**选词**、`listen`=听音**选词**），**没有“听音选图”**；magic-english-buddy 的 `ImageChoice` 选项是 emoji（真图从未随仓库发布）、题目来自固定 90 篇课程。用户拍板放弃自研“听音选图”，复刻 word-atlas 成熟玩法。
- **决策**：
  1. 新增识别变体：`audio2word`（听音选词：只播发音、选 4 个英文词）、`picture2word`（看图选词：显示词图、选 4 个英文词，仅限可图词白名单 D-283）。
  2. 专项入口改为「听音选词」（`?variant=wordPractice`，drill、仅识别关）：每题按 `allowlist && 有图 ? picture2word : audio2word` 选择，覆盖整词库（听音选词不依赖图）。
  3. 干扰项复用 word-atlas `distractors` 规则（`src/core/word-choice.ts`）：排除同义（中文义项切片交集）、听音/看图优先同首字母+词长接近、去重取 3、按 seed 稳定洗牌。
  4. 音频口径：`audio2word` 音频即题干（作答前可播）；`picture2word` 图是题面，作答前不播词音、答对后强化；图片与音频仍绑定同一 eid（D-283）。
  5. `imageChoice`（听音选图）保留为手动题型（不自动、不再作专项入口）；白名单继续用于 `picture2word`。
- **不改**：FSRS/四关；drill 零评分。
- **关联**：D-278、D-282、D-283、D-280；`docs/spec/01` §3.2/§3.6；`TASKS.md` T-220。

#### D-285　听音选词并入识别关（取消独立入口）；例句选词字号放大（2026-12-25，用户反馈）

- **状态**：已实施（2026-12-25，0.1.72）。
- **背景**：用户指出「听音选词」与原有识别关重复（识别关本就有中文/词选择），不应单设入口；另反馈「例句选词」的例句字太小看不清。
- **决策**：
  1. **并入识别关**：撤销首页「听音选词」专项入口与 `wordPractice` 强制；`audio2word`（听音选词）/`picture2word`（看图选词）保留为识别关的可选变体（`切换题型` 手动，`systemRecognitionVariant` 不自动分配）。不再新增独立模块/入口。
  2. **例句字号**：识别关「例句选词」的例句 `.cloze-stem .ex__en` 由 `--fs-body(16)` 提到 `--fs-h2(20)`，中文注释提到 `--fs-body(16)`，行高 1.45。
- **不改**：FSRS/四关；drill 零评分；imageChoice（听音选图）保留为手动题型。
- **关联**：D-284（第 1/2 条入口部分被取代）、D-283、`docs/spec/01` §3.2/§3.6、`TASKS.md` T-220。

#### D-286　听音题保持选中文（不选英文）；英文选词改为「看图选义」（2026-12-25，用户反馈）

- **状态**：已实施（2026-12-25，0.1.72，取代 D-284 的 `audio2word`/`picture2word`）。
- **背景**：用户指出「听音选**英文**」不合适/重复——听到读音就能对上英文，识别关原本是「听音→选**中文**」。要求并入原功能。
- **决策**：
  1. **移除** `audio2word`（听音选英文词）与 `picture2word`（看图选英文词）及 `core/word-choice.ts`；听音题继续沿用既有 `listening`（听音选义→中文）。
  2. **新增** `picture2zh`（看图选义）：显示词图，从 4 个**中文义项**中选正确意思；仅对可图词白名单（D-283）可用，缺图回退 `en2zh`；作答前不播词音，答对后强化。作为识别关可选题型（手动切换，不自动分配）。
  3. 上一版删除的独立「听音选词」入口保持删除（D-285）。
- **不改**：FSRS/四关；drill 零评分；imageChoice（听音选图）保留为手动题型。
- **关联**：D-284（被取代）、D-285、D-283、`docs/spec/01` §3.2/§3.6、`TASKS.md` T-220。

#### D-287　例句选词字号放大约 3 倍 + 词卡/详情词图放大（2026-12-25，用户反馈）

- **状态**：已实施（2026-12-25，0.1.73）。
- **背景**：用户反馈平板端「例句选词」的英文例句太小、下方提示需设计；词卡关与词卡详情的词图也太小。
- **决策**：
  1. 例句 `.cloze-stem .ex__en` 由 `--fs-h2` 提到 **`--fs-word`**（46px；平板 52px，约为原来 3 倍），行高 `--lh-tight`；中文注释 `--fs-h1`；下方提示 `.cloze-stem .stem__ph` 做成胶囊（`--color-surface-muted` 底 + `--color-text-muted` 字 + `--radius-pill`）。
  2. 词图 `.wordcard__figure` 104→**176**、`.wordcard__figure .scene` 80→**148**（词卡关与词卡详情共用该类，一处生效）。
- **验证**：生产用 Playwright/浏览器平板视口实测字号与截图（见 `TASKS.md` / 交付说明）。
- **关联**：D-285；`docs/spec/01` §3.6；`TASKS.md` T-223。

#### D-288　词汇表改 master–detail 两栏；例句提示居中渐变（2026-12-25，用户反馈）

- **状态**：已实施（2026-12-25，0.1.74）。
- **背景**：词汇表页长期强行三列（筛选 / 词表 / 概览），宽屏留白空荡、右侧概览孤立。参考 **master–detail 界面**模式（[Wikipedia](https://en.wikipedia.org/wiki/Master%E2%80%93detail_interface)：主列表只放 3–5 个关键字段，详情区放其余字段，主/详情并列或上下排布）与 Notion / Linear / Finder 等两栏实践。
- **决策**：
  1. **去三列**：把「词汇概览」从独立第三列移入左栏（搜索 + 筛选 + 概览一体），删除 `.col-b--detail`；宽屏改两栏 `minmax(280px,340px) + 1fr`，`max-width:1360px` 居中，左栏 sticky；移动端单列。
  2. **例句提示**：`.cloze-stem .stem__ph` 由左对齐灰底改为**居中**、`--color-accent-mint-container` 半透明**渐变**胶囊（`color-mix`）、`--color-primary-deep` 文字。
- **不改**：列表虚拟滚动、筛选逻辑、点词跳详情。
- **关联**：D-285、D-287；`TASKS.md` T-224。

#### D-289　修复真题题目音频在 iOS/浏览器被拦截（2026-12-25，用户反馈）

- **状态**：已实施（2026-12-25，0.1.76）。
- **背景**：用户反馈真题「听题目」显示“浏览器阻止了”，而背单词发音正常。根因：真题直接用跨域 R2 URL `new Audio(url).play()`，iOS/Safari 判定为未解锁音频而拒绝；背单词走的是 `fetch → blob → URL.createObjectURL → Audio`（同源 blob）所以正常。
- **决策**：`ExamSessionPage.playQuestionAudio` 改为**先 fetch 音频为 blob、用同源 objectURL 播放**；自动读题被策略拦截时用 `whenAudioUnlocked` 等下次手势补播；错误区分「被拦截」与「加载失败」；停止时 `revokeObjectURL` 释放。
- **不改**：音频文件/R2 路径、题库数据、自动读题设置。
- **关联**：D-275、D-139；`TASKS.md` T-225。

#### D-290　背单词学习页与详情页 UI 收口（2026-12-25，用户反馈）

- **状态**：已实施（2026-12-25，0.1.77）。
- **决策**：
  1. **词卡关**：「详情/发音」从内容区顶部移到**底栏「继续」左侧**（`LearnShell` 新增 `#foot` 插槽），更易点；顶部仅留「更多义项」。
  2. **详情 hero 居中**：「单词详情」hero 改为居中版式（顶部按钮行右对齐，词/音标/图/释义居中），消除右侧空荡；多义项与考纲/词形**平板横屏一行两列**（`.wd-pair`）。
  3. **词图玻璃态边框**：`.wordcard__figure` 改用玻璃令牌（细边 + 内高光 + 柔和投影 + 内缩 padding），去掉厚重旧边框与投影椭圆。
  4. **退出不弹窗**：学习会话中切换导航（`App.railGo`）直接离开，不再弹「退出本轮学习」；答案/续练点已即时落库。
  5. **真题题目音频**：`ExamSessionPage` 改为**同源 blob 播放**（修复 iOS 拦截，D-289 延续）；新增**并发令牌**防重复播放，**离开页面取消待手势补播**（`questionPendingCancel` + `questionToken`），修复“离开仍播放/重复/音频不对”。
- **关联**：D-289；`TASKS.md` T-226。

#### D-291　选词填空改为「点选候选词」（2026-12-25，用户反馈“没法用”）——**已被 D-292 取代**

- **状态**：已实施（2026-12-25，0.1.77）；同日 D-292 调研后撤回（Part 5 是开放式完形）。
- **背景**：真题 Part4 选词填空原为自由键盘输入框，儿童难用、易判错。
- **决策**：`ExamSessionPage` 对 cloze 题**当前空**生成候选：正确 `gap.answer` + 同题其他空的 `answer` 作干扰（去重、稳定排序），点候选即填入并 `saveCloze`、自动跳下一空；保留输入框作为补充。候选不足（如 Part5 单空）时只显示输入，不显示候选行。
- **关联**：`TASKS.md` T-226；被 D-292 取代。

#### D-292　真题各题型按官方形态统一：Part 4 内联编号空 + 成组抽题；Part 5 回纯输入；读课文逐句跟读（2026-12-25，调研后重做）

- **状态**：已实施（2026-12-25，0.1.77）。**取代 D-291**；修订 D-274/D-256 的抽题与练习作答口径。
- **背景**：用户反馈 Part 4 选词填空页「完全没法用」、真题多种题型都要兼容、读课文应是「一句一句读 + AI 打分」。参考剑桥 A2 Key 官方题型（Part 4 Multiple-choice cloze：短文内联编号空 (1)-(6) + 每空 A/B/C；Part 5 Open cloze：每空填一词、无选项；Part 2 匹配：三篇短文+每题 A/B/C）与官方数字考试说明（提交前可改答案、不锁题）。
- **决策**：
  1. **Part 4（set-stem gapped-text）**：`[[n]]` 不再原文直出，短文内联渲染**编号空按钮**（`.qcard__slot`）：当前空高亮、已填空显示所选词、点空跳对应子题；选项仍在右栏/下方 A/B/C。
  2. **抽题成组**：练习乱序（`shuffleQidsKeepingSets`）与模拟考抽题（`sampleMockQids`）都按 `setId` 把同一篇的多空子题**整组保留、组内保序**，避免 6 个空被打散到整卷。
  3. **练习作答**：答错只标红 + 「答错了，再选一次～」可重选，不揭晓正确答案、不弹解析；答对落库 + 「叮」+ 自动跳下一题（800ms）。刷新后以 `session.answers` 回显已答对。模拟考提交前允许改答案。
  4. **Part 5（cloze）回纯输入**：撤回 D-291 的候选词 chips（会泄露答案），改为「每空填一个单词」的内联输入，`accept[]` 判分口径不变。
  5. **读课文逐句跟读**：把「逐句跟读 + 讯飞句子评测打分」从完成页搬到**正文阅读视图**（跟当前高亮句走），换句清空上一句评分；跟读仍可选、不写 FSRS。
- **不改**：题库数据、判分/结算口径、FSRS；`set-stem` 的 Part 2 匹配 / Part 3 长文渲染（文本块 + 小题 + 选项）。
- **关联**：D-256、D-274、D-291；`docs/spec/02-真题.md` §10.1、`docs/spec/04-阅读.md` §3.2、`TASKS.md` T-227。

#### D-293　词汇表首字母筛选支持 0-9 与其他符号（2026-12-25，用户反馈）

- **状态**：已实施（2026-12-25，0.1.77）。
- **背景**：词汇表「首字母」筛选原来只认 `A–Z`，以数字或符号开头的词（如 `24-hour`、`a.m.`、`film/tv`）无法被筛到，字母条里也看不到它们。
- **决策**：`VocabPage` 新增 `alphaKey(word)`：首字符为 `A–Z` → 该字母；`0–9` → 该数字；其他符号 → 统一归 `#`。字母条按 `A–Z → 0–9 → #` 排序，`#` 按钮显示「其他」；筛选与统计都走同一个 `alphaKey`。
- **不改**：模块级筛选单例（D-222）与默认折叠行为、44×44 命中区、词表/搜索逻辑。
- **关联**：D-222、D-126；`docs/spec/12-前端UI设计.md` §4、`docs/spec/14-UI设计规范.md` 字母条；`TASKS.md` T-227。

#### D-294　真题 setId 子题的题目移到选项上方（2026-12-25，用户反馈）

- **状态**：已实施（2026-12-25，本地预览）。
- **背景**：横屏两栏下，Part 4「1. Choose the best word for gap 1」等 setId 子题题目留在左栏短文卡片底部，和右栏选项分离，读题要跨栏。
- **决策**：`ExamSessionPage` 把 `current.setId` 的题目从 `.qcard` 里移出，放在 `</section>` 之后（`.qcard__question`）；横屏右栏按 DOM 顺序自动分行：**题目 → 答错提示 → 选项 → 解析**（`.learn-col:has(> .qcard) > .qcard__question/.opts/.pick-hint/.explain { grid-column: 2 }`）。竖屏仍是 短文 → 题目 → 选项。
- **不改**：Part 1 无 setId 题目的卡内题干、Part 5 完形写法、判分/结算。
- **关联**：D-292；`docs/spec/02-真题.md` §10.1。

#### D-295　真题题卡视觉分层（2026-12-25，用户反馈“文字同色、乱”）

- **状态**：已实施（2026-12-25，本地预览）。
- **背景**：真题题卡里说明、短文、题目、选项都是同一深色，层级不清。
- **决策**：按令牌做视觉分层——① 说明「For each question…」改浅蓝信息条 `.qcard__instruction`（`--color-accent-sky-container` + 图标）；② Part 1 告示/邮件与 Part 5 完形正文用白纸卡 `.qcard__paper`（白底 + 阴影 + `pre-line` 分段）；③ 题目 `.qcard__question` 用薄荷渐变强调块 + 圆形题号徽标 `.qcard__qno`（主色底白字）；④ 短文块 `.qcard__block` 用薄荷渐变纸卡、标题带主色圆点、正文用 `--color-text`；⑤ 选项字母徽标 `.opts--single .opt__key` 用薄荷容器底 + 主色字。全部走现有令牌，无裸色值。
- **不改**：判分/结算、题目数据、`.opt` 的答对/答错态。
- **关联**：D-294；`docs/spec/14-UI设计规范.md` §3.14、`TASKS.md` T-227。

#### D-296　真题题卡配色与右栏布局（2026-12-25，用户反馈“多点颜色 / 右边空荡”）

- **状态**：已实施（2026-12-25，本地预览）。
- **背景**：题卡整体一色偏单调；听题目/自动读题占左栏一整行，右栏空荡。
- **决策**：
  1. **右栏容器**：`.qcard` 之后新增 `.qcard__side`（flex 纵向、gap `--space-3`），把说明条、音频控件、题目、答错提示、选项、解析统一收进右栏第 2 列；题卡不再 `grid-row: span 3`，避免左栏高度把右栏行拉出大空隙。无选项（Part 5）时题卡与右栏都占满两列。
  2. **按 Part 主题色**：`.learn-col` 上挂 `.qcard--p1..p5` 设置 `--qc-soft-bg / -line / -ink / -accent / -shadow`（p1/p5 琥珀、p2 紫、p3 蓝、p4 薄荷），全部引用现有语义令牌，无裸色值。
  3. **选项字母键三色**：`.opts--single .opt:nth-child(1..4) .opt__key` 依次用薄荷/浅蓝/浅琥珀/浅紫容器色。
  4. **令牌补齐**：`tokens.css` 新增 `--qno-badge`（28px）、`--opt-key`（26px）、`--opt-key-lg`（34px）、`--radius-key`（8px）；题号徽标、圆点、选项键、间距全部走令牌，去掉裸 px/em。
  5. **换句清空跟读评分**（D-292 补充）、读课文仅完成页有评分的问题由 D-292 迁到正文。
- **不改**：判分/结算、题目数据、`.opt` 答对/答错态。
- **关联**：D-294、D-295；`docs/spec/14-UI设计规范.md` §2.6、§3.14。

#### D-297　识别关「例句选词」卡片式布局（2026-12-25，用户反馈“文字丢在一起”）

- **状态**：已实施（2026-12-25，本地预览）。
- **决策**：`QuizPage` 的 `cloze` 变体拆成两张卡：例句卡 `.cloze-card--sentence`（白玻璃 + 薄荷边）、句意卡 `.cloze-card--zh`（薄荷玻璃）；下方保留提示胶囊与 2×2 选项。容器 `.cloze-stem` 改 flex 纵向。不设文字标签。
- **不改**：cloze 出题/回退（D-274/D-275）、例句字号（D-287）、判分与选项。
- **关联**：D-285、D-287；`docs/spec/01-背词.md`。

#### D-298　朗读关/词卡/识别关细节收口（2026-12-25，用户反馈）

- **状态**：已实施（2026-12-25，本地预览）。
- **决策**：① 朗读关去掉卡片内小喇叭，改到 `LearnShell` 顶栏 `right-icon`（听示范），`.mic` 改玻璃薄荷圆钮 + `MicGlyph`（读课文/口语页同步替换）；② 词卡图框 padding `--space-2 → --space-1`、`.scene` 填满 100%（去粗白边）；③ 识别关非 cloze 变体（听音/中英/看图）统一套 `.stem-card` 玻璃卡；④ cloze 译文改 `--fs-body`，横屏提示字号回 `--fs-body`。
- **不改**：圆角令牌（另会话处理）、出题/判分逻辑。

#### D-299　「中文多义项」归一化去重（2026-12-25，用户反馈“怎么这么多重复的”）

- **状态**：已实施（2026-12-25，本地预览）。
- **根因**：词条池 `zhMore` 是多词典来源拼接，同一义项会在 n./adj./v. 与无词性条目中重复出现（如 return 的「返回」「归还」出现 4 次）；旧逻辑只做整条与主释义字符串比较，无法去重。
- **决策**：新增 `src/ui/composables/zhMore.ts` 的 `buildZhMoreLines(primaryZh, zhMore)`：解析词性前缀、同词性合并、去掉与主释义重复义项、跨词性去重（首次出现保留）、有带词性条目时丢弃无词性条目；`CardPage.vue` 与 `WordDetailPanel.vue` 统一调用。词卡去掉顶部重复的「更多义项」图标入口（入口统一为多义项块的「看义项与例句/看全部」），词性用 `.wordcard__pos` 小胶囊标签展示；撤销 D-298 的宽屏两列多义项布局（去重后行数少、两列反而半行空）。
- **验证**：`zhMore.test.ts` 4 项通过；词卡 return 三行变为 `n. 回来、来回票、报答 / adj. 回程、反向、重现 / v. 回报、产生、反射、报告`。
- **关联**：D-242、D-298；不改池数据。

#### D-300　文字密集页面排版规范（2026-12-25，用户反馈“文字多了就一大堆乱放”）

- **状态**：已实施（2026-12-25，本地预览）。
- **依据**：`ui-ux-pro-max` 的 `visual-hierarchy` / `weight-hierarchy` / `whitespace-balance` / `line-length` / `progressive-disclosure` / `chip-collection-reflow`；`line-length` 建议 65–75 字符/行、`line-height` 1.5–1.75。
- **决策**（写入 `docs/spec/14` §2.4.1）：
  1. 只允许三层正文层级：主标题/题目 `--fs-h2` 20/700、正文 `--fs-body` 16/400、次级信息 `--fs-meta` 13/600；辅助栏标题不得用 20px 大标题。
  2. 英文长文 `max-inline-size: 42ch`；分节用 `--space-2` 间距 + `--space-3` 上内距 + 细分隔线；长文段落、例句之间补留白。
  3. 词形/搭配/候选等 `A · B · C` 长串拆成小胶囊，不缩字号；多义项按词性去重后再展示。
  4. 低频深层信息默认收起或放详情页/抽屉（渐进披露）。
- **落地**：单词详情（`.wd-ex + .wd-ex`、`.wd-collocs`、`.wordcard__forms`、`wd-pair` 等高）、真题（Part 2/3/4 正文列 `1.15fr/0.85fr`、`.qcard__block > p + p`、`.explain > p` 16px）、读课文（`.reader-aside` 标题降为 13px、跟读提示精简）。
- **验证**：1024×768 实测 Part 3 正文 372→453px 且一屏容纳；单词详情 forms 5 块 / collocs 4 标签；读课文辅助标题 13px；`typecheck`、`check:classes` 与相关 3 组测试全过。

#### D-301　交互收口：详情页发音反馈、真题左滚右定、读课文逐句与大小写规范化（2026-12-25，用户反馈）

- **状态**：已实施（2026-12-25，本地预览）。
- **决策**：
  1. **详情页发音**：去掉「正在播放单词…」文案；「听发音」按钮播放时加 `.is-playing` 外扩淡出环（`--dur-enter`，尊重 `prefers-reduced-motion`），错误仍用文字提示。
  2. **真题滚动**：横屏下 `.learn-main:has(.qcard)` 不再整页滚动（`overflow: hidden`），长文只在左侧 `.qcard` 内滚（`max-height: 100%; overflow-y: auto`）；右侧题目/选项固定。
  3. **读课文逐句**：默认「播放本句」播完即停；底栏新增「连播」开关（默认关），打开后自动下一句；「盲听」保持整篇连续（`autoNext || blindListen`）。
  4. **大小写清理**：新增 `src/core/reading-case.ts` 的 `normalizePassageCase`，在展示层把连续全大写词/整句标题转 sentence case，保留缩写与品牌白名单（USA / DVD / ICEHOTEL / PS1985）；**不改源数据与音频**。接入正文、本课信息句子列表、跟读与评测文本（统一 `displaySentences`）。
  5. **读课文底栏响应式**：`.reader-bar` 允许换行，按钮/状态 `flex: 0 0 auto` + `white-space: nowrap`；375 两行、768/1024 单行，避免窄屏按钮被压到 40px 后中文竖排（D-301 修正）。
- **调研依据**：LingQ 官方首页「audio and text」（https://www.lingq.com/en/）；Beelinguapp 官网 parallel texts（https://beelinguapp.com/）与维基的 karaoke reading 描述（https://en.wikipedia.org/wiki/Beelinguapp）——共同点是逐句音频＋文本高亮，而非默认整篇连播。
- **验证**：三端实测——详情页 375 单列、768/1024 两列（左图右文）；真题 768 竖屏不内部滚动（main auto / qcard visible）、1024 横屏 `.learn-main` hidden + `.qcard` 731>576 内部滚动、右栏 top 89 不变；读课文底栏 375 两行（123/60/90/90/44/44）、768/1024 单行（760/936×77），正文 `Australia for only PS1985 our price includes…`，三端无横向溢出；详情页播放无多余文案且按钮 `is-playing`；`typecheck`、`check:classes` 与 `reading-case` / 阅读/真题相关测试通过。
- **关联**：D-279、D-281、D-300；`docs/spec/04` §3.2/§13。

#### D-302　读课文逐句聚焦 + 看全文 + 跟读长程记录（2026-12-25，用户评审后实施）

- **状态**：已实施（本地预览）。
- **评审结论**：整篇正文 + 播放条压底 + 跟读在文末，操作离视线太远；录音只有总次数和最近分数，缺长程记录。成熟产品（LingQ / Beelinguapp）为逐句音频 + 文本、句子级操作。
- **决策**：
  1. 默认「逐句聚焦」：一次只显示当前句（`--fs-h1` / `--lh-prose`，可点词），「播放本句 / 上一句 / 下一句 / 完成本篇 / 状态」在句子卡内，跟读区紧邻；底栏在聚焦模式隐藏。
  2. 顶部「看全文」切整篇；全文模式保留「逐句模式」入口、底栏、盲听/连播/难句。
  3. `readingProgress.readAloud.history` 追加每次跟读（`sid`/`score`/`scored`/`at`，上限 20），跟读区显示最近 5 次（第 N 句 · 分数/未评分 · 时间）；不新增 store，不改录音生命周期。
- **验证**：三端实测 375/768/1024 聚焦卡无溢出（按钮 123/44/44、状态 295×20 等）；注入历史后显示「第 1 句 · 88 分 · 22:34」；`progress.test.ts` 新增历史保留 20 条测试，typecheck/check:classes 通过。
- **关联**：D-279、D-281、D-301；`docs/spec/04` §3.2/§10.3。

#### D-303　真题交互收口：跳过合并、提示时机、题卡去主题色（2026-12-25，用户评审后实施）

- **状态**：已实施（本地预览）。
- **决策**：
  1. 移除题头「跳过这题」；底栏主按钮未答=「跳过」、已答=「下一题」（最后一题仍提交/完成）；`skip()` 语义不变。
  2. 练习 mc3：答对 `pickOk` 绿色「答对了」+ 自动下一题（保留 800ms）；答错只标红 + 「再选一次」+ 手动「看解析」（`explainOpen`），不自动揭晓；模拟考提交前不提示。
  3. 题卡恢复标准玻璃卡（去掉 D-296 的 Part 整卡底色/彩色边框/`qcard__paper` 彩色顶边）；Part 主题色只用于小面积语义元素（题型 chip、题号、说明条、题目块）。
- **验证**：Part 1 chip 琥珀 `rgb(138,82,16)`、Part 3 chip 天蓝 `rgb(30,78,121)`，题卡为玻璃渐变；底栏未答显示「跳过」、答错出现「看解析」并展开正确答案；答对显示「答对了」并自动到下一题；typecheck/check:classes/真题测试通过。
- **关联**：D-292、D-295、D-296（第 3 条取代 D-296 的整卡配色）；`docs/spec/02` §3.2。

#### D-304　首页刷新与文案修正（2026-12-25，用户反馈）

- **状态**：已实施（本地预览）。
- **决策**：① 首页 `onMounted` 在 `app.boot()` 后补 `await app.reloadCurrent()`——boot 有缓存，学完词返回首页时「已学」停留在 0；② 首页「复习已清空」→「暂无到期复习」（新词库无到期卡，0 正常）；③ 查单词入口精简为「查单词 / 全词池 24,079 词」（去掉“查词不写学习记录”式说明）；④ 同步更新 `lookup-wiring.test.ts` 断言。
- **验证**：首页显示「已学 1 词」「暂无到期复习」「查单词 / 全词池 24,079 词」；词汇表「1000 词 · 已掌握 1」；宠物小屋实测可打开（星星 2 · 能量 6/100，装饰/动作列表齐全）；首页/查词相关 4 文件 19 项测试通过。

#### D-305　读课文排版收口：当前句高亮、逐句字号、本课信息紧凑化（2026-12-25，用户反馈“颜色圈起来 / 乱七八糟堆砌”）

- **状态**：已实施（本地预览）。
- **决策**：
  1. 当前句从「琥珀底色 + 彩色圆角边框」改为**整块浅底 + 品牌左侧竖条**（`.sent` 块级；`.sent.is-current` `--color-surface-sunken` + `--color-accent-mint-border` 左条，无阴影），换行不再碎成多个圆角框。
  2. 重点词去掉虚线下划线（像拼写检查），保留主色 + 600 字重。
  3. 逐句聚焦正文从 26px/57px 收到 `--fs-h2` 20px / `--lh-prose` 44px（与整篇一致，保留逐词 44px 命中）；竖屏（≥768 portrait）改单栏，避免两栏 395px 把大字号挤成两三行。
  4. 「本课信息」两端默认收起；删除重复的「句子」长列表，难句/重点词/生词改胶囊；难度压成一行。
- **验证**：1024/768/375 实测——当前句块背景 `rgb(242,245,243)` + 3px 薄荷左条、无阴影；重点词 `border-bottom: 0`；768 聚焦卡 704px、正文 20/44；本课信息收起 53px、展开仅重点词/难度两块（8+8 胶囊）；无横向溢出。typecheck/check:classes 与阅读/真题/口语/查词相关 6 文件 42 项测试通过。
- **关联**：D-302、D-304；`docs/spec/04` §3.1。

#### D-306　用户界面去内部术语：移除 FSRS/学习数据说明（2026-12-25，用户评审）

- **状态**：已实施（本地预览）。
- **评审结论**：`点麦克风读这一句…不写 FSRS` 是「按钮文案重复 + 内部算法术语」，用户（尤其孩子/家长）无法理解；同类「不写/不评/不改 FSRS」散落在真题、口语、错题本、查词等页面，属于开发口径泄漏。
- **决策**：
  1. 删除阅读跟读区的长说明（麦克风按钮 + 状态文案已表达操作）；完成页不再写「跟读不影响完成」。
  2. 用户可见的「FSRS」全部移除或改为行为描述：真题 → 「错题自动进错题本，可加入背词」；口语 → 「评分只作反馈 / 评分只作参考」；错题本 → 「重刷是非评分练习」。
  3. 查词/词卡去掉「查词不写学习记录/数据」说明，只留「查单词 / 全词池」。
- **不改**：内部规范与注释仍可写 FSRS；FSRS 行为本身不变。
- **验证**：`grep` 确认 `src/ui/**/*.vue` 模板无「不写/不评/不改 FSRS」；typecheck、check:classes（47 文件 / 529 类名）与 6 文件 42 项测试通过。

#### D-307　背单词首页 65/35 布局与视觉增强（2026-12-25，用户建议）

- **状态**：已实施（本地预览）。
- **决策**：
  1. **布局**：左 65% 主学习区（今天继续学习 / 进度 / 主按钮 / 继续上次 / 到期复习），右 35% 辅助区（当前词库 / 学习工具 / 本次学习内容）；删除重复的第三列 `.col-b--detail`。手机单列；≥768 两栏 `13fr / 7fr`（65/35）；≥1024 横屏限 `--content-max-wide`。
  2. **视觉**：进度块改薄荷玻璃 + 大数字 `5 / 1000`；主按钮加播放图标；继续/复习入口加语义图标；右侧当前词库用 `card--tint`、本次学习内容用 `card--violet`；全部引用令牌，无硬编码。
  3. **文案收口**：删除 CTA 的「进入今日学习关卡」、重复的「今日学习」小标题、进度块里的复习行、继续上次的「接着上次的进度」等冗余说明。
- **验证**：1024 主区 556 / 辅助 300，768 为 447 / 241，375 单列，均无横向溢出；typecheck、check:classes（47 文件 / 540 类名）与背单词相关 5 文件 26 项测试通过。
- **关联**：D-304、D-306；`docs/spec/12` §4.2。

#### D-308　真题 / 读课文 / 口语模块首页统一 60/40 布局（2026-12-25，用户反馈）

- **状态**：已实施（本地预览）。
- **决策**：
  1. 模块首页横屏两栏改为 `minmax(0, 3fr) minmax(0, 2fr)`（约 60/40），替代原 3 轨 2:1；768 竖屏沿用既有两栏，手机单列。
  2. 左主区放继续卡 + 学习列表；右辅助区放当前包切换卡 + 现有工具/最近信息。真题「题库」移到右辅助区；读课文 / 口语包切换由 `section-switch` 改为与背单词一致的「当前包」卡片。
  3. 不新增数据指标；删除读课文首页「重点词」卡（点进去仍是段落，无独立价值，重点词保留在阅读器内）。
  4. 同步更新 `card-reading-followup.test.ts` 列宽断言。
- **验证**：1024 三页主/辅 508/338；768 为 389/289；375 单列 333，均无横向溢出；typecheck、check:classes（47 文件 / 540 类名）、6 文件 45 项测试通过。
- **关联**：D-307；`docs/spec/12` §4.2.1。

#### D-309　首页重排为 App 式两栏 + 填满可用高度 + 清理重复说明（2026-12-25，用户反馈“不像 App / 乱七八糟 / 太空”）

- **状态**：已实施（本地预览）。
- **根因**：`content--bento` 的 `display:contents` 与 `content--float` 的负 margin 冲突，1024 横屏下背单词主卡被 hero 盖住（实测 `.mod-main` top=31）；同时横屏 `col-b--detail` 的「本轮概览/今日安排」与主卡重复，模块卡与主卡有多处重复说明词。
- **决策**：
  1. 首页改用 `.content--home-app` 两栏（≥768 `minmax(0,13fr) minmax(0,7fr)`，手机单列），移除 `content--bento`/`content--float`；顺序：左主区「背单词主卡 + 更多模块」、右辅助区「词库 + 查单词 + 宠物」。
  2. **填满可用高度**：`grid-template-rows: minmax(0,1fr)` + `align-items: stretch`；主卡与宠物卡 `flex:1` 吃掉剩余高度，主卡 CTA `margin-top:auto` 贴底。
  3. 删除横屏 `col-b--detail`（本轮概览 / 今日安排，与主卡重复）；删除主卡「入门词库 · 可在词库商店换成你自己的」常驻提示、模块卡「去练习/去阅读」副标题、词库「换词书」副标题、宠物小屋 Sheet 内重复标题。
- **验证**：1024 主/辅 556/300，主卡 275、宠物卡 188，两列底部 744（内容区 768）；768 主/辅 447/241，主卡 328、宠物卡 349，底部 926（内容区 950）；375 单列、内部滚动、无横向溢出；typecheck、check:classes、首页相关 6 文件 41 项测试通过。
- **关联**：D-238（旧 Bento，已被本决策取代）；`docs/spec/12` §4.1。

#### D-310　首页主次：四模块为主角、词库压缩、宠物按钮按内容宽度（2026-12-25，用户反馈）

- **状态**：已实施（本地预览）。
- **决策**：
  1. **四模块为主角**：左列主卡保持自然高度（不再 `flex:1` 撑高），`mods-locked` 吃掉左列剩余高度；模块卡图片 `object-fit: contain` 居中，logo 完整不裁切（1024 实测 161×177）。
  2. **词库压缩**：`.tool` 最小高度 0、内边距/间距收紧、图标 `--icon-lg`（28px）；删掉「换词书」副标题；1024 词库卡 194→166。
  3. **宠物按钮**：`.pet-card .btn { align-self: flex-start }`，回到内容宽度（94×44），不再被 `.grow` 拉成整行大按钮。
- **验证**：1024 主卡 208 / 模块 224 / 词库 166 / 宠物 216，无溢出；768 模块行 64×64 图标完整；375 无溢出；typecheck、check:classes（538 类名）、首页相关 24 项测试通过。
- **关联**：D-309；`docs/spec/12` §4.1。

#### D-311　平板竖屏 + 移动端识别关优化（横屏与移动端首页不动）（2026-12-26，用户反馈）

- **状态**：已实施（本地预览，未部署）。
- **范围铁律**：平板横屏（≥1024 landscape）与移动端首页 **完全不动**；此前误改横屏已回退——`HomePage/ExamHomePage/SpeakingHomePage` 三页模板与 `patterns.css` 均已 `git checkout` 回 0.1.77。
- **决策**：
  1. **识别关**（`@container app (max-width:1023px)`，覆盖移动端 + 平板竖屏，横屏 1024 不生效）：选项改单列（不再两列挤字），字母徽标 A/B/C/D 用薄荷/天蓝/琥珀/紫四色，题干卡加柔和薄荷玻璃。
  2. **首页 / 真题·平板竖屏专属**（`768–1023 portrait`）：首页保持两栏（不强行单列、不降低 hero），卡片按内容自然高度、整体均匀放大两档（主卡 padding/字号/按钮、工具行高、宠物图、模块卡 padding）；模块入口三列小卡，插画在竖屏放大到 `calc(--ill-card * 1.6)`（约 102px）、`object-fit: contain`、去底色胶囊；宠物「宠物小屋」改为低调文字按钮。真题右侧题库窄列改两行网格，标题不再竖排挤字。
  3. **背单词首页·竖屏**：保留两栏；「学习工具」里词汇表/错题本改为**横向行**（图标 64 + 名称），不再用两个大色块双列，比例更协调；其冗余副标题（`82 词` / `把错的捡回来`）在竖屏隐藏；右列其它卡片自然高度。
  4. **词卡关·移动端 + 平板竖屏**（`max-width:1023px`）：词头改「图左、文字右」网格，图片 166px（移动端 109px），文字显式左对齐、列距 `--space-3`，图文更靠近。
- **验证**：768 识别关 `.opts` 单列 704px；390 单列 358px；1024 仍两列 303×2（未动）；768 真题 pack-card 289×116 两行网格、标题单行；768 首页模块三列、宠物一行；typecheck、check:classes（538 类名）、首页/模块相关 7 文件 48 项测试通过。
- **关联**：D-310；`docs/spec/12` §4.1/§4.2。

#### D-312　游戏板块：双 3D 分期 + 独立切包指针 + 纯游戏成绩（2026-12-26，用户拍板）

- **状态**：已定规格（执行文档与原型先行，产品代码未实施；未部署）。
- **背景**：用户要求评估 `https://github.com/Mickxuanyuan/LittleBuilders` 与 `https://ccuchange.github.io/cakehu-3d/` 是否可融入 ket2，并明确「不考虑版权、自己用、关键是复用」「先完成整体调研和执行文档，不要动手写代码，最好先出原型图我测试过」「务必结合现在的系统状态，不同的词库包可以切换练习那种」。调研见 `delivery/research/2026-12-26-游戏板块开源调研.md`（不进 Git）。
- **决策**：
  1. **双 3D 都做、分两期、共用同一底座**：一期 3D 棋盘单词连连看（cakehu-3d 玩法）；二期 3D 小镇听音送货（LittleBuilders 场景方向）。**D-335 已解除自我设限**：可按需复用 LittleBuilders 的模型、素材与代码，不再限制依赖、体积与素材来源。
  2. **切包口径**：`settings` 新增独立指针 `currentGamePackId`，默认跟随 `currentPackId`；游戏内可切换 92 个已安装词库包（只列已安装），**不调用 `setCurrentPack`**，不影响背词当前包与关卡配置。切包后重抽题/重置送货题序。
  3. **成绩口径**：纯游戏成绩（最高分、通关进度、本局词表）存 localStorage 纯 UI 偏好，**不写 IDB / FSRS / `card+review` 事务**，页面不直写 IDB。
  4. **依赖与离线**：依赖与素材按需引入（D-335：不设体积/依赖/素材上限）；程序化音效走 Web Audio 原生合成；词库、词音、词图以 ket2 为真源（优先 `image-choice-words.json` 570 条可图白名单 + `media-index.json` + `getWordAudio`），音频与可选模型走 R2 与 `content-media-v1` 运行时缓存，不进 Workbox 预缓存。
  5. **门禁与原型先行**：纯规则进 `src/core/`，供词进 `src/services/content/`，渲染进 `src/ui/`；新页面类名登记到 `src/ui/components.css`/`patterns.css`，内联样式仅 CSS 自定义属性；`scripts/lib/page-audit.mjs` 与 `check-ui.mjs` 同步页面清单；实现前先在 `design/preview/2026-12-26-games/` 出两份可点测原型供用户验收。
- **调研结论**：cakehu-3d 单文件 240,096 B / 4282 行、1 commit（2026-12-25）、0 stars、无 LICENSE、CDN 强依赖离线不可用 → C 级参考自研；LittleBuilders 19 stars、1 commit、React 19 + three 0.179.1 + R3F 9，最小 3D 闭包 `town.mjs` 2,616 B + `island.ts` 8,746 B + `house.mjs` 的 `roofs` → B 级提取适配。两仓库均无 LICENSE，按 D-107 家庭自用边界不阻塞开发，不对外分发。
- **验证**：原型阶段在 375/412/768/1024/1280 五档视口点测；产品实现后 `npm run check` 全量通过、`check:browser` 五档与 `NODE_OPTIONS= npm run build` PWA 体积实测；未验证项不得标 DONE。
- **关联**：D-107、D-174、D-268、D-283、D-311；`docs/spec/17-游戏模块.md`；`PRODUCT.md` §3.10；`TASKS.md` T-229～T-231。

#### D-313　发布前全链路性能审计与两项低风险优化（P1 词池裁剪 / P2 统计 Worker）（2026-12-26）

- **状态**：P1 / P2 已实施，`npm run check` 145 文件 / 848 项全绿，**已发布 0.1.79 生产**（deployment `485f4bc6`，`check:prod` 14/14、生产浏览器走查六模块 0 console error、统计页加载 `stats.worker`）。审计报告与对比见 `delivery/perf-audit-20261226/`（不进 Git）。
- **背景**：发布前性能专项。第一阶段只读审计基于生产 `ket2.pages.dev` 浏览器实测、`fake-indexeddb` 直调真实查询函数压测 1k/10k/50k，以及 Worker/R2/Pages 线上只读测量；结论：整体健康，两大可优化点为**部署产物冗余**与**统计页全量聚合的主线程长任务**。
- **决策 1（P1，低风险）**：`scripts/prepare-pool-gz.mjs` 在 gzip 之后，按「catalog 选中包 `pool.manifestPath` ∪ `catalog.poolVer` ∪ `DEFAULT_POOL_MANIFEST`」保留被引用词池版本，其余从 **dist** 删除；**不动 `public/content/pool` 源生成物**（内容版本发布后不可变），运行时零影响。keep 为空时跳过以免误删。实测 dist 161MB→104MB、pool 65MB→8MB。
- **决策 2（P2，低风险）**：统计仪表盘聚合移入 module Worker（`stats.worker.ts` + `stats-worker-client.ts` 的 `loadStatsDashboard`，无 Worker 环境回退主线程），沿用 D-211/D-212 的 content/vocab worker 模式；**输出与语义完全不变**。**不采用「非全部范围按 ts 读 reviews」**——统计页的「复习留存率（含全部）」与「连续天数」为常驻显示，按范围读会算错。实测入口 JS +1KB、新增 18KB 按需 chunk；统计页 worker 在真实浏览器加载正常。
- **依据**：`PERF-AUDIT.md`（环境/首屏/运行时/IDB/后端数据）、`OPTIMIZATION-RESULT.md`（前后对比与复测命令）。
- **验证**：`npm run check` 145 文件 / 848 项全绿；`stats-worker.test.ts` 覆盖 worker 接线与主线程回退；`vite build` + `prepare-pool-gz` + `prune-audio-core` 后 dist 104MB。
- **关联**：D-211、D-212、D-224、D-246、D-257。

#### D-314　听音连单词游戏（独立页 + 背单词专项入口）（2026-12-26）

- **背景**：用户要求新增「听音连单词」游戏化学习：每轮当前词库包随机 4 个词，左侧 4 个音频按钮（可重复播放），右侧 4 个打乱英文单词；点左侧听预生成发音，再点右侧配对；正确画连线、两项淡出并禁用、轻提示音；错误短暂错误态、低沉「咚咚」、取消选择可重配、计入现有错题本；4 组全配对后显示完成反馈并进入下一轮。
- **用户拍板（2026-12-26）**：① 独立入口 + 专项入口都放背单词页（分别进独立页/专项模式），首页不动；② 错题沿用 `WRONG_BOOK_ENTER_COUNT=3` 累计 3 次入本、连续 2 次正确移出（复用 `core/rules`）；③ 不写 FSRS、不写 reviews，只写 `cards.wrong*` 与 `events(words/listening-match)`；④ 抽当前词库包内全部有词音的词（含未学词，未学词按 `seen: 0` 建最小卡）；⑤ 同一轮同一词最多计 1 次错误；⑥ 当前包有词音词不足 4 个时提示换包、不开局。
- **复用与版权**：自用 PWA 按 D-107 不考虑版权；借鉴 `ClassManagementSuite` 的 `initMatchGame` 配对状态机与 `lt-audio-fx.js` 的 bad 音效参数、`word-matching-game` 的 `.word__paired` 淡出样式；不引入 React/jQuery/新依赖，改写为 Vue + 现有 `useWordAudioPlayer` / `feedbackSound` / `learning` 服务。
- **实现边界**：纯规则进 `src/core/listening-match.ts`；错题写入 `src/services/learning/listening-match.ts`（事务只碰 cards/events/packs/entries，opId 幂等）；连线用 SVG overlay + `getBoundingClientRect`，`ResizeObserver`/resize/scroll 重算；页面类名登记 `components.css`；路由 `/learn/:packId/listen-match`，底栏归「背单词」；页面清单同步 `scripts/lib/page-audit.mjs`、`scripts/check-ui.mjs`。
- **游戏化动效（文档驱动）**：完整交互与动效规格见 `docs/spec/18-听音连单词.md` §5–§6（状态机、M1–M12 动效清单、tokens 参数、reduced-motion 降级、验收 AC-LM01～AC-LM19）；页面实现按该册执行，动效复用现有 `opt-pop` / `opt-shake` / `star-pop` / `confetti-fall` / `result-check-draw` / `word-detail-play-ring` / `btn-ripple` 语言，新增仅以 `lm-` 前缀命名。
- **原型先行（2026-12-26）**：用户要求先完成 HTML 原型与文档再拍板；原型 `design/preview/2026-12-26-listen-match/index.html` + `README.md`（零 CDN、双模式、切包、不足 4 词空态、模拟错题本、M1–M12 动效、五档视口与待拍板问题）；产品页面样式 / 动效 / 路由 / 入口接线待用户拍板原型后按 spec 18 继续。
- **验证**：`npm run check` 全量通过；单测覆盖抽词/配对/错题幂等/入本与移出；未部署（真实部署需用户授权）。
- **关联**：D-107、D-170、D-278、D-286；`docs/spec/18-听音连单词.md`；`TASKS.md` T-233。

#### D-315　听音连单词：首屏选词库包 + 自动播第 1 音 + 多彩玻璃态动效升级（D-314 补充）（2026-12-26）

- **用户拍板（2026-12-26）**：① 进入听音连单词后**首屏先选词库包**，再进入游戏；② 选择列表列出**已安装 + 可下载词库包**（未安装包提示先到词库商店安装；已安装但不足 4 个有词音词的包置灰并提示；默认高亮背单词当前包）；③ 点「开始」时**自动播放左侧第 1 个音**（用户手势内可靠解锁音频；不自动选中），之后「下一轮」「重玩本轮」也自动播第 1 个音；④ 游戏内**切包后重新开局**（第 1 轮），错题仍按包记录。
- **视觉与动效升级**：用户反馈原型「太素、只有一种颜色、动效一般」，要求在设计规范内增加更多颜色、玻璃态与游戏化微动效；不改产品范围与数据口径。
- **设计规范扩展**：`docs/spec/14-UI设计规范.md` 新增 §2.14 游戏化多彩玻璃态扩展与 §2.7 游戏化时长档（`--dur-draw` 360ms / `--dur-loop` 2400ms / `--dur-celebrate` 1400ms）；复用现有 mint/sky/amber/violet/coral/gold 语义色与 `--glass-*` 令牌；色相按**位置/装饰**分配，不按词 eid 对应（避免颜色泄露配对答案）；内容卡静态玻璃、实时模糊仅外壳/浮层、环境层静态多彩极光（`--ambient-bg-game`），遵循 §2.13 与 reduced-motion / reduced-transparency 降级。
- **调研结论（2026-12-26）**：零新增依赖。现有 5 色玻璃令牌 + 7 组动画已覆盖；`motion-v@2.13.0` 依赖 `framer-motion`（虽经 `@nuxt/ui` 传递在 lock 中）不提升为直接依赖；`canvas-confetti@1.9.4` 为 ISC 许可、unpacked 92 KB，可选但原型不引；`@tsparticles/confetti` 895 KB 排除；`open-props` / `@radix-ui/colors` 只借鉴 token 结构不装包；H5P 为 GPL-3.0 仅可读样式。未核实项：gzip 体积、官方发布日期、gsap 条款全文、GitHub 活跃度（API 403）、`@vueuse/core` useSpring 导出、dist 主 chunk 现状。
- **原型迭代**：`design/preview/2026-12-26-listen-match/index.html` 升级为「选包首屏 + 多彩玻璃态 + M1–M18 动效 + 自动播第 1 音 + 切包重开」；用户拍板后再完成产品页面样式/动效/路由/双入口接线。
- **关联**：D-314、D-227、D-107；`docs/spec/14-UI设计规范.md` §2.7/§2.14；`docs/spec/18-听音连单词.md`；`TASKS.md` T-233。

#### D-316　听音连单词原型修正：真实词库包样式 + Phosphor 图标 + 全令牌无硬编码（D-315 补充）（2026-12-26）

- **用户反馈**：① 选包卡「词库包不是这样子的」——彩色竖条 / 光斑 / emoji 太 AI；② SVG 图标应使用开源图标库，不自己画；③ 完全符合设计规范，不硬编码颜色 / 时长 / 字号 / 圆角。
- **修正**：选包首屏改用真实词库包卡片 `.card.pack-card`（`pack-64@2x.webp` 封面 + `.pack__name` + `.pack__desc` + `.pack-card__chips` 状态 chip + 操作区；选中 `.card--current`）；使用 `pack-catalog.json` 真实包（`ket-core-parts` 82 / `bec-2` 2752 / `cet4-1` 1162 / `beishigaozhong-1` 226；可下载 `bec-3` / `beishigaozhong-10`），移除 3 词假包与彩色边条 / emoji；图标统一 Phosphor `@iconify-json/ph`（MIT）——产品 `<UIcon name="i-ph-speaker-high">` 等，原型内联真实 path；原型引用真实 `src/ui/tokens.css` + `base.css` + `components.css`，全部颜色 / 时长 / 字号 / 圆角 / 间距 / 阴影 / 玻璃 / 图标尺寸走语义令牌，断点只用 640 / 768 / 1024 / 1280；新增 `--dur-draw` / `--dur-loop` / `--dur-celebrate` / `--dur-stagger` / `--ambient-bg-game` 令牌（spec 14 §2.7 / §2.14 登记）。
- **不变**：玩法、选包流程（首屏选包、已安装 + 可下载、默认高亮背单词当前包）、自动播第 1 音、切包重开、错题与 FSRS 口径、M1–M18 动效语义。
- **关联**：D-315、D-314、D-227；`docs/spec/14-UI设计规范.md` §2.7/§2.14；`docs/spec/18-听音连单词.md`；`TASKS.md` T-233。

#### D-317　听音连单词首页定稿：只列已安装包 + 去词库商店；去模式切换；统一设计 + 三端 + 棋盘三轨（D-315 / D-316 补充）（2026-12-27）

- **用户拍板（2026-12-27）**：① 选词库包页只列**已安装**词库包，不再列出未安装包，给「去词库商店」链接（产品跳 `packs`）；② 去掉「独立游戏 / 背单词专项」模式切换，页面就是「听音连单词」的游戏首页（选包）与内页（玩法）；③ 首页与内页保持同一设计语言（共用页头玻璃卡 `.lm-page-hero`、真实 `.card.pack-card` 词库包列表、侧栏卡、按钮 / chip）；④ **不允许任何左侧彩色条**；⑤ 三端独立设计：移动端 `<768` 单列、平板竖屏 `768–1023` 主区 + 侧栏、平板横屏 `≥1024 landscape` 主区 + 更宽侧栏；⑥ 棋盘改三轨（左音频列 / 中间连线空隙 / 右单词列），右列宽度 56% / 44% / 36%，加大连线可视空隙、收窄单词列；⑦ 游戏内页游戏化视觉由另一会话单独做，本轮内页保持基础交互版。
- **设计依据**：`ui-ux-pro-max`（语义令牌、SVG 图标不用 emoji、44px 触控、移动优先、三端独立验证、reduced-motion、状态不只靠颜色）；沿用 D-316 的真实词库包 `.card.pack-card` + Phosphor 图标 + 全令牌；不新增依赖。
- **Playwright 自测（2026-12-27，五档截图 + 量测）**：375×667 / 412×915 / 768×1024 / 1024×768 / 1280×800 无横向溢出；375/412 单列 `sideDisplay=none` / `layoutDisplay=flex`，768/1024/1280 `sideDisplay=flex` / `layoutDisplay=grid`（452/268 与 696/268）；棋盘右列 175/196（56%）、182（44%）、289（36%），中间空隙 86/102/170/~290；`.pack-card::before/::after` 均 `none`（无左侧彩色条），选中态 `.card--current`；375 开始按钮在首屏 y=553；配对 2 组 2 条连线 / 4 端点 / 4 脉冲环；完成卡 24 片彩带 / 3 星；控制台 0 error。截图与 `report.json` 在会话临时目录（不进 Git）。
- **原型**：`design/preview/2026-12-26-listen-match/index.html` 第三版 + `README.md`；用户拍板后再按 `docs/spec/18-听音连单词.md` 完成产品首页 / 路由 / 入口接线（内页视觉另会话）。
- **关联**：D-314、D-315、D-316、D-227；`docs/spec/14-UI设计规范.md` §2.6.1/§2.14；`docs/spec/18-听音连单词.md`；`TASKS.md` T-233。

#### D-318　听音连单词：进入即游戏页 + 顺序出题 + 去音效开关 + 三端与视觉落地（D-317 修正）（2026-12-27）

- **用户拍板（2026-12-27 连续修正）**：
  1. **进入即游戏页**：从背单词页点「听音连单词」**直接用当前背单词词库包开局**（含自动播第一个音），不再每次先选包；仅当当前包「有词音的词 < 4」时落到「换词库」页并提示原因；「换词库」改为游戏内二级入口。**取代 D-315 / D-317 的「首屏先选词库包」**。
  2. **顺序出题**：进入自动播**当前**词的发音，用户**不需再点左侧喇叭**，直接点右侧对应单词；答对后自动播**下一个**词的音；左侧喇叭仍可点开重听；答错停在当前词可重试。**取代「点左听音再点右配对」**。
  3. **去掉反馈音效开关**：自用给孩子玩，反馈音效**常开**，顶栏不再有「反馈音效」开关。
  4. **三端独立设计**：移动端单列 / 平板竖屏主区 + 侧栏 / 平板横屏更宽主区 + 右辅助栏，须分别设计与验收。
  5. **视觉落地（原型）**：浅色「糖果」圆喇叭（彩色描边 + 彩色图标，非深色实心）、白底彩色「键帽」单词卡、四行之间**拉开间距**（不是把卡撑高）、内容**贴顶**（守 D-159，不做垂直居中）。
  6. **复核**：干净标签静置无自动配对（旧标签串读为误判），交互逻辑无自增 bug。
- **不变**：错题 3 入 2 出、不写 FSRS / reviews、抽当前包全部有词音词、同轮每词 1 错、M1–M18 动效语义、全令牌无硬编码、真实词库包样式、Phosphor 图标、无左侧彩色条。
- **原型**：`design/preview/2026-12-26-listen-match/index.html` 第四版 + `README.md`；三端截图（375 / 768 / 1024）已自测。
- **关联**：D-314、D-315、D-316、D-317、D-159、D-227；`docs/spec/18-听音连单词.md`；`TASKS.md` T-233。

#### D-319　听音连单词：换词库改底部弹层直接切换；新增「最快用时」记录与破纪录动效（D-318 补充）（2026-12-27）

- **用户反馈 / 拍板**：
  1. **换词库太绕**：原来点「换词库」跳整页选包再点「开始」，太麻烦。改为：游戏页「换词库」→ 弹出**底部选择抽屉**（`SheetShell`，列已安装词库），**点某个词库即直接切换并重开本局**（一步到位，不再跳整页、无需再点开始）；保留「去词库商店」；仅当某包「有词音词 < 4」时回退到整页提示换包。
  2. **最快用时记录 + 破纪录动效**：每个词库包记录「最快用时」（本机 `localStorage`，键 `ket2:lm:best:<packId>`，**不写 FSRS / 不进学习数据**）；一轮完成时若用时严格小于历史最快 → 判为破纪录：完成卡显示金色「新纪录！」徽章（弹入动效）+ 标题金色发光；否则显示「最快 Xs」。侧栏「当前词库」也显示最快用时。
- **不变**：错题 3 入 2 出、不写 FSRS / reviews、全令牌、Phosphor 图标、顺序出题、进入即游戏。
- **验证**：`npm run check` 全量 exit=0；对抗性集成测试 22/22（含换词库抽屉直接切换、重玩保留同词、下一轮新词、错误锁定、完成判定）；破纪录截图确认首次=新纪录、再次=最快用时。
- **关联**：D-318、D-227；`docs/spec/18-听音连单词.md`；`TASKS.md` T-233。

#### D-320　听音连单词：重练错词（错误重连）+ 错题按包 + 最快记录进备份 + 布局审阅修正（D-319 补充）（2026-12-27）

- **用户拍板 / 问题**：
  1. **重练错词（错误重连）**：取该词库包**全部有词音的错词**（`listWrongBook({ packId })`），每轮抽最多 4 个练；**不足 4 个就有几题练几题**（不凑非错词；1 个也能练这 1 对）。答对/答错沿用现有错题规则（连对 2 次移出），**不写 FSRS / reviews**。入口：完成卡 + 侧栏（移动端不放顶部工具行，避免拥挤）。
  2. **错题按词库包区分**：确认沿用 `cards` 的 `w:<packId>:<eid>` 键；重练只取当前包 `listWrongBook({ packId })`，不跨包混。
  3. **最快用时进备份**：从 `localStorage` 迁到 IDB `settings`（key `ket2:lm:best:<packId>`，经 service `getListeningBest/setListeningBest`）；`exportBackup/importBackup` 全量包含 `settings` → **备份/恢复/同步自动带上**（验证 `inBackup=true`、localStorage 无残留）。
  4. **UI/UX 审阅（ui-ux-pro-max + Playwright 三档）**：修布局错乱——移动端顶部工具行**单行**（词库 chip 可收缩省略 + 换词库按钮不折行），平板/横屏**隐藏顶部工具行改用侧栏**，完成卡按钮区 `flex-wrap` 居中、不溢出；三档 `scrollWidth===innerWidth`、0 console error。
- **不变**：错题 3 入 2 出、不写 FSRS、全令牌、Phosphor 图标、顺序出题、破纪录动效。
- **验证**：`npm run check` 全量 exit=0；三档截图量测干净；重练错词 / 备份包含最快记录 脚本通过；重练错词脚本造 3 错词→进入「错词重练」并练完。
- **关联**：D-319、D-318、D-227；`docs/spec/18-听音连单词.md`；`TASKS.md` T-233。

#### D-321　听音连单词：首页入口去重（只留学习工具一个入口）；移动端行高放大；平板精简重排（2026-12-27）

- **用户反馈**：① 背单词首页「听音连单词」出现两处（主卡下方「听音连线专项」行 + 学习工具磁贴），重复；② 移动端游戏页四行挤在一起、行高偏小；③ 平板端页面难看。
- **改动**：
  1. **单入口**：背单词页只保留「学习工具」区 `.card--tile`「听音连单词」磁贴入口，删除主卡下方「听音连线专项」`card--row` 行（D-314 的双入口收敛为单入口）。
  2. **移动端行高**：新增 `--lm-row: calc(var(--tap-btn) + var(--space-2))`（52 → 60），单词卡 `min-height` / 喇叭宽高同用；列间距 `--space-5` → `--space-6`（20 → 24）。
  3. **平板重排**：移除平板游戏页 `.lm-hero--game` 大页头（顶部栏已有品牌，重复）；侧栏宽度固定 `calc(var(--tap-opt) * 3 + var(--space-4))` = 202（768 主区 420 → 486；1024 主区 584 → 650）；平板 `--lm-row: calc(var(--tap-opt) + var(--space-2))`（62 → 70）、列间距 12 → 20；删除侧栏「规则」卡。
- **验证**：`npm run check` exit=0；Playwright 三档量测（375 行高 60 / 列距 24 / 卡片 346；768 主区 486 / 侧栏 202 / 行高 70；1024 主区 650）；背单词首页听音入口数=1；无横向溢出、0 console error。
- **关联**：D-314、D-317、D-318、D-320；`docs/spec/18-听音连单词.md`；`TASKS.md` T-233。

#### D-322　构建提速：dist 不再复制 public/content/audio 与 content/pool 源池（606MB / 3.3 万文件不进构建）（2026-12-27）

- **问题**：`NODE_OPTIONS= npm run build` 约 2.5 分钟，其中 `vite:prepare-out-dir` 104s（93%）。根因：Vite 默认 `copyPublicDir` 把整个 `public/`（916MB / 38,546 文件）先复制进 dist；其中 `public/content/audio` 606MB / 33,484 文件（D-257 后仅作 R2 上传源、不进 Pages）随后被 `prune-audio-core --apply` 删除；`public/content/pool` 222MB / 11 个历史版本也先全量复制，再由 prepare-pool-gz gzip 后裁到 1 个（8.3MB gz）。等于每次构建白复制 606MB + 222MB 再删。
- **决策**：
  1. `vite.config.ts`：`build.copyPublicDir: false`（dev server 仍正常服务 public）。
  2. 新增 `scripts/copy-public.mjs`：把 `public/` 复制到 `dist/`，跳过 `content/audio`、`content/pool`，其余照常。
  3. `scripts/prepare-pool-gz.mjs`：改为**直接从 `public/content/pool` 读取、只压缩「被引用」池版本**（pack-catalog + 包 manifest 的 pool.manifestPath + `DEFAULT_POOL_MANIFEST`）写入 `dist/content/pool`（`.json.gz` + manifest 带 `encoding/gzip` / `gzipBytes`）。
  4. `package.json` build 链：`vite build` 后接入 `node scripts/copy-public.mjs`；`prune-audio-core --apply` 保留为兜底（无 dist/content/audio 时只复制 404.html）。
- **验证（2026-12-27 实测）**：`NODE_OPTIONS= npm run build` 总耗时 **48s**（原约 2.5 分钟），`vite:prepare-out-dir` 4.5s（原 104s）；`prepare-pool-gz` 只压 1 个池（8.3MB，`prunedPoolVersions:10`）；dist 与优化前等价：**5,065 文件 / 104MB**、无 `dist/content/audio`、`dist/content/pool` 为 `2026.12.22.6.json.gz` + manifest、`index.html` / `sw.js` / `_headers` / `404.html` / `pack-catalog.json` / `changelog.json` / `media-index.json` / `packs` / `images` / `quiz` 齐全。
- **关联**：D-242、D-257、D-259；`vite.config.ts`、`scripts/copy-public.mjs`（新增）、`scripts/prepare-pool-gz.mjs`、`package.json`。

#### D-323　听音连单词：连对后隐现中文释义 + 大概内容（D-321 补充）（2026-12-27）

- **用户需求**：光听声音学不到什么；连接对了之后，用「隐现」方式提示中文和大概内容；交互上不增加点击。
- **实现**：
  - `MatchWord`（`src/core/listening-match.ts`）新增可选 `zh?` / `note?`，抽词时从词条带出：`zh`（中文释义，词池 24,079 全覆盖）、`note` 取 `kidZh`（儿童化解释，99.97%），没有则回退第一条例句（英文 + 中文）。
  - 答对时 `showHint(eid)`：在棋盘卡下方渲染 `.lm-hint` 玻璃条（单词 + 中文释义 + 大概内容），`lm-hint-fade calc(var(--dur-enter) * 4)`（2.4s）自动淡入淡出，`pointer-events: none` 不挡点击；`role="status" aria-live="polite"`；新一轮 / 换词库 / 卸载时清除定时器与提示；`prefers-reduced-motion` 下停用动画。
  - 错词重练走同一 `onRight` 路径，同样生效。
- **验证**：`npm run check` 全量通过（含 typecheck）；Playwright 375 / 768 实测：连对后提示显示（375 · 343×101、768 · 486×104，无横向溢出）、2.4s 后自动消失、0 console error。
- **关联**：D-318、D-321；`docs/spec/18-听音连单词.md`；`TASKS.md` T-233。

#### D-324　听音连单词：连对隐现提示——平板一行展示、手机三行（D-323 补充）（2026-12-27）

- **用户反馈 / UX 判断**：手机 343px 窄，一行放不下「单词 + 中文 + 大概内容」，竖排三行居中更好读；平板（≥768）提示条 486 / 650px 宽，竖排三行浪费空间，应横排一行（太长时自动折行居中，不截断）。
- **实现**：`@container app (min-width: 768px)` 内 `.lm-hint { flex-direction: row; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: var(--space-1) var(--space-3); padding: var(--space-2) var(--space-4); }`；手机基础规则保持 `flex-direction: column`。
- **验证**：Playwright 复测：768 提示条 486×43（原 104 三行 → 一行）、375 保持 343×101（三行）；无横向溢出、2.4s 自动消失、0 console error；`npm run check` 148 文件 / 862 项全过。
- **关联**：D-323、D-321；`docs/spec/18-听音连单词.md`；`TASKS.md` T-233。

#### D-325　听音连单词：连对提示去重（基础词池 kidZh 与 zh 重复时改用例句）（D-324 补充）（2026-12-27）

- **问题**：四级词库提示条出现两行相同中文（`adj. 无穷的，无限的` / `无穷的，无限的`）。根因在**基础词池数据**：24,079 条里 19,959 条（约 83%）的 `kidZh` 与 `zh` 完全相同（仅少词性前缀），不是排版问题。
- **实现（展示层去重，不改内容池）**：`core/listening-match.ts` 新增 `normalizeZhText` / `hintZhOf` / `hintNoteOf`；`kidZh` 归一化后与 `zh` 相同 → 改用第一条例句（英文 + 中文）；没有例句则不显示第二行；不同则保留 `kidZh`。
- **验证**：core 单测 12 项通过（含 5 项提示文本用例）；四级词库实测 `protest`（`zh="n. 抗议"`、`kidZh="抗议"`）提示改为例句「Residents held a peaceful protest… 居民在市政厅外…」，不再重复；`npm run check` 148 文件 / 867 项全过。
- **关联**：D-323、D-324；`docs/spec/18-听音连单词.md`；`TASKS.md` T-233。

#### D-326　词库商店去重：同考纲只保留一套（taxonomy `hidden`，保留内容包不删）（2026-12-27）

- **问题**：商店 83 个词库包里有大量类同：四级 3 套（真题核心 / 正序版 / 新东方）、六级 3 套、考研 3 套、初中/高中各 2 套、专四/专八各 2 套、BEC/GMAT/GRE/IELTS/SAT/TOEFL 各 2 套，词表重叠率 47%–97%。
- **决策**：同一考试只保留一套、**权威优先**（真题核心/真题高频 > 正序版 > 新东方）；`content/source/pack-taxonomy.json` 给重复包加 `"hidden": true`（17 个：cet4-2/3、cet6-2/3、kaoyan-2/3、chuzhong-3、gaozhong-3、level4-2、level8-2、bec-3、gmat-3、gre-3、ielts-3、sat-3、toefl-3、ket-core）；`content/scripts/build-pack-catalog.mjs` 校验 `hidden` 并在生成商店目录时跳过（报告 `hiddenDetail`）；**内容包本身不动**（版本不可变），已安装用户仍能在商店看到本地包（`listAvailablePacks` 本地兜底）。
- **验证**：`node content/scripts/build-pack-catalog.mjs` → published 66 / hidden 17；商店实测四级只剩「四级真题核心词（正序版）」、六级只剩「六级真题核心词（正序版）」；`npm run check` 148 文件 / 867 项全过。
- **关联**：D-100、D-101、D-107；`docs/spec/06-内容包与Part.md`；`TASKS.md` T-233。

#### D-327　3D 图标与 2D 图标分工及生成规范（2026-12-27）

- **问题**：全站盘点（`delivery/icon-audit-20261227/report.html`）发现 126 种图标、229 个 UIcon 插槽中，3D 柔光图标只铺到首页与三模块入口；功能入口（15 处）、词卡锚点（23 处）、成绩 KPI（7 处）、音频大按钮（14 处）、导航模块标识（2 处插槽）仍用 2D 线性 Phosphor，甚至「词汇表 / 错题本 / 词库商店 / 奖牌」出现 3D 与 2D 双版本并存；原 `docs/spec/14` §2.11 的分工口径已与现状冲突。
- **决策**（用户 2026-12-27 确认样例与规范后授权全量实施）：
  1. **分工**：功能入口（`.tileicon` 44px）、词卡信息锚点（`.wordcard__icon` 24px）、成绩 KPI（28px）、音频/麦克风大按钮（44/132px）、底部导航与侧栏模块标识（22–24px）统一使用 3D 图标；方向/操控符号、状态提示、数据/动效图形保留 2D Phosphor。禁止把 2D 线框塞进彩色方块，禁止全站 3D 化。
  2. **风格**：沿用 D-085 与 §2.9「3D 柔光渲染」——深墨玉 `#0D3B2E` + 薄荷 `#A7E3C6` + 暖金 `#E0A526` + 奶白 `#FFFFFF`、极浅薄荷渐变底 `#EAF4EE→#FFFFFF`、单一主体居中、顶部柔光 + 底部柔和投影、圆润倒角无描边；无文字/字母/数字/logo/水印。
  3. **生成与交付**：必须同时传 ≥2 张基准图（`flashcards/exam/reading/speaking@2x.webp`）参考生成；已有 3D 资产优先复用，禁止同概念重复造图；命名 `<name>-<显示尺寸>@1x|2x.webp`、`@2x` 真实 2 倍像素、一图一用、WebP 质量 0.86、≤300KB；登记 `assets/generated/NOTICE-generated-images.md`。
  4. **文档**：修订 `docs/spec/14-UI设计规范.md` §2.8「图标」、§2.9「3D 图标硬规则」、§2.11「图标与插画的分工」；规范全文见 `delivery/icon-audit-20261227/ICON-3D-SPEC.md`。
- **验证**：**未实施，已由 D-328 撤销**（2026-12-27 当日回滚）。
- **关联**：D-085、D-128、D-227；`docs/spec/14-UI设计规范.md` §2.8/§2.9/§2.11；`assets/generated/NOTICE-generated-images.md`；`delivery/icon-audit-20261227/report.html`。

#### D-328　撤销 D-327 的图标替换实施；3D 图标升级降级为「先验收后落地」提案（2026-12-27）

- **背景**：D-327 授权后当日批量生成 67 套 3D 图标并替换 88 处。实测发现模型不支持原生透明底，改用本地色差抠图后成品出现边缘残底、锯齿、投影残片，24/28px 档轮廓糊化；且为追求替换数量，覆盖了 22 个原有可用资产（`flashcards` / `exam` / `reading` / `speaking` / `vocab` / `wrongbook` / `pack` / `pack-64` / `medal` / `calendar` / `emptyshelf-96` 的 `@1x`/`@2x`）。用户判定「太丑」，要求停止并另想办法。
- **决策**：
  1. **撤销实施**：全部图标替换回滚到 D-327 之前的状态——22 个原始资产从 git 恢复，代码中 3D 图标引用全部回到 Phosphor（含导航、词卡锚点、KPI、音频/麦克风按钮、宠物徽章、听音连单词页），`docs/spec/14` 的 3D 图标条款回退；新增的 134 个图标文件保留在 `assets/generated/` 但**未接入、不得引用**。
  2. **禁止本地抠图**：3D 图标**不得**用色差/阈值抠图去底；需要透明底时只能用支持 alpha 输出的生成能力，或直接沿用模型原生的统一浅底 + 容器圆角裁切。
  3. **先验收后落地**：任何图标升级必须先出 3–5 枚成品，在手机 / 平板竖屏 / 平板横屏三端用 Playwright 有头浏览器截图目检，用户确认「更好看」后才允许批量生成与替换；未验收不得改产品代码。
  4. **不得为替代而替代**：判定标准是页面观感，不是替换数量；同屏冲突优先，≤22px 操控与状态符号保留 2D。
- **验证**：回滚后 `src/` 内无 `assets/generated/*-{22,24,28,44,132}@*.webp` 引用；`git status` 中 `assets/generated/` 只剩新增未跟踪文件，无已跟踪资产被改动。
- **关联**：取代 D-327 的实施部分；`delivery/icon-audit-20261227/`（盘点报告、样例、回滚脚本）。

#### D-329　学习内容与程序分离：内容全部经 R2 公共域分发，Pages 只留应用壳与 changelog（2026-12-27）

- **背景**：词库包、词池、词图、音频已托管 Cloudflare R2（D-257），但构建仍把内容复制进 Pages，新增内容必须重新部署前端；五个 catalog 与 4,806 个不可变对象已上传并完成引用/结构审计。
- **决策**：
  1. **统一内容根**：`src/platform/content-base.ts` 是唯一读取 `VITE_CONTENT_BASE` 的出口；`contentUrl()` 把旧 `/content/...` 路径映射到内容根（未配置时保持 `/content`，行为不变），绝对 URL 原样返回；`src/platform/audio-base.ts` 继续只负责音频基址。
  2. **生产配置**：`VITE_CONTENT_BASE` 与 `VITE_AUDIO_BASE` 同为 `https://ket2-audio.supersu.ccwu.cc`（本机 `.env.local`，gitignored；换机器或远程构建必须显式配置，否则回退 `/content`）。
  3. **Service Worker 缓存**：只缓存 R2 同源白名单目录 `/w/ /e2/ /passage/ /s/ /q/ /img/`（`content-media-v1`，20000 条 / 90 天）与内容域 `/images/`（8000 条 / 30 天）；catalog、`packs/`、`pool/` 不进 SW 缓存（catalog 必须回源）。
  4. **发布工具**：`scripts/content-r2-stage.mjs` 生成清单（清单引用源文件 + 派生 pool gzip，不复制 290MB）；`scripts/content-r2-upload.mjs` 默认 dry-run、SHA256 增量、catalog 最后发布，且发布前对清单内**全部不可变对象**做 HEAD 门禁（失败即跳过 catalog）。
  5. **兼容**：Pages `/content/**` 在兼容期内保留不删；`/content/changelog.json` 永久留在 Pages（`no-cache`）；旧 PWA 通过 SW 升级自动接管，`content-media-v1` 跨版本保留。
- **验证**：0.1.81 已部署（deployment `caf1c9ee`）；真实 Chrome 线上回归：SW activated、首装 24,079 词、17 个 R2 请求全 200、预热 244 条、离线 `images/`·`img/`·`w/` 全 200、`#/learn/:packId/listen-match` 正常；`npm run check` 152 文件 / 932 项通过。
- **关联**：D-257、D-239、D-242、D-322；`scripts/content-r2-stage.mjs`、`scripts/content-r2-upload.mjs`；`delivery/r2-deploy-preflight-phase4e.md`、`delivery/r2-deploy-release-phase4f.md`。

#### D-330　平板端可读性与听音连单词对称布局：答错/答对语义色不被禁用态覆盖 + 棋盘两列等宽（2026-12-27，用户反馈）

- **状态**：已实施（2026-12-27）。`src/ui/components.css`、`src/ui/patterns.css`、新增 `src/ui/pages/tablet-ui-fixes.test.ts`（2 项）。**未部署**。
- **背景**：用户 2026-12-27 反馈两点：①「真题页里面，平板端的错误提示，根本看不清」；②「背单词页，听音连单词平板端左右都不对称，页面很难看，为啥不能对齐卡片」。
- **根因（实测）**：
  1. **答错变灰**：练习模式答错后该选项同时带 `is-wrong` + `disabled`；`components.css` 后部的 `.opt:disabled { opacity: 1; background: var(--color-surface-sunken); color: var(--color-text-subtle); }` 与 `.opt.is-wrong`（coral-100 底 + coral-900 字）同特异性且后声明，把红底红字洗成灰底灰字（实测 color `rgb(88,100,95)`、bg `rgb(242,245,243)`，只剩 1.43:1 的极淡粉边）——几乎看不出选了哪项。答对（`is-correct`）同理。另 `patterns.css` 的 `.learn-col .opts:not(.opts--image) .opt:nth-child(n) .opt__key` 四色字母徽标（小屏/容器 <1024）盖过 `.opt.is-wrong .opt__key`。
  2. **棋盘左右失衡**：听音连单词 768+ 棋盘三轨 `var(--lm-row) / 1fr / 36–44%`，1024 横屏实测左列 70px（x 137–207）、右列 222px（x 531–753）、中间空白 323px；768 竖屏 70 / 199 / 空白 183。`.lm-layout` 为 `align-items: start`，主卡 374 高 vs 侧栏 398 高，底不齐。
- **决策**：
  1. `.opt:disabled` 收窄为 `.opt:disabled:not(.is-wrong):not(.is-correct)`——仅普通禁用项保持灰色；答错/答对仍走原 `.opt.is-wrong` / `.opt.is-correct` 语义容器。
  2. 字母徽标同理：`components.css` 的 `.opts--single .opt:nth-child(n) .opt__key` 三色徽标（真题）与 `patterns.css` 同一 `@container app (max-width: 1023px)` 块的四色徽标（小屏）盖过 `.opt.is-wrong .opt__key`；分别在其后补 `.opts--single .opt.is-wrong/.is-correct .opt__key`（components.css）与 `.learn-col .opts:not(.opts--image) .opt.is-wrong/.is-correct .opt__key`（patterns.css），语义色：错 coral-200 底 + coral-900 字、对 mint-200 底 + brand-900 字。
  3. 听音连单词 768+：`.lm-layout { align-items: stretch }`；`.lm-card` 改两列等宽 `minmax(0, 1fr) minmax(0, 1fr)`（gap/padding `var(--space-5)`）；`.lm-col--right { grid-column: 2 }`；`.lm-main-col > .lm-card { flex: 1 1 auto }` 让主卡吃满主列高度与侧栏底对齐；`--lm-row` 提到 `calc(var(--tap-opt) + var(--space-4))`（70→78，喇叭/单词同步）；1024 横屏块只保留 `lm-content` 与 `lm-layout` 间距，不再覆盖棋盘为三轨。
- **不改**：手机档（<768）棋盘保持不变；`.opt` 其余状态（`is-picked`、普通 disabled）与既有语义 token 不变；不新增依赖。
- **验证（2026-12-27 实测）**：
  - 听音连单词（真实 dev + fixture）：1024 → `.lm-card` 650×414、左右两列各 **296px** 等宽、侧栏 202×414 与主卡同高底对齐；768 → 左右各 **214px**、主卡/侧栏同为 414 高。截图 `tests/results/ui-fix-20261227/listen-match-{1024,768}-after.png`。
  - 真题练习答错（1024）：`.opt.is-wrong`（disabled）计算样式 color `rgb(122,31,20)`、bg `rgb(253,236,233)`、键帽 bg `rgb(245,207,200)` color `rgb(122,31,20)`；答对 `rgb(8,41,31)` / `rgb(234,244,238)`；普通禁用仍灰。截图 `tests/results/ui-fix-20261227/exam-practice-1024-wrong-after.png`。
  - `npm run check:css` 通过；定向 `tablet-ui-fixes.test.ts` 2 项 + `exam-reading-speaking-unify.test.ts` 5 项通过；全量 `npm run check` 结果见 T-235。
- **关联**：D-292（答错只标红可重选）、D-312 / D-314～D-326（听音连单词）、spec 14 §状态；T-233、T-235。

#### D-331　真题「看解析」右栏可滚动 + 听音连单词竖屏（768–1023）单列吃满高度（2026-12-27，用户反馈）

- **状态**：已实施（2026-12-27）。`src/ui/patterns.css`、`src/ui/components.css`、`src/ui/pages/tablet-ui-fixes.test.ts`、`docs/spec/18`、`docs/spec/14`。**未部署**。
- **背景**：用户 2026-12-27 反馈：①「真题部分的，看解析这个也是有问题的，你看看显示不齐全」；②「听音练单词这个，竖屏还是太空荡荡了。没有其他办法吗？譬如改为单列/右侧放在最上面？这样下面的就占据更多的位置？」
- **根因（实测）**：
  1. 横屏（≥1024 landscape）`.learn-main:has(.qcard) { overflow: hidden }` + 左卡 `.qcard { max-height: 100%; overflow-y: auto }`，但右栏 `.qcard__side` 没有滚动；点「看解析」展开后右栏高于可用高度被裁掉下半截（实测 clientHeight 578 / scrollHeight 599，解析底被切）。
  2. 听音连单词 768 竖屏仍用「主区 486 + 右侧栏 202」两栏：棋盘被挤窄、下方约 400px 留白。
- **决策**：
  1. 横屏 `.learn-col:has(> .qcard) > .qcard__side` 增加 `min-height: 0; max-height: 100%; overflow-y: auto;`（与左卡同口径，超出时右栏自己滚，解析完整可达）。
  2. 听音连单词：主区 + 侧栏两栏只在 **`≥1024 landscape`** 启用（`.lm-status--main/.lm-head-tools` 隐藏、`.lm-layout` 两列 grid、`.lm-side { display:flex }` 移入 1024 landscape 块）；**768–1023 竖屏改单列**：工具行 + 状态条回到顶部，棋盘独占整宽（704），无右侧栏。新增 `@container app (min-width: 768px) and (max-width: 1023px)` 块：`.lm-content/.lm-layout/.lm-main-col` 纵向 `flex: 1`、`.lm-col { justify-content: space-evenly }`，棋盘纵向吃满剩余高度、四行均分。
- **验证（2026-12-27 实测）**：768 竖屏 → 棋盘卡 704×792、左右两列各 323、四行 y≈280/454/628/801 均分、`sideDisplay none`、`statusMain flex`、`headTools flex`、`bodyH === viewportH 1024`；1024 横屏保持两栏（卡 650×414、左右各 296、side flex）。真题「看解析」→ `.qcard__side` `overflow-y: auto`、滚动后解析完整进入视口（底 667 < 底栏 684），截图 `tests/results/ui-fix-20261227/`（`listen-match-768-d331b.png`、`exam-explain-1024-after.png` / `-scrolled.png`）。
- **关联**：D-292、D-296、D-330、D-322；T-235、T-236；spec 18 §4、spec 14 三端布局表。

#### D-332　听音连单词平板竖屏（768–1023）改「紧凑积木式居中」、控件放大到平板尺寸（2026-12-27，ui-ux-pro-max 诊断；取代 D-331 的纵向拉伸形态）

- **状态**：已实施（2026-12-27）。`src/ui/components.css`、`src/ui/pages/tablet-ui-fixes.test.ts`、`docs/spec/18`、`docs/spec/14`。**未部署**。
- **背景**：用户 2026-12-27 反馈 D-331 后的 768 竖屏「太丑了」，要求用 `ui-ux-pro-max` skill 诊断。
- **诊断（ui-ux-pro-max 本地检索）**：产品类型命中 **Kids Learning (ABC & Math)** → 推荐风格 **Claymorphism + Vibrant & Block-based**（soft 3D / chunky / 厚边 3–4px / 圆角 16–24px / 双阴影 / 糖果色）；触控规则要求相邻目标 ≥8px 间距、最小 44px。对照 D-331 实现：棋盘被硬拉成 792 高整屏卡片、4 个 78px 控件被 `space-evenly` 撑出 100–170px 间距 → **控件偏小 + 行距过大 + 顶上留白 ~170px，空散不像积木**；顶部工具行/状态条仍为手机尺寸（小 chip、小按钮、小进度点），768 宽上显小气。
- **决策**（取代 D-331 竖屏形态，横屏两栏与真题解析滚动不变）：
  1. 竖屏不再纵向拉伸：去掉 `flex: 1 1 auto` / `justify-content: space-evenly`，改 `.lm-content { justify-content: safe center }`（溢出退贴顶）、`.lm-layout/.lm-main-col > .lm-card { flex: 0 0 auto }`，棋盘为**紧凑积木式卡片**整体居中。
  2. 控件放大到平板尺寸：`--lm-row: calc(var(--tap-opt) * 2 + var(--space-2))`（62 → 132）、单词字号 `--fs-h1`、喇叭图标 `calc(var(--icon-lg) + var(--space-2))`（28 → 36）、内边距 `--space-6 / --space-5`、列距 `--space-6`、行距受控 `--space-5`。
  3. 顶部工具行/状态条同放大：按钮 `min-height: var(--tap-min)`、chip 加大、进度点 `--space-4`、轮次/最快字号 `--fs-body`。
- **验证（2026-12-27 实测）**：768 竖屏 → 棋盘卡 704×638、左右各 323、四行 y≈290/442/594/746（行距 ~20）、喇叭 133px、内容起 y≈161（居中、上下留白均衡），`sideDisplay none`、`statusMain flex`、`headTools flex`、无横向溢出、0 console error。截图 `tests/results/ui-fix-20261227/listen-match-768-d332.png`。`npm run check:css` 通过（1630 块 / 0 裸 px / 0 未登记 !important）；`tablet-ui-fixes.test.ts` 断言更新为「紧凑居中 + 平板放大」并 4/4 通过。
- **关联**：D-317 / D-318 / D-321 / D-324（布局与令牌）、D-330（两列等宽）、D-331（横屏两栏 / 解析滚动保留）；T-236、T-237；spec 18 §4 / AC-LM31、spec 14 三端布局表。

#### D-333　Part 复习状态、按 Part 复习与复习轮次标记（2026-12-28，T-234 实施；原 spec 暂记为 D-317，按最大编号 +1 顺延）

- **状态**：已实施（2026-12-28）。`src/core/part.ts`、`src/services/content/catalog.ts`、`src/services/learning/queue.ts`、`src/services/learning/session.ts`、`src/services/learning/part-review.ts`、`src/ui/pages/PartsPage.vue`、`src/ui/composables/useLearningSession.ts`、`src/core/sync-merge.ts`、`docs/spec/01-背词.md`、`docs/spec/12-前端UI设计.md`。**未部署**。
- **背景**：用户 2026-12-26 反馈——所有 Part 首答到 100% 后开始第二轮复习，Part 列表仍全显示 100%，分不清哪些 Part 已复习 / 未复习；用户拍板 A+B+C（只读展示 + 按 Part 复习 + 轮次标记）。调研见 `delivery/research/2026-12-26-Part复习状态与分组复习调研.md`（本地物，不进 Git）。
- **决策**：
  1. **只读展示（A）**：`getPackDetail` 基于已读 cards + `partProgress:<packId>` 计算每个 Part 的「待复习 N」（`state≠New && due≤now`，与 `buildReviewQueue` 同口径）、「已掌握 X/Y」（`masteryBucket`，state=2）、本轮状态（`lastReviewedAt >= roundStartedAt` → 本轮已复习，否则本轮未复习；未开始轮次时只显示完成状态）。只读，不改任何卡片。
  2. **按 Part 复习（B）**：`buildReviewSessionPlan` 支持可选 `partId`，只收该 Part 的到期卡（排序、`revLimit`、FSRS 语义不变；不传 `partId` 行为不变）；路由 `kind=review&part=<partId>`；入口在 Part 卡片「复习这个 Part · 到期 N 词」，到期 0 显示「暂无到期词」且不进入空会话。`buildDrillSessionPlan` / `useLearningSession` 同步透传 `partId`。
  3. **轮次标记（C）**：`partProgress:<packId>` 记 `roundStartedAt?`，各 Part 记 `lastReviewedAt?`、`reviewCount?`；「开始新一轮复习」服务 `startReviewRound` 写 `roundStartedAt = now`（可逆、不删数据、不写 FSRS）；带 `partId` 的 review / drill 会话完成时写 `lastReviewedAt = now` 且 `reviewCount + 1`（drill 仍零 FSRS、不写 review、不改掌握度）。Part 列表顶部显示「本轮复习 X/Y」+「开始新一轮复习」按钮；默认高亮改用 `pickFocusPartId`（进行中 → 第一个未完成 → 到期最多 → 第一个 Part）。
  4. **同步 / 备份兼容**：`mergePartProgress` 合并 `roundStartedAt / lastReviewedAt / reviewCount`（取较大值，不丢字段）；`backup.ts` 的 `partProgress` 校验保持只要求 `k / packId / parts`，新字段随记录原样往返。
- **验证（2026-12-28）**：单测 `src/core/part.test.ts`（10 项，含 due 数字/字符串/无效值、round 状态、全 100% 默认高亮）、`src/services/learning/queue.test.ts`（Part 过滤 / 无到期 / 整包不受影响）、`src/services/learning/session.test.ts`（review/drill 带 partId 写 lastReviewedAt/reviewCount 且零 FSRS）、`src/core/sync-merge.test.ts`（新字段合并）、`src/ui/pages/parts-restart.test.ts`；`npm run check` 全量通过。**未部署**。
- **关联**：D-202、D-234、D-333；`docs/spec/01-背词.md` §2.3/§5.3、`docs/spec/12-前端UI设计.md` §4.5；`TASKS.md` T-234。

#### D-334　G5 3D 小镇听音送货接入（2026-12-28，T-231 二期）

- **状态**：已实施（2026-12-28），**未部署**。`public/game/town-3d/`、`src/ui/pages/Town3DPage.vue`、`src/core/town-3d.ts`、`src/services/game/town-3d.ts`、`src/shell/router.ts`、`src/ui/pages/WordsPage.vue`、`src/ui/App.vue`、`src/ui/components/AppTabbar.vue`、`vite.config.ts`、`scripts/lib/page-audit.mjs`、`scripts/check-ui.mjs`。
- **背景**：T-231 二期（G5）落地 3D 小镇听音送货。原型 `design/preview/2026-12-26-games/town.html` 已由用户验收；LittleBuilders 未开源、无法提取 `town.mjs`/`island.ts`，按用户口径自研 Three.js 场景。
- **决策**（延续 G1 的隔离与数据边界；D-335 已解除自我设限）：
  1. **iframe 隔离**：`public/game/town-3d/index.html` 由原型改写（去掉宿主外壳、packs.js 与本地 localStorage 进度），只保留 3D 舞台与任务面板；vendor 为本地 `three.min.js`(r128) + `OrbitControls.js`，CSS 为 ket2 `tokens/base/components.css` 本地副本。
  2. **宿主供词**：`Town3DPage.vue` 读 `currentPackId` 对应词库包 → `getEntry` + `getWordMedia` → `dedupeTownWords` 过滤为「有图有音」最多 30 词 → `postMessage` launch；iframe 只做 3D 场景 / 听音二选一 / 送达动画 / 进度回传。
  3. **进度记录**：`localStorage` 键 `ket2:game:town-3d:<packId>`（`packId / delivered / bestStreak / lastPlayedAt`，取历史最大值）；不写 IDB / FSRS / 备份；`localStorage` 不可用不影响运行。
  4. **入口与导航**：背单词页学习工具磁贴「小镇听音送货」（`i-ph-truck`）；路由 `/learn/:packId/town-3d`（name `town3d`）；`App.vue` `RAIL_WORDS_ROUTES` 与 `AppTabbar.vue` `WORDS_SUBPAGES` 归属背单词。
  5. **离线**：`vite.config.ts` 的 `runtimeCaching` 增 `/\/game\/town-3d\//` → `game-assets-v1`（CacheFirst，maxEntries 40 / 30 天），不进预缓存；`navigateFallbackDenylist: [/\/game\//]` 已覆盖。
- **验证（2026-12-28）**：`npm run check` 全量通过（158 文件 / 963 项）；`NODE_OPTIONS= npm run build` 通过、`check:pwa` 通过（entries 12 / forbiddenHits []）；Playwright 本地 preview 实测：入口 → 介绍页（可用词数 30）→ 开局（LAUNCH 30 词、choices 2）→ 答对送达（delivered 1、streak 1、反馈「送达成功！」）→ localStorage `ket2:game:town-3d:ket-core-parts` 写入 → 答错（streak 归零）→ 0 console error；五档视口 375/412/768/1024/1280 均无横向溢出、能开局。**未部署**。
- **关联**：D-312（游戏模块）、D-333；`docs/spec/17-游戏模块.md`；`TASKS.md` T-231。

#### D-335　解除游戏模块自我设限：好玩好看优先，不设依赖/素材/体积上限（2026-12-28，用户拍板）

- **状态**：已生效（2026-12-28）。取代 D-312 第 4 条、D-334 开头「不新增 npm 依赖」及 `docs/spec/17-游戏模块.md` / `PRODUCT.md` §3.10 / `TASKS.md` T-230·T-231 / 原型文档中的相关自我设限表述。
- **背景**：用户 2026-12-28：「不要考虑额外文件和体积，最重要好玩好看。别受限！而且这个我们自己玩的，别考虑版权问题！」「把这些约束去掉，为啥要自己限制自己！文档里面也别有这些！」
- **决策**：
  1. 游戏模块以「好玩好看」为第一目标：**可按需引入 npm 依赖（含 three）、可按需使用 LittleBuilders / cakehu-3d 的模型、图片、音频与代码素材；不设体积上限，不为「离线 / 零 CDN / 轻量」牺牲体验。**
  2. 保留的数据边界：不写 IDB / FSRS / 备份，游戏记录仍走 `localStorage` 的 `ket2:game:*`；不对外分发（D-107 家庭自用边界）。
  3. 文档同步：`docs/spec/17-游戏模块.md`、`PRODUCT.md` §3.10、`TASKS.md` T-230 / T-231、`design/preview/2026-12-26-games/README.md`、`design/preview/2026-12-27-game-plan/index.html`、`design/preview/2026-12-27-game-tech-audit/index.html` 的约束措辞已改写或删除；代码注释与 changelog 同步。
- **关联**：D-107、D-312、D-334；`docs/spec/17-游戏模块.md`；`TASKS.md` T-230 / T-231。

#### D-336　游戏视觉升级（第一轮）：GLB 车辆 + 场景美化 + 介绍页封面 + 结算星级（2026-12-28）

- **状态**：已实施（2026-12-28），**未部署**。落实 D-335「好玩好看优先、不自我设限」。
- **外部参考（先搜成熟方案，不造轮子）**：three.js 官方 examples、polyfork-catalog 低多边形模型库、`threejs-game-ui-designer` HUD 规范、Noun Town / Lingo Town 等 3D 英语小镇游戏；使用 three r128 官方 `GLTFLoader`（下载到 `public/game/town-3d/vendor/GLTFLoader.js`）。
- **素材**：复用已取得的 LittleBuilders 资源——`CementTanker.glb`（送货卡车，1.9MB）、`WheelLoader.glb`、`art/town.png`（小镇 3D 渲染图，用作介绍页封面）；连连看封面用真实棋盘截图 `public/game/word-connect-3d/art/cover.png`。
- **改动**：
  1. 小镇 3D 场景（`public/game/town-3d/index.html`）：GLB 送货卡车替换几何卡车（失败回退）；渐变天空（CanvasTexture）+ 7 组漂移云 + 外圈远山 + 26 朵花 + 随昼夜变色的太阳/月亮；送达时居民位置爆出金色/薄荷粒子（`burstAt`）。
  2. 两个介绍页加封面图（`.wc-cover`，桌面 `max-height:220px` / 手机 `120px`，保证「开始」按钮在首屏内）。
  3. 连连看结算页升级：大分数（`--fs-num`）+ 3 星评级（`--color-accent-gold`）。
  4. 修：`.wc-score` 用 `--lh-flat` 令牌（不裸 `line-height`）；相关文件行尾保持 LF。
- **验证（2026-12-28）**：`npm run check` 全量通过（158 文件 / 963 项）；`NODE_OPTIONS= npm run build` 通过；Playwright 实测 GLB 卡车加载成功（`truck.children=7`、`THREE.GLTFLoader=true`）、云/太阳月亮在外、五档天空/远山无穿模；介绍页封面加载成功（小镇 1983×793、连连看 912×672）、「开始」按钮三端首屏内；结算页 3 星 + 大分数。**未部署**。
- **关联**：D-312、D-334、D-335；`docs/spec/17-游戏模块.md`；`TASKS.md` T-231。

#### D-337　游戏独立成顶层 tab + 游戏中心切词库包 + 新增翻牌记忆/听音辨图（2026-12-28，用户拍板）

- **状态**：已实施（2026-12-28），**未部署**。`src/services/settings.ts`、`src/services/content/catalog.ts`、`src/shell/router.ts`、`src/ui/App.vue`、`src/ui/components/AppTabbar.vue`、`src/ui/pages/GameHubPage.vue`、`src/ui/pages/MemoryMatchPage.vue`、`src/ui/pages/ImageChoicePage.vue`、`src/core/memory-match.ts`、`src/services/game/{memory-match,image-choice}.ts`、`src/ui/components.css`、`scripts/check-ui.mjs`、`scripts/lib/page-audit.mjs`、`docs/spec/14` §4.3、`docs/spec/17` §1/§2。
- **背景**：用户 2026-12-28 明确「游戏页面要单独出来，在导航条也有一个，不要和背单词挤在一起」「我们的游戏的基础就是利用不同的词库包进行游戏」「调研方案里还有很多小游戏」。此前 G1/G5 入口挂在背单词页学习工具、词库沿用 `currentPackId`（D-334）。
- **决策**（在 D-334 / D-336 基础上，修订 D-179 六项 tabbar 与 D-334 的「沿用 currentPackId」口径）：
  1. **游戏独立成顶层 tab**：底部 tabbar 与横屏 rail 由六项改七项，新增「游戏」（`i-ph-game-controller`），位置在「背单词」后；游戏中心 `/games` 显示底栏，具体游戏页（沉浸）隐藏。
  2. **游戏中心页** `GameHubPage.vue`（`/games`）：顶部词库包下拉（`listAvailablePacks` 已安装包）+ 游戏卡片网格（单词连连看 / 小镇听音送货 / 听音连单词 / 翻牌记忆 / 听音辨图）+ `soon` 预留位；切包只影响游戏，不动背词。
  3. **切包独立指针**：`settings` 新增 `currentGamePackId`，`catalog` 新增 `getGamePackId`（未设置或指向未安装包时回退 `getCurrentPack`）与 `setGamePackId`（只写游戏指针，**不调 `setCurrentPack`**）；含单测。
  4. **游戏路由迁到 `/games/:packId/*`**：`wordConnect3d` / `town3d` 从 `/learn/:packId/*` 改到 `/games/:packId/*`，`goBack` 回游戏中心；`WordsPage` 移除两个 3D 磁贴（听音连单词保留为学习工具，游戏中心另列入口）。
  5. **新增两个纯 Vue + CSS 的 2D 小游戏**：**翻牌记忆（G3）** `src/core/memory-match.ts`（每词拆英文卡/中文卡、同 eid 不同面配对、至少 4 对成局）+ `MemoryMatchPage.vue`；**听音辨图（G4）** 复用 `src/core/image-choice.ts` 的 `buildImageChoiceOptions` + `ImageChoicePage.vue`（听音四选一）。
  6. **记录**：仍走 localStorage 独立键 `ket2:game:memory-match:<packId>`、`ket2:game:image-choice:<packId>`；不写 IDB / FSRS / 备份。
- **验证（2026-12-28）**：`npm run check:classes` 53 文件 / 636 类名 / 未定义 0；`npm run typecheck` exit 0；新增单测 `memory-match.test.ts`（6）+ `image-choice.test.ts`（4）+ `catalog.test.ts` 游戏指针（3）+ `settings.test.ts`（1）全过；浏览器五档视口与切包实测见 g2_06。**未部署**。
- **关联**：D-179（六项→七项）、D-312、D-334、D-336；`docs/spec/14-UI设计规范.md` §4.3、`docs/spec/17-游戏模块.md`；`TASKS.md` T-231。
#### D-338　游戏 HTML/CSS 改 NetworkFirst，避免游戏更新被缓存钉死（2026-12-28，用户授权修复）

- **状态**：已实施（2026-12-28），**未部署**。`vite.config.ts`（runtimeCaching 拆分）。
- **背景**：实测发现 `game-assets-v1`（CacheFirst + 30 天）同时缓存了游戏 iframe 的 `index.html`，导致游戏代码更新后老用户永远拿不到新版（对比 SW 缓存：town_cached 37707B / has_ph=false vs 磁盘真值 39152B / 均 true）。这是本轮所有游戏修复能否下发的关键前提。
- **决策**：
  1. 游戏 HTML 与 CSS 走 **NetworkFirst**（cacheName `game-shell-v1`，`networkTimeoutSeconds: 3` 超时回退缓存，保留离线可玩）；
  2. `vendor/`、`models/`、`art/` 等大体积静态资源保留 **CacheFirst**（`game-assets-v1`，maxEntries 60），内容不随游戏逻辑变更；
  3. 两者仍不进 Workbox 预缓存（`check:pwa` 边界不变）。
- **验证（2026-12-28）**：`npm run check:pwa` ok=true（entries 12、forbiddenHits 空）；断网实测缓存分布 `game-shell-v1` 8 条（word-connect-3d/index.html、css/tokens|base|components.css）、`game-assets-v1` 9 条、`content-media-v1` 10 条；断网后 connect 可进可开局（state=playing）、town 可出题。
- **关联**：D-239、D-083；`vite.config.ts`；`TASKS.md` T-239。

#### D-339　游戏引擎底座现代化（three 0.188 + IBL）与 2D/素材选型（2026-12-28，用户授权「具体你定」+ 原型拍板）

- **状态**：**原型已交付待用户拍板**（2026-12-28）；未进入产品实现。原型目录 `design/preview/2026-12-29-engine-compare/`。
- **背景**：用户反馈「小镇那个 3D 效果非常丑」「不要考虑体积问题，最重要是效果要好」「不要为了不增加依赖和节省资源导致没法玩」。查明根因：现用 **three.js r128（2021）没有 IBL 环境光照**，材质拿不到环境反射，调灯光也像塑料玩具。
- **决策（推荐方案，待用户看过原型确认）**：
  1. **3D 底座 = three.js 0.188 + PMREM/IBL（RoomEnvironment）+ ACESFilmic 色调映射 + VSM 软阴影 + UnrealBloomPass + Sky 大气天空**；可保留现有小镇与连连看代码，不必推倒重写。
  2. **备选 = Babylon.js 7**（PBR + 内置 ACES + SSAO2 + 默认渲染管线，开箱最省事，但现有代码需重写；用户若看完原型更偏好它，改用之）。
  3. **2D 小游戏 = Kaplay**（MIT；消消乐 / 字母转盘这类不需要 3D）。
  4. **素材 = Kenney / Quaternius / KayKit 的 CC0 资源**（无需署名，可商用）；带浏览器 User-Agent 即可访问与下载。
  5. 体积不作约束（用户明确「不考虑体积」）；新依赖仍按 D-335 口径记录，不设上限。
- **原型实测（2026-12-28）**：同一套物体坐标的四个页面 + 总览页，全部浏览器渲染截图验证——A r128（无 IBL 灰平硬阴影）、B three 0.188（修过曝后柔影/饱和/树冠层次）、C Babylon 7.54.3（46 网格、PBR+SSAO2）、D Kaplay（8×7 可玩单词消消乐）；引擎本地化体积 babylon 6.5M / three 0.188 2.3M / kaplay 188K。
- **关联**：D-335（解除游戏模块自我设限）、D-338（缓存策略）、`design/preview/2026-12-29-engine-compare/README`（若后续补）；`TASKS.md` T-240（待建）。

#### D-340　2D 小游戏统一底座采用 Phaser 4，沿用 iframe 隔离接入（2026-12-28，架构师拍板，取代 D-339 第 3 条）

- **状态**：已拍板（2026-12-28），**仅技术选型**。未接入、未下载 vendor / 素材、未写游戏代码、未通过验收。
- **背景**：Phase 1 只读审计（以本地 ket2 源码与 Phaser 4 / Kaplay 官方资料为依据）结论为「A：采用 Phaser 4」；Phaser 4.3.0（MIT）具备场景、物理、输入、音频、Tween 与 Playwright 验证能力，且现有游戏已是「Vue 宿主页 + iframe 独立页 + postMessage + 本地 vendor」模式（G1 连连看 / G5 小镇），可直接复用。
- **决策**：
  1. **新增 2D 游戏优先采用 Phaser 4.3.0**；Phaser 4 作为后续 2D 小游戏的统一底座。
  2. **沿用现有 iframe 隔离模式**：Vue 宿主页负责读词库包、过滤词条、解析媒体与写入成绩；Phaser 游戏本体独立运行，**不直接把 Phaser 打进 Vue 主包**（`vite.config.ts` 为 `inlineDynamicImports: true` 单包构建，import phaser 会拖慢全站与 PWA 预缓存）。
  3. **Phaser 使用本地 vendor 文件**：版本固定为 4.3.0（MIT），来源与文件校验值在落盘时记录（npm registry / jsDelivr 或官方发布包）；不依赖运行时 CDN。
  4. **继续使用现有边界**：词库供词走 `getInstalledPack` / `getEntry` / `getWordMedia`；iframe 通信沿用 `source: 'ket2-game'` 与 `launch / ready / result / error / exit`；成绩只写 `localStorage` 的 `ket2:game:<gameId>:<packId>`。
  5. **数据红线不变**：游戏不直接操作 IndexedDB 或 FSRS，不自行切换词库，不自行拼接 R2 媒体地址；词表与媒体 URL 由宿主下发，结果由宿主校验后保存。
  6. **PWA 资源目录**：优先放入现有 runtimeCaching 覆盖的目录——游戏 HTML/CSS 归 `game-shell-v1`（NetworkFirst），`vendor/`、`models/`、`art/` 归 `game-assets-v1`（CacheFirst）；不进 Workbox 预缓存。若新增未被覆盖的目录（如 `js/`、`sound/`），须先扩规则并新增决策、通过 `check:pwa`。
  7. **暂不建立完整 Game Kit**：消息协议、供词链路与结果校验按需复用；待第二款 2D 游戏出现真实重复代码后，再评估公共能力抽取。
  8. **现有 Three.js 游戏不迁移、不重写**：G1 连连看、G5 小镇继续沿用现有 three.js r128 实现。
- **边界说明**：本决策只确认 2D 技术选型与接入约束，**不代表 Phaser 已完成接入、已完成验证或已通过验收**；实施前仍需探针验证 R2 远程音频在 Phaser 中的 CORS 表现、销毁/内存与离线缓存。
- **冲突标注**：**取代 D-339 第 3 条**（原「2D 小游戏 = Kaplay」）；D-339 第 1、2、4、5 条保持不变，不删除或改写 D-339 原文。D-335（可按需引入依赖、不设体积上限）与本决策不冲突。
- **待验证事项（单独登记，不混入本决策）**：D-339 第 1 条写的 `ACESFilmic` 色调映射与交接文档实测结论（压高光、吃饱和度，明亮卡通风应改 `NeutralToneMapping`）存在矛盾；该修正另行验证并登记，**本次不修改现有 3D 游戏代码与 D-339 原文**。
- **关联**：D-335、D-337、D-338、D-339（第 3 条被本决策取代）；`docs/spec/17-游戏模块.md`；`TASKS.md` T-240（仍为暂停 / 待接手，本次不改）。


#### D-341　游戏视觉接入规范（三层边界）与打地鼠视觉收敛（2026-12-29，架构师授权 Phase 2C-C）

- **状态**：已实施（Phase 2C-C）；仅视觉规范与最小整理，不改玩法 / 词库 / 成绩 / iframe 通信协议。
- **背景**：设计体系审计（2026-12-29）确认：品牌层 `tokens.css` 与宿主页 `wc-*` 是唯一真源；打地鼠 Canvas 属于游戏专属美术，但存在散落 hex、功能性 emoji 图标、宿主页 `.wc-hero__hole` 硬编码颜色等偏差。
- **决策**：
  1. **三层边界**：品牌层（`tokens.css` / `base.css` / `components.css`：墨玉主色、Liquid Glass、Phosphor、`--font-sans`、三端布局）→ 模块层（游戏中心 `.gh-*`、宿主页 `wc-*`）→ 游戏层（iframe 内 Canvas / 游戏色板）。规范正文写入 `docs/spec/14-UI设计规范.md` §2.15；游戏模块落点与打地鼠登记写入 `docs/spec/17-游戏模块.md` §7–§8。
  2. **游戏层色板**：Canvas 内颜色集中在脚本顶部 `PALETTE` 常量；宿主页游戏元素在 `.wc-hero` 等局部作用域用 `--<game>-*` CSS 变量声明；不新增 / 修改 `tokens.css` 语义层，不强制品牌主色用于游戏场景。
  3. **图标**：功能性图标用 Phaser Graphics 矢量绘制或内联 SVG；**禁止 emoji 当图标**（§2.8）；奖励装饰（星星粒子、庆祝特效）与提示文案装饰 emoji 可保留，但不得替代功能图标或作为唯一状态表达。
  4. **字体**：宿主页继承 `--font-sans`；Canvas 字体栈统一为 `FONT` 常量（打地鼠保持 `system-ui, sans-serif` 不改值，避免英文渲染变化）；改字体栈必须重测五档与长单词。
  5. **打地鼠最小整理**：`public/game/whack-a-mole/index.html` 颜色收敛到 `PALETTE`（值不变）、分数星星 / 计时器 / 重听喇叭三处功能性 emoji 改矢量；`components.css` `.wc-hero` 增加 `--wc-hole-*` / `--wc-mole-*` 局部变量，宿主页 SVG 引用变量（值不变）。横向 4 洞布局、角色 / 场景 / HUD 风格、玩法 / 题目 / 词库 / 成绩 / 协议均不改。
  6. **文档差异登记**：Phase 2C-A 原型为 2×2 四洞，正式实现为横向 4 洞；`spec 17` 按实现登记为横向 4 洞，不修改实现。
- **不改变**：D-085 / D-086 视觉冻结方向、D-227 Liquid Glass、D-315 §2.14 游戏化扩展、D-340 Phaser / iframe 技术选型；现有 Three.js 游戏不迁移；不引入 UI 框架或第三方依赖。
- **关联**：D-315、D-340、`docs/spec/14-UI设计规范.md` §2.15、`docs/spec/17-游戏模块.md` §7–§8。


#### D-342　Phase 2C 完成并冻结；真机验收作为发布前置门禁（2026-12-29，架构师审核收尾报告后拍板）

- **状态**：已生效（Phase 2C 正式冻结）；仅记录阶段状态与发布门禁，不改代码 / 视觉 / 玩法 / 布局 / 成绩 / iframe 通信协议。
- **决策**：
  1. **阶段冻结**：Phase 2C 完成并正式冻结；不再修改打地鼠代码、玩法、布局、成绩机制与 iframe 通信协议；保留当前全部 Git 修改与未跟踪文件，不清理、不回滚；不 commit / 不 push / 不部署。
  2. **发布前置门禁**：iPad Safari（iPadOS Safari，含主屏幕 PWA 模式）与 Android Chrome（含主屏幕 PWA 模式）真机验收通过前不部署；测试范围见 `docs/spec/17-游戏模块.md` §8「发布前检查（真机验收）」。
  3. **后续独立事项**（不在 Phase 2C 顺手修复）：离线时的预期网络错误（`ERR_INTERNET_DISCONNECTED`）、`check:css` 不检查硬编码 hex 的色值检查缺口、Canvas 字体栈 `system-ui, sans-serif` 与宿主 `--font-sans` 的差异；另行评估。
  4. **布局差异**：Phase 2C-A 原型 2×2 四洞与正式横向 4 洞的差异继续如实记录，不为了形式一致修改正式布局。
- **发布状态**：以 `TASKS.md` 头部为准；本阶段未部署。
- **不改变**：D-340（Phaser / iframe 技术选型）、D-341（游戏视觉接入规范与打地鼠最小整理）、D-085 / D-086 视觉冻结方向；现有 Three.js 游戏不迁移。
- **关联**：D-340、D-341、`docs/spec/14-UI设计规范.md` §2.15、`docs/spec/17-游戏模块.md` §7–§8、`TASKS.md`。

#### D-343　打地鼠三端独立布局正式落地（2026-12-29，用户要求按三端铁律实施）

- **状态**：已实施并本地验证；修订 D-342 第 4 条「布局差异」及 D-341 / `docs/spec/17-游戏模块.md` §8 的「横向 4 洞」登记。
- **背景**：D-342 冻结后，用户按 §1 原则 9 / §2.6.1 指出「移动端 2×2，平板不能也是 2×2」；原实现所有端同一套横向 4 洞，不符合三端铁律。
- **决策**：
  1. 宿主页 `WhackAMolePage.vue` 接入项目既有 `.gm-layout / .gm-main / .gm-side` 三端骨架：移动端单列、无侧栏；平板竖屏主区 + 侧栏；平板横屏主区 + 右侧辅助栏，intro / result 主卡横向化（插画 / 奖杯左、内容右）。
  2. 游戏层 `public/game/whack-a-mole/index.html` 由宿主通过 `?layout=mobile|tablet-portrait|tablet-landscape` 传入布局：移动端 2×2 四洞（画布 480×640）；平板竖屏 / 横屏横向 4 洞（画布 720×520）。仅新增布局提示参数，不改变题目、计分、成绩、会话与 iframe 消息语义。
  3. 宿主侧栏承载当前词库、可用词数、历史最高分 / 已玩、玩法说明与返回；移动端侧栏隐藏，卡片内保留原信息与返回，避免同一屏重复。
  4. 平板 playing 的游戏框按画布比例自然高度、顶部对齐，不再撑满整屏形成大块空框。
- **验证（本地）**：五档视口 375/412/768/1024/1280 无横向溢出、0 console error；375/412 为 `layout=mobile`、`holeCols=2`、唯一 x/y 各 2；768/1024/1280 为 `tablet-*`、`holeCols=4`、唯一 x 4 / y 1；412 与 1024 点击正确项均 `correct=1`。`npm run check`、`vite build`、`check:pwa` 通过；真机（iPad Safari / Android Chrome，含主屏幕 PWA）仍未验证，D-342 发布前置门禁继续有效。
- **不改变**：D-340 Phaser / iframe 技术选型；D-341 游戏视觉三层边界与 `PALETTE` 例外；成绩可信性、题目生成、词库来源、iframe 消息协议（仅新增 `layout` 查询参数）；不部署 / 不 commit / 不 push。
- **关联**：D-340、D-341、D-342、`docs/spec/14-UI设计规范.md` §2.6.1 / §2.15、`docs/spec/17-游戏模块.md` §8。

#### D-344　游戏页平板端取消右侧信息栏，改沉浸单列（2026-12-29，用户按游戏设计师视角指出右侧栏无价值且挤占画面）

- **状态**：已实施并本地验证；修订 D-343 第 1 / 3 条与 `docs/spec/14-UI设计规范.md` §2.6.1 打地鼠行、`docs/spec/17-游戏模块.md` §8 的「平板主区 + 侧栏」登记。
- **背景**：D-343 把业务页的 `.gm-layout / .gm-main / .gm-side` 三端骨架直接套到打地鼠宿主页，导致平板端游戏进行中右侧常驻一列「当前词库 / 可用词数 / 历史最佳 / 玩法 / 返回」文字信息。用户指出：这是游戏页，不是管理后台；这些元信息在开始页与结算页看即可，游戏进行中放一列文字只会抢走画面、把游戏压成窄条。
- **决策**：
  1. **游戏页沉浸单列**：打地鼠及后续 Phaser 游戏页在平板端取消 `.gm-side` 右侧栏，游戏 iframe 占满主区；词库 / 最高分 / 玩法 / 返回等元信息只在开始页与结算页出现，游戏进行中不再常驻右侧文字栏。
  2. **三端差异改由游戏画布与 HUD 体现**：移动端 `<768` 为 2×2 四洞（画布按 iframe 比例自适应，约 480×831/1081）；平板竖屏 `768–1023` 与平板横屏 `≥1024 landscape` 均为横向 4 洞，画布 720×H 按宿主 iframe 自适应（竖屏约 720×900、横屏约 720×533）。
  3. **开始页 / 结算页**：平板横屏仍保留主卡横向化（插画 / 奖杯左、内容右），但不再有右侧信息栏。
  4. **不改变**：玩法、题目生成、词库来源、成绩可信性、iframe 消息语义（仅移除宿主侧栏与 iframe 动态类名，`?layout=` 参数保留）。
- **验证（本地）**：五档 375/412/768/1024/1280 侧栏 `display:none`、iframe 铺满主区（768 为 680×884、1024 为 848×628、1280 为 892×660），0 横向溢出、0 控制台错误；412 与 1024 点击正确项 `correct=1`；`npm run check` 163 文件 / 1008 项通过（`content-plan` 一次 15s 超时为磁盘/CPU 抖动，单独复跑与重跑通过）；`vite build` 通过。真机（iPad Safari / Android Chrome，含主屏幕 PWA）仍未验证，D-342 发布前置门禁继续有效。
- **不改变**：D-340 Phaser / iframe 技术选型；D-341 游戏视觉三层边界与 `PALETTE` 例外；成绩可信性、题目生成、词库来源、iframe 消息协议；不部署 / 不 commit / 不 push。
- **关联**：D-340、D-341、D-342、D-343、`docs/spec/14-UI设计规范.md` §2.6.1 / §2.15、`docs/spec/17-游戏模块.md` §8。

#### D-345　打地鼠 D-342 冻结后视觉变更补登记（2026-12-29，事后补登；非追认、非倒签授权）

- **状态**：补登记。所涉变更已落盘并完成本机自动化验证；真机验收【未执行】。本决策只补记事实，不新增功能、不放宽任何门禁。
- **时间线（可复核证据 + 局限说明）**：
  - 决策登记日期：D-342 / D-343 / D-344 在本文档对应条目标题中登记的日期均为「2026-12-29」，**仅有日期、无精确时分**。
  - 用户反馈时间（三类：2×2 拥挤截图、底部提示条与喇叭重叠截图、「难看 / 参考成熟游戏 UI」文字）：来自本项目交互对话，**对话发生时间无法从当前工作区文件记录确认**（对话不存于仓库、无可靠时间戳来源），故只记为「D-342 冻结之后、D-343 / D-344 前后」，不填具体时刻。
  - 视觉改动代码修改时间：打地鼠相关文件**均未提交**——`git log --all -- public/game/whack-a-mole src/core/whack-a-mole.ts src/ui/pages/WhackAMolePage.vue` 无任何提交，HEAD 为 2026-12-28 20:04:46；工作区 `git diff` 可证明这些改动当前存在，但不含时间戳，**具体代码修改时间无法从现有记录精确确认**。
  - 文件 mtime（**仅辅助证据，不能单独证明先后**）：`public/game/whack-a-mole/index.html` 2026-12-29 14:49:52；`WhackAMolePage.vue` 13:30:29；`components.css` 13:24:06；`GameHubPage.vue` 2026-12-29 00:03:23；`router.ts` 2026-12-28 21:01:55。mtime 只反映「最后一次写入」，无法区分改动轮次，不足以单独证明事件先后。
  - 可确证结论：这些改动发生在 D-342 冻结（登记日期 2026-12-29）之后，全部未提交、未真机验收；但**无法用现有记录精确到时分地证明每轮用户反馈与每次代码改动的先后**，此处如实记录、不作推断。
- **与 D-342 的关系**：D-342 原文与门禁保持不变，本决策不改写 D-342，也**不构成对 D-342 冻结条款的追认、不追溯授权**。这些改动发生在冻结之后，属「用户逐轮反馈 + 执行落地」的既成事实，此处只做事后如实记录，使决策链与代码现状一致。
- **改动分类（区分用户提出的目标 vs 执行方决定的实现细节）**：
  - 用户提出的目标（有真实对话依据）：
    1.「太拥挤」——移动端 2×2 间距过密（附截图）。
    2.「竖屏底部提示条与右下角喇叭重叠」——提示条过长压到喇叭按钮（附截图）。
    3.「画面难看 / 按游戏设计师视角、参考成熟游戏 UI」——整体质感与构图需提升。
  - 由执行方决定的实现细节（用户未逐条指定，是达成上述目标的实现选择）：
    1. 玻璃拟态材质参数（半透填充、上沿高光、玻璃边、内暗边、斜向 gloss 的具体取值）——为呼应 spec14 §2.13 Liquid Glass 语义而做的实现选择，用户未逐字要求「玻璃态」。
    2. 非移动端背景竖向渐变 + 地平线 + 前景草地带 / 草叶 + 洞口接触阴影（解决「浮在一片绿」的空旷感）。
    3. 移动端间距微调（列 / 行位、洞口与地鼠缩放、单词牌上移）的具体数值。
    4. 移动端顶部「听单词 / 连击」工具条、HUD 计时秒数；底部提示条收窄、长文案换行、去冗余「点右下角」指路。
- **不重复登记**：三端布局结构（2×2 / 横向 4 洞）、平板取消右侧栏、画布按 iframe 自适应等已在 D-343 / D-344 登记，本节不重述。
- **不改变**：题目生成、计分、成绩可信性、词库来源、iframe 消息协议（launch / ready / answer / result / exit / error）；D-343 / D-344 的布局口径。
- **验证（分开表述）**：
  - 本机自动化（已执行并通过）：五档 375/412/768/1024/1280 无横向溢出、0 控制台错误；长单词 unfortunately(13) 不溢出；12 轮 iframes=0 / canvases=0；离线可开局、伪造 result 被拒、真实 170 分落库；npm run check 163 文件 / 1008 项通过；check:pwa ok=true。
  - 真机验收：【未执行】iPad Safari / Android Chrome（含主屏幕 PWA）——D-342 门禁仍有效，本决策不代表已验收、不代表可部署。
- **关联**：D-341、D-342、D-343、D-344、`docs/spec/14-UI设计规范.md` §2.13 / §2.15、`docs/spec/17-游戏模块.md` §8。

#### D-346　游戏中心采用纯游戏卡片网格（2026-12-29，产品决定：去掉平板侧栏）

- **状态**：已登记；对应代码改动（`GameHubPage.vue` 去侧栏）已存在于工作区。本决策只登记产品方向，不新增/重复修改代码。
- **背景**：游戏中心页此前（T-239）设计为平板端「主区 + 侧栏」三端骨架，侧栏放「当前词库 / 本包成绩 / 说明」。经产品确认：当前游戏数量有限，游戏中心的主要任务是**选词库 + 选游戏**，独立侧栏只会挤压卡片区域、分散重点。
- **决定**：
  1. 游戏中心以「词库包选择 + 游戏卡片网格」为核心，**平板端不保留侧栏**。
  2. 「本包成绩」等信息通过**游戏卡片上的成绩信息（`gh-card__stat` chip）**呈现，不再依赖独立侧栏；顶栏词库下拉仍显示当前包名与词数。
- **设计原因**：游戏数量有限，纯卡片网格让页面重点清晰（选包 → 选游戏两步），避免侧栏挤压卡片区域、消耗页面可用空间。
- **与历史方案的关系**：T-239 曾为游戏中心设计「主区 + 侧栏」，本次是**明确调整产品方向**（去除侧栏）。**保留 T-239 原记录，不删除、不改写历史**。
- **范围边界**：D-346 **只涉及 `GameHubPage.vue`（游戏中心页）**；**不涉及打地鼠游戏页（`WhackAMolePage.vue`，其去侧栏见 D-344）**；不改变六款游戏的玩法、成绩计算逻辑与词库机制。
- **一致性核对**：当前 `GameHubPage.vue` 模板（`hunk3/4`）已为纯卡片网格（`content wc-content > gh-grid > 卡片`），无 `aside` / `gm-layout` / `gh-foot` / `gh-hint`，与本决定一致；因此**只登记决策，不重复修改代码**。
- **信息承接核对（卡片 vs 原侧栏）**：
  - 已承接：①当前词库名 + 词数（顶栏下拉选项「包名（N 词）」）；②各游戏本包成绩（卡片 `gh-card__stat` chip，仅在有记录时显示）。
  - **信息差异（如实列出，不擅自增加新功能）**：原侧栏/被删内容中的两句说明性文案——「所有游戏都用「<包名>」练习；切换词库不影响背单词进度」（原 `gh-hint`）与「成绩只存本机，按词库包分别记录；游戏不改动背单词进度与学习记录」（原 aside 注 / `gh-foot`）——以及空状态提示「还没有成绩记录…」在纯卡片网格中**不再显示**。是否以其他方式补回，另行决策，本决策不包含。
- **不改变**：D-337（游戏中心独立 tab + 切包指针）、D-343/D-344（打地鼠布局）、六款游戏玩法/成绩/词库、PWA 缓存、路由。
- **关联**：D-337、D-344（打地鼠页去侧栏，范围不同）、`TASKS.md` T-239（历史方案，保留）、`src/ui/pages/GameHubPage.vue`。

#### D-347　登记 `docs/reports/` 为正式目录，并固化游戏界面测试方法论（2026-12-29，用户拍板）

- **背景**：游戏中心盘点报告按任务书写入 `docs/reports/游戏中心现状与后续开发路线规划.md` 后，`npm run check:static` 的 `check:layout` 报 `FAIL path not allowed by manifest`（`docs/layout.manifest.json` 的 `allow` 只覆盖 `^docs/spec/\d{2}-.+\.md$`）。按 AGENTS §三与 D-080，新增目录须先有决策并登记 manifest 与 `docs/spec/00`。用户拍板：登记为正式目录（而非移入 `delivery/`），并要求把本轮真正奏效的游戏测试方法固化进测试规范，避免下次再靠肉眼看缩放截图。
- **决策**：
  1. **新增目录 `docs/reports/`**：存放**长期保留**的阶段盘点、现状审计与路线规划类报告（与 `delivery/` 的一次性快照区分）。仅允许 Markdown；不进生产构建；不作为规格真源（真源仍是 `docs/spec/` 与 `DECISIONS.md`）。
  2. **manifest 扩规则**：`allow` 增 `^docs/reports/.+\.md$`。
  3. **spec00 同步登记**：目录表新增 `docs/reports/` 行；§2.3 AI 产出物表把「长期保留的阶段盘点/路线规划报告」指向本目录，与「一次性审计/评审报告 → `delivery/`」并列区分。
  4. **固化游戏测试方法论**（写入 `docs/spec/11-工程运行规范.md` 新增 §2.6）：**不只记本轮**，而是整合本项目历次游戏测试的既成经验——T-239 的 MBT 状态机遍历与 SBTM charter、canvas 投影坐标真实点击（有头 + `page.mouse.click`，不调内部函数）、12 轮进出资源泄漏定位（iframe 在 message 回调内同步卸载导致文档被持有）、HTTPS 本地 CA 真机前置、`content-plan` 并发超时判别——并**优先复用已有脚本资产**（`delivery/qa-2026-12-28-game/scripts/`、`delivery/whack-a-mole-2026-12-28/scripts/`、`tests/browser/`），不另造测试框架。本轮新增的关键一条是「几何量化优先于截图目检」：靠它才发现肉眼看缩放截图完全看不出的缺陷（平板竖屏四洞净距仅 2px、洞口左右各超出画布 4px）。要点：
     - **多设备模拟**：有头浏览器 + snake_case 参数（`has_touch` / `is_mobile` / `device_scale_factor`）+ iOS / Android / iPadOS 真实 UA，覆盖 iPhone SE/14、Pixel、iPad 竖/横、iPad Pro、桌面；触屏档用 `touchscreen.tap`，桌面档用 `page.mouse.click`。
     - **几何量化**：计算洞口 / 地鼠 / 单词牌 / 提示条 / 按钮的包围盒，判横向净距、上下排净空、元素间隙、四边留白、是否越界；阈值净距 ≥14px、间隙 ≥6px、不越界、触控 ≥44 CSS px。
     - **测量必须读真值**：Phaser `Graphics` 不计入 `getBounds()`，游戏须导出 `scene.HS/MS/moleLabelW/holePositions`；**测试脚本禁止自行假设实现常量**（本轮因脚本写死旧 `HS=1.08` 得出 -12px 的假结论）。
     - **完整一轮玩法 + 退出断言**：进入 → 开始 → 核心交互命中并计分 → 结算 → 退出，退出后断言 `iframes=0 / canvases=0`；SBTM 先定 charter，避免 aimless clicking。
     - **噪声白名单**：自签证书导致的 SW 注册 `SecurityError`、R2 内容域名（`ket2-audio.*`）请求、离线 `ERR_INTERNET_DISCONNECTED`、`content-plan.test.mjs` 并发 15s 超时（单跑数秒通过）均不计为游戏缺陷。
     - **门禁失败先定真因**：`npm run check` 为三路并行（§3.6 / D-232），`check:static` 失败会连带 SIGTERM 使 typecheck/test 显示 exit 1，须单独复跑再下结论。
  5. **游戏测试必含项**：任何新增游戏在宣布「视觉 / 交互通过」前，必须跑完 §2.6 的多设备几何诊断与历次经验清单；仅有五档「无溢出 + 无 console error」不算合格。真机项目另见 `docs/spec/10` §10 与 `docs/spec/17` §8。
- **不改变**：既有目录契约其余条目、`delivery/` 的一次性快照定位、门禁脚本逻辑本身。
- **验证**：`npm run check:layout` 通过；`npm run typecheck` 通过；`npm run test` 163 文件 / 1008 项通过；几何修复后 7 设备诊断 `issues` 全空（手机净距 66px、平板竖屏 16px、横屏 20px，无裁切，触控 145–260px）。
- **关联**：D-080（单一真源）、D-174（design/preview 口径）、D-341（游戏视觉接入规范）、`docs/spec/00`、`docs/spec/11` §2.6、`docs/spec/17` §7–§8、`docs/layout.manifest.json`。

#### D-348　Phase 3A：游戏中心唯一注册表、游戏词库独立与听音连单词归位（2026-12-30，用户审核通过后授权实施）

- **背景**：Phase 3A 只读审查发现——游戏清单散落 7 处且漂移（`App.vue` 的 `RAIL_GAMES_ROUTES` 与 `AppTabbar.vue` 的 `GAMES_SUBPAGES` 漏 `whackAMole`、`listenMatch`）；听音连单词挂 `/learn/` 下且返回背单词；`currentGamePackId` 未初始化时隐式跟随背词包；听音辨图（G4）因图源质量差被用户下架；连连看退出路径有疑点。
- **决定**：
  1. **唯一游戏注册表** `src/services/game/registry.ts`（D-348）：`GAME_DEFS`（5 款：word-connect-3d / town-3d / listen-match / memory-match / whack-a-mole）、`GAME_ROUTE_NAMES`、`GAME_SHELL_IDS`。`router.ts` 由 `GAME_DEFS` 派生 `path` / `name`（页面组件仍在 `router.ts` 显式绑定，不做动态组件注册）；`GameHubPage` 卡片、`App.vue` `RAIL_GAMES_ROUTES`、`AppTabbar.vue` `GAMES_SUBPAGES` 均取自注册表；`scripts/check-ui.mjs`、`scripts/lib/page-audit.mjs` 保留静态镜像，由 `src/services/game/registry.test.ts` 断言一致（不为 `.mjs` 直接读 TS 引入构建工具）。
  2. **游戏词库独立**：`getGamePackId` 改为纯读（只认有效 `currentGamePackId`，不再回退学习包）；新增 `ensureGamePackId(db)`——指针未初始化或指向已卸载词库时按「当前学习包（若已安装）→ 最早安装包」播种/修复并写回 `currentGamePackId`（绝不动 `currentPackId`）；新增 `resolveGamePackForRoute(db, routePackId)` 明确「路由参数与游戏指针」同步规则（有效路由参数为准并写回；无效则用 `ensureGamePackId`）。`router.beforeEach` 对全部游戏路由执行同步并重定向（无可用词库回 `/games`）；`GameHubPage` 加载时也调用 `ensureGamePackId`；游戏内换词库写 `setGamePackId`（听音连单词 `startWithPack` 已补）。
  3. **听音连单词归入游戏中心**：路由迁到 `/games/:packId/listen-match`（name 仍 `listenMatch`），旧 `/learn/:packId/listen-match` 仅保留 `redirect` 兼容跳转；`goBack` 回游戏中心、按钮文案「返回游戏中心」；`AppTabbar.vue` 的 `WORDS_SUBPAGES` 移除 `listenMatch`（归 `GAME_ROUTE_NAMES`）；`WordsPage` 快捷入口改用 `ensureGamePackId` 取游戏词库，不覆盖游戏选择。
  4. **听音辨图下架**：从注册表、游戏中心卡片、游戏路由与页面审计清单移除；旧 `/games/:packId/image-choice` 保留 redirect 回 `/games`；保留 `QuizPage` 的 `imageChoice` 题型、`src/core/image-choice*.ts`、`src/services/game/image-choice.ts` 与 `localStorage ket2:game:image-choice:*` 历史成绩；`ImageChoicePage.vue` 保留但不路由。
  5. **连连看退出**：宿主「返回游戏中心」改为**立即离开**，不再等待 iframe 上报成绩（实测 3D 渲染占满主线程时，等待 + 兜底计时器会被拖到 0.8–6.8s，表现为「点了返回没反应」）；因此**宿主主动退出不落成绩**。游戏内「退出本局」仍上报 `abandoned + reason=exit`，经既有校验后落库并回游戏中心。`LEVEL_RESULT_SENT` 门禁保持不放宽，消息协议与来源校验不变。
- **不改变**：游戏玩法、供词、成绩机制、iframe 消息协议安全边界、Three.js/Phaser 游戏内部实现；不建 GameShell（属 Phase 3B）。
- **验证**：`npm run check`（164 文件 / 1015 项通过）、`npm run check:static` 0、`npm run typecheck` 0；有头浏览器验收结果见交付报告。
- **关联**：D-337（本决策修订其「未初始化时跟随背词包」口径，其余保留）、D-341、D-347、`docs/spec/17-游戏模块.md`、`docs/spec/18-听音连单词.md`、`src/services/game/registry.ts`。

#### D-349　引入 awesome-gamedev-agent-skills 的 Phaser 4 子集作为技术知识补充（2026-12-30，用户审核调研报告后批准部分引入）

- **背景**：调研报告 `delivery/research/2026-12-30-awesome-gamedev-agent-skills-调研.md`（本地物，不进 Git）评估上游 `gamedev-skills/awesome-gamedev-agent-skills`（Apache-2.0，82 个技能 + router）：仅 `phaser-core`、`phaser-arcade-physics` 与项目 Phaser 4.3.0 精确匹配；其余引擎/玩法/工作流技能与项目不匹配，`threejs-*` 针对 r188 与项目 r128 不兼容，工作流技能与 `TASKS.md`/D-080 冲突。
- **决定**：
  1. **只引入 2 个常驻技能**：`phaser-core`、`phaser-arcade-physics`，复制完整目录（`SKILL.md` + `references/`：`scene-flow.md`、`bodies-and-collision.md`）到项目现有技能目录 `.reasonix/skills/`（与 `antislop-layoutmobile` / `better-layout` / `visual-design-foundations` 同目录）；**不引入** `router` 与其他 77 个技能；`game-feel`、`create-game-assets`、`audio-design` 按需暂缓，`threejs-*` 待 T-240 解冻 / three 0.188 落地后再评估。
  2. **固定上游版本**：上游 `main` @ `07bce98d05ba2a91b191a1e5fc543d9ea53dc6d1`（2026-12-27，晚于 release v3.1.0，含 `phaser-arcade-physics` 的 Phaser 4.3.0 复测修正）；两个技能目录随附上游 `LICENSE`（Apache-2.0）与 `NOTICE` 归属副本。
  3. **定位与边界**：技能只作 Phaser 4.3.0 API 与常见坑的技术参考，不是项目管理者；**不改变** `TASKS.md` 唯一任务清单、`DECISIONS.md`、D-347（`docs/spec/11` §2.6 游戏测试方法论）、D-340（Phaser 4.3.0 + iframe 隔离 + 本地 vendor，不把 Phaser 打进 Vue 主包）、D-341（游戏视觉三层边界）、D-342/D-343/D-344（阶段冻结与三端布局）。技能示例中的 ESM `import Phaser`、`node --test`、`window.game` 钩子不得照搬，须按项目全局 script + iframe + postMessage + Vitest + D-347 适配。
  4. **目录与忽略规则**：`.reasonix/` 被 `.gitignore` 忽略（第 69 行），两个技能为本地技能（不进 Git）；`docs/layout.manifest.json` 当前无 `.reasonix` 规则，`check:layout` 不扫描被忽略文件。若未来需要版本化/共享技能，另立决策处理（取消忽略与 manifest 规则）。
- **不改变**：`AGENTS.md`、`package.json`/依赖、游戏代码/CSS/UI/通信协议/规则；不启动 Phase 3B、不解冻 T-240。
- **验证**：复制文件 SHA-256 与上游源文件一致；`npm run check:layout`、`npm run check` 结果见交付报告。
- **关联**：D-098（开源复用与调研记录）、D-340、D-341、D-347、`delivery/research/2026-12-30-awesome-gamedev-agent-skills-调研.md`、`.reasonix/skills/phaser-core/`、`.reasonix/skills/phaser-arcade-physics/`。

#### D-350　游戏体验修复与界面整理（0.1.85 / 0.1.86，2026-12-30，用户逐轮反馈后授权实施）

- **背景**：0.1.84 上线后用户逐条反馈：小镇听音送货要手动点「听一听」且无下一关；打地鼠首次不自动读音、中文释义压在最底部、敲中后没有词义反馈；翻牌记忆牌面过小、右侧说明栏挤占面积；游戏中心顺序不符合使用频率；背单词首页仍保留已迁走的「听音连单词」入口，与游戏中心重复；听音连单词左侧喇叭在竖屏平板上达 132px、右上角词库入口为实底无玻璃质感。
- **决定**：
  1. **游戏中心展示顺序**（0.1.85）：以唯一来源 `src/services/game/registry.ts` 的 `GAME_DEFS` 数组顺序为准，调整为**听音连单词 → 英语打地鼠 → 单词连连看 → 小镇听音送货 → 翻牌记忆**；Hub 卡片、路由派生、Tab 高亮、preload 随之生效，`registry.test.ts` 顺序断言同步。不在页面层单独排序。
  2. **小镇听音送货**（0.1.85）：`nextTask()` 末尾调用 `playWord(current)`，换题即自动朗读（被浏览器自动播放策略拦截时仍可点「听一听」重听）；`Town3DPage` 新增 `level` 状态与 `nextLevel()`，结算页标题带关号（「第 N 关送完啦！」），主按钮「下一关」推进关号，另留「再玩本关」「返回游戏中心」。单局目标仍为送达 10 单，不引入无尽关卡。
  3. **英语打地鼠**（0.1.85）：移除首次进局时 `audioUnlocked` 的前置拦截，进题即自动朗读（`onBlocked` 回调保留手动重听提示）；中文释义提示条从屏幕最底部 `H - 33` 上移至 `HUD_DY + 84`（HUD 正下方），`hudBoxes.hintBox` 同步；`playHitFx` 新增 `zh` 参数，命中时在屏幕上部弹出大号中文释义卡片（新增 `PALETTE.zhCardBg`），命中即见词义。
  4. **翻牌记忆布局**（0.1.85）：playing 阶段改单列——隐藏右侧 `.gm-side` 说明栏，步数与已配对回到顶部内联 `.mm-hud`；牌阵宽度上限由固定 `--content-max`（760px）改为按可用高度反推 `min(100%, calc(100dvh - 260px))`，保证 3:4 卡片尽量放大且不纵向溢出。
  5. **去掉背单词首页重复入口**（0.1.86）：`WordsPage` 删除「学习工具」区的听音连单词卡片、`goListenMatch()` 及不再使用的 `ensureGamePackId` 导入。听音连单词已由 D-348 迁入游戏中心，**游戏中心是其唯一入口**；`.stats` 为 2 列网格，删除后「词汇表 + 错题本」两张卡正好填满。
  6. **听音连单词喇叭尺寸解耦**（0.1.86）：新增局部令牌 `--lm-audio-size`，与行高令牌 `--lm-row` 解绑——喇叭原跟随行高在竖屏平板被放大到 `tap-opt × 2 + space-2`（132px），现三档分别为手机 `--tap-btn`、平板 `--tap-opt`、竖屏平板 `calc(--tap-opt + --space-2)`；`.lm-card` 第一列与 `.lm-audio` 同步改用该令牌，行高保持原宽松度。实测：竖屏平板 133 → 70px、横屏 62px、手机 56px，均高于 44px 触控下限。
  7. **词库入口玻璃化**（0.1.86）：`.gh-packbar` 与 `.gp-pack__store` 由 `var(--color-surface)` 实底改为 §2.13 静态玻璃配方（`--glass-gloss, --glass-fill` + `--border-w solid --glass-border` + 上沿 `--glass-border-strong` + 内高光/内暗边 + `--shadow-card`），与全站 `.card` 一致；**不使用实时 `backdrop-filter`**（内容卡，背后是静态环境层）。
  8. **仓库洁癖**：`.gitignore` 新增 `public/game/phaser-probe/`（Phase 2A 开发探针，1.6MB，非正式游戏）与 `design/preview/*/vendor/`（调研原型第三方库副本，10.8MB）两条规则；正式游戏资产（`public/game/<id>/` 的 art/css/models/vendor）仍入库。
- **不改变**：游戏玩法与规则（小镇仍是送达 10 单 / 打地鼠题数节奏不变）、`answer` / `result` 通信协议、`gameSessionId`、成绩复算与一次性结算、iframe 60ms 延迟卸载；D-340（Phaser 4 + iframe 隔离 + 本地 vendor）、D-341（视觉三层边界）、D-348（唯一注册表与游戏词库独立）。
- **验证**（实测）：`npm run check` **164 文件 / 1015 项全过**；`npm run typecheck`、`npm run check:static` 通过；`npm run build` 通过（0.1.86 入口 `assets/index-0o7N1py9.js`）；五款游戏冒烟 `scripts/game-smoke.mjs` 全 PASS（town 12 项含下一关/再玩本关、whack 缓冲×DPR=2、memory 配完进结算、listen 完成一轮、word-connect 退出回中心且 iframe 已卸载），`pageErrors: 0`；**0.1.86 已部署生产** `ket2.pages.dev`（三款游戏资源 200、探针 404）。
- **关联**：D-340、D-341、D-347、D-348、`docs/spec/17-游戏模块.md` §7–§8、`docs/spec/14-UI设计规范.md` §2.15、`scripts/game-smoke.mjs`、`src/ui/components/GamePackSwitch.vue`。

#### D-351　三端视觉精修首批（2026-12-30，用户授权预览）

补充 D-350、D-348、D-119。游戏中心五款封面突出真实玩法，词库商店按类别区分图标并优化长标题排布，横屏首页压缩装饰区以露出三个模块名称。复用现有组件与布局，不改变内容、游戏规则、导航及学习逻辑，不部署。

#### D-352　游戏内美术与动效纳入后续优化（2026-12-30，用户追加）

补充 D-351。以现有深绿、象牙白、金属金的 3D 插画和暖光场景为准。五款游戏内部的静态素材、动态图片与交互动效一并纳入后续范围，先盘点各游戏实际资源和状态再逐项调整，保留玩法与学习数据。T-243 仅交付封面、商店与横屏首页。

#### D-353　三端视觉一致性（2026-12-30，用户授权校正规范）

补充 D-351、D-352、D-156。沿用现有 3D 柔光材质与色板，区分无字功能图标与可展示习题示例的游戏场景封面。商店卡片内状态移至操作下方，按实际分组网格同步 §2.6.1。横屏首页保留三项入口的完整图文。

#### D-354　视觉统一基准与分阶段实施（2026-12-30，用户确认）

沿用 D-351～353，以九枚词库图标、Lumi 书房及五款游戏封面为视觉基准。首先盘点全系统图片、图标、模型与动效并校准现有规格，之后依次进行玻璃组件、游戏内部美术、学习页面与三端验收。

#### D-355　游戏内中文释义清洗后显示（2026-12-30，用户授权）

补充 D-350、D-352。词池 `zh` 原始释义带词性前缀与多个义项（如 `n. 选择`、`v. 改善；提高`、`adj. 感兴趣的`），在游戏卡面/按钮上过长，靠缩字号难读。新增 `src/core/zh-gloss.ts`（`cleanZhGloss` / `shortZhOf`）：去词性前缀 → 去括号补充 → 取第一个义项 → 去首尾标点，超过 6 字截取前 6 字，并保留回退原文。连连看、小镇、打地鼠、翻牌四款游戏改用清洗后的短释义；听音连单词提示条（可换行）、学习页与 `wordZhOf` 原语义保持不变；不改前端模板与 CSS，连连看 iframe 不改为等待宿主传入的清洗结果。不改内容源数据。

#### D-356　系统页面视觉精修优先（2026-12-30，用户授权）

补充 D-354。暂停游戏内部美术，按首页、背单词、四关、结算、真题、阅读、口语、统计、设置依次精修；优先去重复、图标同源、尺寸与颜色令牌化、三端信息层级。

#### D-357　教科版（广州）小学英语新版词库包（2026-12-30，用户授权）

- 教材与范围：教育科学出版社《英语》（三年级起点，广州使用）2024+ 新版（2022 课标）；本轮只做小学 3–6 年级，初中不做（用户确认）。
- 打包：每年级一个词库包 `jiaoke-xiaoxue-3..6`；Part = 各册各 Unit（`partId` 形如 `vol1-u1` / `vol2-u1`，名称形如「三上 Unit 1 Letters in Our Life」）；Part 成员用 `parts[].eids`（D-095），允许跨册重复词。
- 数据源：`content/source/jiaoke-xiaoxue/`（grade3–6.json、sources.json、README；抓取日期 2026-12-30；GitHub 公开整理，非官方原文，逐册来源与可信度见采集报告）。
- 缺口：四年级上册、五年级下册、六年级下册未找到可用新版同步词表；不编造，后续以新包版本补入。
- 词池：补 96 个缺失词（95 新增 + `left hand` 归一化命中），生成不可变池 `2026.12.30.2`（24,174 词；补池脚本 eid/sid 字符集修正为 base32）。
- 商店：`pack-taxonomy.json` 新增 `sub: jiaoke-primary`（小学/教材同步/textbook）；`build-pack-catalog.mjs` 的 `SUBS` 与 `PacksPage.vue` 的 `SUB_NAMES` 同步。
- 边界：遵循 D-107，家庭自用内容，不对外分发。

#### D-358　游戏内交互设置与布局修复（2026-12-30，用户实测反馈后授权）

补充 D-348、D-350、D-355。只改游戏行为与布局，不碰美术素材、动效规格与内容数据：

- **翻牌记忆**：playing 牌阵宽高都吃满主区（竖屏 3 列 × 4 行、横屏 4 列 × 3 行），卡片随网格伸展；图片高度上限 52%→64%，词面字号 `--fs-meta`→`--fs-body`。不再在屏幕中央留大片空白。
- **听音连单词**：左列喇叭以上下外边距补齐到 `--lm-row`，右列词卡固定同高，左右逐行中心对齐（实测 4 行差 0px）。
- **3D 连连看**：选中/取消方块不再播放点击音与英文朗读，只有配对成功才播放 `playMatch` + `speakWord`；每关通关在结算弹窗上叠加 DOM canvas 烟花（全部通关更密更长），`playVictory(grand)` 追加高音欢呼琶音与收束和弦；`prefers-reduced-motion` 下跳过烟花。
- **打地鼠**：宿主点击「开始游戏」后向 iframe 发送 `unlock` 消息（`sound.unlock()` + `context.resume()`），首题默认有声（浏览器仍拦截时保留重听提示）；中文提示条从 HUD 下方移到第一排地鼠词牌上方；命中区扩大到覆盖地鼠 + 词牌 + 洞口（dx≤120、dy≤150/160），出洞过程中 `alpha>0.05` 也可点，canvas 加 `touch-action:none`；命中大字从屏幕中部移到屏幕底部中央，避免与常驻提示条重叠。
- 边界：iframe 隔离与计分/结算契约不变；不改任何美术素材；不部署。

**补充（2026-12-30 部署 0.1.87 后用户反馈）**：
- 打地鼠：右下角重听喇叭由 44/36 缩到 30/24（点击半径 36），地鼠整体下移（移动端 0.40/0.70H → 0.44/0.74H；平板竖屏 0.55H → 0.60H、横屏 0.62H → 0.66H），提示条随之贴在第一排词牌上方；结算页新增「第 N 关」与「下一关」（每关 = 新一轮 10 题）。
- 翻牌记忆：结算页「再来一局」改为「下一关」并显示当前关号（每关 = 新牌局）。
- 3D 连连看：宿主在点「开始」后向 iframe 发送 `unlock`，iframe 调 `sound.init()`，进入即自动播放背景音乐（仍受浏览器自动播放策略约束）。
- 小镇（2026-12-31 用户反馈）：移除底部「复位视角 / 白天·黄昏·夜晚」控件（纯装饰且占空间，场景固定白天，拖动旋转/双指缩放保留）；修复下一关词图未加载时卡片被拉高——`.town-choice img` 默认 `display:none`，加载完成（`has-img`）才占布局，加载前仅显示同比例占位块（实测加载前后卡片高度 170/170）。
- 连连看（2026-12-31 用户反馈，移动端）：HUD 从三行压缩为两行（隐藏长主题名、缩小图标与分数，成功气泡改为 HUD 下方浮层），顶部约 108→70px、底部道具栏 52px（原约 110），隐藏左侧缩放浮钮与底部手势提示；相机移动端安全距离 1.54→1.32，棋盘默认放大。配对成功气泡改为 1.4s 自动隐藏（点击重听并续时）。
- 打地鼠（2026-12-31 用户反馈，移动端）：隐藏右下角重听喇叭并移出其命中区（默认自动发音，顶部「听单词」仍可重听）；中文提示条左右等边距居中（x=16 / w=W-32）。
- 小镇去冗余（2026-12-31 第二轮反馈）：删除底部「词图 / 词音来自…」说明卡与整行「听一听」大按钮，喇叭改为标题行内 40px 圆按钮（保留重听与空格快捷键）；移动端 3D 舞台 30dvh→36dvh（实测 219→271px），页面不滚动。
- 打地鼠提示（2026-12-31 第二轮反馈）：改为在 HUD 与第一排词牌之间居中偏上（实测中心 214、距 HUD 底 65px、距词牌顶 76px），白底实心 + 深墨玉描边 + 投影，字号移动端 15→18px、平板 18→22px，文字色加深；移动端重听文案改为「点左上『听单词』」。
- 打地鼠命中反馈（2026-12-31 第三轮反馈）：删除命中时在屏幕中部浮现的大字中文（常驻提示条已足够清晰），保留锤子、星星、粒子与加分飘字。
- 翻牌牌面（2026-12-31 用户反馈）：图片区改为 `flex: 1 1 auto` 填满可用高度并加浅底衬与圆角，词面字号 `--fs-body`→`--fs-h2`（20px），无图牌（英文与无图中文）加 `mm-card--text` 居中并放大到 `--fs-h1`（26px）；牌面内边距与间距收紧。
- **词库口径澄清（2026-12-31 调查结论）**：四款游戏 intro 的「可用词 N」实际是**单局取词上限**（连连看 63、小镇 30、打地鼠 40、翻牌 12 = 6 对），不是词库真实词数——词库最小也有 62 词。改为「词库 X 词 · 本局 Y」两个 chip，避免误解为词库只有十几个词。另：打地鼠离线时只保留已缓存音频的词（新设备离线可为 0），属预期行为，提示文案已说明。
- 小镇 iOS 音频（2026-12-31 用户反馈）：原每次 `new Audio()` 播放，iOS 上每个新元素都需手势，首单/下一关常静音；改为复用单一 `wordPlayer`，宿主点「开始送货」时发 `unlock` 消息播放极短静音片段完成解锁（与打地鼠 `unlock` 同机制），iframe 内首次触摸兜底解锁。

#### D-359　游戏结束模型：短局 + 5 关一轮 + 词库覆盖进度（2026-12-31，用户拍板）

用户问「游戏该按词库历遍还是按时间结束」。结论：两者都不作为唯一结束条件，统一为三层：

1. **短局**：一局固定产出（翻牌 6 对、打地鼠 10 题、小镇 10 单、连连看一关 8–18 对、听音一轮 4 对），2–4 分钟必然结束、必有结算。
2. **5 关为一个大轮**：翻牌 / 打地鼠 / 小镇 `MAX_LEVELS = 5`，第 5 关结算标题「本轮 5 关全部完成！」，点「下一关」回到第 1 关重新洗牌；连连看沿用 iframe 自带关卡表，最后一关后宿主 `nextLevel` 归 0，按钮文案「开始新一轮」。
3. **词库覆盖进度**（长期目标，替代「一局历遍词库」）：新增 `src/services/game/coverage.ts`（localStorage `ket2:game:coverage:<gameId>:<packId>`，上限 3000 eid，坏数据/无存储静默降级）；进游戏时 `orderByCoverage` 把未练词排前面，结算时按本局词集累加，intro / 结算显示「本词库已练 X / Y」，覆盖满给「词库通关」并重置开始下一轮。记录口径：翻牌=本局 6 对、打地鼠=本局 10 题目标词、小镇/连连看=本局传入词池（近似）。

**时间只影响评分，不判整局输**：连连看 `handleTimeUp` 改为仍进结算，标题「时间到 · 已完成 X 对」，按完成比例给 0–1 星，按钮「再试一次」；打地鼠原本就是超时跳下一题。听音连单词保持「一轮 4 对 + 随时可停」，不加强制轮次上限。

边界：不改 FSRS / IDB / 学习记录；覆盖与关卡都是 `localStorage` 纯 UI 数据；iframe 契约不变（未新增回传字段）。

#### D-360　系统界面信息精简（2026-12-31，用户授权）

补充 D-356。以垂直层次、图形和操作位置表达关系，去重复说明、无意义标签与嵌套卡片，保留真实指标、必要反馈及既有墨玉玻璃和 3D 插画；装饰光泽、阴影只服务层级，按三端可用空间安排密度。

#### D-361　游戏每局从整个词库重抽（修复「下一关还是同一批词」，2026-12-31，用户反馈）

用户实测反馈「翻牌记忆下一关还是相同的词」，并要求自查其余游戏。

- **根因**：四页在加载时把取词池截成单局上限——翻牌 `slice(0, 12)`、打地鼠 `slice(0, 40)`、小镇 `slice(0, 30)`、连连看 `slice(0, 63)`；下一关只在这同一小池里洗牌，所以词集不变（翻牌完全一致，小镇顺序变但词集不变）。
- **修法**：池保留整个词库（各页最多收集 400 词，`usableTotal` 即池大小）；`src/services/game/coverage.ts` 新增 `pickByCoverage(words, covered, count, rng)`（未练过优先、随机抽样，不够再用已练词补）；四页每局开局用本局所需量抽样——翻牌 12 词、打地鼠 40 词（内部再抽 10 题）、小镇 30 词、连连看 63 词；结算后刷新内存中的已练集合镜像，下一局优先新词。
- **实测**（本地 390×844，按真实游玩路径打完两局）：翻牌两局 12 词重叠 0；打地鼠两局 10 题重叠 0；小镇两局 30 词队列重叠 0；连连看两局 63 词重叠 46（`ket-core-parts` 仅 82 词，抽 63 必然重叠 ≥44，属词库规模而非实现缺陷；池大时降低）。
- **听音连单词**：已有 `usedEids` 会话去重（池 48 抽 4），未改。
- 边界：不改 iframe 契约（只改宿主传给 iframe 的 `words`），不写 IDB / FSRS。

#### D-362　沪教版（上海教育出版社·牛津）初中英语 7–9 年级词库包（2026-12-31，用户授权）

- 来源：TapXWorld/ChinaTextbook 公开教材 PDF（初中/英语/沪教版-上海教育出版社，6 册 46 单元）；家庭自用（D-107），PDF SHA 记录在 sources.json。
- 提取：附录「Words and expressions in each unit」逐单元英文词条；中文仅在字体正常册（七上/八上/九下）保留，字体乱码册（七下/八下/九上部分）丢弃中文、由词池/ECDICT 补充，不编造。
- 口径：单元词表 1,267 条（纯单词 1,055 + 短语 212）；教材字母序全量约 1,482 条；均不含人名/地名/专有名词。
- 打包：每年级一包 `hujiao-junior-7/8/9`；Part = 各册各 Unit（带单元标题，如「七上 Unit 1 Making friends」），另设「各册 补充短语」Part 收录字母序表独有的实词短语（排除人名地名/句型）；成员用 parts[].eids。
- 词池：补 120 + 12 条缺失词 → 不可变池 `2026.12.31.2`（24,306 词）；现有全部包同步升级 poolRef，默认池/starter 常量同步。
- 商店：taxonomy 新增 `sub: hujiao-junior`（初中/教材同步/textbook）；SUBS 与 PacksPage 显示名同步。
- 2026-12-31 标题补齐：全页扫描 PDF + 外部核对（360 搜索 / 21 世纪教育网 / 教习网）补全 4 个此前缺标题单元——七下 U2 Travelling around the world（外部多来源确认）、八上 U8 English Week、八下 U8 Life in the future、九上 U8 Surprise endings（PDF 正文）；46 个单元标题全部齐备。3 个初中包发新版本 `2026.12.31.4`（同池 `2026.12.31.3`，不升池，只更新这 3 个包）。

#### D-363　沪教牛津小学英语 1–6 年级词库包（2026-12-31，用户授权）

- 来源：joe-qai/English_Flashcard_Garden `data/textbook-index.json`（12 册 94 单元，1,261 词，中文齐全），原站 51jiaoxi 词表；家庭自用（D-107）。
- 过滤：整句（含 ?!./ 括号的句型）、语法条目不入词表；只保留单词与短语。
- 打包：每年级一包 `hujiao-primary-1..6`；Part = 各册各 Unit（带单元标题，如「一上 Unit 1 What is your family like?」）；成员用 parts[].eids。
- 词池：补 196 条缺失词（均有教材中文）→ 不可变池 `2026.12.31.3`（24,502 词）；现有全部包同步升级 poolRef，默认池/starter 常量同步。
- 商店：taxonomy 新增 `sub: hujiao-primary`（小学/教材同步/textbook）；SUBS 与 PacksPage 显示名同步（沪教牛津小学）。

#### D-364　词库商店按学习阶段与系列组织（2026-12-31，用户授权）

- 补充 D-101、D-222、D-226、D-351、D-360：商店背词分区首层为启蒙→小学→YLE→KET→PET→初中→高中→大学→出国→成人与商务→其他；真题、阅读、口语仍保留独立分区。依据目录的 stage/group/sub 分类；本机导入或缺少元数据时归其他并仍可搜索。
- 真实目录盘点（2026-12-31）：public/content/pack-catalog.json 当前公开 79 个词包，启蒙 4、小学 18、YLE 3、KET 5、PET 1、初中 14、高中 23、大学 5、出国 5、成人 1。小学系列为人教 8、沪教牛津 6、教科 4；初中为人教 4、外研 6、沪教 3、通用 1；高中为人教 11、北师大 11、通用 1。大学当前公开四级 1、六级 1、考研 1、专四 1、专八 1；taxonomy 中另有隐藏 cet4-2/cet4-3（新东方四级），不能将隐藏项显示为可下载的新资源。词数以内容目录和实际数据为准。
- 系列归并只影响目录呈现：同阶段同教材版本为一个入口，点击展开册次；高中分别展示必修/选修，各册按实际册次排序；同考试下按实际来源和用途区分官方、核心、专项等。单一资源直接展示。不得通过删除、重命名或合并已发布 packId 达到归并；已安装历史包依然可检索和使用。
- 内容查重先读取实际成员 eid 集合，分别记录交集、各自覆盖率和并集；相同词不代表学习用途相同。无需为目录优化生成新内容包、改池或改 FSRS；若后续确需内容级合并，应独立登记数据迁移决策。
- 搜索跨系列匹配名称、来源、分类和简介；状态筛选区分全部/已安装/未安装；结果按真实数量显示，返回列表保持筛选。三端沿用既有墨玉、暖金、3D 图标和玻璃材质；横屏分类与内容并列，竖屏双列，手机单列紧凑布局，保持触控命中与完整名称。
- 同一长列表原则应用于词汇表和背词、真题、阅读、口语的选包入口；保留已有虚拟滚动、安装、切换、进度与学习服务。游戏不在本轮范围。
- 验收按 T-269～T-272：真实内容安装与练习流程、三端截图、现有 HTML 前后对照、受影响与完整测试；浏览器证据区分真实构建与临时预览，未测不标完成。

#### D-365　沪教版小学英语更名、初中下架与新旧教材版本核对（2026-12-31，用户明确）

- **版本核对结论**：用户截图词书为「沪教版 2024/2025 新课标改版」（七上 326/330、七下 297、八上 266、八下 243 词）；我们此前发布的初中包基于 ChinaTextbook 的 **2012 旧版** PDF（七上 210、七下 170、八上 223、八下 247、九上 233、九下 184），因此词数差异来自**新旧教材版本**，不是提取遗漏。新版初中官方书末词表（junglehu/english-trainer，ISBN 9787572027338）七上为 **256 词 + 103 短语**，App 的 326 是含部分短语的口径。
- **用户决定（2026-12-31）**：**初中不要**；小学改用「沪教版小学英语」名称（新华书店/沪教版小学英语单词表口径）。
- **执行**：`hujiao-junior-7/8/9` 在 taxonomy 标 `hidden: true`（R2 已发布对象不删，仅商店下架，已安装用户本地仍可用）；`hujiao-primary-1..6` 更名为「沪教版小学英语 X 年级」，发新版本 `2026.12.31.5`（同池 `2026.12.31.3`，不升池）；新版初中 7A 数据已采集（`content/source/hujiao-2024-junior/`）但**按用户要求暂不发布**。

#### D-366　沪教版（2024）初中七/八/九年级词库包（2026-12-31，用户明确要初中新版）

- 来源：`busiyiworld/maimemo-export`（墨墨背单词词库导出，MIT）`exported/list` + `exported/translation`；七上采用「沪教版牛津英语七年级上册（2024版）」，七上单元标题取自 `junglehu/english-trainer`（ISBN 9787572027338，官方书末词表）。
- 数据：六册 46 单元，1,525 词（七上 331 / 七下 233 / 八上 242 / 八下 264 / 九上 259 / 九下 196），中文覆盖约 95%。
- 打包：`hujiao-2024-junior-7/8/9` 每年级一包（七 16 Part / 534 词、八 16 / 504、九 14 / 448）；Part = 各册各 Unit（每课一个 Part）；七上 8 单元带官方标题（Friendship、School life、The seasons、The Earth、Off to space、Travelling around Asia、Fun after school、Collecting as a hobby），七下及八/九暂显示「Unit N」。
- 词池：补 100 条缺失词（73 条用词书中文，ECDICT 兜底）→ 不可变池 `2027.01.01.1`（24,602 词）；现有全部包同步升级 poolRef。
- 商店：taxonomy 新增 `sub: hujiao-2024`（初中/教材同步/textbook，名称「沪教版初中（2024）」）；SUBS 与 PacksPage 显示名同步。
- 旧版（2012）`hujiao-junior-7/8/9` 保持隐藏；新版以「沪教版初中（2024）」发布。

#### D-367　旧版沪教初中恢复上架与竖屏商店筛选修复（2026-12-31，用户明确）

- **恢复旧版**：`hujiao-junior-7/8/9`（2012 旧版沪教版初中）去掉 taxonomy `hidden`，名称改为「沪教版初中英语（旧版）七/八/九年级」，重建到当前不可变池 `2027.01.01.1`（17/17/16 Part，378/472/425 词），与新 2024 版同放「初中」栏目；PacksPage `SUB_NAMES['hujiao-junior']` 改为「沪教版初中（旧版）」。
- **竖屏筛选修复**：`patterns.css` 的 `.store-stages` 增加 `flex: none`。根因：该元素是 `.col-a` 纵向 flex 的子项，且带 `overflow:auto`，`min-height:auto` 退化为 0，在 768–1023 竖屏布局里被压成 8px 高、只露出滚动条；`flex:none` 让分类 chips 保持 62px 可点。
- **发布**：R2 上传 `delivery/r2-upload-report-20261231T094032Z.json`（uploaded 10 / skipped 5589 / failed 0 / gate 5593），catalog 82 包、全部 `poolVer 2027.01.01.1`；`content:check` 62/62。前端 v0.1.96 部署完成（`95a89cf5.ket2.pages.dev`，线上 768×1024 实测筛选可见、初中组含新旧两套）。
- **过程问题记录**：① 改 `src/shell/changelog.ts` 后忘记重建 `public/content/changelog.json`，版本门禁拒绝部署——按 `build-changelog-json.mjs` 重建即可；② 部署时 `dist` 被并发构建清空，wrangler 报 `ENOENT ...pack.json`，确认无并发构建后重跑成功。

#### D-368　游戏释义复合词性前缀清洗与首题音频时序修复（2026-12-31，用户反馈）

**释义显示 `phr`**：词池存在 `phr v. 出故障`（784 条）与 `n&a.` / `vt&vi.` / `a&ad.` / `n & v.` / `n v&n.` 等复合词性前缀；`zh-gloss.ts` 词性表没有 `phr`，正则也只支持单个 `xxx.`，清洗后卡面只剩 `phr`。

- 修法：`POS_WORDS` 增 `phr`、`ad`；`POS_PREFIX_RE` 改为可连续匹配多个词性标记（空格 / `&` / `/` / `,` 连接）后整体剥掉；补充 8 组断言（`phr v.`、`n&a.`、`vt&vi.`、`a&ad.`、`n & v.`、`n v&n.`、`n pl.` 等）。
- 实测：全池 386,681 条，`phr` 残留 **0**（拉丁残留由 2,965 降到 1,093）；剩余为词典脏数据（`CD播放机`、`X光` 类专名、字面 `\n`），不在本次范围。四款游戏与单词消消乐共用 `shortZhOf`，一并生效。

**打地鼠首题无声**（两个叠加原因）：

1. `preloadQuestionAudio` 异步加载，`showQuestion(0)` 在 260ms 后调用 `playAudioByIndex`，此时 `scene.cache.audio.exists()` 仍为 false，直接 `onBlocked()` 放弃；
2. 宿主 `unlock` 消息可能早于 Phaser 场景就绪，`scene.sound.unlock()` 被 `sceneRef` 为空跳过；且宿主先发 `launch` 再发 `unlock`，首题播放发生在解锁之前。

修法：`playAudioByIndex` 缓存未命中时每 100ms 重试、最多约 2s；`unlockAudio()` 内同时解锁 Phaser sound manager（`scene.sound.unlock()` + `context.resume()`）；新增 `pendingUnlock`，`startRound` 场景就绪后补解锁；宿主 `sendLaunch` 改为**先 `unlock` 后 `launch`**。

**小镇首单无声**（同因）：宿主先 `launch` 后 `unlock`，iframe 收到 `launch` 立刻 `playWord(current)`，此时音频尚未解锁。修法：宿主改为先 `unlock` 后 `launch`；iframe 新增 `unlockInFlight` / `pendingWord`，静音解锁完成后再播首词，避免静音 wav 覆盖词音。

**实测**（本地 390×844 Playwright，`pageErrors: 0`）：打地鼠首题 `playing: 1`、`locked: false`、`ctx: "running"`，10 条题目音频已进缓存；小镇 audioLog 为 `[静音 wav ok, information.mp3 ok]`，首单即朗读。

**发布**：v0.1.97 已部署（deployment `f26b9c4a`）。线上复核：`check:prod` 14/14、`prod-smoke` 28/28、`game-smoke` 六款全 PASS（`pageErrors: 0`）；线上首题发音实测打地鼠 `playing:1`/`locked:false`/`ctx:running`、小镇 `[静音 wav ok, visitor.mp3 ok]`；线上连连看 63 词与翻牌 12 词的中文均无 `phr`/`n&a` 残留。

## 3. 变更协议

1. 新需求/修正先追加一条 D-xxx，注明“取代/补充 D-xxx”；不改写旧条目。
2. 旧决策完整正文在 `docs/archive/决策记录.md`（D-001～D-058）与 `docs/archive/决策记录-D-059-D-189.md`（D-059～D-189）；本文件 = 全量索引 + 活跃正文（D-190 起）。
3. 当前活跃文档冲突时，按 `ENGINEERING.md` §2 冲突优先级（D-080 单一真源）处理；仍冲突则停止施工，先补决策。
4. 一次性审计/过程报告只放 `delivery/`，不进入本文件。
5. 滚动归档（D-225）：把旧条目移入 `docs/archive/` 时原文不得改写；在 §1 索引与 `docs/spec/00` §4.1 登记归档文件；新决策仍按最大编号 +1 递增。
