# 小S英语 V3 · 规格 07：数据与 FSRS

> **地位**：数据层/FSRS 施工规格；对应 BLUEPRINT §5 与 DESIGN。所有模块共用。
>
> **原则**：内容与学习分离；稳定 ID；首答单评分点；card+review 同事务；页面不直写；服务端不计算 FSRS。

---

## 1. 身份与键

| 对象 | 规则 |
|---|---|
| `eid` | `e_[a-z2-7]{8}`；随机分配一次，注册表持久化；永不改/不复用 |
| `sid` | `s_[a-z2-7]{4}`；词条内稳定；不参与卡身份 |
| `packId` | 稳定字符串；包版本不改变身份 |
| `partId` | 包内稳定；不参与卡身份 |
| `CardKey` | `w:<packId>:<eid>[:<task>]`；禁止 slug/数组下标 |
| `opId` | `op_<deviceShort>_<timeBase>_<random>`；一次操作一个；全局幂等 |
| `deviceId` | 本机随机身份；不进备份/导出 |
| `familyId` | 家庭空间 ID；与同步令牌分离 |

**同一学习上下文（同 pack + eid + task）一份卡/FSRS**；不同词库同名单词独立；阅读/口语加入背词时在目标词库创建/复用身份，不共享 FSRS。

### 1.1 两个平面

- **内容平面**：池/包/题目/课文/口语任务；由内容服务/安装服务写；可重下、可版本化；不同步学习状态。
- **学习平面**：cards/reviews/events/pet/settings/wordDay/partProgress/drillSession；只由学习/宠物/设置服务写；同步/备份的对象。
- **边界**：内容操作不写学习数据；学习操作不改内容；页面不直写任一平面。

### 1.2 课程内 ID 预留

phase1 不建口语表（真题 / 课文表见 §2.1），但冻结命名空间，避免未来迁移：

| ID | 格式（建议） | 作用域 | 用途 |
|---|---|---|---|
| `sentenceId` | `sn_[a-z2-7]{6}` | 包内 | 句子/例句/课文 |
| `qid` | `q_[a-z2-7]{6}` | 包内 | 题目（真题） |
| `pid` | `p_[a-z2-7]{6}` | 包内 | 课文（阅读） |
| `spid` | `sp_[a-z2-7]{6}` | 包内 | 口语学习项 |
| `task` | `[a-z0-9-]{1,24}` | 包内 | 同包同词独立训练维度 |

- 包内 ID 不得用数组下标；重排不改 ID。
- 进度键：`q:<packId>:<qid>`（真题）、口语按 `spid` 聚合、课文 `packId:passageId`（D-188）；口语已建 `speakingScenes`/`speakingSessions`/`speakingResults` 三店（不再是"phase1 不建店"）。
- 卡键只允许 `w:`；未来模块各自键空间，不混用。

### 1.3 ID 校验汇总

| ID | 正则/规则 | 唯一域 | 备注 |
|---|---|---|---|
| eid | `^e_[a-z2-7]{8}$` | 全局 | 永不复用 |
| sid | `^s_[a-z2-7]{4}$` | eid 内 | 不参与卡键 |
| packId | `^[a-z][a-z0-9-]{2,39}$` | 全局 | 不含下划线 |
| partId | 包内稳定字符串 | pack 内 | 不参与卡键 |
| 卡键 | `^w:[^:]+:e_[a-z2-7]{8}(:[a-z0-9-]{1,24})?$` | 全局 | phase1 只允许 w: |
| opId | `^op_[a-z0-9]{4,8}_[a-z0-9]{4,12}_[a-z2-7]{4,8}$` | 全局 | 生成器保证 |
| deviceId | UUID v4 | 安装 | 不进导出 |

> 门禁必须校验以上形状；形状错误在构建/测试期失败，不靠运行时兜底。

---

## 2. IndexedDB `xiaos3`

### 2.1 店与所有者

