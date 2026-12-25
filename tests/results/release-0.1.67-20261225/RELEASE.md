# 0.1.67 发布记录（2026-12-25）

## 变更
- **读课文 A 方案**：平板横屏正文优先（单栏 `max-width:46rem` 居中），句子/重点词/难度收进「本课信息」`<details>` 折叠栏（横屏默认收起、竖屏展开）；查词改 Sheet 浮层，移除横屏常驻查词栏。
- **真题答题按参考图**：横屏题目区约 48% / 选项区约 52%，真题选项单列舒展（识别关 2×2 不变）。
- **正文加大**：读课文正文 `.passage__para` 与真题题干 `.qcard__text` 由 `--fs-body`(16) 提到 `--fs-h2`(20)，更醒目。
- **口语场景主按钮吸底**：speaking-scene「开始对话」移出卡片并 `sticky` 吸底（`.scene-cta`），不再被底部 tabbar 遮挡。
- **核实非 bug**：exam-pack「正在读取题库…」是线上首启下载词池未完成 / dev Vite 首次编译 hang 的测试假象；等首启完成后正常显示「题库不在本机」。
- 对应决策 D-281。

## 门禁
- `npm run check`：140 文件 / 826 项全过
- `check-release`：通过（本地 0.1.67 > 线上 0.1.66）
- `check:prod`：14/14
- `prod-smoke`：28/28，0 console error

## 部署
- Cloudflare Pages · ket2 · main
- deployment：`43e7b5b7`（https://43e7b5b7.ket2.pages.dev）
- 入口 `assets/index-C-YVZFbo.js` · 样式 `assets/index-CWdze_E5.css` · precache 17 项 2131.57 KiB
- 回滚：0.1.66（`2da834e8`）

## 未验证
- T-104c 真实双设备同步
- T-106 真机验收
- Worker 部署（未启用）
