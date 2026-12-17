# 对抗性审计：Liquid Glass 视觉升级（2026-12-17）

审计对象：D-227 / spec 14 §2.13 与组件配方、0.1.33 线上实现与发布证据。方法：逐条对照规范文本与实际 CSS / DOM / 计算样式，检查发布证据是否真实覆盖规范承诺，而不是只确认门禁通过。

## 结论

实现大方向符合规范（材质令牌、玻璃卡、悬浮底栏、hero 压暗、实时模糊边界、降级、四分区紧凑入口均已落地），但发现 **6 处偏差**，其中 4 处为代码问题、2 处为决策文档与实际状态不一致。全部已修复，详细如下。

## 发现与修复

| # | 问题 | 证据 | 修复 |
|---|---|---|---|
| 1 | `--glass-fill` 谷值 0.30、tint 谷值 0.50，违反 spec 14 §2.13「正文卡顶层白 ≥ .62 / tint ≥ .78」的可读性下限；规范令牌表自身与规则冲突 | `src/ui/tokens.css` 原值与 §2.5/§2.13 对照 | 提高到 0.72/0.62/0.68 与 0.88/0.78，同步 §2.5 令牌表；仍为斜向玻璃渐变 |
| 2 | hero 内 `.iconbtn` 写死 `blur(6px) saturate(1.4)`，未按 D-227 第 5 条走令牌 | `components.css` `.hero .iconbtn` | 改为 `var(--glass-blur-nav)`，§2.13 同步说明 |
| 3 | `.segmented button.is-on` 为纯墨玉实底，未实现配方中的「深墨玉玻璃胶囊」 | `components.css` 分段选中态 | 改为 `var(--glass-gloss-dark)` 叠主色 + 内描边（inset 模拟 1px 玻璃边，避免尺寸抖动） |
| 4 | 1024 横屏统计页 `.stats-today` 仍是实底 + `--color-line` 深色描边，违反「玻璃卡禁止深色描边/平涂」，是平涂孤岛 | `patterns.css` D-223 规则与 1024 截图 | 改为玻璃填充 + 白色玻璃边 + 上沿高光 + 玻璃阴影，填充 ≥ .62 |
| 5 | D-226 决策仍写「四个入口各带功能说明 / 未部署」，与 D-227 后的紧凑分段（说明移入 title + 分组头）及已部署状态矛盾 | `DECISIONS.md` D-226 | 增加审计修订说明，状态改为已部署，验证改为 11/11 生产核验 |
| 6 | D-227 状态仍写「未部署」；`--glass-tab-on-bg` 实际使用但未登记进 §2.5；§2.13 对 sheet 模糊令牌的描述与配方表矛盾 | `DECISIONS.md` D-227、spec 14 §2.5/§2.13 | 状态改为 0.1.33 已部署；补登记令牌；明确 sheet 用 `--glass-blur`、其余外壳用 `--glass-blur-nav` |

顺带清理：`.card--tint` 系列中未使用的 `--card-tone-border` 赋值（玻璃边统一用 `--glass-border`），避免后续误改。

## 已验证通过的项

- **重新定基线范围**：`design/baseline-412.json` 相对改版前共 135 项变化，全部属于白名单材质属性（backgroundImage 10 / boxShadow 30 / backgroundColor 46 / borderTopColor 35 / borderBottomColor 14），布局、尺寸、字号、字重、padding、minHeight 均未变。
- **实时模糊边界**：内容卡全部无 `backdrop-filter`；实时模糊仅出现在 tabbar / rail / lightbar / sheet / hero 图标按钮，单页 ≤4 面。
- **四分区**：生产实测 4 个入口各 52px，说明由 title 与分组头承载，无横向溢出，0 console error。
- **生产冒烟**：`check:prod` 12/12、浏览器冒烟 28/28、Worker 19/19（见 0.1.32/0.1.33 发布快照）。

## 修复后验证

见同批发布快照 `tests/results/release-0.1.34-*/`：全量门禁、UI 基线、五档浏览器门禁、构建、部署、`check:prod`、浏览器冒烟与 Worker 冒烟；审计后的关键视觉证据截图在同目录。