| 店 | 主键 | 所有者 | 说明 |
|---|---|---|---|
| `meta` | `k` | platform（按 key 授权） | schema、device、pool、wordDay、drillSession、partProgress、clock、migrations、lastExportAt |
| `entries` | `eid` | 内容服务 | 池词条物化；索 `w`、`aliases` |
| `packs` | `packId` | 安装服务 | 包记录/状态/parts/words |
| `cards` | `key` | words 经 learning | FSRS + 业务字段 |
| `reviews` | `opId` | learning | 首答历史，append-only |
| `events` | `opId` | 模块/events | 行为事实，append-only |
| `quizQuestions` | `packId@version:qid` | 内容服务（真题） | 题目物化；不写 `entries`；旧版本随会话保留（D-183） |
| `quizSessions` | `sessionId` | quiz 服务 | 练习/考试会话；索 `packId`、`status` |
| `quizResults` | `sessionId` | quiz 服务 | 提交后的成绩；不可改 |
| `readingPassages` | `passageId` | 内容服务（课文） | 课文物化；不写 `entries`；索 `packId`；新版本覆盖同 id 并删掉已下架的篇（D-188） |
| `readingProgress` | `packId:passageId` | reading 服务 | 停留句 / 完成时间 / 跟读摘要；索 `packId` |
| `speakingScenes` | `sceneId` | 内容服务（口语） | 场景物化；不写 `entries`；索 `packId` |
| `speakingSessions` | `sessionId` | speaking 服务 | 口语会话；索 `sceneId`、`packId`、`status` |
| `speakingResults` | `sessionId` | speaking 服务 | 评分汇总 + 逐轮摘要；卸载口语包后仍可查看 |
| `pet` | `k='state'` | pet 服务 | 能量/连签/累计 |
| `settings` | `k` | 对应服务 | learning/pet/ui 分区 |
| `secrets` | `k='ise'` | secrets 服务 | 讯飞密钥；不备份/不同步 |
| `backups` | `k` | backup | 本机归档；不进同步/导出 |
| `sync` | `k` | sync 服务 | 同步检查点 `state`、待同步引用 `q:<kind>:<id>`、单写者租约 `lock`、冲突 `report`（D-201，T-104a） |

`sync` 店随 T-104a 建立（D-201）；`personal` 等不预建表。

### 2.2 meta 写权限（D-067 + D-073）

- `platform`：`schema/device/clock/lastExportAt`、其他未授权 key。
- `learning`：`wordDay:*`、`drillSession`、`partProgress:<packId>`。
- `install`：`pool`、`migrations`。
- 跨域必须经 platform 接口；页面/模块不得直写 IDB。

---

## 3. 实体字段

### 3.1 Card

`key, packId, eid, task?, due, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, learning_steps, state, last_review, seen, wrong, wrongCount, wrongStreak, wrongUpdatedAt, wrongSrcs?, wrongSnapshot?, fav?, favUpdatedAt?, favSrc?, archived?, legacy, legacyBase?, legacySnapshot?, createdAt?, updatedAt?`

- FSRS 字段按 ts-fsrs 5.4.2；状态 New/Learning/Review/Relearning。
- 业务字段读写不改 FSRS；内容安装/更新/卸载不写卡。
- 可复习性不持久化，按“包已装 + 包覆盖 eid + entries 有 eid”推导；deprecated 可复习不出新词；缺 eid 不可复习但历史保留。
- 残卡归一：due/last_review/state/数值字段缺失或非法时按空卡重建。

### 3.2 Review

`opId, cardKey, module='words', ts, rating='good'|'again', mode, nextState, fsrsVersion, deviceId, poolVer, snapshot{w,zh,sid?,poolVer}, baseRef='empty'|'sha256:...'`

- new/review 每词每局首次识别首答一条；append-only。
- drill/browse 不写 review。
- `nextState` 用于审计/同步校验；同步保留双记录。
- 同 opId 不同内容：不覆盖；合并按 canonical JSON 字典序保留一条并报告；冲突记录不参与重放/结算。

### 3.3 Event

`opId, ts, module, type, itemId?, mode?, stage?, spellMode?, correct?, score?, src?, dur?, deviceId, payload?`

- phase1 `module ∈ {words, pet, quiz}`；words 类型：
  - `read`（朗读/播放失败）
  - `spelling`（拼写对错；`payload{sessionErrors,revealAnswer}`）
  - `skip`（跳过）
  - `drill`（drill 识别/行为）
  - `session`（会话完成：kind/counts/dur/accuracy/partId?）
  - `setting`（额度/设置变更，可选）
  - `playback_error`
- pet：`settlement`。
- quiz：`start` / `answer` / `flag` / `skip` / `resume` / `submit`（真题会话；`submit` 带错题快照，见 spec 02 §10.3）。
- 不写 answer；review 即首答事实。
- append-only；`dur` 仅真实测量，缺失=未计时；朗读音频不落库。
- phase1 一次操作最多一条 event；未来一对多改 `(opId,type)` 复合键。

### 3.4 Pet / Settings / Meta

