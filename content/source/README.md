# V1/V2 基础素材（从 ket 只读复制）

> **来源**：`D:/test/ket`，只读复制，未修改 `ket`。
> **当前工作树**：`feat/stitch-home-upgrade` @ `8a18d0a6`（有未提交修改）；**线上参考**：`content-3a`。
> **池/词包核对**：当前池与 `content-3a` 文件 SHA 相同；词包 JSON 内容与 `content-3a` 相同，`wordpacks/manifest.json` 采用 `content-3a` 版本。
> **原则**：源数据进 `content/source/`；超大音频只本地保留、不进 Git；V1 运行时代码不复制。池 11.2MB 作为 D-068 明确例外入库；音频 295MB 不入库。

---

## 1. 已复制（可复用 / 需转换）

| 目标 | 内容 | 数量/体积 | 复用方式 |
|---|---|---|---|
| `pool/lex/2026.12.5.json` | V1 当前基础词池 | 24,079 条 / 11,195,472 B / SHA `96e15af1…` | **必须先转换为 V3**（eid/sid）；`convert-v1-pool.mjs --input` |
| `data/wordpacks/` | 自带词库包 + manifest | 12 文件 / 5,401,781 B；manifest 10 包 / 7,457 词；另有 `ket-topic-all` 372 词不在 manifest | 转引用式 V3 包；`ket-topic-all` 单独核对 |
| `data/external-packs/` | 阅读/听力/Part1/修复映射 | 5 文件 / 1,000,100 B | 修词表/映射候选；不直接当 V3 包 |
| `data/passages/` | A2 阅读课文片段 | 349 文件 / 661,319 B | 未来阅读模块素材；phase1 不打包 |
| `data/dict/dict-extra.json` | 查词兜底词典 | 611,087 B | 查词/兜底；不进基础池 |
| `data/audio-manifest.json` | 音频清单 | 379,102 B；9,271 words / 14,373 examples / 12 包组 | 媒体转换依据；路径相对 `audio/` |
| `data/questions.json` | 内置 KET 仿题 | 221 题 / 243,655 B | 未来真题模块；phase1 不打包 |
| `data/updates.json` | V1 更新回执/元数据 | 91,622 B | 仅参考；V3 版本模型不同 |
| `data/writing.json` | 写作素材 | 2,083 B | 未来写作；phase1 不打包 |
| `packs-v2/` | V2 包定义 | 5 文件 / 102,778 B | V2 格式样例；转 V3 时参考，非现成 V3 包 |
| `packs-v1/` | V1 商店包体 + catalog | 93 文件 / 54,663,205 B；92 个包目录 + catalog | 词表转 V3 eid 引用；教学层另配；不是现成 V3 包 |
| `teach/` | V2 教学层（按 packId） | 13 文件 / 4,628,451 B | 教学层候选；需按 V3 schema 映射 |
| `assets/legacy/` | 品牌/插画/宠物/图片/图标/字体/logo 源 | 340 文件 / 11,400,078 B | 视觉素材候选；**运行时代码不复制** |

### 1.1 音频（本地保留，不进 Git）

`audio/` 共 **14,991 文件 / 277,926,052 B**，目录与清单一致：

| 类别 | 文件数 | 体积 | 用途 |
|---|---:|---:|---|
| `e/` | 2,947 | 55M | V1 词/例句音频（online 跟踪） |
| `e2/` | 5,230 | 100M | 义项例句音频（本地工作树；content-3a 未跟踪） |
| `passage/` | 2,651 | 81M | 课文音频（本地工作树；线上仍缺 868） |
| `q/` | 221 | 11M | 题目音频 |
| `s/` | 235 | 6.5M | 口试/句子音频 |
| `w/` | 3,706 | 44M | 词音/例句混装（online 跟踪） |

- 路径按 `audio-manifest.json` 的 `w/...` 等相对路径保留。
- 音频来源/覆盖并不完整：清单覆盖 9,271 words / 14,373 examples，不等于 24,079 池全量；课文仍有缺口。
- **Git 边界**：`content/source/audio/` 已在 `.gitignore`；需 R2/发布附件或本地备份，勿直接 push。

---

## 2. 未复制（明确不搬）

| 资产 | 原因 |
|---|---|
| `pool/lex/*.bak-*` 12 个 / 约 126MB | 池原地重建历史备份；不是当前源，避免把旧内容带进 V3 |
| `assets/ocr/` 48MB | OCR 原图/流程素材；phase1 不用，后续 OCR 需求再单独迁 |
| `assets/css/`、`assets/vendor/`、`*.js`、`worker*/`、`frontend/` | V1/V2 运行时代码；V3 不抄运行时代码 |
| `dist/`、`node_modules/`、`_deploy/`、`_tmp-*`、`.tmp-trash/`、`.wrangler/` | 构建/临时/部署快照，不入基础素材 |
| `.env` | 密钥；只在本机，不复制、不提交 |
| `_archive/idb-samples/` | 学习数据夹具已在 `tests/fixtures/v1-idb/`，不再复制一份 |
| `assets/logo-src` 之外的 OCR/调研原图 | 体积大且非 phase1 素材 |
| 云端商店约 70 个无源包 | `ket` 工作树没有包源；只能从 R2/线上目录另导出，不能假装已齐 |

---

## 3. 复用时必须做的转换/修正

1. **基础池**：V1 无 eid/sid，不能直接给 V3；用 `content/scripts/convert-v1-pool.mjs` + 持久注册表生成 V3 池。当前 V3 验证池为 `2026.12.5.1`，不得重生成不同身份。
2. **词库包**：V1 包多为实体词条/旧 slug；V3 包应只引用 eid + 包级课程内容。转换前先核对 `ket-topic-all`（不在 manifest）和 13 个重复 word；5 个显式 slug 例外按 D-031。
3. **音频**：先按 `audio-manifest.json` 对账，再决定 V3 词音/例句音/课文音分层；不要假设 24,079 词都有音。`w/` 混装、`e2/` 义项音频、868 课文缺口要在媒体清单中处理。
4. **题库/课文**：属于未来模块，phase1 不进入背词包；保留为 `content/source` 原始素材，避免丢源。
5. **图片/品牌**：`assets/legacy/` 只作素材候选；V3 视觉令牌/组件另建，不复制 V1 CSS。
6. **来源/许可**：`data/passages` 文件内已有 license/attribution；词包/题库按 V1 原始来源处理，私有自用，不对外分发。

---

## 4. 校验与复现

关键文件 SHA：

- 池：`96e15af1f94750302725c7934fa0d520dd655607a0d9b58723dcab7d63c33111`
- wordpacks manifest：`779680e0ebce1a4ec6b9eeee400329a231b63f0ee7a22a62f1fe2e12f148941a`
- audio-manifest：`40fdf716d57326be3006d103363b44edef1f90145c091f1d6fb42430a4199741`
- questions：`1599fc83f8add08243e9e33bf09bbd72696a1ed4188f150580f0fe4754364081`
- V1 packs catalog：`a9a459f51dd843f535d047af09befec8551ce1498b7a5591aaaecdea502b0b0f`

机器可读清单见 [manifest.json](manifest.json)。复制命令只读 `ket`，不修改原目录；音频/大文件边界见 `.gitignore`。
