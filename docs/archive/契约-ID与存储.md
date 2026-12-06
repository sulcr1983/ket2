# 小S英语 V3 · 契约：ID 与存储

> **地位**：V3 数据规则真源。键、身份、店、事务、词池版本、同步/备份数据契约，以本文件为准。
>
> **日期**：2026-12-06　**版本**：v1.0（S1 基线）　**适用**：ket2 V3 phase1 + 首发同步
>
> **上游**：《决策记录.md》（尤其 D-008/D-009/D-012–D-015/D-025–D-037/D-046）
> **下游**：《边界-模块与扩展.md》、S2 架构设计、测试夹具与门禁
>
> **原则**：只定必要规则；不为未来模块预造用不到的表；未验证项明确标注，不伪装已解决。

---

## 0. 总则

### 0.1 两个平面

| 平面 | 内容 | 真源 | 可变性 |
|---|---|---|---|
| 内容平面 | 词池、词条、词库包、媒体 | 云端不可变发布物 + 本地当前池/包记录 | 新版本追加；同版本不重写 |
| 学习平面 | cards、reviews、events、pet、settings、personal | 本地 IndexedDB `xiaos3` | 用户学习实时写入；云端是同步/备份副本 |

- 内容平面与学习平面分离：内容更新不得直接改学习记录；学习记录只引用 ID，不引用内容本体。
- 学习平面日常只在本地写；云端不计算 FSRS、不合并、不判分。

### 0.2 数据类型与时间

- 时间戳：`ts` 用 Unix 毫秒数（number）；卡片日期字段用 ISO 8601 UTC 字符串（与 V1/ts-fsrs 兼容）。
- 自然日 key：本地时区的 `YYYY-MM-DD`（用于新词额度/连签）。
- 哈希：SHA-256 小写十六进制；池/包/媒体校验统一。
- 空值：缺字段 = 未记录/不适用；不得用 `0` 冒充「未计时」或「未评分」。

### 0.3 版本号

| 版本 | 位置 | 含义 |
|---|---|---|
| `DB_VERSION` | IndexedDB 结构 | 店/索引结构版本；加店/改索引必须升版 |
| `DATA_SCHEMA_VERSION` | `meta.schema` / 备份 | 学习数据字段 schema |
| `POOL_SCHEMA_VERSION` | 池 manifest | 词池字段 schema |
| `BACKUP_SCHEMA_VERSION` | 导出/云端快照 | 备份/同步载荷 schema |
| `fsrsVersion` | review/card 诊断/同步 | 调度算法版本标识（如 `ts-fsrs-5.4.2-fsrs6`） |

- 版本不兼容：拒绝自动合并/恢复；只读预览或提示升级；不得静默降级写。

---

## 1. 身份体系

### 1.1 基础词条 eid

- **定义**：基础词条的永久身份，入池脚本分配。
- **格式**：`e_` + 8 位小写 base32（`a-z2-7`），正则 `^e_[a-z2-7]{8}$`；示例 `e_k7f3a2b6`。
- **生成**：随机；入池时查重；全局唯一；**不由词形/内容/slug/数组下标派生**。
- **不变**：改词形、改释义、改音标、改例句都不改 eid。
- **不复用**：删除/下架的 eid 不重新分配给其他词条（墓碑保留，见 §2.4）。
- **界面**：不显示 eid；只在导出、诊断、迁移报告中使用。
- **别名**：旧 slug 放 `aliases`，只用于查询/迁移/兼容，不作为新卡键。

### 1.2 义项 senseId

- **定义**：词条内义项的稳定身份。
- **格式**：`s_` + 4 位小写 base32，正则 `^s_[a-z2-7]{4}$`；在同一个 eid 内唯一。
- **不变**：义项重排不改 sid；新增义项分配新 sid；删除义项标记 deprecated，不把 sid 转给其他义项。
- **用途**：义项显示、例句音频绑定、释义更新追踪、快照定位。
- **不参与卡身份**：卡仍按 eid（+task）识别；同一词的不同义项不自动分卡。

### 1.3 词库包 packId

- **格式**：`^[a-z][a-z0-9-]{2,39}$`（小写字母开头；允许数字/连字符；不含下划线/冒号）。
- **稳定**：改名只改 `name`，不改 packId。
- **版本**：`version` 独立（不可变字符串）；`packId@version` 唯一标识一次发布。
- **本地键**：`packs` 店以 packId 为键，保存当前已装版本；历史版本不并存（重装/回滚从云端不可变对象取）。

### 1.4 课程内 ID（sentenceId / qid / pid / spid / task）

phase1 不建这些表，只冻结命名空间，避免未来改名/迁移：

| ID | 格式（建议） | 作用域 | 用途 |
|---|---|---|---|
| `sentenceId` | `sn_[a-z2-7]{6}` | 包内唯一 | 句子身份；例句音频/点词；课文未来使用 |
| `qid` | `q_[a-z2-7]{6}` | 包内唯一 | 题目身份（未来真题） |
| `pid` | `p_[a-z2-7]{6}` | 包内唯一 | 课文身份（未来阅读） |
| `spid` | `sp_[a-z2-7]{6}` | 包内唯一 | 口语学习项身份；`sessionId` 只是会话实例（未来口语） |
| `task` | `[a-z0-9-]{1,24}` | 包内唯一 | 同包同词需要独立训练时的任务维度 |

- 包内 ID 不得用数组下标；重排不得改 ID。
- 未来模块的进度键预留：`q:<packId>:<qid>`、`r:<packId>:<pid>`、口语按 `spid` 聚合；phase1 不建店。

### 1.5 学习卡片身份

- **phase1 词卡键**：`w:<packId>:<eid>`。
- **显式 task**：仅当包声明该词需要独立任务训练时：`w:<packId>:<eid>:<task>`；`task` 不得含冒号。
- **规则**：
  1. 不同包同词 → 不同卡（键含 packId）。
  2. 同包同词、无 task 声明 → 一张卡；词表重复引用去重。
  3. 同包同词、包显式声明 task → 每个 task 一张卡。
  4. 分卡必须由包声明，运行时不得猜测。
5. 包更新不得静默改变已有卡键（packId/eid/task）；若确实改变 task 声明 → 旧卡保留（内容操作不写卡）、按覆盖推导不可复习，新卡新建并出报告；phase1 不做 eidMapping 自动搬移。
- **禁止**：用 slug、词形、数组下标、义项序号作卡键；用「最近学过的一批」拼临时键。
- **未来键**：`q:`/`r:` 等只预留，不在 phase1 建卡；不得把不同引擎的卡混在同一键空间。

### 1.6 别名表（旧 slug → eid）

- **存储**：随词池发布（`aliases` 字段/独立表按 S2 定），只增不删；本地导入到 `entries` 的别名索引。
- **覆盖**：旧池全部 slug + 5 条显式例外：`as_well_as`、`make_sure_that`、`kilogramme_kg`、`granddad`、`yoghurt`。
- **规则**：
  1. 别名不是身份；同一 eid 可有多个别名。
  2. 一个 slug 只能指向一个 eid；冲突时以新池的显式映射为准并出报告。
  3. 旧卡迁移只通过别名表；找不到 → 归档 + 待归类，不静默丢。
  4. 有进度的屈折/相似条目不批量合并；只允许合并从未学过的条目（D-031）。

