# 小S英语 V3 · 架构与数据契约（活跃）

> **地位**：当前架构/数据真源；实现 BLUEPRINT 与 D-070～D-075。详细字段/边界案例可查 `docs/archive/` 与 `docs/spec/`。
>
> **原则**：内容与学习分离；稳定 ID；首答单评分点；card+review 同事务；内容操作不写学习数据；服务端不计算 FSRS。

---

## 1. 分层与目录（保留六层 + core）

```text
shell → ui → modules → services → platform → kernel
```

| 层 | 职责 | 禁止 |
|---|---|---|
| shell | 启动、路由、PWA 壳、全局编排 | 业务规则、直写 IDB |
| ui | 页面/组件/设计系统 | 直写 IDB/FSRS |
| modules | 业务模块；当前仅 `words`（真题/阅读/口语落在 `services`+`ui/pages`，未做成 modules） | import 其他模块；写其他模块数据 |
| services | content / learning / events / audio / backup+sync / pet / settings+secrets | 业务 UI；绕过契约写别人的 store |
| platform | IDB/Cache/网络/设备 | 业务语义 |
| kernel | 纯常量/工具/类型；无业务词 | DOM/IDB/网络 |

- 依赖只向下；模块间禁止 import。
- `src/core` 是共享纯函数模块，**不是第 7 个运行时层**（D-067/D-069）：可 import `kernel` 和纯第三方库（当前 `ts-fsrs@5.4.2`）；`services`/`modules` 可 import `core`；`core` 不得 import platform/上层，不得碰 DOM/IDB/网络；`platform` 不 import `core`。
- 测试直接 import `src/core`；`tests/helpers/` 只作参考 oracle（D-066）。
- 不引入 `stores/database/sync` 顶层目录；同步走 `services/sync` + `platform`（D-075）。
- 模块注册只保留常量表；不建插件/生命周期/动态加载（D-002）。

### 1.1 模块边界（长期）

| 模块 | 负责 | 可写 | 禁止 |
|---|---|---|---|
| `modules/words` | 四关、队列、错词/收藏、结果、词汇表背词视图 | `w:` 卡（经 learning）、`words` events、`settings.learning` | 写 `pet`、import 宠物模块、改 entries/packs、写其他模块进度 |
| `services/quiz` + `ui/pages`（已上线，未做成 modules/exam） | 题目渲染、判分、练习/模拟考、错题 | `q:` 卡、`quiz` events、`settings.exam` | 读写 `w:` 卡、改背词设置、建全局题库 |
| `services/speaking` + `ui/pages`（已上线，未做成 modules/speaking） | 场景对话、录音、讯飞评分、反馈 | 口语会话/进度、`speaking` events | 写 `w:`/`q:` 卡、把录音放备份/云端明文 |
| `services/reading` + `ui/pages`（已上线，未做成 modules/reading） | 课文、逐句、查词、加入背词 | 阅读进度、`passage` events | 写 `w:`/`q:` 卡、只把进度存 events 不物化 |
| `services/pet` | 能量/星级/连签、结算、公开状态 | `pet` 店、`pet` events | 写 cards/reviews/settings、阻断学习 |
| `services/stats` | 只读聚合/统计缓存 | 自己的只读缓存区 | 写任何事实表、估算未记录时长 |

### 1.2 数据所有权矩阵（摘要）

| 数据 | words | exam | speaking | reading | pet | stats | sync/backup |
|---|---|---|---|---|---|---|---|
| `entries`/`packs` | 读 | 读 | 读 | 读 | 读 | 读 | 读（清单） |
| `cards w:` | 写 | — | — | — | — | 读 | 合并 |
| `cards q:/r:/sp:` | — | 各自 | 各自 | 各自 | — | 读 | 合并 |
| `reviews` | 写 w: | 写 q: | 写 sp: | 写 r: | 读 | 读 | 合并 |
| `events` | words | quiz | speaking | passage | settlement | 读 | 合并 |
| `pet` | — | — | — | — | 写 | 读 | 合并 |
| `settings.learning` | 写 | 读 | 读 | 读 | 读 | 读 | 不自动合并 |
| `secrets` | 读（经服务） | 读 | 读 | — | — | — | **不导出** |

- 模块间禁止 import；跨模块通过服务/事件/路由。
- 内容安装/更新/卸载只写 packs/entries/meta.pool，不写 cards/reviews/events。
- 结算编排：words 产出 `SessionResult` → 页面/薄编排层调用 pet 服务；words 不 import pet。
- 整表与旧版模块职责细节见 `docs/archive/边界-模块与扩展.md`（历史参考）；以本表和 D-051/D-070～D-075 为准。

### 1.3 关键 ADR（现行摘要）

