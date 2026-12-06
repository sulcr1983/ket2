# ket2 Cloudflare 资源命名（2026-12-06）

> 只记录命名与边界；Worker 代码在 S5 前不实现、不复制 V1/V2 代码。

## 已创建（仅新资源，未部署内容）

| 资源 | 名称 | 地址/说明 |
|---|---|---|
| Pages 项目 | `ket2` | `https://ket2.pages.dev`（首次部署后可用） |
| R2 内容桶 | `ket2-cloud-packs` | 词池/包/媒体公开只读 |
| R2 备份桶 | `ket2-cloud-backup` | 家庭加密快照 |

## 计划（S5，未创建 Worker）

| 资源 | 名称 | 说明 |
|---|---|---|
| Worker | `ket2-cloud` | 内容只读 + 备份条件写 + AI 转写路由（按 V3 契约重写，不抄 V1/V2） |
| Worker 自定义域 | `ket2-cloud.tizifree.ccwu.cc` | 沿用旧域的区域，仅换 ket2 前缀；待 Worker 首次部署时绑定 |
| Pages 自定义域 | 暂不绑定 | 沿用旧 Pages 只使用 pages.dev 的做法 |

## 环境

- `.env` 位于 ket2 根目录，已从 `ket/.env` 复制；**不提交、不打印、不进导出**。
- `PAGES_PROJECT=ket2`，避免误用旧项目 `ket`。
- 旧资源 `ket` / `ket-cloud` / `ket-cloud-*` 一律不修改、不复用。

## 约束

- S5 前不部署 Worker/同步。
- 不复制 V1/V2 Worker 代码；V3 Worker 按契约重写。
- 工作池/媒体只进 `ket2-cloud-packs`；备份密文只进 `ket2-cloud-backup`。