### 1.7 opId（操作幂等键）

- **格式**：`op_` + 设备短标识 + `_` + 时间基36 + `_` + 随机 base32；总长 ≤ 48；URL 安全；示例 `op_a1b2c3_m0x2p_9k3f2a`。
- **生成**：每次用户操作/每次结算/每次同步应用生成一个；全局唯一；永不复用。
- **用途**：
  - `reviews.opId`：一次 FSRS 首答。
  - `events.opId`：一次行为事件（朗读/拼写/结算/播放失败等）。
  - 同一操作若同时有 review 与 event（按设计确有必要），共用 opId。
  - 结算事件/宠物消费用结算 opId。
- **幂等**：
  1. 同 opId 同内容 → 忽略重复；
  2. 同 opId 不同内容 → 拒绝覆盖，记录冲突/异常；不得静默选择；
  3. 不以 ts/last_review 代替 opId 去重。
- **迁移**：旧 eventId 映射为 opId 或建立旧 ID→opId 对照；迁移后同一事件重跑不重复。

### 1.8 deviceId / familyId

- **deviceId**：每次安装生成 UUID v4；存 `meta.device`；稳定；不随导出/恢复复制；历史记录中的 deviceId 随记录保留。
- **familyId**：家庭学习空间标识；由恢复串/识别码绑定；不是账号；可在设置中查看。
- **deviceLabel**：可读设备名（如「iPad」「妈妈手机」）；存同步空间信息；上传时带。
- **恢复密钥**：只在设备本地/恢复串；不进备份、不进云端明文；遗失不可解旧密文。

### 1.9 ID 校验汇总

| ID | 正则/规则 | 唯一域 | 备注 |
|---|---|---|---|
| eid | `^e_[a-z2-7]{8}$` | 全局 | 永不复用 |
| senseId | `^s_[a-z2-7]{4}$` | eid 内 | 不参与卡键 |
| packId | `^[a-z][a-z0-9-]{2,39}$` | 全局 | 不含下划线 |
| pack 版本 | 非空字符串，建议 `YYYY.M.D[-N]` | packId 内 | 发布后不可变 |
| sentenceId | `^sn_[a-z2-7]{6}$` | 包内 | 预留 |
| qid/pid/spid | `^(q\|p\|sp)_[a-z2-7]{6}$` | 包内 | 预留 |
| task | `^[a-z0-9-]{1,24}$` | 包内 | 显式声明 |
| 卡键 | `^w:[^:]+:e_[a-z2-7]{8}(:[a-z0-9-]{1,24})?$` | 全局 | phase1 只允许 w: |
| opId | `^op_[a-z0-9]{4,8}_[a-z0-9]{4,12}_[a-z2-7]{4,8}$` | 全局 | 生成器保证 |
| deviceId | UUID v4 | 安装 | 不进导出 |

> 门禁必须校验以上形状；形状错误在构建/测试期失败，不靠运行时兜底。

---

## 2. 词池、词库包与版本

### 2.1 词池发布物

**云端不可变对象**（路径建议 `/content/pool/<ver>.json`）：

```json
{
  "poolId": "lexicon",
  "ver": "2026.12.5",
  "schemaVersion": 1,
  "count": 24079,
  "sha256": "96e15af1f947…",
  "createdAt": "2026-12-05T…Z",
  "entries": [ { "eid": "e_…", "w": "…", "aliases": [], "phUk": "…", "phUs": "…",
                 "senses": [ { "sid": "s_…", "pos": "…", "zh": "…", "kidZh": "…",
                               "examples": [], "collocations": [], "nearWords": [] } ],
                 "forms": [], "media": { "wordAudio": "…", "image": "…" },
                 "deprecated": false } ]
}
```

- **整池下发**：当前实测 24,079 条 / raw 11.20MB / gzip 3.12MB；验收 gzip ≤4MB（D-028）。
- **SHA 校验**：下载后先校验整文件 SHA，再解析；不匹配不得使用。
- **不可变**：同 `ver` 永不重写；改内容发新 `ver`；台账记录 count/sha/变更。
- **大小上限**：单文件 raw 上限沿用旧约束（15MB）作为防御；超过再议分片，不提前做。

### 2.2 词库包对池的引用（poolRef）

包声明：

```json
"poolRef": { "ver": "2026.12.5", "sha256": "96e15af1…" }
```

- `poolRef` 语义统一为：**最低兼容池版本 + 构建时 SHA 参考**（D-049）。不是要求本地精确锁定该版本/SHA；实际选择的池以自身 manifest 的 SHA 校验。版本比较按数字段（如 2026.12.10 > 2026.12.5），不做字符串排序；缺段视为 0；生产版本出现非数字段即拒绝并报告（测试夹具例外）。
- 本地解析规则（D-029，按 D-049 修订）：
  1. 本地池 `ver >= poolRef.ver` 且包含**新包自身**的全部 eid → 直接使用本地当前池，不下载、不降级。
  2. 否则选择「`ver >= poolRef.ver` 且覆盖新包全部 eid」的最高可用池，校验该池自身 manifest 的 SHA，替换本地当前池。
  3. **已安装旧包缺 eid 不得阻塞新包/新池**；切换后重新计算所有已装包 coverage，输出缺失 eid 清单；缺 eid 的旧包标记 `needsUpdate`。
  4. 不删除任何卡/reviews/events；是否可复习由 pack+eid 覆盖推导（D-050；见 §3.2），内容服务不写卡。
  5. 若没有任何池覆盖新包 eids → 拒绝新包安装并报告缺 eid；不反复降级当前池。
- 本地不建 `ver:eid` 多版本并存；不长期保存旧池文件；云端保留不可变旧版本只用于重装/审计。
- 包的词表只存 `{eid, order, part?, task?}`；不存词条本体。
- 卸载词库只删除 `packs` 记录/指针，不删除全局 `entries`，不删除 cards/reviews/events（D-050）。

### 2.3 本地单池更新算法（必须按顺序）

```
输入：candidatePack.poolRef, local.meta.pool, entries, 已装 packs
1. candidateEids = candidatePack.words.map(eid)
2. 若 local.pool 存在、ver >= candidatePoolRef.ver 且 entries 覆盖 candidateEids
   → 使用本地当前池（不降级）
3. 否则在可用池中从新到旧找：
   - ver >= candidatePoolRef.ver
   - manifest SHA 校验通过
   - entries 覆盖 candidateEids
   → 选中；否则 incompatible（报告 candidate 缺 eid）
4. 单事务替换 entries + meta.pool；提交成功后才切换
5. 计算所有已装包 coverage；缺 eid 的包 → packs.status=needsUpdate + 缺失 eid 清单
6. 不写 cards/reviews/events；可复习性按 pack+eid 覆盖推导（D-050）
```

