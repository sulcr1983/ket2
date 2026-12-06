# 小S英语 V3（ket2）

家庭自用英语学习 PWA，V3 全新重构。`ket`（V1 线上 / V2 冻结）只读，不修改、不复制运行时代码。

- **仓库**：Git 已初始化；私有 `sulcr1983/ket2`；`main` 跟踪 `origin/main`
- **当前阶段**：**S3 已开工**（分支 `feat/s3-foundation`）；文档已压缩为 5 份，旧文档在 [docs/archive/](docs/archive/) 只读；另有未合并的 `main` 基线
- **MVP-1**：完整 phase1 背词功能；朗读 + tiles/keyboard 双拼写 + zh2en 全部保留（D-059）
- **时间盒 B**：2026-12-13 纵切；2026-12-20 全量 MVP-1（D-064；**目标，非承诺**；未达调日期，不砍功能）
- **同步**：两台设备交替使用；云同步 S5，MVP 先用导出/导入换机；D-009 精确合并保留（D-060）
- **生产代码**：`src/` 最小骨架已建立（`kernel/core/platform/services/modules/shell/ui`）；生产测试 5/5；`tests/` 的 83/82/1 仍是参考模型（D-066）

## 活跃文档（只读这 5 份）

1. [PRODUCT.md](PRODUCT.md) — 产品范围、用户旅程、验收口径
2. [DECISIONS.md](DECISIONS.md) — 唯一决策入口；D-001～D-069
3. [DESIGN.md](DESIGN.md) — 架构、ID/存储、事务、同步、词池
4. [ENGINEERING.md](ENGINEERING.md) — 技术栈、测试、门禁、部署、Git
5. 本 README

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
npm test                         # 生产测试 5/5

# 参考模型（S2.1 基线 83/82/1；不是产品测试）
cd tests && npm test

# 真实池冒烟（需要外部 V1/生成池；不随仓库分发）
cd tests && node scripts/real-pool-smoke.mjs

# 转换真实池（源池已在 content/source；注册表不可再生）
KET_V1_POOL=content/source/pool/lex/2026.12.5.json node content/scripts/convert-v1-pool.mjs
```

## 安全与边界

- `.env` 仅本机，永不提交/打印/导出；`.env.example` 只有变量名。
- 仓库私有；真实学习样本 `tests/fixtures/v1-idb/` 仅作夹具，不得公开或进入发布包（D-062）。
- `content/pool/` 生成物、`delivery/` 一次性审计包不进 Git。
- 不修改 `ket`、V1 Cloudflare 资源；应用/Worker 未部署。
