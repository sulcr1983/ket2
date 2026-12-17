# 2026 立体感设计趋势样张（2026-12-17）

静态 HTML 原型，**只用于拍板选择风格方向**，不改 `src/`、不改 `docs/`、不进构建。

## 打开方式

浏览器直接打开 `index.html`（**单文件自包含**：CSS/JS 内联、11 张图片以 base64 嵌入，565 KB，不依赖外部文件，预览面板里 hero / 图标 / 封面都能加载）。顶部两排按钮：

- **2026 趋势方向**：`Liquid Glass 液态玻璃` / `Clay 软胶立体` / `Modern Skeuo 现代拟物` / `Spatial 空间层叠`
- **页面**：`首页` / `统计` / `词库商店` / `组件总览`

说明条会同步显示「参考依据 / 适合谁 / 代价」。地址栏 hash 可直达：`index.html#clay/components`。

## 四个方向（均参考 2026 公开流行设计，非自造风格）

| 方向 | 参考 | 实现要点 |
|---|---|---|
| **Liquid Glass 液态玻璃** | Apple iOS 26 / macOS Tahoe 26 的 Liquid Glass 材质（2025-06 发布，2026 年度顶流）；开源复刻 `liquid-glass`、`nordify/css-liquid-glass`、`lumiglass` 等 | 半透明渐变底 + `backdrop-filter: blur(18px) saturate(1.75)` + 1px 白色高光边 + 上沿内高光 / 下沿内暗边 + 斜向 gloss 高光；Chromium 支持 `backdrop-filter: url(#svg)` 时叠加 `feTurbulence + feDisplacementMap` 位移折射（Safari 自动降级普通毛玻璃）；底栏改为悬浮胶囊 |
| **Clay 软胶立体** | Claymorphism（`clay.css` / claymorphism generator；2026 教育、儿童、消费类主流） | 外阴影 + 两个 `inset` 内阴影（负向暗面 + 正向亮面）+ 30px 大圆角 + 高饱和粉彩渐变；按钮带 6px 实体底座，按下下沉 4px |
| **Modern Skeuo 现代拟物** | 2026 「skeuomorphism 回归」：接触阴影 + 环境阴影 + 方向阴影堆叠、顶部受光、内凹控件、材质颗粒（brainy.ink / daisyUI 2026 趋势） | 三层阴影堆叠 + 顶面 1px 受光 + 底沿内暗边 + 纸感细颗粒；按钮像实体键（4px 底座，按下 3px）、输入框内凹、进度条凹槽果冻填充 |
| **Spatial 空间层叠** | 2026 Spatial UI / visionOS 风 z 轴层级（surface → raised → overlay → modal），Figma 2026 趋势「3D and immersive elements」 | 背景大气光球 + 大扩散软阴影 + 3D 主体叠压更多（上浮 40px）+ 玻璃悬浮控件 + 卡片/弹层各自 z 层级 |

## 组件总览里有什么

表面与卡片、按钮（主/次/文字/列表/危险/图标）、图标块与标签、输入与作答、导航/浮层/反馈、SVG 装饰层。切换方向后所有组件一起变化。

## 备注

- 源码：`_source.html`（结构）+ `proto.css`（样式）+ `app.js`（切换与高光）；改完运行 `node build.js` 重新生成自包含的 `index.html`。不要直接改 `index.html`。
- 图片素材复用 `assets/generated/*`（真实 3D 插画 / hero），不是最终效果图。
- 验证截图：`delivery/depth-proto-20261217/shots/`（不入库）。
- 选定方向后：补 D-xxx 决策、修订 `docs/spec/14` 层次条款、更新 `design/baseline-412.json`，再逐页落地到 `src/ui`；性能需在 iPad 真机复测（尤其 Liquid Glass 的 backdrop-filter / SVG 折射）。
