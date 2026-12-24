# 0.1.59 发布记录（2026-12-24）

## 变更
- 识别关「听发音」喇叭改为按设计规范自绘的 `SpeakerGlyph` 图标（小圆钮 22px / 大圆钮 56px，走图标令牌，不写死尺寸与颜色）。
- 首页讲清「入门词库」：背单词卡常驻一行「入门词库 · 可在词库商店换成你自己的」；首次进入给一条可关闭轻提示，直达「词库商店」。解决「新系统为啥一进来就有 82 词」的困惑（D-204 首启自动装入门包）。
- 对应决策 D-265、D-266。

## 门禁
- `npm run check`：137 文件 / 807 项全过
- `check-release`：通过（本地 0.1.59 > 线上 0.1.58）
- `check:prod`：14/14
- `prod-smoke`：28/28，0 console error
- `check-ui`：本轮未单独运行（UI 改动由 check + prod-smoke 覆盖）

## 部署
- Cloudflare Pages · ket2 · main
- deployment：`34c8d91a`（https://34c8d91a.ket2.pages.dev）
- 入口 `assets/index-D6__pQwo.js` · 样式 `assets/index-C8G5FgNf.css` · precache 17 项 2095.93 KiB
- 回滚：0.1.58（`c899a9dd`）

## 未验证
- T-104c 真实双设备同步
- T-106 真机验收
- Worker 部署（未启用）