| ADR | 决策 | 状态 |
|---|---|---|
| ADR-01 | 六层单向依赖，模块间禁止 import | 有效 |
| ADR-02 | 不做插件/生命周期/动态加载 | 有效 |
| ADR-03 | 学习写入只经 learning 服务；card+review 同事务 | 有效（部分验证） |
| ADR-04 | 内容/学习平面分离；包纯引用 eid | 有效 |
| ADR-05 | 同步 = 客户端并集 + 重放；服务端普通存储、不合并 | 有效（D-074 修订加密表述；真实同步未跑） |
| ADR-06 | IDB 是学习数据唯一真源；Cache 只存可重建内容/音频 | 有效 |
| ADR-07 | 测试先行：纯函数/夹具/参考模拟先行 | 有效 |
| ADR-09 | 同 opId 内容冲突时确定性保留一条并报告 | 有效 |
| ADR-10 | 生产测试直接 import `src/core`；`src/**/*.test.ts` 允许 | 有效（D-066） |
| ADR-11 | 单池安装以新包 eid 覆盖为门槛；旧包缺 eid 不阻塞 | 有效 |
| ADR-12 | 内容服务只写 packs/entries/meta.pool；可复习性推导 | 有效 |
| ADR-13 | words 不 import pet；上层编排调用 pet 服务 | 有效 |

> 历史 ADR 全文与 S2 发现见 `docs/archive/架构设计.md`；不作为当前真源。

---

## 2. 身份与键

| 对象 | 规则 |
|---|---|
| `eid` | `e_[a-z2-7]{8}`；随机分配一次，注册表持久化；永不改/不复用（D-025/D-054/D-061） |
| `sid` | `s_[a-z2-7]{4}`；词条内稳定；不参与卡身份（D-026） |
| `packId` | 稳定字符串；包版本不改变身份 |
| `partId` | 包内稳定；不参与卡身份（D-073） |
| `CardKey` | `w:<packId>:<eid>[:<task>]`；禁止 slug/数组下标（D-012） |
| `opId` | `op_<deviceShort>_<timeBase>_<random>`；一次操作一个；全局幂等（D-037） |
| `deviceId` | 本机随机身份；不进备份/导出（D-010） |
| `familyId` | 家庭空间 ID；与同步令牌分离 |

- **同一学习上下文（同 pack + eid + task）一份卡/FSRS**；不同词库同名单词独立；阅读/口语“加入背词”在目标词库创建/复用身份，不共享 FSRS（D-075）。
- eid 继续随机 + `content/registry/identity-registry.json`，不改为 slug（D-061）；注册表不可再生，必须双备份。

---

## 3. IndexedDB `xiaos3`

### 3.1 店与所有者

| 店 | 主键 | 所有者 | 说明 |
|---|---|---|---|
| `meta` | `k` | **platform（按 key 授权）** | schema、device、pool、wordDay、drillSession、partProgress、clock、migrations、lastExportAt |
| `entries` | `eid` | 内容服务 | 池词条物化；索 `w`、`aliases` |
| `packs` | `packId` | 安装服务 | 包记录/状态/parts/words |
| `cards` | `key` | words 经 learning | FSRS + 业务字段 |
| `reviews` | `opId` | learning | 首答历史，append-only |
| `events` | `opId` | 模块/events | 行为事实，append-only |
| `quizQuestions` | `packId@version:qid` | 内容服务（真题） | 题目物化；不写 `entries`（D-183） |
| `quizSessions` | `sessionId` | quiz 服务 | 练习/考试会话；索 `packId`、`status` |
| `quizResults` | `sessionId` | quiz 服务 | 提交后成绩；不可改 |
| `readingPassages` | `passageId` | 内容服务（课文） | 课文物化；不写 `entries`；索 `packId`（D-188） |
| `readingProgress` | `packId:passageId` | reading 服务 | 停留句/完成时间/跟读摘要；索 `packId` |
| `speakingScenes` | `sceneId` | 内容服务（口语） | 场景物化；不写 `entries`；索 `packId` |
| `speakingSessions` | `sessionId` | speaking 服务 | 口语会话；索 `sceneId`、`packId`、`status` |
| `speakingResults` | `sessionId` | speaking 服务 | 评分汇总+逐轮摘要；卸载仍可查 |
| `pet` | `k='state'` | pet 服务 | 能量/连签/累计 |
| `settings` | `k` | 对应服务 | learning/pet/ui 分区 |
| `secrets` | `k='ise'` | secrets 服务 | 讯飞密钥；不备份/不同步 |
| `backups` | `k` | backup | 本机归档；不进同步/导出 |
| `sync` | `k` | sync 服务 | 同步检查点 `state`、待同步 `q:<kind>:<id>`、`lock` 租约、`report` 冲突（D-201） |

