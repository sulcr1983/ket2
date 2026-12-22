# 生成图片来源与许可

> 由 AI 图像生成工具产出，仅用于小S英语 V3（家庭自用）界面装饰。
> 生成日期：2026-12-07。风格统一为「3D 柔光渲染 + 深墨玉/薄荷/暖金」，无文字、无水印。

| 文件 | 用途 |
|---|---|
| calendar | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| emptyshelf | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| exam | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| flashcards | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| hero-home-m | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| hero-home-t | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| home | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| library | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| logo | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| lumi-idle | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| lumi-win | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| medal | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| pack-a | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| pack-b | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| pack | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| plan | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| reading | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| reward | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| settings | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| speaking | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| stats | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| store | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| study | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| vocab | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| words | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |
| wrongbook | 见 docs/spec/14-UI设计规范.md §2.8 插画尺寸档 |

## 生成命令

统一使用图像生成工具，prompt 模板见 `delivery/ai-20261207/asset-inventory.md` §1。
本次共 26 张原图，各出 1x/2x 两档 WebP（质量 0.86）。

## PWA maskable 图标（D-214 / D-216，2026-12-16）

- `public/icons/icon-maskable-192.png`、`public/icons/icon-maskable-512.png` 由 `content/scripts/build-maskable-icons.py` 从 `public/icons/icon-512.png` 生成：`--c-brand-700`（#0D3B2E）全幅底，源图缩至中心 66% 并加圆角（安全区 80% 直径），与普通图标字节不同。
- 重新生成：`python content/scripts/build-maskable-icons.py`（依赖 Python 3 + Pillow）。

## 三模块 hero（D-177，T-162，2026-12-14）

| 文件 | 用途 | 尺寸 |
|---|---|---|
| hero-exam-m@2x.webp | 真题模块首页 hero（手机档） | 750×392（@2x，375×196） |
| hero-exam-t@2x.webp | 真题模块首页 hero（平板档，横屏沿用） | 1536×520（@2x，768×260） |
| hero-reading-m@2x.webp | 读课文模块首页 hero（手机档） | 750×392 |
| hero-reading-t@2x.webp | 读课文模块首页 hero（平板档，横屏沿用） | 1536×520 |
| hero-speaking-m@2x.webp | 口语模块首页 hero（手机档） | 750×392 |
| hero-speaking-t@2x.webp | 口语模块首页 hero（平板档，横屏沿用） | 1536×520 |

- **出图口径**：按 hero 宽高比生成（手机 2656×1388 ≈ 1.913:1；平板 3302×1118 ≈ 2.954:1），再 LANCZOS 缩放到 @2x 显示尺寸并转 WebP（质量 0.86）；不裁切、不拉伸（宽高比误差 < 0.02%）。生成工具最小输出 3,686,400 像素，无法直接按 750×392 出图（D-177 第 4 条）。
- **构图实测**（深色主体像素包围盒）：主体全部位于画面右侧（x ≥ 57%），左侧留白给标题与压暗渐变；主体底边距 hero 底（1x）——真题 138px / 读课文 134px / 口语 150px（手机，安全线 140px），真题 200px / 读课文 186px / 口语 210px（平板，安全线 204px）。口语麦克风底座在安全线内 10px / 6px，仍高于上浮卡片顶边 12px / 30px。
- **标识**：生成工具曾在右下角叠加「AI生成」标识。2026-12-15 用户明确要求去除（D-185），六张图已全部去除：标识所在框内用调和（拉普拉斯）插值按周围背景重绘，加匹配噪声并羽化；框外只做同质量重编码。实测框内与周围连续，无暗带 / 接缝；尺寸不变（750×392 / 1536×520），体积 7.6–16.2 KB → 8.6–18.0 KB（WebP 质量 0.90）。
- **prompt 摘要**：统一风格「3D soft clay render, soft studio lighting, cozy study desk scene；深墨玉 #0D3B2E / 薄荷 #A7E3C6 / 暖金 #E0A526 / 奶白；无文字、无字母、无数字、无 logo」；构图统一「右侧放主体、左侧薄荷墙留白、底部为空奶白桌面、主体不触边」。主体：真题 = 答题卡 + 墨玉铅笔 + 计时器；读课文 = 摊开的墨玉封面书 + 金色台灯 + 漂浮叶片；口语 = 墨玉复古麦克风 + 薄荷声波 + 空白对话气泡。
- 原始生成图（带标识，2656×1388 / 3302×1118 JPEG）未入库；同批候选 16 张，最终选用第 3 轮。去除标识前的六张 @2x 已备份在临时目录（未入库）。

## 单词详情词头 hero（D-242，2026-12-22）

| 文件 | 用途 | 尺寸 |
|---|---|---|
| hero-word-detail@2x.webp | 单词详情词头卡整图铺底（cover + scrim 遮罩） | 1200×480（@2x，600×240） |

- **来源**：由项目自有 `words@2x.webp` 取色与 3D 柔光语言重新绘制（`delivery/gen-detail-hero.py`，Pillow），沿用深墨玉 / 薄荷 / 暖金 / 奶白配色；**不使用 ARASAAC 扁平符号词图作背景**（风格冲突），也不出现醒目的角色主体。
- **构图**：按词头卡 2.5:1 比例，右侧仅保留低透明度的不同形状弱装饰（圆角卡片、圆环、叶片、星点/光斑），整体压淡并叠左侧墨玉渐隐，左侧完全留净给单词字母；无文字、无水印。
