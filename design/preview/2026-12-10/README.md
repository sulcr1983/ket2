# 小S英语 · 视觉升级 v4（2026-12-10）

> **状态：待签核，不是规范。**
> 方向：**墨玉 + 极光玻璃（Aurora Glass on Jade）**。以生产视觉为基线——hero 整图、深墨玉主卡、card-banner、彩色卡、插画全部保留——叠加一套统一的设计语言：磨砂玻璃层、彩色极光光晕、半透明 SVG 装饰、彩色渐变索引卡、彩色图标块；字号下调，间距节奏拉开。
> 签核前不改 `src/ui/**`、`docs/spec/**`、`TASKS.md`。生产视觉基线备份在 `v1/`。

## 打开

双击 `index.html`，或：

```text
file:///D:/test/ket2/design/preview/2026-12-10/index.html
```

无需 `npm run dev`、无需构建；图片与图标都在本地，断网可看。

## 怎么看

- 顶部：`并排对照 / 只看改后`、`标准字号 / 大字体`、`手机 375 / 平板竖屏 768 / 平板横屏 1024`。
- 每个页面左右两个画框：左边当前生产，右边 v4。内容超出画框时在框内滚动。
- 三态是三套独立骨架，不是把手机拉宽：
  - **手机 375**：单列 + 底部玻璃 tabbar。
  - **平板竖屏 768**：通栏 hero + 主区/侧栏两栏（1.35fr / 1fr）+ 商店两列 + 锁定模块三列。
  - **平板横屏 1024**：玻璃 rail 88 + 主区 + 右侧辅助栏（今日待复习 / 本周）；主卡横向化（插画在左、数字与 CTA 在右）；学习页 196px 本轮栏 + 题干横向（文字左、插画右）+ 两列选项。

## 方向（五条）

| 项 | 内容 |
|---|---|
| Product | 家庭自用的 KET 词汇学习 PWA；孩子每天 10–15 分钟，家长管词库与进度。 |
| Character | 墨玉 + 极光玻璃：温暖、清晰、色彩丰富；不做纸感极简。 |
| World | 书桌、纸质词卡、墨与铅笔标记，罩一层薄薄的彩色光。 |
| Moments | hero 大图 + 玻璃进度条、墨玉主卡大数字、彩色索引卡、学习页大单词、统计主图。 |
| Signature | 半透明 SVG 圆环/波浪 + 玻璃表面 + 彩色图标块；数字统一 `tabular-nums`。 |

## 设计语言（v4 新增）

- **磨砂玻璃**：`tabbar` / `rail` / `segmented` / `search` / `lightbar` / `learnbar` / 分组头改 `backdrop-filter: blur(18px) saturate(1.5)` + 半透明表面 + 1px 高光描边。
- **极光光晕**：`.app` 背景叠加薄荷 / 天蓝 / 紫罗兰三处低饱和 radial，只做氛围，不抢内容。
- **半透明 SVG**：内容区右上渐变圆环、左下渐变波浪，`pointer-events: none`，不压文字。
- **彩色索引卡**：薄荷 / 天蓝 / 紫罗兰 / 琥珀 / 珊瑚五组渐变 + 同色描边 + 顶部内高光；锁定模块三色、入口卡两色、KPI 四色。
- **彩色图标块**：44px 渐变底 + 内高光 + 彩色图标，五色。
- **间距节奏**：组间 20 > 组内 12，卡片内 20；页面边距沿用生产 20。
- **圆角体系**：卡片 24 / 玻璃 20 / 控件 14 / 图标块 14。

## 保留什么（生产基线）

- hero 整图铺底 + 渐变遮罩/点阵、品牌栏白色文字。
- 深墨玉主行动卡、card-banner 插画、浅薄荷 CTA。
- 彩色 tint 卡、44px 彩色 tileicon、彩色状态 chip。
- 卡片 24 / 控件 14 / hero 30 圆角，卡片阴影与浮层。
- 全部插画（hero、锁定模块、词汇表/错题本、宠物、词卡、封面）。

## 改什么（v4 升级）

| 令牌 | 生产 标准 / 大字 | v4 标准 / 大字 | 用途 |
|---|---|---|---|
| `--fs-meta` | 14 / 16 | 13 / 15 | 辅助说明 |
| `--fs-body` | 16 / 19 | 15 / 19 | 正文；大字档保留门禁下限 19 |
| `--fs-strong` | 18 / 21 | 16 / 20 | 列表主文案 |
| `--fs-h3` | 18 / 21 | 16 / 20 | 卡片内分组标题 |
| `--fs-h2` | 22 / 24 | 20 / 24 | 卡片标题、页面标题 |
| `--fs-h1` | 28 / 30 | 24 / 28 | 页面主标题 |
| `--fs-num` | 38 / 42 | 30 / 34 | KPI 数字 |
| `--fs-word` | 50 / 58 | 46 / 52 | 学习页单词；长词 40 / 44 |

