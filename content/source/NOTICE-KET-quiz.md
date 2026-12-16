# NOTICE · KET 真题题库与题目图片

- **题目来源**：`content/source/data/questions.json`（V1 内置题库 `builtin-quiz`，221 个对象；本轮只取 part 1–5 共 214 个对象）。
  - 每题自带 `src` / `sourceUrl`：按 `sourceUrl` 域名统计为 `www.esl-lounge.com` 108、`englishpracticeexam.com` 48、`www.examenglish.com` 12、`www.cambridgeenglish.org` 6；另有 19 题标注 `原创仿题`，3 个文本块无 `src`。
  - V1 题库包 `ket-builtin-original` 的 `sources[]` 声明：许可「本项目原创」，署名「小S英语原创仿题，按剑桥 A2 Key 题型编写」。
- **图片来源**：`content/source/packs-v1/p/ket-builtin-original/2026.11.17/pack.json` 的 `media.img_*`（74 张 base64 PNG，500×500，合计 1,244,370 B）。
  - 内容是词图 / 场景插画，不是题干截图；判分依据是题目 `text`。
  - 74 张中 **68 张**与 V3 词图集 `public/content/images/w/<name>.png` 逐字节相同（其上游来源见 `NOTICE-Mulberry.md` / `NOTICE-OpenMoji.md` / `NOTICE-ARASAAC.md` 与 V1 原生词图）；**6 张**只存在于 V1 题库包内（`keys`、`biscuits`、`climate_change`、`emergency_exit`、`rubbish_bin`、`nuts`）。
  - **逐张上游出处未在源数据中记录，未核实**；对外分发前需逐张补齐出处与授权。
- **分发边界**：D-107 —— 仅家庭内部学习使用，不对外分发、不商业化；若未来对外分发需重新评估授权。
- **生成记录**：`node content/scripts/build-quiz-pack.mjs` → `public/content/quiz/ket-reading-2026/2026.12.14.1/`（`pack.json` / `manifest.json` / `media/img_*.png`）；校验 `node content/scripts/check-quiz-pack.mjs`。
- **报告**：`content/reports/quiz-pack-build-2026.12.14.1.json`、`content/reports/quiz-pack-source-diff-2026.12.14.1.json`、`content/reports/quiz-pack-check-2026.12.14.1.json`。