- Pet：`energy 0–100, dayStreak, lastPlayDay, lastSettledAt, lastSettlementOpId, totalSettlements, totalStars, name?, legacy?`；仅 pet 服务写，pet+event 同事务。
- Settings：`learning`（wordPerDay, revLimit, modulesL1/byPack, stepOrder, spellMode, autoSpeak, fontSize, currentPackId）、`pet`（petEnabled, petName）、`ui`（dismissedStarter, lastRoute）。只写自己分区；不整包覆盖。
- Meta：`schema`、`device`、`pool{ver,sha256,count,importedAt,deprecatedCount}`、`wordDay:<packId>:<YYYY-MM-DD>`、`drillSession`、`partProgress:<packId>`、`clock.lastKnownTs`、`migrations`、`lastExportAt`。`drillSession`/device 不备份。

### 3.5 partProgress 与 session 事件

**partProgress 形状**：

```json
{
  "k": "partProgress:ket-core",
  "packId": "ket-core",
  "parts": {
    "p1": { "doneAt": 1733572800000, "lastAt": 1733572800000 },
    "p2": { "lastAt": 1733572900000 }
  },
  "updatedAt": 1733572900000
}
```

- 仅 `new` 会话完成时由 learning 服务写；`lastAt` 每次更新，`doneAt` 首次 Part 内全部词 `seen` 时写一次。
- `partId` 变化不静默迁移；旧 partId 进度保留，新 Part 新记录。

**words/session 事件**：

`opId, ts, module='words', type='session', kind, itemId=partId?, deviceId, dur, payload{partId, completed, correct, accuracy, skipped, weakWords[], partCompleted}`

- `dur` 为真实测量；缺失不估算。
- 与 `meta.partProgress` 同事务；opId 幂等。

### 3.6 实体关系

```text
池 Pool ──entries──► Entry ──senses──► Sense
  ▲                     │
  │ poolRef             │ eid
词库包 Pack ──words──► PackWord ──eid──► Entry
  │
  └─ parts（可选） / 未来题目/课文/口语（包内）
        │
        ▼
卡键 CardKey = w:<packId>:<eid>[:task]
  ├─ cards（FSRS + 业务字段）
  ├─ reviews（首答历史，opId）
  └─ events（行为事实，opId；不含 answer）
        ├─ pet（结算事件消费者）
        └─ stats（只读聚合）

设备 Device ──sync metadata──► 家庭空间 familyId ──普通云存储──► R2（D-074）
本机 backup metadata ──► 导出/恢复
```

### 3.7 索引与查询

- `entries`：主键 `eid`；索引 `w`、`aliases`（查询/迁移，不作卡键）。
- `packs`：主键 `packId`；保存当前已装版本、parts、status；历史版本不并存。
- `cards`：主键 `key`；索引 `due`/`state`/`archived`/`updatedAt`（`updatedAt` 供同步游标 `(updatedAt, key)`，D-201）；按 `wrong`/`fav` 查询在内存或轻量索引完成；不建多版本卡。
- `reviews`/`events`：主键 `opId`；按 `cardKey`/`module`/`type`/`ts` 查询；append-only。
- `meta`：主键 `k`；`wordDay:<packId>:<date>`、`partProgress:<packId>`、`drillSession`。
- `settings`：主键 `k`；分区 `learning/pet/ui`；不整包覆盖。

### 3.8 删除/更新规则

| 对象 | 规则 |
|---|---|
| 词条 | 先标 `deprecated`；不物理删除；缺失 eid 与 deprecated 分开 |
| 包 | 卸载只删包记录/指针；不删 entries/cards/reviews/events；重装恢复 |
| 卡 | 一卡一条；内容操作不写卡；业务字段读改写不丢 FSRS |
| review/event | append-only；不删；同 opId 冲突确定性保留+报告 |
| pet | 仅 pet 服务写；pet+event 同事务 |
| partProgress | 按 partId 记录完成；partId 变化不静默迁移 |
| 自建词库包 | 删除时同时删该包及其学习记录（例外，见 05） |

---

## 4. FSRS 基线

### 4.1 版本

- 生产依赖：`ts-fsrs@5.4.2`（FSRS-6.0）。
- V1 vendored 已核验为同一版本；不得因 ts-fsrs 新版本发布擅自升级算法/参数。
- 算法版本与代码库版本分开；升级需新增决策 + 夹具重生成 + 迁移验证。

### 4.2 参数

- Good/Again 两档；无 Hard/Easy。
- fuzz off；学习步长 1m/1d；`request_retention` 等参数按 D-013 冻结。
- 首答：答对 Good，答错 Again；skip 不评分。
- 只有 new/review 首答写 review；drill/browse 不写。

