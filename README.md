# 小S英语 V3（ket2）

> **地位**：仓库入口；当前活跃文档与目录契约的唯一阅读入口。

家庭自用英语学习 PWA，V3 全新重构。`ket`（V1 线上 / V2 冻结）只读，不修改、不复制运行时代码。

- **仓库**：私有 `sulcr1983/ket2`；`main` 跟踪 `origin/main`；当前分支 `feat/s3-foundation`
- **当前阶段**（2026-12-14，D-092/D-170/D-173 对齐）：MVP-1 背单词闭环已完成并收口（T-143：错词 3 次入本、复习中英变体、朗读配置入口、备份提醒、商店推荐）；**0.1.23 已部署生产**（deployment `3dea6897`，入口 `assets/index-DVaQqNWx.js`），生产 HTTP 冒烟 12/12、浏览器冒烟 **25/25**；`npm run check` **68 文件 / 289 项全过**，`npm run check:browser` 五档门禁全过；真机与讯飞真实录音仍未验证。
- **总蓝图**：[BLUEPRINT.md](BLUEPRINT.md)（2026-12-07 整合 18 项拍板；长期阶段 L0–L10）
- **MVP-1**：完整 phase1 背词 + 内容包优先/Part + 任务内增减 + 全量结果页；朗读、双拼写、zh2en 全部保留（D-059/D-070/D-071）
- **时间盒 B**：2026-12-20 全量 MVP-1（目标，非承诺；范围较 D-059 扩大，按 D-064 功能不砍、日期可调）
- **同步**：普通云存储、不做 E2E（D-074）；用户确认手机/iPad 交替使用，**T-104 同步与备份为下一阶段首项**；MVP-1 当前用导出/导入换机；D-009 精确合并保留
- **近期不做**：真题、口语、阅读（用户确认后置）、自建词库、宠物装饰/动作解锁；完整统计仪表盘已部分完成（D-105）

## 活跃文档（先读这 6 份 + AI 基准 + 任务清单 + 分册）

1. [BLUEPRINT.md](BLUEPRINT.md) — 总蓝图、长期路线、跨模块原则
2. [PRODUCT.md](PRODUCT.md) — 产品范围、用户旅程、MVP-1 验收口径
3. [DECISIONS.md](DECISIONS.md) — 唯一决策入口；D-001～D-170
4. [DESIGN.md](DESIGN.md) — 架构、ID/存储、事务、同步、词池
5. [ENGINEERING.md](ENGINEERING.md) — 技术栈、测试、门禁、部署、Git
6. 本 README
7. [TASKS.md](TASKS.md) — 唯一执行任务清单；当前 `T-xxx`、验收与证据

> AI 编程基准：[AGENTS.md](AGENTS.md) — 工作原则、工程硬约束、规则治理；审计流程见 [13-AI上下文与规则审计](docs/spec/13-AI上下文与规则审计.md)。

分部分施工规格在 [docs/spec/](docs/spec/)：

- [00-目录与产出物约定](docs/spec/00-目录与产出物约定.md) — 文件放置/命名/生成物/归档处置
- 01-背词 / 02-真题 / 03-口语 / 04-阅读 / 05-词汇与错题
- 06-内容包与Part / 07-数据与FSRS / 08-同步与备份 / 09-统计与奖励 / 10-UI与验收
- [11-工程运行规范](docs/spec/11-工程运行规范.md) — Git/测试/夹具/门禁/发布回滚细则
- [12-前端UI设计](docs/spec/12-前端UI设计.md) — 给 Stitch 的 MVP-1 前端设计输入
- [13-AI上下文与规则审计](docs/spec/13-AI上下文与规则审计.md) — AI 上下文/规则审计流程（按需加载）
- [14-UI设计规范](docs/spec/14-UI设计规范.md) — 视觉令牌、组件变体、插画规则与前端闸门（D-085/D-086）
- [15-服务层UI契约](docs/spec/15-服务层UI契约.md) — 前端调服务层的公开签名、出参与错误码（无需读实现）

历史审计、S2.1 报告、规格全文、契约、数据模型、验证报告、继承资料都在 [docs/archive/](docs/archive/)；**归档只读，不作为当前真源**。

## 基础素材

V1/V2 的池、词库包、题库/课文/词典、图片与音频已盘点并复制到 `content/source/`；入口与来源/校验见 [content/source/README.md](content/source/README.md)。295MB 音频只本地保留、不进 Git；视觉素材在 `assets/legacy/`。

## 快速命令

```bash
# 生产骨架
npm install
npm run dev
NODE_OPTIONS= npm run build
npm run typecheck
npm test                         # 生产测试（当前 68 文件 / 289 项）
npm run check:layout             # 目录/命名/白名单检查
npm run check                    # version + layout + classes + inline + css + typecheck + test
npm run check:browser            # 五档页面 + 大字体 + UI 不变量 + 三端结构 + 竖屏密度（需先起 dev server）

# 参考模型（S2.1 基线 83/82/1；不是产品测试）
cd tests && npm test

# 真实安装 UI：完整 V3 池是本地 public/content/pool 资源，不随仓库分发
# 先复制 content/pool/2026.12.5.1.json + manifest 到 public/content/pool/
cd tests && node scripts/real-pool-smoke.mjs

# 转换真实池（源池已在 content/source；注册表不可再生）
KET_V1_POOL=content/source/pool/lex/2026.12.5.json node content/scripts/convert-v1-pool.mjs
```

## 安全与边界

- `.env` 仅本机，永不提交/打印/导出；`.env.example` 只有变量名。
- 仓库私有；真实学习样本 `tests/fixtures/v1-idb/` 仅作夹具，不得公开或进入发布包（D-062）。
- 云同步为普通云存储、不做端到端加密；产品文案不得宣称 E2E（D-074）。
- `content/pool/` 生成物、`delivery/` 一次性审计包不进 Git。
- 不修改 `ket`、V1 Cloudflare 资源；Pages `ket2` 已部署（用户已授权），Worker 未部署。
