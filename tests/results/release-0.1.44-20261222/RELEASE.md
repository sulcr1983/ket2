# Release 0.1.44 — 2026-12-22

- 版本：0.1.44
- 构建：`NODE_OPTIONS= npm run build`；入口 `assets/index-BSkP6kJS.js` / 样式 `assets/index-DK65-L60.css`；precache 17 项
- 门禁：`npm run check` 125 文件 / 733 项 全过（版本一致 v0.1.44，changelog 45 条）
- 部署：Cloudflare Pages deployment `033f02d9`（https://033f02d9.ket2.pages.dev）；生产 https://ket2.pages.dev
- `check:prod`：12/12（线上 v0.1.44、入口一致）
- 生产浏览器冒烟：28/28，0 console error（`tests/results/prod-smoke/smoke-0.1.44.json`）
- 回滚目标：0.1.43 deployment `91310b23`
- 变更：
  1. 真题 / 读课文 / 口语首页在「未装包」时，按钮由「直接安装第一个默认包」改为**跳到词库商店**（`?section=quiz/reading/speaking` 自动定位对应分区），不再默认指定包。
  2. 词库商店支持从 `?section=` 打开对应模块分区（`useRoute` 初始化）。
  3. 词汇表删除横屏「筛选提示」纯说明废话卡。
  4. 内容包详情两列底部对齐（col-a flex + 末卡 margin-top:auto），消除平板左列下方死白。
  5. 口语首页删除重复的「录音不留存」说明块（隐私说明仍在「模块说明」弹层）。
