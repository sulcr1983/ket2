# Release 0.1.48 — 2026-12-23

- 版本：0.1.48
- 构建：`NODE_OPTIONS= npm run build`；入口 `assets/index-ZF-PBZG0.js` / 样式 `assets/index-DYh4IcyM.css`；precache 17 项（2068.12 KiB）；dist 16,150 文件（< 20,000），最大池 gz 8,630,224 B（< 20 MiB 告警线）
- 门禁：`npm run check` **133 文件 / 781 项全过**（v0.1.48，changelog 49 条）；`npm run check:pwa` 通过；`npm run check:css` 通过
- 部署：Cloudflare Pages deployment `bfb374c3-d89a-44e7-8fa5-1e580cfb4569`（https://bfb374c3.ket2.pages.dev）；生产 https://ket2.pages.dev（main）；上传 8 文件（16,141 已存在）
- `check:prod`：**12/12**（线上入口 `assets/index-ZF-PBZG0.js` 与本地一致、版本显示 v0.1.48）
- 生产浏览器冒烟：**28/28，0 console error**（`smoke.json`）
- 回滚目标：上一生产 deployment `fd5527ab-8076-46e9-8f86-ce2510045c8d`（https://fd5527ab.ket2.pages.dev）
- 变更：
  1. **统计页重构（D-246 / D-251，T-193 / T-196）**：默认全部已安装词库可筛选；今日条独立；真实学习日连续天数；Anki 式指标（答题分布、留存、未来 14 天待复习、间隔/记忆稳定性、实测时长）；Chart.js 4.6.3 按需引入；移除统计页独立词汇表入口与宠物卡，热力图 53 列自适应只读、修复空白与层级、文案去术语、模块页平板/桌面单列铺满。
  2. **阅读题库扩充（D-243 / D-247，T-194）**：`a2key-2022-sample` 官方样卷 Part 2–5（24 题）与 `cloze-passages-a2`（127 篇 → 901 对象）内容包、题源与 catalog 登记。
  3. **阅读与互通增强（D-248 / D-249 / D-250，T-195）**：阅读生词状态机与正文高亮、课文词汇难度、Anki CSV 导出（当前词库 / 错词）。
  4. **检查脚本**：`scripts/check-prod.mjs` 音频样例改为核心词 `about_0.mp3`（D-244 构建会裁剪非核心 e2 音频）。
- 已知未运行 / 未验证：T-104c 真实双设备同步、T-106 真机验收、真实设备统计只读诊断（Console 片段待用户回填）；Worker/R2 未部署。
