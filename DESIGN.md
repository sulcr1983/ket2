# 小S英语 V3 · 架构与数据契约（活跃）

> **地位**：当前架构/数据真源；详细字段与边界案例可查 `docs/archive/` 下的契约/数据模型/同步/词池文档。**本文件是当前真源；归档只补细节，冲突时以本文件 + DECISIONS 为准。**
> **决策**：D-009/D-013/D-014/D-015/D-025/D-028/D-049/D-050/D-051/D-065/D-067。
> **原则**：内容与学习分离；稳定 ID；card+review 同事务；内容操作不写学习数据；服务端不计算 FSRS。

---

## 1. 分层与目录（保留六层，D-065）

```
shell → ui → modules → services → platform → kernel
```

| 层 | 职责 | 禁止 |
|---|---|---|
| shell | 启动、路由、PWA 壳、全局编排 | 业务规则、直写 IDB |
| ui | 页面/组件/设计系统 | 直写 IDB/FSRS |
| modules | 业务模块；phase1 仅 `words` | import 其他模块；写其他模块数据 |
| services | content / learning / events / audio / backup+sync / pet / settings+secrets | 业务 UI；绕过契约写别人的 store |
| platform | IDB/Cache/加密/网络/设备 | 业务语义 |
| kernel | 纯常量/工具/类型；无业务词 | DOM/IDB/网络 |

依赖只向下；模块间禁止 import。`src/core` 是共享纯函数模块，**不是第 7 个运行时层**（D-067/D-069）：可 import `kernel` 和纯第三方库（当前 `ts-fsrs@5.4.2`）；`services`/`modules` 可 import `core`；`core` 不得 import `platform`/上层，不得碰 DOM/IDB/网络；`platform` 不 import `core`。测试直接 import `src/core`；`tests/helpers/` 只作参考 oracle（D-066）。审计建议的 6→3 层、10→7 店本阶段不采纳（D-065）。

模块注册只保留常量表；phase1 不建插件/生命周期/动态加载（D-002）。

---

## 2. 身份与键

| 对象 | 规则 |
|---|---|
| `eid` | `e_[a-z2-7]{8}`；随机分配一次，注册表持久化；永不改/不复用（D-025/D-054） |
| `sid` | `s_[a-z2-7]{4}`；词条内稳定；不参与卡身份（D-026） |
| `packId` | 稳定字符串；包版本不改变身份 |
| `CardKey` | `w:<packId>:<eid>[:<task>]`；禁止 slug/数组下标（D-012） |
| `opId` | `op_<deviceShort>_<timeBase>_<random>`；一次操作一个；全局幂等（D-037） |
| `deviceId` | 本机随机身份；不进备份/导出（D-010） |
| `familyId` | 家庭空间 ID；与加密密钥分离 |

**eid 策略**：继续随机 eid + `content/registry/identity-registry.json`，不改为 slug（D-061）。注册表不可再生，必须双备份；源池不硬编码路径。

---

## 3. IndexedDB `xiaos3`

### 3.1 店与所有者

| 店 | 主键 | 所有者 | 说明 |
|---|---|---|---|
| `meta` | `k` | **platform（按 key 授权）** | schema、device、pool、wordDay、drillSession、clock、migrations |
| `entries` | `eid` | 内容服务 | 池词条物化；索 `w`、`aliases` |
| `packs` | `packId` | 安装服务 | 包记录/状态/words |
| `cards` | `key` | words 经 learning | FSRS + 业务字段 |
| `reviews` | `opId` | learning | 首答历史，append-only |
| `events` | `opId` | 模块/events | 行为事实，append-only |
| `pet` | `k='state'` | pet 服务 | 能量/连签/累计 |
| `settings` | `k` | 对应服务 | `learning`/`pet`/`ui` 分区 |
| `secrets` | `k='ise'` | secrets 服务 | 讯飞密钥；不备份/不同步 |
| `backups` | `k` | backup | 本机归档；不进同步/导出 |

`sync` 店 S5 再建，不预造。未来 `personal`/`reading` 等不建表。

**`meta` 唯一写权限（D-067）**：店归 platform；`platform` 写 `schema/device/clock/lastExportAt`；`learning` 只写 `wordDay:*`/`drillSession`；`install` 只写 `pool`/`migrations`；其他 key 仅 platform 写。跨域必须经 platform 接口，页面/模块不得直写 IDB。

### 3.2 Card

`key, packId, eid, task?, due, stability, difficulty, elapsed_days, scheduled_days, reps, lapses, learning_steps, state, last_review, seen, wrong, wrongCount, wrongStreak, wrongUpdatedAt, wrongSrcs?, wrongSnapshot?, fav?, favUpdatedAt?, favSrc?, archived?, legacy, legacyBase?, legacySnapshot?, createdAt?, updatedAt?`

- FSRS 字段按 ts-fsrs 5.4.2；状态 New/Learning/Review/Relearning。
- 业务字段读写不改 FSRS；内容安装/更新/卸载不写卡。
- 可复习性不持久化，按“包已装 + 包覆盖 eid + entries 有 eid”推导；deprecated 可复习不出新词；缺 eid 不可复习但历史保留（D-050）。
- 残卡归一：due/last_review/state/数值字段缺失或非法时按空卡重建（见归档契约 §3.2）。

