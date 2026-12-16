# ket2 Cloudflare 资源命名（2026-12-06，2026-12-15 更新）

> 只记录命名与边界；Worker 代码按 V3 契约重写，不复制 V1/V2 代码。

## 已创建

| 资源 | 名称 | 地址/说明 |
|---|---|---|
| Pages 项目 | `ket2` | `https://ket2.pages.dev` |
| R2 内容桶 | `ket2-cloud-packs` | 词池/包/媒体公开只读（未发布内容） |
| R2 备份桶 | `ket2-cloud-backup` | 云同步日志 + 云端备份（T-104b 起使用） |
| Worker | `ket2-cloud` | `https://ket2-cloud.tizifree.ccwu.cc`（自定义域）；`https://ket2-cloud.sulcr-hotnews.workers.dev` 备用（本机网络不可达） |
| Pages 自定义域 | 暂不绑定 | 沿用旧 Pages 只使用 pages.dev 的做法 |

## Worker（T-104b，D-207 / D-208）

- 源文件：`cloudflare/worker/src/*.ts`（入口 `index.ts`）+ `cloudflare/worker/wrangler.toml`；绑定 `BACKUP_BUCKET` / `PACKS_BUCKET`。
- 部署（钉版本；wrangler 不进 `package.json`；**工作目录必须是 `cloudflare/worker`**，避免根目录 `.env` 被读入）：

```bash
cd cloudflare/worker && npx wrangler@4.173.1 deploy
```

- 存储布局、接口与鉴权见 `docs/spec/08-同步与备份.md` §6.1。
- 回滚：`npx wrangler@4.173.1 rollback`（R2 数据不随 Worker 回滚删除）。

## 环境

- `.env` 位于 ket2 根目录，已从 `ket/.env` 复制；**不提交、不打印、不进导出**。
- `PAGES_PROJECT=ket2`，避免误用旧项目 `ket`。
- 旧资源 `ket` / `ket-cloud` / `ket-cloud-*` 一律不修改、不复用。

## 约束

- 不复制 V1/V2 Worker 代码；V3 Worker 按契约重写。
- 工作池/媒体只进 `ket2-cloud-packs`；同步日志与备份只进 `ket2-cloud-backup`。
- 自定义域 `ket2-cloud.tizifree.ccwu.cc` 是独立主机名，不改动 V1 的 `tizifree.ccwu.cc/*` 路由。