- **单一当前池的前提**：新包自身 eids 必须被选中池覆盖；旧包缺 eid 只影响旧包状态，不阻塞新包。新包应使用当前最新池构建。若本地池不覆盖新包且只有较低版本兼容池，允许为新包替换，但必须报告旧包 coverage/needsUpdate；不得因旧包缺 eid 无理由降级。
- 不因旧包把当前池降级；若旧包与当前池不兼容，提示更新旧包。
- 下载与解析在事务外；最终 `entries + meta.pool + packs` 提交在一个事务内；失败回滚，旧池保留。
- 临时下载文件可留在 Cache；不得让 `entries` 指向半解析状态。

### 2.4 删除词条与墓碑（deprecated）

- 内容生产规则：删除词条前先在池中标记 `deprecated: true`，保留 `eid/w/主释义` 等最小字段若若干版本；具体保留窗口待 V-02 验证。
- 客户端：`deprecated` 词条仍可解析；已有卡**可继续复习**；新学习不再出题；词条显示「已下架」。
- **缺失 eid**（条目不在当前池）：已有卡不可复习，但卡/历史/快照保留；不写 card；与 deprecated 分开处理（D-050）。
- 禁止：直接从新池删除仍被已发布包引用的 eid；内容结构关必须拦截。
- 本地不为旧池保留完整多版本；墓碑是**当前池内的最小占位**。

### 2.5 词库包内容边界

包可以保存：
- 课程组织：Part/单元/顺序/标签。
- `words` 的 eid 引用（+可选 task）。
- 包内题目/句子/课文/口语任务（未来）及其文本、答案、解析。
- 课程级覆盖：顺序、Part、课程例句引用、机构翻译（不覆盖基础释义）。
- `poolRef`、包体 `sha256`、来源/许可、`modules` 子集。

包不得保存：
- 基础词条完整释义/音标/词形变化/词音（重复本体）。
- 对基础释义的运行时覆盖（防止同词两种解释）。
- 用户学习进度（进度只在学习平面）。

### 2.6 历史释义快照

**何时写**：
1. 每条 `reviews` 记录写最小快照。
2. 错词本条目进入时写快照（可存卡片 `wrongSnapshot` 或事件；推荐卡片字段）。
3. legacy 卡迁移时写 `legacySnapshot`。

**字段**：
```json
{ "w": "book", "zh": "n. 书；书籍", "sid": "s_a2b3", "poolVer": "2026.12.5" }
```
- `zh` 取进入时主释义/当前义项的白话；不保存整条词条、不保存例句音频、不保存旧池。
- 快照只用于解释旧成绩；当前释义仍来自当前池。UI 若发现快照与当前释义不同，显示「当时释义」。
- 体积预估：约 100–200 B/条；1 万条 reviews 约 1–2MB；实测验证 V-05。

---

## 3. 本地存储（IndexedDB `xiaos3`）

### 3.1 店与键（phase1）

| 店 | keyPath | 索引 | 用途 | phase1 写入 |
|---|---|---|---|---|
| `meta` | `k` | — | schema、device、pool、clock、wordDay、drillSession、lastExportAt | ✅ |
| `entries` | `eid` | `w`、`aliases`（多值） | 当前池物化词条 | ✅（池导入/更新） |
| `packs` | `packId` | `status` | 已装包记录/词表引用/安装状态 | ✅ |
| `cards` | `key` | `due`、`state`、`archived` | FSRS 卡 + 业务字段 | ✅ |
| `reviews` | `opId` | `cardKey`、`ts` | FSRS 复习历史 | ✅ |
| `events` | `opId` | `ts`、`module` | 其他行为事实 | ✅ |
| `pet` | `k`（固定 `state`） | — | 宠物快照（最小） | ✅ |
| `settings` | `k`（`learning`/`pet`/`ui`） | — | 设置分区 | ✅ |
| `secrets` | `k`（`ise`） | — | 讯飞密钥（不进备份） | ✅ |
| `backups` | `k`（`archive:<ts>`） | — | 恢复前本机归档（最多 2 份） | ✅（恢复时） |

**S5 新增（现在不建）**：`sync`（`space`/`state`/`conflicts`）。
**未来模块新增（现在不建）**：`personal`（迁移个人词单/叠层）、`reading`、`speaking`、`essays` 等；各自通过 DB 版本升级新增，不改 cards/reviews 结构。

> 不为未来模块预造表；但键命名空间与事件命名空间已预留（D-002/D-035）。

### 3.2 卡片记录（`cards`）

```json
{
  "key": "w:ket-1500:e_k7f3a2b6",
  "packId": "ket-1500",
  "eid": "e_k7f3a2b6",
  "task": null,
  "due": "2026-12-07T02:10:00.000Z",
  "stability": 3.42,
  "difficulty": 4.81,
  "elapsed_days": 1,
  "scheduled_days": 3,
  "reps": 5,
  "lapses": 1,
  "learning_steps": 0,
  "state": 2,
  "last_review": "2026-12-06T02:10:00.000Z",
  "seen": 7,
  "wrong": false,
  "wrongCount": 2,
  "wrongStreak": 0,
  "wrongUpdatedAt": 1765000000000,
  "wrongSrcs": [ { "id": "ket-1500", "name": "KET 1500" } ],
  "wrongSnapshot": { "w": "book", "zh": "n. 书", "sid": "s_a2b3", "poolVer": "2026.12.5" },
  "fav": true,
  "favUpdatedAt": 1765000000000,
  "favSrc": "ket-1500",
  "archived": false,
  "archivedAt": null,
  "archiveReason": null,
  "legacy": false,
  "legacyBase": null,
  "legacySnapshot": null,
  "createdAt": 1764900000000,
  "updatedAt": 1765000000000
}
```

规则：
- **一卡一条**；键即身份；不把全部进度装进一个大对象。
- **允许仅业务字段的未评分卡**：收藏/错词可在尚未 FSRS 评分的卡上存在；此类卡可缺 due/stability/state 等字段（视为 New/残卡），首次评分前归一；不得因缺 FSRS 字段拒绝收藏或错词。
- FSRS 字段含义与 ts-fsrs 5.4.2 一致；`state` 用库的数值枚举，不另造字符串枚举。
- 业务字段与 FSRS 字段同记录；写业务字段不得丢 FSRS 字段（读-改-写必须在同一事务/同一服务方法内）。
- `archived`：**phase1 内容安装/更新/卸载不写此字段**（D-050）。卡片是否可复习由 `packs` + `entries` 覆盖在读取时推导：包已装、包词表含 eid、当前 entries 含 eid。`deprecated` 条目仍可复习；缺失 eid 不可复习但历史保留。`archived` 仅保留给未来「显式归档」，若使用只能由学习服务写、可重试/幂等。**卸载词库不写卡**：只删包记录与指针，不删全局 entries，不删卡/复习/事件。
- `legacy=true`：迁移卡无 reviews；`legacyBase` 保存迁移时的卡片状态（用于重放基线）；`legacySnapshot` 保存迁移时释义快照。
- `wrongSrcs`：错词来源词库（最新在前，最多 5 条，按 id 去重）；迁移旧字段保留；合并时按 id 并集、保留最新。
- `wrongSnapshot`：进入错词本时的快照；`wrong=false` 后是否清空由实现定，但不得删除历史 reviews。
- 收藏按包独立（键含 packId）；卸载重装后可恢复。
- 不在卡片上存整条释义/例句/音频（只存快照最小字段）。

### 3.3 复习记录（`reviews`）

