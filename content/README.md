# ket2 内容管线 · V1→V3 词池转换（S2.2 验证版）

> **基础素材**：从 `ket` 复制的池/词库包/题库/课文/音频已盘点，见 [source/README.md](source/README.md)。大音频在本地，不进 Git。

> 输入只读：`D:/test/ket/pool/lex/2026.12.5.json`；不修改 ket。
> 输出：`content/pool/2026.12.5.1.json`、manifest、注册表、转换报告。

## 命令

```bash
# 仅第一次：创建持久 eid/sid 注册表（源池已复制在 content/source/）
KET_V1_POOL=content/source/pool/lex/2026.12.5.json node content/scripts/convert-v1-pool.mjs --init

# 后续重复转换（必须复用注册表；也可用 --input=...）
KET_V1_POOL=content/source/pool/lex/2026.12.5.json node content/scripts/convert-v1-pool.mjs
```

## 规则（D-025/D-026/D-054/D-058）

- eid：`e_` + 8 位 base32，随机分配一次后写入注册表，永不重生成。
- sid：`s_` + 4 位 base32，按 `eid|pos|zh` 注册；重复转换复用。
- 无注册表时拒绝转换（避免重新生成身份）。
- 重复 slug：报告并分配独立 occurrence 身份，不静默合并。
- 重复 word：报告，不合并（真实池有 13 个）。
- 无 senses 词条：用条目级 `zh/kidZh` 生成一个**最小回退义项**，报告 `synthesizedSenses`；不假装有完整义项。
- 输出同版本号不可变；改写必须升新 `ver`。

## 当前验证结果（2026-12-06）

| 指标 | 值 |
|---|---|
| 输入 | 24,079 条；sha `96e15af1f947…` |
| 输出 | 24,079 条；sha `67050a68b204…` |
| eid/sid | 24,079 / 26,621（首轮分配；重复运行全部复用） |
| 无 senses | 12,321（生成最小回退义项并报告） |
| 重复 word | 13（不合并） |
| 重复 slug | 0 |
| raw / gzip | 13,539,732 / 3,653,126 B（此行为 2026-12-06 S2.2 验证版快照；当前池见 `content/pool/2026.12.22.6.manifest.json`：raw 27,956,023 / gzip 8,300,012 B，门禁以 `docs/spec/11` §4 的 gzip ≤12MB 为准，早期 ≤4MB 口径已不再适用） |
| 重复转换 | 输出 SHA 完全一致 |
| 落盘格式 | 紧凑 JSON；文件字节 SHA/raw/gzip 与 manifest 一致，可先验 SHA 再解析 |

## 注意

- 这是 **S2.2 验证版转换**，用于证明身份稳定与结构可行；正式 S3 内容管线应在同一注册表上继续，不得另起随机 ID。
- 转换输出未发布到 Cloudflare；S3 再走内容发布门禁。
- 源池路径不写死：用 `--input=` 或 `KET_V1_POOL`；注册表须双备份，正式发布前归档源池 SHA（D-061）。

---

## 2. V3 内容清洗管线（2026-12-07）

1. `convert-v1-pool.mjs`：V1 池 → V3 eid/sid 池（身份稳定，registry 必须存在）。
2. `clean-pool-zh.mjs`：验证版池中文语义补全（pos/kid/多义项），修正 13 组重复展示词形；ECDICT 仅补中文多义项，不用英英释义。
3. `build-ket-core-pack.mjs` / `build-multipart-pack.mjs` / `build-teach-packs.mjs` / `build-v1-packs.mjs`：生成纯 `eid/order` 引用包；教学内容一律来自池。
4. `audit-content-sources.mjs` / `audit-media-assets.mjs` / `audit-v3-pool.mjs`：内容与媒体报告。
5. `check-word-audio.mjs` / `enrich-word-images.mjs` / `fetch-arasaac-images.mjs`：词音覆盖与词图补全（原生 + Mulberry/OpenMoji 精确/头词 + ARASAAC 教学层缺口；媒体本地生成，不进 Git）。
6. `audit-image-quality.mjs`：词图错图人工/规则审查；黑名单 `content/source/image-blacklist.json`，媒体审计/补图脚本必须遵守。
7. `build-media-index.mjs`：生成 `public/content/media-index.json`，供应用按 eid→slug 取词图/词音/例句路径。

> 媒体来源与许可：ECDICT（MIT，仅中文）、OpenMoji/Mulberry（CC BY-SA 4.0）、ARASAAC（CC BY-NC-SA 4.0，仅家庭自用），见 `content/source/NOTICE-*.md`。

---

## 3. 完整内容层与例句（D-242 需求定稿，未实施；暂停代码）

1. `enrich-pool-full.mjs`：以现有 V3 池为基底，复用 `content/registry/identity-registry.json`；从 ECDICT（MIT）补 `zhMore/defEn/forms/ph/examTags/collins/frq/bnc`，并合并现有 V1 源包与教学层释义；只补缺失/规范化，不覆盖已有主释义。
2. `import-tatoeba.mjs`：读取 Tatoeba 导出（sentences + links），按目标词/规则词形匹配、要求中文译文、长度与重复过滤，生成 `examples[]`（`src:'tatoeba'`、`license:'CC BY 2.0 FR'`、句子 id 作 attribution）。
3. `import-word-atlas.mjs`：读取 word-atlas（CC BY 4.0，AI 生成，约 7,298 词）作为例句/搭配/同反义/CEFR 补充；优先 `ex[0]`，标注 `src:'word-atlas'` 与 `aiGenerated:true`。
4. 现有 `tip/kidEx/senses[].ex` 与 KET/PET 教学层例句优先保留；无可靠例句留空，不伪造。
5. `build-media-index.mjs` 继续生成媒体索引；`prefetchPackMedia` 在词库包安装/更新后按包后台预下载图片/词音/例句音（D-240/D-242）。
6. 全字段池版本升级；实测 gzip 后记录 manifest/报告，硬上限 `12MB gzip`；旧池版本保留不可变。