> 当前 `DB_VERSION = 5`，共 **19 个 object store**（`src/platform/idb.ts`）。`sync` 店随云同步（T-104a/D-201）已建，非"再建"；`personal` 等确不预建表。

**`meta` 写权限（D-067 + D-073）**：`platform` 写 `schema/device/clock/lastExportAt` 及其他未授权 key；`learning` 只写 `wordDay:*`/`drillSession`/`partProgress:<packId>`；`install` 只写 `pool`/`migrations`。跨域必须经 platform 接口，页面/模块不得直写 IDB。

### 3.2 Card

`key, packId, eid, task?, due, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, learning_steps, state, last_review, seen, wrong, wrongCount, wrongStreak, wrongUpdatedAt, wrongSrcs?, wrongSnapshot?, fav?, favUpdatedAt?, favSrc?, archived?, legacy, legacyBase?, legacySnapshot?, createdAt?, updatedAt?`

- FSRS 字段按 ts-fsrs 5.4.2；状态 New/Learning/Review/Relearning。
- 业务字段读写不改 FSRS；内容安装/更新/卸载不写卡。
- 可复习性不持久化，按“包已装 + 包覆盖 eid + entries 有 eid”推导；deprecated 可复习不出新词；缺 eid 不可复习但历史保留（D-050）。
- 残卡归一：due/last_review/state/数值字段缺失或非法时按空卡重建。

### 3.3 Review

`opId, cardKey, module='words'|'quiz'|'speaking'|'reading', ts, rating='good'|'again', mode, nextState, fsrsVersion, deviceId, poolVer, snapshot{...}, baseRef='empty'|'sha256:...'`

- **仅 new/review** 每词每局首次识别首答一条；append-only（D-072）。
- drill/browse 不写 review。
- `nextState` 用于审计/同步校验；同步保留双记录（D-009）。
- 同 opId 不同内容：不覆盖；合并按 canonical JSON 字典序保留一条并报告；冲突记录不参与重放/结算（D-065）。

### 3.4 Event

`opId, ts, module, type, itemId?, mode?, stage?, spellMode?, correct?, score?, src?, dur?, deviceId, payload?`

- `module` 现含 `words`/`pet`/`quiz`/`speaking`/`passage` 等；words 类型：`read`/`spelling`/`skip`/`drill`/`session`/`setting`/`playback_error`；pet：`settlement`；真题/阅读/口语各有自己的事件类型。
- 不写 answer；review 即首答事实。
- append-only；`dur` 仅真实测量，缺失=未计时；朗读音频不落库。
- 一次操作最多一条 event；未来一对多改 `(opId,type)` 复合键（D-065）。
- `session` 事件记录 kind/counts/dur/accuracy/partId?，用于结果页/统计；失败不阻断学习。

### 3.5 Pet / Settings / Meta

- Pet：`energy 0–100, dayStreak, lastPlayDay, lastSettledAt, lastSettlementOpId, totalSettlements, totalStars, name?, legacy?`；仅 pet 服务写，pet+event 同事务（D-051）。
- Settings：`learning`（wordPerDay, revLimit, modulesL1/byPack, stepOrder, spellMode, autoSpeak, fontSize, currentPackId）、`pet`（petEnabled, petName）、`ui`（dismissedStarter, lastRoute）。只写自己分区；不整包覆盖。
- Meta：`schema`、`device`、`pool{ver,sha256,count,importedAt,deprecatedCount}`、`wordDay:<packId>:<YYYY-MM-DD>`、`drillSession`、`partProgress:<packId>`、`clock.lastKnownTs`、`migrations`、`lastExportAt`。`drillSession`/device 不备份。

---

## 4. 事务与写路径

| 操作 | 写 | 事务 |
|---|---|---|
| new/review 首答 | `cards` 新状态 + `reviews`；新词加 `meta.wordDay` | 同事务，失败全回滚 |
| 拼写/跳过 | `cards` 业务字段 + `events` | 同事务 |
| 朗读 | `events` | 单店；失败可见可重试，不阻断 |
| drill | `cards` 业务字段 + `events` | 同事务 |
| 会话完成 | `events(session)` + `meta.partProgress`（如 Part 完成） | 同事务 |
| 结算 | `pet` + `events(settlement)` | 同事务；words 不 import pet（D-051） |
| 装/更包 | `packs` + `entries` + `meta.pool` + 指针（经设置服务） | 同事务；不写 cards/reviews/events |
| 同步/恢复 | 按契约合并 | 数据层原子事务；不绕过 pet/内容指针规则 |

页面不直写 IDB；所有学习写入带 opId；重复写入幂等。

---

## 5. 词池与内容