```json
{
  "opId": "op_a1b2c3_m0x2p_9k3f2a",
  "cardKey": "w:ket-1500:e_k7f3a2b6",
  "module": "words",
  "ts": 1765000000000,
  "rating": "good",
  "mode": "review",
  "nextState": {
    "due": "2026-12-09T…Z", "stability": 4.1, "difficulty": 4.7,
    "elapsed_days": 1, "scheduled_days": 3, "reps": 6, "lapses": 1,
    "learning_steps": 0, "state": 2, "last_review": "2026-12-06T…Z"
  },
  "fsrsVersion": "ts-fsrs-5.4.2-fsrs6",
  "deviceId": "…",
  "poolVer": "2026.12.5",
  "snapshot": { "w": "book", "zh": "n. 书", "sid": "s_a2b3", "poolVer": "2026.12.5" },
  "baseRef": "empty" 
}
```

规则：
- 只记录进入 FSRS 的首答；不记录重选、朗读、拼写、浏览。
- `rating` 仅 `good` / `again`（对应 Good/Again）；不得出现第三档。
- `nextState` 记录该次评分后的卡片状态（审计/重放校验）；`baseRef` 为 `empty` 或 legacy 基线哈希。
- 快照为必填（新数据）；legacy 卡首次复习用 `legacySnapshot` 兼容。
- `fsrsVersion` 必填；同步重放必须与本地版本一致，否则拒绝自动合并。
- 同一 `opId` 唯一；重复写入幂等。
- 索引：`cardKey` 用于按卡取历史；`ts` 用于按日统计。
- **不写 ability 分、不写 answer event**；reviews 是 FSRS 事实的唯一来源。

### 3.4 事件记录（`events`）

```json
{
  "opId": "op_a1b2c3_m0x2p_7h4k2b",
  "ts": 1765000100000,
  "module": "words",
  "type": "spelling",
  "itemId": "w:ket-1500:e_k7f3a2b6",
  "mode": "review",
  "stage": "tiles",
  "spellMode": "keyboard",
  "correct": false,
  "src": "ket-1500",
  "deviceId": "…",
  "payload": { "gaveUp": false, "skipped": false }
}
```

规则：
- `module` 必填且必须在注册表：phase1 `words`、`pet`；预留 `quiz`、`passage`、`speaking`、`writing`。**禁止 `exam`、`reading` 作为事件值**（D-035）。
- `type` 由模块定义；phase1：
  - `words`：`read`（朗读评分）、`spelling`（拼写判定）、`playback_error`（可选诊断）。
  - `pet`：`settlement`（结算）。
  - **不写 `answer`**：FSRS 首答事实在 reviews，不重复。
- `itemId`：words 用卡键；pet 用 `pet`；未来模块用各自进度键/实体 ID。
- `correct` 仅在适用时出现；`score` 在朗读评分时出现；`dur` 仅在真实测量时出现，缺失=未计时，不估算。
- append-only：不更新/删除已写事件（除迁移/清空进度等显式维护动作，按契约单独定义）。
- 同一 opId 唯一；重复写入幂等。
- phase1 约定：一次操作最多一条 `events` 记录；若未来同一 opId 确需多条事件，改用 `(opId, type)` 复合键，需新增决策（D-065）。
- 索引：`ts`、`module`。

### 3.5 宠物记录（`pet`）

```json
{
  "k": "state",
  "energy": 46,
  "dayStreak": 3,
  "lastPlayDay": "2026-12-06",
  "lastSettledAt": "2026-12-06T…Z",
  "lastSettlementOpId": "op_…",
  "totalSettlements": 12,
  "totalStars": 30,
  "name": "Lumi",
  "legacy": { "coins": 0, "hunger": 0, "skills": [], "wear": null }
}
```

规则：
- phase1 只使用 energy/dayStreak/lastPlayDay/lastSettledAt/lastSettlementOpId/total*；不新增 coins/hunger/tasks/skills/wear 逻辑。
- 旧 V1 宠物字段迁移进 `legacy` 原样保留，不删除、不展示（D-023）。
- 结算事件是事实来源；`pet` 是材料化快照；丢失时可按 settlement 事件重建（V1 `rebuildFromEvents` 思路），重建失败则提示，不伪造。
- 宠物状态不得影响 FSRS 排期、关卡配置或学习写入。
- 宠物开关在 `settings.pet.petEnabled`；关闭时不显示/不结算宠物，但学习结算信息仍显示。

### 3.6 设置、密钥、元信息、归档

**`settings`**（按分区整对象写，避免跨模块整包覆盖）：
- `learning`：`wordPerDay`、`revLimit`、`modulesL1`、`modulesByPack`（L2）、`stepOrder`、`spellMode`、`autoSpeak`、`fontSize`、**`currentPackId`（归属本分区）**。
- `pet`：**`petEnabled`（归属本分区）**、`petName`。
- `ui`：`dismissedStarter`、`lastRoute`（可选）。
- 写入规则：模块只写自己的分区；设置页可写多分区，但必须读-改-写同一分区，不整包覆盖。

**`secrets`**：
- `ise`：讯飞 appId/apiKey/apiSecret（或等价配置）。
- 不进入导出、不进入云端快照；不上传服务端；每设备独立。

**`meta`**（键值）：
- `schema`：`{ dataSchemaVersion }`。
- `device`：`{ deviceId, createdAt }`。
- `pool`：`{ ver, sha256, count, importedAt, deprecatedCount }`。
- `wordDay:<packId>:<YYYY-MM-DD>`：`{ learned, updatedAt }`（每包每日新词计数）。
- `drillSession`：`{ packId, kind, items, savedAt, configVersion }`（单一续练）。
- `clock`：`{ lastKnownTs }`。
- `lastExportAt`：number。
- `migrations`：`{ wordKey?: …, ... }`（迁移标记）。
- `install:<packId>`：可选安装进度/断点（也可放 packs 记录；二选一，不双写）。

**`backups`**：
- `archive:<ts>`：恢复/合并前的本机完整导出载荷（与备份 schema 同形）。
- 最多保留 2 份；不进导出、不进云端同步；用于误操作回溯。
- 写入失败 → 中止合并（不得在没有归档的情况下合并）。

### 3.7 IndexedDB 事务边界

| 操作 | 参与店 | 原子性 | 失败处理 |
|---|---|---|---|
| 新词首答 | `cards` + `reviews` + `meta`（wordDay） | 三店同事务 | 全回滚；错误可见；不推进 |
| 复习/练习首答 | `cards` + `reviews` | 两店同事务 | 全回滚；错误可见；不推进 |
| 拼写判定 | `cards`（业务字段）+ `events` | 两店同事务 | 全回滚；错误可见；不丢错词计数 |
| 收藏/取消 | `cards` | 单店 | 失败可见；重试 |
| 朗读评分 | `events` | 单店 | 失败可见；可重试；不阻断 |
| 结算（pet 服务） | `pet` + `events` | 两店同事务 | 全回滚；学习记录不变；可重试；words 不写 pet |
| 装包提交（内容服务） | `packs` + `entries` + `meta`（pool） | 三店同事务 | 回滚到旧池/旧包；临时文件可清理；不写 cards/reviews/events |
| 当前词库指针 | `settings.learning`（currentPackId） | 单店 | 失败只影响默认选择，不影响包可用 |
| 卸包提交（内容服务） | `packs` + `settings.learning`（指针） | 两店同事务 | 回滚；当前指针不变；不删 entries；不写 cards |
| 恢复/同步应用 | 所有参与店 | 单跨店事务 | 全回滚；本机数据不变；归档保留 |
| 合并前归档 | `backups` | 单店 | 失败 → 中止合并 |

