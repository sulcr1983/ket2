# NOTICE · A2 Key 阅读题库（a2-mocktest，MIT）

- **题目来源**：GitHub 仓库 [`ehames/a2-mocktest`](https://github.com/ehames/a2-mocktest)（Cambridge A2 Key Reading & Writing mock test）。
  - 文件：`public/questions/schools/part1.json` ~ `part5.json` 与 `docs/question-banks/general/part1.json` ~ `part5.json`（本地下载物 `delivery/research/2026-12-23-github-ket-sources/ehames__a2-mocktest/`，不进 Git）。
  - 许可：**MIT License**，Copyright (c) 2026 Edgardo Hames。
- **转换**：`node content/scripts/build-quiz-source-a2mocktest.mjs` → `content/source/data/questions-a2mocktest.json`（仅做字段映射与 `(n) ___` → `[[n]]` 占位符替换，题面文本不改）。
  - 题量：Part 1 131 题（schools 100 + general 31）、Part 2 35 套 × 7 题 = 245、Part 3 36 套 × 5 题 = 180、Part 4 47 套 × 6 题 = 282、Part 5 35 篇 × 6 空 = 210；合计 **1048 道可答题 / 991 个题目对象**。
  - 字段映射：P1 `items[]` → `mc3`；P2 `people+questions` → `set-stem`（blocks）+ `mc3`；P3/P4 `paragraphs+questions` → `set-stem` + `mc3`；P5 `gaps[{accept,rationale}]` → `cloze`（`answer = accept[0]`，`accept` 保留原数组）。
- **产物**：`public/content/quiz/a2-mocktest/2026.12.23.1/` 与 `public/content/packs/a2-mocktest/2026.12.23.1/`（`pack.json` / `manifest.json`；无 media）。
  - 生成：`node content/scripts/build-quiz-pack.mjs --source=content/source/data/questions-a2mocktest.json --parts=1,2,3,4,5 --bank-id=a2-mocktest --version=2026.12.23.1 --title="A2 Key 阅读题库 · a2-mocktest（Part 1–5）"`；校验：`node content/scripts/check-quiz-pack.mjs --dir=public/content/packs/a2-mocktest/2026.12.23.1`（51 项 0 警告）。
  - 报告：`content/reports/quiz-source-a2mocktest.json`、`content/reports/quiz-pack-build-a2-mocktest-2026.12.23.1.json`、`content/reports/quiz-pack-check-a2-mocktest-2026.12.23.1.json`。
- **MIT License（原文）**：

```text
MIT License

Copyright (c) 2026 Edgardo Hames

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

- **分发边界**：依 D-107 家庭自用；MIT 许可允许再分发，须保留上述版权声明。
- **未核实**：题库内容是否全部由作者原创未逐题核实（仓库 README 称 `public/questions/schools/` 为题库）；答案正确性未逐题人工校对（已通过结构校验 `check-quiz-pack`）。