- 正文行高 1.6；辅助 1.5；标题 1.24–1.3；数字 1.05。
- 按钮/选项/链接字号跟随正文；统计控件降到 meta。
- 内容包详情封面 96→56，包名降为 strong 档。
- 背单词页：hero 2 层 + 玻璃进度条、复习并入卡底、关卡折叠一行。
- 统计趋势柱改 `--h` 百分比（与生产 `barHeight()` 一致）。
- 新增：`.hero__glass`、`.mod-main__figure`、`.col-b--wide`、`learn-rail`。

## 文件说明

| 文件 | 作用 | 是否进生产 |
|---|---|---|
| `index.html` | 审阅页、9 个模板（首页共享、背单词前后两版）、57 个内联 SVG 图标 | 否 |
| `after.css` | 唯一的提案差异层：令牌 + 玻璃/光晕/SVG + 彩色卡 + 三态 | 签核后按节迁入生产 |
| `preview.css` | 画框、工具栏、设备切换、hero 相对路径、画框内外壳方向 | 否 |
| `preflight.css` | 模拟 Tailwind 原生控件 reset（直接打开 HTML 必需） | 否 |
| `v1/` | 生产视觉基线样张 | 否 |

## 为什么通过后可以直接落地

- `after.css` 是生产补丁的预演：
  - 第 1 节 → `tokens.css`（字号 + `--v4-*` 玻璃/光晕/彩色卡令牌）；
  - 第 2–10 节 → `components.css`（SVG 装饰、玻璃表面、hero 玻璃条、彩色渐变卡、图标块、按钮/chip、首页主卡、商店/统计、学习页）；
  - 第 11 节 → `patterns.css`（三态骨架）。
  - 每条选择器去掉 `.app.after` 前缀就是生产写法；签核值就是落地值。
- **外壳方向例外**：`.app` 自身是容器，容器查询命中不了它。生产用 `@media (min-width:900px) and (orientation:landscape) { .app { flex-direction: row } }`；预览里由 `preview.css` 按 `data-device` 驱动，已在两处注释说明。
- 页面模板对应：
  - `tpl-home` → `HomePage.vue`
  - `tpl-words-after` → `WordsPage.vue`
  - `tpl-packs` → `PacksPage.vue`
  - `tpl-pack` → `PackPage.vue`
  - `tpl-vocab` → `VocabPage.vue`
  - `tpl-stats` → `StatsPage.vue`
  - `tpl-word-settings` → `WordSettingsPage.vue`
  - `tpl-quiz` → `QuizPage.vue` / `CardPage.vue`
- 样张与生产共用同一份 `tokens/base/components/patterns`；不存在第二套设计系统。

## 参考与许可

- 以生产视觉为基线；借 **unslop**（Damir Sokolovsky，CC BY 4.0，https://github.com/heydamir/unslop）的字号/层级/「一个主角」检查、**frontend-design** 的方向定义（方向 / 差异点 / 令牌忠实）、**taste-skill** 的对齐与多宽度检查、**ui-ux-pro-max** 的触控/对比检查。
- 没有引入这些仓库的代码或依赖。

## 已知限制 / 待拍板

- 样张用 375/768/1024 三态与真实浏览器检查；最终仍要跑 `check:pages` 85 组合、`check:font-lg` 85 组合、`check:ui` 242 项。
- 大字体档 `body ≥19px`、`opt ≥70px` 是现有门禁下限，v4 未降低。
- `backdrop-filter` 在旧 Safari 上有降级差异；生产落地时需给玻璃表面留不透明底色兜底。
- 极光光晕与 SVG 装饰只做氛围，若觉得太花可以按屏减量或去掉。
- 加载态/错误态/空态未重画。
- 本轮只写 `design/preview/`，未改 `src/`、`docs/spec/`、`TASKS.md`；不部署。

## 签核方式

请按屏说「哪一屏、哪个形态、哪个元素、改成什么」，例如：

- 「手机首页：hero 玻璃条太抢，去掉。」
- 「横屏辅助栏不要今日待复习，只留本周。」
- 「彩色卡饱和度再高一点 / 低一点。」

我最多再迭代 2 轮；签核后再写 `design/visual-gaps.md`、D-133、spec 与生产代码。