补充：
- 同一事务内不允许 `await` 非 IndexedDB 操作（例如网络/评分调用）；先完成外部操作，再开事务提交。
- 不允许「先写 card 再补 review」；不允许「先发奖再补结算事件」。
- 事务失败的错误必须冒泡到 UI 可见层；不得 `.catch(()=>{})` 静默。
- 页面/组件不得直接 `IDBObjectStore.put` 写学习数据；统一经学习服务/仓储。

### 3.8 页面不直写（门禁）

- 仅 `services/storage`、学习服务、同步服务可以写 cards/reviews/events/pet。
- 页面可读（经服务查询），不得写；测试门禁扫描页面目录中的 `indexedDB`/`IDB` 写调用。
- 例外：设置页通过设置服务写 `settings`；密钥页通过密钥服务写 `secrets`；商店通过安装服务写 `packs/entries`。

### 3.9 Schema 与迁移

- `DB_VERSION` 升级只允许追加店/索引；不原地改 keyPath；破坏性变更要迁移脚本 + 备份。
- `DATA_SCHEMA_VERSION` 变更：先写迁移函数与回滚策略；旧数据读兼容至少一个版本。
- 迁移器幂等、可重跑；旧库 `ket` 只读；新库可清空重来。
- 任何迁移后必须校验：cards 字段完整、reviews 可配、events 可读、池 SHA 匹配。
- 迁移不得批量合并有进度的词条（D-031）。

### 3.10 多标签页写守卫

- 同一设备同一时间只允许一个「写者」标签页。
- 首选 `navigator.locks.request('xiaos3-writer', {mode:'exclusive'})`；不支持时用 BroadcastChannel 心跳 + 写前探测。
- 非写者标签页：进入只读模式，显示「已在另一个窗口学习」并提供「在此继续（接管）」；接管前旧写者释放锁。
- IDB 事务只能保证单事务原子，不能防止两个标签页读-改-写覆盖；必须应用层守卫。
- 验证：V-03；Chrome/Android/iPad Safari。

### 3.11 时间与时钟回拨

- 所有 `ts`/`last_review`/`due` 用绝对时间；自然日 key 用本地时区。
- 每次写学习数据更新 `meta.clock.lastKnownTs = max(lastKnownTs, now)`。
- 检测 `now < lastKnownTs`（回拨）：
  1. 调度/到期比较使用 `effectiveNow = max(now, lastKnownTs)`；
  2. 连签：若 `todayKey <= lastPlayDay`，不重复加；不倒退；
  3. 事件/复习仍用真实 `ts` 记录，并标记 `clockAnomaly`（诊断字段可选）；
  4. 回拨超过 24h 显示提示「设备时间似乎被调整」；不阻断学习。
- 前跳（用户把时间改到未来）不在本轮保护范围；若造成 due 过远，需用户改回或后续决策；标记为 V-04。
- 时长统计不使用 wall clock 差值，使用 `performance.now()`（若需要）；`dur` 缺失不估算。

### 3.12 存储配额与持久化

- 首个包安装时请求 `navigator.storage.persist()`；记录结果（granted/denied）到诊断，不在 UI 承诺。
- `estimate()` 显示已用/配额；下载前预检。
- 浏览器清数据/逐出：本地学习数据可能丢失；恢复路径 = 本地导出 / 云端恢复 / 重新下载内容（D-007）。
- 不在 UI 写「永不丢失」「永久离线」。

---

## 4. 多设备同步契约（S5 实现）

> phase1 只冻结契约；本节规则供 S5 实现与验收。任何实现不得改变「reviews 并集 + 重放」的冲突规则。

### 4.1 家庭空间

- 一个 `familyId` = 一个家庭学习空间；由恢复串绑定；无账号。
- 设备加入：粘贴恢复串 → 校验位 → 解出 familyId/密钥材料 → 验证云端 index → 加入。
- 设备表：`deviceId`、`deviceLabel`、首次加入时间、最后同步 revision（云端 index 记录或客户端上报均可，按 S2 细化）。

### 4.2 opId、outbox 与幂等

- 所有学习写入带 `opId`；同步以 opId 去重。
- 本地维护 `outbox`（脏数据标记/待上传 opId 集合）；不要求逐 op 上传，但必须能判断「本地是否有未同步变更」。
- 上传载荷是**完整用户数据快照**（家族规模小），不是增量日志；outbox 只做状态标记。
- 同步应用（拉取合并）也按 opId 幂等；重复应用同一快照不产生重复记录/奖励。

### 4.3 云端数据模型

```
backup/<familyId>/index.json
{
  "familyId": "…",
  "headRevision": 5,
  "fsrsVersion": "ts-fsrs-5.4.2-fsrs6",
  "schemaVersion": 1,
  "snapshots": [
    { "revision": 5, "deviceId": "…", "deviceLabel": "iPad",
      "createdAt": "…", "size": 123456, "sha256": "…", "schemaVersion": 1,
      "fsrsVersion": "…", "poolVers": ["2026.12.5"], "minAppVersion": "…" }
  ]
}
backup/<familyId>/s/<revision>.json   ← 客户端加密后的密文快照（不可变）
```

- `index.json` 是明文元数据（不含学习内容）；快照密文不可变。
- 保留最近 5 版；旧版不覆盖（D-008）。
- 快照内容 = 备份白名单 + 同步所需元信息（§5.1），不含媒体/池/密钥/录音。

### 4.4 条件写与 revision

- 上传：
  1. 读取 index，取 `headRevision` 与 ETag；
  2. 写新快照对象 `s/<headRevision+1>.json`（不可变）；
  3. 用 R2 `If-Match` 写 index（headRevision+1）；
  4. 若 412：删除/忽略新对象，先拉取合并，再重试。
- 不允许「读 index → 应用层比较 → 写」的乐观锁替代条件写（有竞态窗口）。
- 云端永不自动合并；合并只在客户端。

### 4.5 合并算法（客户端）

**输入**：本地数据 L、云端快照 C（已解密）、双方 reviews/events。

1. **reviews 并集**：按 `opId` 去重；同 opId 不同内容 → 不覆盖，按 canonical JSON 字典序保留一条并报告；冲突记录不参与重放/结算（D-065/ADR-09）。
2. **events 并集**：按 `opId` 去重；同上。append-only，不删除。
3. **cards**：
   - 收集该卡的全部 reviews（L ∪ C）。
   - 若卡为新建（baseRef=`empty`）→ 从空卡按 `(ts, opId)` 升序重放，得最终卡。
   - 若卡为 legacy：若双方 `baseRef` 相同 → 从该 legacy 基线重放；若不同或缺失 → 不自动重放，保留 `last_review` 较新的卡 + 全部 reviews + 冲突报告。
   - 若只有一方有 reviews → 用该方 reviews 重放（或直接取该方卡；两者应一致）。
   - 无 reviews 的 legacy 卡 → 取 `last_review` 较新的整卡（V1 语义）；`seen` 等业务字段按 §4.5.4 合并。
   - `fsrsVersion` 不一致 → 拒绝自动重放/合并；提示统一；不得用不同算法重放。
   - 重放后的 `reps/lapses` 与任一方已存卡状态不一致 → 标记异常并报告，不静默采用（可能缺 review）。