### 3.3 Review

`opId, cardKey, module='words', ts, rating='good'|'again', mode, nextState, fsrsVersion, deviceId, poolVer, snapshot{w,zh,sid?,poolVer}, baseRef='empty'|'sha256:...'`

- 一次首答一条；append-only；不重复保存 answer event。
- `nextState` 用于审计/同步校验；同步保留双记录（D-009）。
- 同 opId 不同内容：不覆盖；合并按 canonical JSON 字典序保留一条并报告；冲突记录不参与重放/结算（D-065）。

### 3.4 Event

`opId, ts, module, type, itemId?, mode?, stage?, spellMode?, correct?, score?, src?, dur?, deviceId, payload?`

- phase1 `module ∈ {words,pet}`；words：read/spelling/playback_error；pet：settlement；不写 answer。
- append-only；`dur` 仅真实测量，缺失=未计时；朗读音频不落库。
- phase1 一次操作最多一条 event；未来一对多改 `(opId,type)` 复合键（D-065）。

### 3.5 Pet / Settings / Meta

- Pet：`energy 0–100, dayStreak, lastPlayDay, lastSettledAt, lastSettlementOpId, totalSettlements, totalStars, name?, legacy?`；仅 pet 服务写，pet+event 同事务（D-051）。
- Settings：`learning`（wordPerDay, revLimit, modulesL1/byPack, stepOrder, spellMode, autoSpeak, fontSize, currentPackId）、`pet`（petEnabled, petName）、`ui`（dismissedStarter,lastRoute）。只写自己分区；不整包覆盖。
- Meta：`schema`、`device`、`pool{ver,sha256,count,importedAt,deprecatedCount}`、`wordDay:<packId>:<YYYY-MM-DD>`、`drillSession`、`clock.lastKnownTs`、`migrations`、`lastExportAt`。`drillSession`/device 不备份。

---

## 4. 事务与写路径

| 操作 | 写 | 事务 |
|---|---|---|
| 首答 | `cards` 新状态 + `reviews`；新词再加 `meta.wordDay` | 同事务，失败全回滚 |
| 拼写 | `cards` 业务字段（wrong/fav）+ `events` | 同事务 |
| 朗读 | `events` | 单店；失败可见可重试，不阻断 |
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

---

## 6. 同步与备份

### 6.1 同步（S5；交替设备，D-060）

- 家庭空间：familyId + 恢复密钥；AES-GCM 客户端加密；云端只存密文/revision。
- 上传 R2 条件写 `If-Match`；412 先拉取合并再重传。
- 合并：reviews/events 按 opId 并集；cards 按 D-009 从基线按 `(ts,opId)` 重放；无法重放（基线不同/版本不同/历史缺失）保留双方+冲突报告，不静默 LWW。
- 唯一 LWW 例外：无 reviews 的 legacy 卡取 `last_review` 较新整卡（V1 语义，D-065）。
- settings 不自动合并，保留本机+报告；installed packs 并集不自动安装。
- MVP 不实现云同步；交替设备先用导出/导入。切换 C（按卡 LWW）必须新增决策。

### 6.2 备份/恢复

- 导出白名单：cards/reviews/events/pet/settings/wordDay/元信息；不含 secrets/deviceId/媒体/池/包体/录音/backups。
- 恢复：**导入前自动导出当前一份**（产品规则见 PRODUCT §2.6），本机归档后合并；cards 取较新、reviews/events 并集；设置采用导入方；宠物有结算事件则重放、否则较新快照；失败回滚。
- 空设备不先上传空数据；schema 过新拒绝；legacy 卡允许无 reviews。

---

## 7. 媒体、离线与隐私

- 词音默认预取；例句音按需；不做引用计数；媒体清单可重建。
- PWA：离线壳 + 已装包 + 词音；更新择时机，任务中不打断；新壳缺件保留旧壳。
- 朗读音频仅内存送讯飞/Workers AI，不落我们的云/备份；界面明说；无密钥/48195/离线降级对比听，明示未评分。
- `secrets` 只存本机；不导出/不同步/不写日志。

---

## 8. 关键不变量

1. 卡键只 `w:`；eid/sid/opId 形状合法；不用 slug/下标。
2. 首答一条 review；重选/朗读/拼写不写 review。
3. 内容操作不写 cards/reviews/events；卸载不删历史。
4. 页面不直写；模块间不 import；仅 pet 服务写 pet；内容指针经设置服务；`meta` 按 D-067 的 key 权限写。
5. 池文件字节 SHA/raw/gzip 与 manifest 一致；单当前池；不删 entries。
6. 备份不含 secrets/deviceId/媒体/池/录音；恢复不静默丢数据。
7. 未验证项不得写成已验证；skip/unrun 不计 pass。

详细字段/边界/迁移案例见 `docs/archive/契约-ID与存储.md`、`docs/archive/数据模型.md`、`docs/archive/同步算法设计.md`、`docs/archive/词池生命周期设计.md`。
