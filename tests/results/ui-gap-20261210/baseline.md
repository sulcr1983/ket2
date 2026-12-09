# UI 诊断基线（0.1.5）

> 记录时间：2026-12-09T22:02:07+08:00
> 分支：`feat/s3-foundation`
> 工作副本：`delivery/ui-gap-20261210/baseline.md`（`delivery/` 被 gitignore，仅供本地查看）
> 用途：本任务后续诊断/修复只在此基线上追加，不覆盖另一个前端会话的成果。

## 1. 基线标识

| 项 | 值 |
|---|---|
| 版本 | 0.1.5（`package.json`） |
| 应用基线 commit | `7f6341d release(0.1.5): UI 收口、入场动效与更新机制修复` |
| 截图证据 commit | `20aa0b6 test(evidence): 0.1.5 五档页面截图基线` |
| 发布记录 | `tests/results/release-0.1.5-20261209-2158/release.json` |
| Cloudflare | deployment `21c1f3b2`，https://ket2.pages.dev |
| 构建指纹 | `assets/index-B2b25LDi.js` |

## 2. 基线文件清单（相对 0.1.4 / `d596722`）

- 决策与任务：`DECISIONS.md`（新增 D-108）、`TASKS.md`（T-117～T-120 DONE）
- 规范：`docs/spec/10-UI与验收.md`、`docs/spec/14-UI设计规范.md`
- PWA / 更新：`src/shell/pwa.ts`、`src/shell/changelog.ts`、`vite.config.ts`、`index.html`
- UI：`src/ui/App.vue`、`src/ui/components.css`、`src/ui/tokens.css`、
  `src/ui/pages/{HomePage,MePage,PacksPage,StatsPage,VocabPage,WrongbookPage}.vue`、
  `src/ui/styles/{layout-fixes,quick-links}.css`
- 新增：`scripts/check-pages.mjs`、`src/ui/composables/useReveals.ts`、`useReveals.test.ts`
- 证据：`tests/results/pages-2026-12-09.json`、`tests/results/release-0.1.4-ui-20261209-2115/release.json`、
  `tests/results/release-0.1.5-20261209-2158/release.json`、`tests/results/screenshots/pages-2026-12-09/**`

## 3. 基线验证结果

| 命令 | 结果 |
|---|---|
| `npm run check` | layout OK；`vue-tsc --noEmit` 通过；**63 文件 / 266 测试全过** |
| `npm run check:pages` | **375/412/768/1024/1280 × 15 页 = 75 组合，失败 0** |
| 截图 | `tests/results/screenshots/pages-2026-12-09/<device>/<page>.png` |
| 结果 JSON | `tests/results/pages-2026-12-09.json` |

说明：本机已有另一个 Vite dev server（PID 27184，localhost:5173），本任务启动的 `npm run dev` 因端口锁失败；`check:pages` 复用了现有服务。

## 4. 已知未覆盖

- `check:pages` 只截默认态/空数据，未覆盖：真实学习记录、20+ 词列表、详情展开、滚动中段/底部、安装中/安装完成。
- 真机 iPhone/iPad/Android 安装与更新、讯飞真实录音仍未验证（见 release.json `knownUnverified`）。
- 0.1.5 截图是本任务诊断的“修复前”基线；后续修复不得改动这些截图，另存新目录。

## 5. 本任务边界

- 不重写另一个会话的已提交成果；诊断/修复以独立 commit 追加。
- 先产出 `delivery/ui-gap-20261210/` 差距清单，经用户确认后再改产品代码。