4. **业务字段合并**（无论卡是否重放）：
   - `seen` 取大；
   - `fav` 按 `favUpdatedAt` 较新；
   - `wrong` 按 `wrongUpdatedAt` 较新；`wrongCount` 取大；`wrongStreak` 取对应较新方（不取 0、不相加）（D-065）；
   - `archived`：任一方 archived 且无更新学习 → archived；若另一方有新复习 → 取消 archived；按报告提示。
   - 说明：wrongStreak 是「连续拼对」；跨设备合并时取 `wrongUpdatedAt` 较新方的 streak，避免把两端的连续次数相加造成误解。
5. **pet**：uses settlement events union（module=`pet`, type=`settlement`）按 opId 去重；按 `(dayKey, ts, opId)` 重放 energy/dayStreak；若事件缺失，取 `lastSettledAt` 较新的快照。重复结算不重复加。
6. **settings**：不自动合并；保留本机；报告云端差异；用户可选择采用（首次加入非空设备时可预览）。
7. **installed packs**：并集；不自动安装；提示「另一台设备装了 X」。
8. **personal/wordlists/overlays**（S5 迁移后）：按 id/键并集；冲突保留双方；不静默删。
9. **backups/归档**：不参与同步；本机保留。
10. **冲突报告**：卡键、设备、时间、处理结果（重放/取新/未解决）；存 `sync.conflicts`（S5）。

**确定性要求**：
- 排序键 `(ts, opId)`；`ts` 相同按 opId 字典序。
- 重放使用同一 `fsrsVersion`；不得并行/乱序应用。
- 同一输入集合，任意合并顺序结果一致（收敛）。

### 4.6 冲突报告与用户可见性

- 报告内容：新增/更新卡数、reviews/events 增量、无法重放的卡、设置差异、安装包差异。
- 无法自动处理的冲突：保留双方数据（reviews/events 全保留；cards 取较新 + 另一份存档在报告/归档），不自动删除。
- 用户可查看报告；不要求普通用户理解 FSRS，只显示「已在两台设备各自复习，已合并记录」。

### 4.7 加密与隐私

- 客户端加密：AES-GCM；密钥派生沿用 V1 已验证方案（PBKDF2 310k + HKDF 域分离 + AAD 绑定格式/家族/快照/revision）。
- 恢复码：32 hex + 校验位；恢复串 `KETBK1.family.code` 语义；抄错末位提示。
- 服务端只存密文；不记录明文学习内容；不存原始录音；不存讯飞密钥。
- 密钥遗失：明确旧密文不可解；本地导出兜底；新空间重建；不假装恢复。

### 4.8 空设备 / 非空设备加入

- 空设备（无 cards/reviews/events）：下载云端最新快照 → 解密 → 直接采用（不先上传空数据）。
- 非空设备：本机归档 → 拉取云端 → 合并 → 生成新 revision 上传；云端不被空/旧设备覆盖。
- 云端为空 + 本地有数据：提示「创建空间并上传」，首次全量上传需勾选「已抄写恢复码」。
- 加入失败/中断：不写半状态；已加入标记只在成功后写。

### 4.9 失败与重试

- 网络失败/超时/5xx：保留 outbox/未同步标记；指数退避重试；用户可见「待同步/失败」。
- 412：先拉取合并再重传；不得覆盖。
- 解密失败：零写入；提示恢复码/版本问题。
- schema/fsrs 不兼容：拒绝自动合并；只读预览或提示升级。
- 任何失败不得删除本地数据；不得静默丢 reviews/events。

### 4.10 同步 vs 备份

| 能力 | 触发 | 方向 | 合并 | 目的 |
|---|---|---|---|---|
| 备份/恢复 | 用户手动 | 导出/导入 | 预览+确认合并 | 防丢/换机 |
| 多设备同步 | 打开/结算后/手动 | 双向 | 自动确定性合并（不可合并类确认） | 多设备进度一致 |

- 文案、入口、状态必须区分；不得把备份称为同步（D-011）。

---

## 5. 备份与恢复数据范围

### 5.1 导出白名单（本地备份与云端快照共用）

**包含**：
- `schemaVersion`、`exportedAt`、`appVersion`、`fsrsVersion`、`poolVers`（仅版本号，不含池体）。
- `cards`（含业务字段、archived/legacy/快照）。
- `reviews`（含快照/baseRef）。
- `events`（不含 answer；含 read/spelling/settlement 等）。
- `pet`（含 legacy 字段）。
- `settings`：`learning`、`pet`、`ui`（不含 `secrets`）。
- 已装包清单：packId、version、poolRef（不含包体）。
- `meta.wordDay:*`、`studyDaysLegacy`（迁移保留）、`kidFeedback`（迁移保留，phase1 不建新 UI）。
- 个人词单/叠层（S5 迁移后；phase1 若为空则省略）。

**排除**：
- 媒体/音频/图片/视频、词池本体、包体、Cache Storage 内容。
- `secrets`（讯飞密钥）、云恢复码/密钥、`sync` 状态、`backups` 本机归档、**本机当前 `deviceId`**（`meta.device`；历史记录内的 deviceId 随记录保留，用于冲突追溯）、录音。
- 录制的原始音频、临时文件、安装临时文件。

### 5.2 恢复合并（本机）

1. 解析/校验 `schemaVersion`；不兼容 → 拒绝写，只读预览。
2. 生成本机归档（`backups`）；失败 → 中止。
3. 单一跨店事务合并：
   - cards：按 last_review 较新者取；业务字段按 §4.5.4；不删除本机较新卡。
   - reviews/events：opId 并集；同 opId 冲突 → 保留一方 + 报告。
   - pet（固定规则，D-053）：快照内存在 settlement 事件 → 并集并按事件顺序重建；没有结算事件 → 取 `lastSettledAt` 较新的快照。不是二选一。
   - settings（固定规则，D-053）：本地恢复采用导入方；sync 场景保留本机、不自动合并。`secrets` 不导入。
   - 已装包清单：并集；不自动安装，提示。
   - 词单/叠层：并集；冲突保留。
   - wordDay：按包×日取大（避免重复/倒退）。
4. 校验：
   - 新写入的卡必须有 reviews；legacy 卡允许无；
   - reviews 的 cardKey 必须存在或进归档报告；
   - 池版本/包缺失时，卡保留但不删除；读取时推导为不可复习（D-050）。
5. 成功报告 + 冲突报告；失败全回滚。

### 5.3 版本守卫

- backup `schemaVersion` 高于应用：拒绝合并/恢复；提示升级。
- `fsrsVersion` 不一致：不自动重放卡；保留数据 + 提示；不得用不同算法重算。
- `poolVers` 与本地池不匹配：卡保留；释义用快照；提示装包/更新池。
- `DB_VERSION` 升级前自动备份（本机归档）；失败则中止升级。

