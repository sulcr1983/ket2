# Release 0.1.52 — 2026-12-23（D-256 三模块任务页统一设计）

- 版本：0.1.52（`package.json` 与 `src/shell/changelog.ts` 顶部一致，changelog 53 条）
- 构建：`NODE_OPTIONS= npm run build`；入口 `assets/index-ISZdfb02.js` / 样式 `assets/index-D6vger_U.css`；precache 17 项（2070.80 KiB）；上传 4 文件（16149 已存在）；最大池 gz 8,630,224 B（< 20 MiB 告警线）
- 门禁：`npm run check` **134 文件 / 790 项全过**；`npm run check:pwa` 通过；`npm run check:css` 通过（声明块 1149、裸 px 0、未登记 `!important` 0、跨层覆盖 0、非标准断点 0）
- 浏览器门禁（本轮 `delivery/` 清理后 dev server 恢复，全部跑通）：
  - `check-layout3` 五页三端结构两两不同（learn 修复后 1024 `learnColTracks:2` 侧置信息栏，不再与 768 同构）
  - `check-ui` 七页全 OK（D-253 的 `btnPrimary.minHeight` 52→44px 走既有 `design/ui-exemptions.json` 豁免）
  - `check-pages` 4 档 × 14 页 = 56 组合 0 失败（`primaryLarge` 探针排除 `.learn-foot` 后，D-253 的 44px 底栏按钮不再误判为大 CTA）
- 部署：Cloudflare Pages deployment `95695e0a-41f1-45db-a382-86f5bd91b9ab`（https://95695e0a.ket2.pages.dev）；生产 https://ket2.pages.dev（main）
- `check:prod`：**12/12**（线上入口 `assets/index-ISZdfb02.js` 与本地一致、版本显示 `v0.1.52`）
- 生产浏览器冒烟：**28/28，0 console error**（`smoke.json`；含四关串联、结果页、奖励页、各路由）
- 回滚目标：上一生产 deployment `fed07b15-b41d-445b-8fef-ae8dcb052c89`（0.1.51）
- 变更（T-200，D-256）：
  1. **移除「本轮」数字卡**：`ExamSessionPage.vue` / `SpeakingSessionPage.vue` 删除 `.learn-rail` 侧栏，进度统一看顶栏 `learnbar`；`patterns.css` / `components.css` 删除 `.learn-rail` 规则。
  2. **真题取消常驻答题卡右栏**：删除 `aside.col-b--detail` 答题卡栏，统一由顶栏按钮 → Sheet 打开。
  3. **真题横屏主卡横向化**：1024 landscape `.learn-col:has(> .qcard)` 两栏（题干卡 | 选项+解析）；`check-layout3` 签名新增 `learnColTracks`。
  4. **练习模式答对自动下一题**：`pick()` 保存后练习模式选对且非末题，约 0.8s（`AUTO_NEXT_MS`）自动 `goTo(index+1)`；答错停留看解析；模拟考不自动；翻题/跳过/重载/切题/卸载清理计时器。
  5. **读课文正文占主区**：阅读器加 `content--reader`，横屏 `1.7fr / 0.8fr / minmax(200px,240px)`。
  6. **修两处遗留**：D-252 移除 learn-rail 后 learn 页 768/1024 同构（横屏侧置 learn-status 修复）；D-252 的 `<640` 段误改通用 `.card` padding 破坏 412 基线（移除该 padding 收紧）。
- 已知未运行 / 未验证：T-104c 真实双设备同步、T-106 真机验收、音标 `əˈvəʊ` 字形真机复核；Worker/R2 未部署。
