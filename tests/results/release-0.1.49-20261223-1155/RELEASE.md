# Release 0.1.49 — 2026-12-23（D-252 / D-253 响应式密度整改）

- 版本：0.1.49（`package.json` 与 `src/shell/changelog.ts` 顶部一致，changelog 50 条）
- 构建：`NODE_OPTIONS= npm run build`；入口 `assets/index-CULo-Jgy.js` / 样式 `assets/index-C6J4CxzV.css`；precache 17 项（2070.21 KiB）；上传 3 文件（16146 已存在），最大池 gz 8,630,224 B（< 20 MiB 告警线）
- 门禁：`npm run check` **133 文件 / 783 项全过**（v0.1.49，changelog 50 条）；`npm run check:pwa` 通过；`npm run check:css` 通过
- 部署：Cloudflare Pages deployment `ec5affab-8577-44f4-94df-1bdcc2b2ed51`（https://ec5affab.ket2.pages.dev）；生产 https://ket2.pages.dev（main）
- `check:prod`：**12/12**（线上入口 `assets/index-CULo-Jgy.js` 与本地一致、版本显示 `v0.1.49`）
- 生产浏览器冒烟：**28/28，0 console error**（`smoke.json`；含 412/768/1024 零横向溢出、PWA manifest/Service Worker 激活）
- 深度点击冒烟：`deep-click.json` 23 步中 22 通过，唯一失败「结果页→奖励」与历史 `tests/results/prod-smoke/deep-click.json` 相同，属既有脚本条件分支（结果页 `hasReward=false` 时不渲染「查看收获」），非本次回归；主冒烟「奖励页」通过
- 回滚目标：上一生产 deployment `5de3ecaf-db1f-4add-8212-513665ea57dc`（https://5de3ecaf.ket2.pages.dev，因 0.1.48 同源码误部署，实际内容版本回退到 `bfb374c3`）
- 变更（T-197，D-252 / D-253）：
  1. **全站响应式密度分档**：@container app `<640` 手机按 8px 节奏收紧行高、卡片与留白；`≥768` 平板放大留白、铺满四边；守住 412 原型基线与触控下限（`--tap-min: 44px`、阅读正文 `--lh-prose: 2.2`）。
  2. **学习页额度入口收敛**：彻底移除 `LearnShell` 的 `−1/+1` 与 `SheetShell` 弹层，改单行只读「今日新词 剩 x/y」；额度调整统一归「背词设置」，服务层 `adjustQuota` 保留但不由 UI 调用。
  3. **词卡密度与多义项**：手机词图浮片 104/80px、平板 160/136px；手机中文多义项默认前 2 条 +「看全部 N 条」复用「更多义项」弹窗，修正原「看例句」误标。
  4. **窄手机底栏按钮**：`<640` 学习页 `.learn-foot > .btn` 52→44px、上下 padding 8/12→4/4px；大字体档仍 58px、平板仍 52px；412 基线仅对实际比对主按钮的 3 页登记豁免。
- 已知未运行 / 未验证：T-104c 真实双设备同步、T-106 真机验收、浏览器视觉门禁 `check-ui` 全量未取得完整通过报告、音标 `əˈvəʊ` 字形真机复核；Worker/R2 未部署。