### 5.4 本机归档

- 恢复/同步合并前写 `backups/archive:<ts>`；最多 2 份；不含 `secrets`/媒体。
- 归档失败 → 不合并。
- 用户可在设置中导出/删除归档；不得自动删除最近一份。

---

## 6. Cache Storage 与 IndexedDB 的权威来源

### 6.1 权威表

| 数据 | 唯一真源 | 本地副本 | 可重建？ | 备注 |
|---|---|---|---|---|
| 学习进度 cards/reviews/events/pet/settings | IndexedDB `xiaos3` | 云端密文快照（同步/备份） | 云端可恢复；本地丢失即需备份 | 日常只读本地 |
| 当前词池词条 | 云端不可变池（发布真源） | IDB `entries`（物化）+ Cache 池 JSON | 是：Cache→解析；或重新下载 | `entries` 是运行时可读视图，不是第二真源 |
| 词库包 | 云端不可变包 | IDB `packs` 记录（+可选 Cache 原始包） | 是：重新下载 | 包体不存学习数据 |
| 音频/图片 | 云端内容桶 | Cache Storage | 是：重新下载 | 未缓存 ≠ 数据丢失 |
| 应用壳/静态资源 | 发布产物 | Cache Storage（SW） | 是：重新下载 | 版本化缓存 |
| 同步/备份响应 | 云端密文 | 不缓存 | — | SW 不得缓存 |

### 6.2 池的双层关系（避免双重真源）

- **云端**：不可变版本文件 = 内容发布真源。
- **本地 Cache**：按版本 URL 缓存的池 JSON 工件；只用于重装/重建；校验 SHA。
- **本地 IDB `entries`**：从池解析出的当前词条物化视图；运行时读取。
- **冲突处理**：
  1. `entries` 丢失/损坏 → 从 Cache 的池工件重新解析（校验 SHA）；Cache 也没有 → 重新下载。
  2. Cache 工件与 `meta.pool.sha` 不一致 → 视为损坏，重新下载；不得解析。
  3. 不以 Cache 的文件内容直接驱动学习（必须先解析进 `entries` 并校验）。
- **本地只保留一份当前池**；不保留旧池文件（D-029）。

### 6.3 音频

- 音频只存 Cache Storage（按内容/版本 URL）；IDB 不存 Blob。
- 缺失/坏文件可重新下载；不视为学习数据丢失。
- 清理缓存：按已装包媒体清单并集保留，其余列出由用户确认删除；不做引用计数（D-046）。
- 离线三态：cached / online / offline；不静默失败。

### 6.4 Service Worker 缓存规则

- 只缓存静态壳与内容 GET（不可变 URL）；版本化 cache 名。
- 不缓存 `/backup/*`、`/ai/*`、同步/解密相关响应；不缓存含学习数据的 API 响应。
- 更新择时机：任务页不打断；新壳三件核验后再切换；旧壳保留兜底（继承 V2 已验证机制）。
- 缓存名/版本与发布版本同步；禁止合并拷贝式 staging。

### 6.5 结论

- **学习数据唯一真源 = IndexedDB**；Cache 只存可重建的内容/音频。
- **词条运行时视图 = IDB entries**；Cache 池工件是重建来源；云端池是发布真源。
- 不存在「Cache 与 IDB 同时是学习数据真源」的双重真源。

---

## 7. 技术矛盾逐项核对（12 项）

> 本节是用户要求逐项核对的完整表。`结论` 为已定规则；`状态` 标注是否仍需实验。未验证项见 §9。

### 7.1 同步与离线学习是否矛盾？

- **结论**：不矛盾。本地优先：所有学习写入先落本地 IDB；同步是异步、可重试的副本合并。离线时 outbox/未同步标记累积，联网后补传；学习从不等待网络。
- **依据**：D-006/D-008；F15/F16。
- **状态**：原则已定；outbox/重试实现待 S5。

### 7.2 两台设备同时复习同一张卡，如何防止丢失记录？

- **结论**：reviews 并集（opId 去重）→ 按 (ts, opId) 确定性重放 → 重建 cards；两条 review 都保留。无法重放（缺基线/legacy 基线不同/fsrsVersion 不同）→ 不自动选择，保留双方数据 + 冲突报告。
- **依据**：D-009；§4.5。
- **状态**：已定·待 E7 验证（同卡双复习、乱序、legacy、412）。
- **推荐**：先实现单机重放纯函数 + 双 profile 测试，再上同步 UI。

### 7.3 cards 与 reviews 如何保持一致？

- **结论**：新写入 card+review 同事务（新词首答再加 meta.wordDay）；拼写业务字段+event 同事务；legacy 卡允许无 reviews；恢复/同步时只报告不自动删除；重放用于合并而非日常。
- **依据**：D-014/D-015/D-031；§3.7。
- **状态**：已定·待 E4 崩溃注入验证。
- **推荐**：事务封装成单一「applyReview」服务方法；禁止页面手工组合两笔写。

### 7.4 本地当前词池与云端词池版本如何对应？

- **结论**：云端不可变版本+SHA；本地只保留一份当前池；packRef = 最低兼容版本 + 构建 SHA；选中池按自身 manifest 校验；旧包缺 eid 不阻塞；删除条目先墓碑；不建多版本并存（D-049）。
- **依据**：D-028/D-029；§2.2/§2.3。
- **状态**：已定（D-049：packRef = 最低兼容版本 + 构建 SHA；旧包缺 eid 不阻塞）；墓碑保留窗口仍待 V-02。
- **推荐**：内容结构关校验「已发布包引用的 eid 不得无墓碑删除」；客户端安装前做 eid 覆盖率检查。

### 7.5 词库包引用 eid 后，词条释义更新如何处理？

- **结论**：eid 不变；新池版本替换本地当前池；运行时显示最新释义；旧成绩用 review/错词/legacy 快照解释；不保存整套旧池。
- **依据**：D-025/D-030；§2.6。
- **状态**：已定。

### 7.6 历史释义快照应该保存在哪里？

- **结论**：存在事实记录内：reviews.snapshot、cards.wrongSnapshot、cards.legacySnapshot；不建历史词池表；不存旧音频/整套旧词条。
- **依据**：D-030；§2.6/§3.2/§3.3。
- **状态**：已定·体积待 V-05 实测。

### 7.7 Cache Storage 与 IndexedDB 是否存在双重真源？

- **结论**：不存在。学习数据唯一真源=IDB；IDB entries 是池的物化视图；Cache 只存可重建的池工件/音频；备份/同步不进 Cache；SW 不缓存同步响应。
- **依据**：§6。
- **状态**：已定。

### 7.8 备份恢复是否会误删当前学习数据？

- **结论**：不会按设计：恢复=预览+本机归档+合并（不替换）+单事务回滚；不删除本机较新记录；冲突保留并报告；空设备走采用路径。
- **依据**：D-011；§5.2。
- **状态**：已定·待 E5 验证（导出→清空→恢复逐字段相等；合并回滚）。

### 7.9 新词学习、复习、自由练习是否使用一致的评分规则？