### 4.3 不变量

- 每词每局最多一条 review（首答）。
- 复习/重选/朗读/拼写/drill 不写 review。
- 内容操作不写 cards/reviews/events。
- 失败全回滚；重复 opId 幂等。
- 卡键不变；方向/变体只影响呈现。

---

## 5. 事务与写路径

| 操作 | 写 | 事务 |
|---|---|---|
| new/review 首答 | cards 新状态 + reviews；new 新词加 meta.wordDay | 同事务，失败全回滚 |
| 拼写/跳过 | cards 业务字段 + events | 同事务 |
| 朗读 | events | 单店；失败可见可重试，不阻断 |
| drill 识别 | events | 单店 |
| 会话完成 | events(session) + meta.partProgress（如 Part 完成） | 同事务 |
| 结算 | pet + events(settlement) | 同事务；words 不 import pet |
| 装/更包 | packs + entries + meta.pool + 指针 | 同事务；不写 cards/reviews/events |
| 同步/恢复 | 按契约合并 | 数据层原子事务；不绕过 pet/内容指针规则 |

页面不直写 IDB；所有学习写入带 opId；重复写入幂等。

---

## 6. 词池与内容

- 单当前池：`poolRef = {ver, sha256}`；运行时按选中池 manifest 校验。
- 发布物：池 JSON + manifest；先校验整文件 SHA 再解析。
- 旧包缺 eid 不阻塞新包；旧包标 needsUpdate；不删 entries/卡/历史。
- 删除条目标 deprecated（墓碑）；不物理删除。
- 转换：持久 eid/sid 注册表；无注册表拒绝；重复转换 SHA 一致；无 senses 生成最小回退义项并报告；源池路径显式传入。
- 缓存：Cache Storage 只存可重建池/媒体；IDB entries 是当前池物化视图；不存旧整套池。

---

## 7. 迁移

1. 迁移前检查当前 schema/数据/备份。
2. 迁移前自动导出/快照。
3. 迁移脚本可重复执行（幂等）。
4. 失败回滚或恢复快照。
5. 迁移后验证 counts/抽样/关键不变量。
6. 禁止 AI 在没有备份和测试时直接改数据库结构。
7. 旧 V1 数据：按 itemId 前缀推断 module；无法判定进 pending 报告；不丢弃；legacy 卡允许无 reviews。
8. 旧 `practice` 会话数据迁移为 `drill`；不重评。

---

## 8. 导出/恢复（本地）

- 导出白名单：cards/reviews/events/pet/settings/wordDay/partProgress + **readingProgress/quizResults/speakingResults 与终态会话**（`quizSessions.status='submitted'`、`speakingSessions.status='completed'`；D-201）；不含 secrets/deviceId/媒体/池/包体/录音/backups，也不含草稿与进行中会话、`drillSession`。
- 备份格式 `version 2`（新增分区可选）；`version 1` 备份仍可导入。
- 导入前自动导出当前一份（本机归档）。
- 恢复默认合并：cards 取较新、reviews/events 并集、设置采用导入方、宠物有结算事件则重放否则较新快照；阅读进度取较新位置 + 较早完成时间；成绩与终态会话本地已有则保留本机；另提供完整替换。
- 恢复前快照；失败回滚；schema 过新拒绝。
- 自建词库单独导出/导入（含学习记录）；官方包历史随导出白名单。

---

## 9. 验收

- `AC-D01` eid/sid/packId/cardKey/opId 形状合法；slug 不作主键。
- `AC-D02` new/review 首答恰好一条 review；drill/browse 零 review。
- `AC-D03` card+review 同事务；失败全回滚；opId 幂等。
- `AC-D04` 内容操作 cards/reviews/events=0；卸载不删历史。
- `AC-D05` FSRS 期望值与冻结夹具一致；版本/参数不漂移。
- `AC-D06` 残卡/legacy 卡不崩溃；归一后可继续。
- `AC-D07` meta 写权限按 D-067/D-073；partProgress 由 learning 写。
- `AC-D08` 迁移可重复、失败可回滚、迁移后验证通过。
- `AC-D09` 导出白名单正确；恢复合并/替换/快照/回滚正确。
- `AC-D10` 会话事件 dur 为真实测量；缺失不估算。

---

## 10. 未决/待验证

- “已掌握”阈值。
- 多设备 FSRS 冲突真实样本（L7）。
- Part 进度合并规则（L7）。
- 统计汇总的物化表/索引（L8）。
