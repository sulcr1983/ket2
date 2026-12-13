# UI 对齐 v3 人工签核表（2026-12-10）

> **地位**：验收证据，不是规范真源。依据方案 `delivery/ui-ux-audit-20261209/前端重构方案-v2.md` §8.1 第 10 条、D-117 决策 1、D-121。
> **签核状态**：机器证据已填（当前代码时效，17 页 244 项全部 OK）；**L4 细节人工签核 0/17，待签**。

## 0. 机器证据（本轮实跑）

| 门禁 | 命令 | 结果 | 报告 |
|---|---|---|---|
| 目录契约 | `npm run check:layout` | OK（2025 paths，含 `design/`） | — |
| 未定义类 | `npm run check:classes` | 22 文件 / 276 类名 / 未定义 0 | — |
| 生产样式债 | `npm run check:css` | 通过（声明块 691；裸 px 字号 0；`!important` 0 未登记；跨层覆盖 0） | — |
| 类型 + 测试 | `npm run check` | 63 文件 / 270 项全过 | — |
| 五档页面 | `npm run check:pages` | 5 档 × 17 页 = 85 组合，**失败 0** | `tests/results/pages-2026-12-10.json` |
| 大字体档 | `npm run check:font-lg` | 5 档 × 17 页 = 85 组合，**失败 0** | `tests/results/font-lg-2026-12-10.json` |
| 相似度 | `npm run check:ui` | 17 页 / 244 项属性，**0 不符**（2 项豁免、25 项未参与比对）；**页面级不变量全部通过**（主焦点 ≤1 · 可点 chip ≥44 · 短内容页居中 · 数值卡字号） | `tests/results/ui-2026-12-10/report.json` |
| PWA 壳 + 身份 | `npm run check:pwa` | ok（54 entries / forbiddenHits 空）；identity 全绿（manifest 7 字段、theme-color 三处 `#0d3b2e`、background `#f2f5f3`、iOS meta 5 项、图标文件齐全） | — |
| 生产构建 | `NODE_OPTIONS= npm run build` | 通过；指纹 `assets/index-v4RGmY58.js` | — |

**关键实测值**（五档 85 组合一致）：底栏高 64px、最小触控 44px、正文字号 16px、大字体档主操作截断 0。

**夹具**：`scripts/lib/fixture-seed.mjs` 注入 20 首答 / 3 跳过 / 2 收藏 / 额度 80，确保 17 页处于有数据的正常态（非首启空态）。

**门禁调用方式**：静态门禁（`check:layout` / `check:classes` / `check:css`）随 `npm run check` 自动跑；浏览器门禁需先 `npm run dev` 再 `npm run check:browser`（`check:pages` + `check:font-lg` + `check:ui`，合计约 8 分钟）。

## 1. 逐页签核

图例：机器 = `check:ui` 比对结果；L4 = 图标/插画/文案/密度/动效/空态的人工判断，**需人眼签核**。

| # | 页面 | 原型屏 | 机器比对 | 不符项 | L4 人工签核 |
|---|---|---|---|---|---|
| 1 | home | `home` | 23 项 / **OK** | —（2 项已豁免） | ☐ 待签 |
| 2 | words | `words` | 27 项 / **OK** | — | ☐ 待签 |
| 3 | packs | `packs` | 13 项 / **OK** | — | ☐ 待签 |
| 4 | pack | `pack` | 17 项 / **OK** | — | ☐ 待签 |
| 5 | parts | `parts` | 15 项 / **OK** | — | ☐ 待签 |
| 6 | quiz | `quiz` | 14 项 / **OK** | — | ☐ 待签 |
| 7 | card | `card` | 8 项 / **OK** | — | ☐ 待签 |
| 8 | read | `speak` | 8 项 / **OK** | — | ☐ 待签 |
| 9 | spell | `spell` | 8 项 / **OK** | — | ☐ 待签 |
| 10 | result | `result` | 17 项 / **OK** | — | ☐ 待签 |
| 11 | reward | `reward` | 20 项 / **OK** | — | ☐ 待签 |
| 12 | stats | `stats` | 12 项 / **OK** | — | ☐ 待签 |
| 13 | me | `me` | 14 项 / **OK** | — | ☐ 待签 |
| 14 | vocab | `vocab` | 10 项 / **OK** | — | ☐ 待签 |
| 15 | wrongbook | `wrong` | 16 项 / **OK** | — | ☐ 待签 |
| 16 | word-settings | `word-settings` | 11 项 / **OK** | — | ☐ 待签 |
| 17 | xunfei | `xunfei` | 11 项 / **OK** | — | ☐ 待签 |

