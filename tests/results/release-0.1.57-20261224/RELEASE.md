# Release 0.1.57 — 2026-12-24（平板横竖屏学习页布局 + 词卡「详情」按钮 + 本次关卡落库）

- 版本：0.1.57（`package.json` 与 `src/shell/changelog.ts` 顶部一致，changelog 58 条）
- 构建：`NODE_OPTIONS= npm run deploy`（内置 check-release → check → build → wrangler pages deploy）；入口 `assets/index-DPZkqmqC.js` / 样式 `assets/index-DS3dD1-_.css`；precache 17 项（2090.62 KiB）；上传 5 文件（4885 已存在）
- 门禁：`npm run check` **137 文件 / 807 项全过**；`npm run check:release` 通过；`check:version` v0.1.57（58 条）；`check:css` 通过；`check:pwa` 通过
- 部署：Cloudflare Pages deployment `1fb3b4d3-0370-48d9-bdb7-192d1c273bd0`（https://1fb3b4d3.ket2.pages.dev）；生产 https://ket2.pages.dev（main）；经 Clash 代理（`HTTPS_PROXY=http://127.0.0.1:7897`）完成
- `check:prod`：**14/14**（线上入口一致、版本 v0.1.57、更新记录 v0.1.57 · 58 条、音频走 R2 域 `ket2-audio.supersu.ccwu.cc` 200）
- 生产浏览器冒烟：**28/28，0 console error**（`smoke.json`）
- 回滚目标：上一生产 deployment `b62974ea-ed90-42f1-a754-3af035f511ab`（0.1.56）
- 变更（D-261 / D-262）：
  1. **横屏学习四关按参考图复刻**：识别关合并大卡（题型 chip 顶、居中大喇叭、2×2 选项、字母圆徽标）；词卡关左右两栏（左词卡玻璃卡、右纯文本分节）。
  2. **横屏左栏**：本轮学习白玻璃卡 + 三项淡彩玻璃统计（词 / 已完成 / 已跳过），不显示今日新词；侧栏 `.rail` 按规范恢复贴边玻璃，补悬停 / 键盘焦点，「我的」沉底。
  3. **词卡「详情」**：从隐蔽的 ⓘ 图标改为带文字「详情」小按钮（`btn--secondary btn--sm`），保留 `aria-label="查看详情"` 与跳转逻辑。
  4. **本次关卡落库**：背单词首页「本次关卡」开关保存到当前词库的关卡覆盖（`updatePackGateModules`），刷新后仍生效；「开始复习」「继续上次」带 skip 查询。
  5. **平板竖屏（768）**：学习四关贴顶排布（不再上下居中留空白）；词卡图浮片 160→128、内图 136→104、主列间距收紧（词卡 1028→984px）。
- 已知未运行 / 未验证：T-104c 真实双设备同步、T-106 真机验收；Worker 未启用。
