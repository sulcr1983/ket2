# 游戏板块原型（2026-12-26 / 2026-12-27 改版）

> 本目录是 **纯静态、可离线打开** 的人机交互原型，仅供点测手感与视觉；不含产品代码，不读写 `xiaos3` / FSRS / IDB，成绩仅存浏览器 `localStorage` 的 `ket2:proto:*` 键。产品实现已在 `public/game/` 落地，见 `docs/spec/17-游戏模块.md`。

## 打开方式

从 `home.html` 开始（双击或拖进标签页）：

- `home.html` — **ket2 系统内页形态的游戏首页原型**：共用 `.rail`（平板横屏）/ `.tabbar`（移动端与平板竖屏）语义、`.card` / `.btn` / `.chip` / `tokens.css`；10 个真实词库包切换；预留新增游戏位；含「听音连单词」入口；纯游戏成绩汇总
- `cakehu-full.html` — **3D 单词连连看**（本地化 `cakehu-3d` 真实 Three.js 棋盘引擎，ket2 词包 / R2 词图 / R2 词音）
- `town.html` — **Three.js + OrbitControls 真 3D 小镇听音送货**（自研替换旧 Canvas 2D；ket2 系统内页外壳、10 包切换、R2 词图/词音、昼夜切换、送达卡车动画、纯游戏成绩按包保存）
- `packs.js` — 共享 10 个真实词库包数据（仅含 ket2 R2 词图/词音）
- `vendor/` — 本地 `three.min.js` / `Tone.js` / `OrbitControls.js` / `tailwind-browser.js`

「听音连单词」入口：`../2026-12-26-listen-match/index.html`（已上线模块的独立原型，支持词库包切换）。

## 三端布局（独立设计，不是缩放）

| 端 | 导航 | 布局 |
| --- | --- | --- |
| 移动端 `<768` | 底部 `.tabbar` 六项 | 单列：主推 Hero → 全部游戏 → 即将开放 → 成绩与说明 |
| 平板竖屏 `768–1023` | 底部 `.tabbar` 六项 | 主区 + 右侧辅助栏两列；游戏卡两列 |
| 平板横屏 `≥1024 landscape` | 左侧 `.rail` 常驻，隐藏 `.tabbar` | 左导航 + 主区 + 右侧辅助栏；主卡横向化 |

复用 ket2 `src/ui/tokens.css` / `base.css` / `components.css`；图标统一 Phosphor（`@iconify-json/ph`，MIT）；配色/字重/圆角/间距遵循 `tokens.css`；`ui-ux-pro-max` 诊断的焦点环、触摸目标 ≥44px、安全区、reduced-motion 已落地。

## 切包口径（核心验收点）

顶栏「切换游戏练习词包」下拉列 10 个真实词库包（`packs.js`，来自 `public/content/pack-catalog.json` + `public/content/image-choice-words.json`），模拟独立指针 `settings.currentGamePackId`（默认跟随 `currentPackId`，不修改背单词当前包）。实测切包后：

- 首页 Hero 词数、包名、成绩、跳转链接同步切换
- `cakehu-full.html?pack=N` 开局菜单与 3D 棋盘词表同步切换
- 棋盘最高分按包独立保存（`ket2:proto:best:<packIdx>`）

## 五档视口实测结果（Playwright + Chrome）

已实测 `375×667`、`412×915`、`768×1024`、`1024×768`、`1280×800`：

- 首页无横向滚动；移动端/平板竖屏显示 `.tabbar`，平板横屏显示 `.rail` 并隐藏 `.tabbar`；棋盘页与小镇页使用同一套 ket2 系统内页外壳（棋盘页画布避让 `.rail` / `.tabbar` / 右侧辅助栏）
- 10 包下拉 → 切包 → 进入 3D 棋盘 → 开局 → 配对得分 100 / combo 1 → 提示/洗牌/冰冻 → 返回首页流程无 console error
- 3D 小镇听音二选一 → 选对后送达计数 +1、连对 +1、任务推进到第 3 单；昼夜切换与 3D 视角旋转缩放可用
- 「听音连单词」入口 `../2026-12-26-listen-match/index.html` 在五档下均可达、无横向溢出
- 配对与送货用的真实词图/词音指向 ket2 R2：`https://ket2-audio.supersu.ccwu.cc/img/<slug>.webp`、`/w/<slug>.mp3`
- 返回首页保留切包指针与按包独立成绩；棋盘中文方块优先显示圆形裁剪的真实 R2 词图

## 素材来源

- **cakehu-3d**：本地化 Three.js 棋盘引擎、粒子、BGM、道具、连线判定与音效（本地 vendor）
- **LittleBuilders `art/`**：真实 3D 卡通道具/场景渲染图（data URI 内嵌，避免 `design/` 下新增二进制文件）
- **Phosphor**（`@iconify-json/ph`，MIT）：界面图标
- **ket2 R2**：真实词图与词音
- 版权不作阻塞（D-107），上游仓库无 LICENSE 已在调研文档如实标注；未部署

## 关联文档

- 调研：`delivery/research/2026-12-26-游戏板块开源调研.md`（本地物，不进 Git）
- 决策：`DECISIONS.md` D-312
- 规格：`docs/spec/17-游戏模块.md`
- 产品：`PRODUCT.md` §3.10
- 任务：`TASKS.md` T-229～T-231