**机器通过 17/17。**

## 2. 本轮已落地的差异（原 24 项不符）

### 2.1 hero 整图未落地（5 页，15 项）→ 已落地

words / packs / reward / stats / me 的 hero 已按 D-122 决策 1 改为整图铺底（`words|store|stats|settings|reward@2x.webp`），渐变中点由 48% 改为原型的 45%；`RewardPage.vue`「生产无此素材」的过时注释已更正。

### 2.2 首页 hero 高度偏差（3 项）→ 2 项豁免 + 1 项修复

| 项 | 原型实测 | 生产 | 处理 |
|---|---|---|---|
| `hero.minHeight` | 128px | 196px | ⛔ 豁免（D-122 决策 4，用户拍板） |
| `hero.paddingBottom` | 8px | 24px | ⛔ 豁免（同上，与 196px 是一组取舍） |
| `cardPrimary.backgroundImage` 终点色 | `rgb(8, 41, 31)` | `rgb(9, 39, 30)` | ✅ 已修复 |

**第 3 项的根因是真实 bug 而非差异**：`tokens.css` 中 `--c-brand-900` 重复定义（`#08291f` 被 `#09271e` 覆盖），使 `--color-primary-deep` 与 spec 14 §2.2 登记值 `#08291F` 及原型不符。已删除重复定义。

**豁免登记**：`design/ui-exemptions.json`，含 page/probe/property/expected/actual/reason/decision/verified 八项；`check:ui` 强制校验前五项，缺一即退出。

### 2.3 卡片变体差异（5 页，8 项）→ 核实后分类处理

- **真实差异已修**：`word-settings` 首卡 `card--tint` → 纯 `card`（原型 `jade-v3.html:1239`）；`stats` 行间距 16px ← 删除了覆盖 `.content--stats` 的自造类 `.stats-page`。
- **非差异**：packs / stats / wrongbook 的首个 `.card` 是**探针取到不同元素**（原型首个为 `card--current` / `card--sky` / `card list list--grid`，生产首个为 `pack-card` / `stats-control` / `wrong-summary` 功能扩展卡）。`check:ui` 现按类名集合判定为 `notCompared` 并逐项列出双方类名，不计失败也不掩盖差异。

### 2.4 结构缺失（2 项）→ 已修

- `word-settings`：顶栏已由 `hero hero--img hero--settings` 改为 `lightbar` + `.iconbtn--plain`（D-122 决策 2），并去掉会把首块压进顶栏的 `content--float`。
- `result` / `reward` 的 `.chip`：生产**确实存在**（`ResultPage.vue:256`、`RewardPage.vue:127/131/135`），此前报错是夹具下条件渲染未命中（薄弱词列表为空、奖励态未触发），按 D-122 决策 6 改为 `notCompared` 并标注需人工确认。

## 3. 人工签核栏

> L4 细节（图标语义、插画风格、文案、密度、动效、空态）需人眼对照原型判断，机器无法替代。
> 逐页签核时建议对照 `tests/results/screenshots/pages-2026-12-10/412/*.png` 与 `delivery/ai-20261207/shots/phone-*.png`。

| 签核人 | 日期 | 结论 |
|---|---|---|
| ______ | ______ | ☐ 通过　☐ 有条件通过　☐ 不通过 |

**备注**：

---

## 4. 未验证项

- **L4 细节 17 页全部未人工签核**（本表 §1 的 L4 栏）。
- `check:ui` 只覆盖 412 档；375 / 768 / 1024 / 1280 与大字体档**未做相似度比对**（`check:pages` 与 `check:font-lg` 只锁下限与自洽性，不比对原型）。
- 2 项豁免（首页 hero 高度）的视觉影响未单独验证，仅有计算样式比对依据。
- 25 项探针未参与比对（元素不可见 / disabled 态 / 探针取到不同元素），其中 `result.chip` 与 `reward.chip` 标「需人工确认」。
- 未做真机验证（iPhone / iPad / Android），见 `TASKS.md` T-106 BLOCKED。