- **结论**：三者共用同一首答评分点（Good/Again）与同一 FSRS 参数；practice 也写 card+review，但不计结算总数、不占新词额度；browse 零写入。跳过重练不评分。朗读/拼写不评 FSRS。
- **依据**：D-016/D-017/D-018；代码证据 V1 `pickGraded`。
- **状态**：已定（代码证据）；结算计数口径需在测试中锁死。

### 7.10 浏览器清理数据后，用户能否明确恢复？

- **结论**：两条路：本地导出文件 + 云端同步/备份。有备份可恢复；无备份则明确告知不可恢复；persist/estimate/主屏引导；不承诺永不丢。
- **依据**：D-007；F16。
- **状态**：已定；persist/estimate 设备行为待 E3。

### 7.11 两个浏览器标签页同时学习，如何避免冲突？

- **结论**：Web Locks 单写者；不支持时 BroadcastChannel 心跳+写前探测；第二标签页只读/接管；IDB 单事务只保证原子，不保证跨页读改写，必须应用层守卫。
- **依据**：§3.10。
- **状态**：已定·待 V-03 三档实测。
- **推荐**：先做「第二页只读」最稳妥；接管做二次确认。

### 7.12 系统时间回拨是否会破坏 FSRS 和连续学习记录？

- **结论**：用 `lastKnownTs` 水位；回拨时 `effectiveNow=max(now,lastKnownTs)`；连签同日不重复、不倒退；事件用真实 ts；超 24h 提示；不阻断学习。前跳暂不保护（V-04）。
- **依据**：§3.11；V1 pet 回拨保护思路。
- **状态**：已定·细节待 V-04 模拟验证。
- **推荐**：用 `performance.now()` 计算时长；日期调度用绝对时间；回拨测试纳入夹具。

---

## 8. 备份/恢复与同步的字段级合并细则（摘要）

> 与 V1 `backup.js` 已验证语义对齐；V3 增加 reviews/opId/legacy。

| 数据 | 合并规则 |
|---|---|
| cards FSRS 组 | 有 reviews 的卡：重放；无 reviews（legacy）：`last_review` 较新整卡；同时间确定性次序 |
| seen | 取较大值 |
| fav | 按 `favUpdatedAt` 较新 |
| wrong | 按 `wrongUpdatedAt` 较新；`wrongCount` 取大；`wrongStreak` 取较新方；`wrongSrcs` 按 id 并集（最多 5） |
| pet | settlement events 并集重放；缺事件取 `lastSettledAt` 较新 |
| events | 按 opId 并集；同 opId 冲突→保留一方+报告 |
| reviews | 按 opId 并集；同 opId 冲突→保留一方+报告；不删历史 |
| settings | 不自动合并；保留本机；报告差异 |
| 已装包 | 并集；不自动装 |
| 词单/叠层 | 按 id/键并集；冲突保留 |
| wordDay | 按包×日取大 |
| archived（未来显式字段） | phase1 内容不写；若未来由学习服务写入，合并按时间/报告；可复习性仍按 pack+eid 推导 |
| backups | 不同步/不导出；本机保留 |

---

## 9. 待验证清单与实验方法

| ID | 待验证 | 方法 | 通过标准 | 阶段 |
|---|---|---|---|---|
| V-01 | 重放确定性/legacy 基线/版本不一致 | 单机纯函数 + 双 profile：同卡双复习、乱序、legacy、412 | 任意顺序收敛；双 review 保留；冲突有报告 | S5 前 |
| V-02 | 单池墓碑窗口/跨版本安装细节 | 构造删条目、改释义、旧包安装 | 旧包可解释；缺 eid 有报告；无旧池长期文件 | S2/S3（packRef 语义已由 D-049 定） |
| V-03 | 多标签单写者 | Chrome/Android/iPad Safari 双页并发写 | 不丢写；第二页只读/接管；锁释放正常 | S2 |
| V-04 | 时钟回拨 | 模拟 -1h/-1d/-1m；前跳 | due 不倒退；连签不重复；超 24h 提示 | S3 前 |
| V-05 | 快照体积 | 构造 10k reviews 量体积/查询 | 体积可接受（目标 <5MB/1万条）；查询不卡 | S3 |
| E2 | R2 条件写 | wrangler dev 两并发上传 index | 后到 412；先到完整；快照不覆盖 | S5 前 |
| E3 | persist/estimate | 安卓 Chrome + iPad Safari 主屏/非主屏 | 记录 granted/数值；文案与行为一致 | S2/S4 |
| E4 | 事务中断 | 在 card/review/meta 写入间注入失败 | 不单边；可重试；无脏状态 | S2/S3 |
| E5 | 导出恢复往返 | 导出→清空→恢复；含 legacy/冲突 | 逐字段相等；失败回滚；归档存在 | S4 |
| E7 | 双设备收敛 | 两 profile：离线各学、同卡双复习、乱序、412、legacy | cards/reviews/events 一致；不丢历史；报告正确 | S5 前 |

> 词音预算（V-06）、讯飞真机（V-07）、统计期望值表（V-09）、迁移 legacy 配对（V-10）见《决策记录》§5；不在此重复。

---

## 10. 契约门禁（接入提交前）

1. **ID 形状**：eid/sid/packId/卡键/opId 正则；禁止 slug/下标出现在卡键。
2. **命名空间**：events.module ∈ {words, pet}（phase1）；禁止 exam/reading；预留值仅常量表允许。
3. **卡键归属**：phase1 只允许 `w:`；未来 q/r 只预留。
4. **事务**：首答 card+review 同事务；拼写 card+event 同事务；结算 pet+event 同事务；页面无 IDB 写。
5. **词池 SHA**：本地池 meta 与包 poolRef 校验；下载/重建必须验 SHA。
6. **备份白名单**：导出不含 secrets/媒体/池/包体/deviceId/录音/backups。
7. **池单版本**：本地 `meta.pool` 只能有一个当前版本；不允许 `ver:eid` 多版本 entries。
8. **快照**：新 review 必须带 snapshot + fsrsVersion + opId；legacy 卡例外按契约。
9. **恢复**：合并前归档；失败回滚；不删本机较新记录。
10. **同步**：opId 唯一；重放同一 fsrsVersion；412 先拉后传；不覆盖。

---

## 11. 明确不预造的表/能力

- 不建 `reading`、`speaking`、`essays`、`quiz` 店；未来模块通过 DB 版本升级新增。
- 不建 `ability` 店；未来由 reviews+events 计算。
- 不建 `media` 店；媒体清单由 packs/entries 推导，缓存状态查 Cache。
- 不建多版本池表；只保留 `meta.pool` 当前版本 + 云端不可变旧版本。
- 不建事件总线/队列/消费者注册表库；events 表 + module 常量即可。
- 不建 `ver:eid` entries 键空间；卡键不写版本。
- 不建完整账号/设备表；deviceId 存本地，family 空间在 S5 `sync` 店。

---

**声明**：本文件为 S1 数据契约基线。未写业务代码、未创建数据库、未安装依赖、未修改 ket、未部署、未迁移数据。所有数字来自继承资料或本轮只读核对；待验证项已列明，未伪装为已解决。
