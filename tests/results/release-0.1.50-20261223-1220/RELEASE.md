# Release 0.1.50 — 2026-12-23（D-254 拼写提示改为按住看拼写）

- 版本：0.1.50（`package.json` 与 `src/shell/changelog.ts` 顶部一致，changelog 51 条）
- 构建：`NODE_OPTIONS= npm run build`；入口 `assets/index-K4q0HKEe.js` / 样式 `assets/index-DBNK5Zr1.css`；precache 17 项（2071.17 KiB）；最大池 gz 8,630,224 B（< 20 MiB 告警线）；音频剪枝 `coreSize 5278`（`w` keep 5278 / drop 18802，`e2` keep 4210 / drop 1042，`mediaIndexPrunedRefs 19367`）
- 门禁：`npm run check` **133 文件 / 784 项全过**（较 0.1.49 新增 1 项 D-254 回归）；`npm run check:pwa` 通过；`npm run check:css` 通过（裸 px 0、未登记 `!important` 0、跨层覆盖 0、非标准断点 0）
- 部署：Cloudflare Pages deployment `01bf1120-808d-4f16-b22c-cf895a4fa3ca`（https://01bf1120.ket2.pages.dev）；生产 https://ket2.pages.dev（main）；先经 preview 分支 `preview-0150`（deployment `3d1f647c`）实测交互后才上生产
- `check:prod`：**12/12**（线上入口 `assets/index-K4q0HKEe.js` 与本地一致、版本显示 `v0.1.50`）
  - 注：首次 `check:prod` 报「入口不一致」为 Pages 别名边缘传播延迟（直接查 `01bf1120.ket2.pages.dev` 入口已是新构建），等待约 40 秒后重跑即 12/12。
- 生产浏览器冒烟：**28/28，0 console error**（`smoke.json`；含 412/768/1024 零横向溢出、PWA manifest/Service Worker 激活、奖励页 `ok: true`）
- 深度点击冒烟：`deep-click.json` 23 步中 22 通过，唯一失败「结果页→奖励」与 0.1.49 的 `tests/results/release-0.1.49-20261223-1155/deep-click.json` **同名同因**（结果页 `hasReward=false` 时不渲染「查看收获」，属脚本条件分支），`errors: 0`、`badResponses: []`，非本次回归
- 回滚目标：上一生产 deployment `ec5affab-8577-44f4-94df-1bdcc2b2ed51`（https://ec5affab.ket2.pages.dev，0.1.49）
- 变更（T-198，D-254）：
  1. **拼写提示改按住显示**：「看一眼」→「按住看拼写」；`@pointerdown` 显示完整拼写，`@pointerup` / `@pointerleave` / `@pointercancel` / `@blur` 立即隐藏，删除 D-166 的 2.5 秒定时器（`PEEK_MS` / `peekTimer` / `clearPeekTimer` / `onBeforeUnmount`）。
  2. **键盘等价**：Space / Enter 的 `keydown`（`.prevent`）显示、`keyup` 隐藏，不做只有鼠标可用的交互。
  3. **不再用 `disabled` 表达状态**：`.btn:disabled` 带 `pointer-events: none`，按住时禁用会吞掉 `pointerup` 导致拼写永不消失；改用 `.btn--hold:active` 与 `.meta.is-peeked`（主色 + 粗体）。
  4. **屏蔽移动端长按系统手势**：新增 `.btn--hold`（`touch-action: manipulation` + `user-select` / `-webkit-user-select: none` + `-webkit-touch-callout: none`），避免「按住看」变成「长按选中 / 复制气泡」。
  5. 契约不变：不计错次、不评 FSRS，每次按住记一次 hint 事件。
- 真实浏览器实测（preview `3d1f647c`，`#/learn/ket-core-parts/spell?kind=new&part=p1`）：默认提示 `w······` → 派发 `pointerdown` 后变 `website`（类名 `meta center is-peeked`，颜色 `rgb(13, 59, 46)` 主色）→ 派发 `pointerup` 后回到 `w······`；`showsFullWordWhileHeld: true`、`hiddenAfterRelease: true`；`.btn--hold` 计算样式 `touch-action: manipulation`、`user-select: none`。
- 本轮另完成 0.1.49 收尾入库：`DECISIONS.md` D-252/D-253 与 `TASKS.md` T-197 的 deployment 记录对齐线上实际 `ec5affab`（0.1.49），提交 `59c254e` / `dbcbe21` / `7badfec`。
- 已知未运行 / 未验证：T-104c 真实双设备同步、T-106 真机验收、浏览器视觉门禁 `check-ui` 全量未取得完整通过报告、音标 `əˈvəʊ` 字形真机复核；Worker/R2 未部署。