- 单当前池：`poolRef = {ver, sha256}` 表示最低兼容版本 + 构建参考；运行时按选中池自身 manifest 校验（D-049）。
- 发布物：池 JSON + manifest（ver/count/sha256/rawBytes/gzipBytes）；落盘必须是紧凑 JSON，先校验整文件 SHA 再解析。
- 旧包缺 eid 不阻塞新包；旧包标 `needsUpdate`；不删 entries/卡/历史。
- 删除条目标 `deprecated`（墓碑）；不物理删除。
- 转换：持久 eid/sid 注册表；无注册表拒绝；重复转换 SHA 一致；无 senses 生成最小回退义项并报告；源池路径显式传入（D-054/D-058/D-061）。
- 缓存：Cache Storage 只存可重建池/媒体；IDB `entries` 是当前池物化视图；不存旧整套池。

### 5.1 内容包与 Part（D-073）

- 包清单：`packId/version/schemaVersion/name/modules/poolRef/parts?/words`。
- `parts` 可选；无 parts 视为单隐式 Part；`partId` 包内稳定，不参与 cardKey。
- Part 进度：`meta.partProgress:<packId>` 由 learning 写；完成判定按 Part 内所有词首答 `seen`；跳过不算。
- 更新：下载完成提示切换；切换前保留旧池快照用于回滚；不长期双版本并行；失败保留旧版。
- 内容身份：eid 稳定继承；eid 变化/新增按新内容处理并提示；旧历史保留；官方包卸载不删历史，重装恢复。

---

## 6. 同步与备份

### 6.1 同步（L7/S5；交替设备，D-060）

- **普通云端存储，不做端到端加密**（D-074）；HTTPS；Worker 设备令牌/家庭空间访问控制；最小权限；R2 访问受控。
- 设备绑定：24h 一次性同步码/二维码；独立设备令牌；撤销立即停同步、保留本地数据。
- 上传/拉取增量；本地优先；失败入待同步队列；同步失败不阻断学习。
- 合并：reviews/events 按 opId 并集；cards 按 D-009 从基线按 `(ts,opId)` 重放；无法重放（基线不同/版本不同/历史缺失）保留双方+冲突报告，不静默 LWW。
- 唯一 LWW 例外：无 reviews 的 legacy 卡取 `last_review` 较新整卡（V1 语义，D-065）。
- settings 不自动合并，保留本机+报告；installed packs 并集不自动安装。
- 云同步已实现并部署（服务端 T-104a/b：Worker `ket2-cloud` + R2；客户端 `services/sync`）；双设备实测（T-104c）与真机验收（T-106）尚未完成。切换 C（按卡 LWW）必须新增决策。

### 6.2 备份/恢复

- 导出白名单：cards/reviews/events/pet/settings/wordDay/partProgress/元信息；不含 secrets/deviceId/媒体/池/包体/录音/backups。
- 恢复：**导入前自动导出当前一份**；本机归档后合并；cards 取较新、reviews/events 并集；设置采用导入方；宠物有结算事件则重放、否则较新快照；失败回滚；另提供完整替换。
- 自动同步备份保留最新+上一份；恢复前快照；删除云端数据二次确认。
- 空设备不先上传空数据；schema 过新拒绝；legacy 卡允许无 reviews。

---

## 7. 媒体、离线与隐私

- 词音默认预取；例句音按需；不做引用计数；媒体清单可重建。
- PWA：离线壳 + 已装包 + 词音；更新择时机，任务中不打断；新壳缺件保留旧壳。
- 朗读音频仅内存送讯飞/Workers AI，不落我们的云/备份；界面明说；无密钥/48195/离线降级对比听，明示未评分。
- `secrets` 只存本机；不导出/不同步/不写日志。
- 云同步为普通存储，不宣称 E2E；数据在服务端可读，访问受控（D-074）。

---

## 8. 关键不变量

1. 卡键只 `w:`；eid/sid/packId/partId/opId 形状合法；不用 slug/下标。
2. new/review 首答一条 review；drill/重选/朗读/拼写不写 review（D-072）。
3. 内容操作不写 cards/reviews/events；卸载官方包不删历史。
4. 页面不直写；模块间不 import；仅 pet 服务写 pet；内容指针经设置服务；`meta` 按 D-067/D-073 的 key 权限写。
5. 池文件字节 SHA/raw/gzip 与 manifest 一致；单当前池；不删 entries。
6. 备份不含 secrets/deviceId/媒体/池/录音；恢复不静默丢数据。
7. 未验证项不得写成已验证；skip/unrun 不计 pass。
8. Part 完成按首答 `seen`；跳过不算；partProgress 由 learning 写。
9. 同步普通云存储、不宣称 E2E；D-009 合并规则不变。

详细字段/边界/迁移案例见 `docs/spec/07-数据与FSRS.md`、`docs/spec/08-同步与备份.md`、`docs/archive/契约-ID与存储.md`、`docs/archive/数据模型.md`、`docs/archive/同步算法设计.md`、`docs/archive/词池生命周期设计.md`。
