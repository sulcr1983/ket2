# 小S英语 V3 · 规格 06：内容包与 Part

> **地位**：内容包施工规格；对应 BLUEPRINT §6 与 D-073。内容包是四大模块统一加载内容的机制。
>
> **原则**：内容与学习分离；内容操作不写 cards/reviews/events；单当前池 + 快照回滚；内容包版本与数据库 schema 分开。

---

## 1. 内容包类型与组成

类型：

- 完整课程内容包
- 独立专项资源包

可包含：

- 单词
- 题目
- 课文
- 对话
- 音频
- 图片/插画
- Part 结构
- 学习说明

模块通过 `modules` 声明支持的模块：`words`/`quiz`/`speaking`/`passage`。

---

## 2. 元数据与清单

### 2.1 包清单

必填：

- `packageId`（稳定）
- `version`（内容版本）
- `schemaVersion`（包结构版本）
- 内容清单
- 资源清单
- 更新说明

### 2.2 包格式（建议与现状兼容）

```json
{
  "packId": "ket-core",
  "version": "2026.12.6.1",
  "schemaVersion": 1,
  "name": "A2 Key Core",
  "modules": ["words"],
  "poolRef": {"ver": "2026.12.5.1", "sha256": "..."},
  "parts": [
    {"partId": "p1", "name": "Part 1", "theme": "日常", "order": 1},
    {"partId": "p2", "name": "Part 2", "theme": "学校", "order": 2}
  ],
  "words": [
    {"eid": "e_abcd2345", "order": 1, "task": null, "partId": "p1"},
    {"eid": "e_efgh6789", "order": 2, "task": null, "partId": "p1"}
  ]
}
```

- `parts` 可选；无 parts 视为单隐式 Part。
- `partId` 形状 `^[a-z][a-z0-9-]{0,39}$`；包内唯一、顺序 `1..n`；版本更新不改变未变内容的 partId。
- **有 parts 时每个词必须带有效 `partId`；无 parts 时词不得带 `partId`**；引用未知 partId 拒绝安装。
- **可选 `parts[].eids`（D-095）**：Part 自带成员列表时以 `eids` 为准，允许同一个词出现在多个 Part；此时 `words` 仍保持 eid 唯一，`words[].partId` 可省略。`eids` 中的 eid 必须都在 `words` 内，且同一 Part 内不得重复。
- `partId` 不参与 cardKey；卡身份仍是 `w:<packId>:<eid>[:<task>]`，一词多 Part 共用一张卡，不重复评分。
- `schemaVersion` 可选正整数，缺省 1；`pack` 与 `manifest` 若都声明必须一致；与 `version` 分开；包结构升级不直接改数据库 schema。

### 2.3 池清单

- 池 JSON + manifest：`ver/count/sha256/rawBytes/gzipBytes`。
- 客户端先校验整文件 SHA 再解析。
- 池不可变版本；本地只维护一份当前池 + 旧池快照（回滚用）。
- 单池选择以新包自身 eid 覆盖为门槛；旧包缺 eid 不阻塞（D-049）。
- **完整内容层（D-242）**：词条可含 `zh/zhMore/defEn/forms/ph/phUk/phUs/examTags/frq/bnc/examples[]/senses`；媒体不内嵌，统一走 media-index。前端口径：词卡只取中文主释义 + 多义项 + 可信例句 + 必要考纲；词汇表列表简洁、详情展示全部可用字段。
- **中文优先与多义项（D-242）**：现有人工教学层 > ECDICT 中文词典 > 其他补充；完整保留有学习价值的多义项，按词性和常用程度排列，不机械限制义项数量；只清理明确重复/乱码/无效标记，禁止过度归并或误删不同词义。
- **例句多源（D-242）**：现有 V1/教学层例句优先保留；Tatoeba 完整 links 与英中句子文件下载并实际导入；Kaikki/OEWN 经字段抽样后再决定；word-atlas 仅作辅助参考，AI 内容必须标注；例句必须匹配具体词义，目标词/合理词形命中，无可靠中文翻译或无法确认词义的不进入正式数据。
- **体积门禁（D-242）**：第一阶段全字段候选池 gzip 硬上限为 `12MB`；发布前记录实测值；媒体不入池，继续 JSON 池 + IndexedDB + media-index，不引入 SQLite。

### 2.4 媒体索引（资源清单实现）

- `public/content/media-index.json`：由 `content/scripts/build-media-index.mjs` 从池与本地媒体生成，按 slug 记录词图/词音/例句音路径；只作资源清单，不写包正文。
- **音频托管 R2（D-257）**：词音/例句音等音频由 Cloudflare R2 提供（公共桶 + 自定义域 `ket2-audio.supersu.ccwu.cc`），构建时通过 `VITE_AUDIO_BASE` 注入；`build-media-index.mjs --audio-base` 输出绝对音频 URL。音频不再进入 Pages `dist`。
- 索引缺失或加载失败时，词音回退到 `${AUDIO_BASE}/w/<slug>.mp3` 约定；词图不猜扩展名，缺失即无图。
- 索引随池/媒体重建，与池版本关联；媒体文件仍本地/部署资源，不进 Git。
- **按包后台预热（D-242 / D-240）**：保留 `prefetchPackMedia` 能力，评估合理触发时机与缓存上限；词库包安装/更新后可在后台预下载该包图片/词音/例句音，不整池推送；本阶段只做策略，不改应用代码；媒体缺失不阻塞安装。

---

## 3. 内容包优先导航

### 3.1 流程

```text
模块首页 → 内容包列表 → 内容包详情 → Part 列表（可选）→ 学习任务
```

### 3.2 内容包列表

卡片展示：

- 名称
- 简介
- 学习阶段/适合年级
- 下载状态
- 更新状态

- **支持**：
- 搜索
- 分类筛选
- 排序：默认作者顺序；可切名称/最近更新
- 每次重新进入恢复默认筛选，不保留上次
- **同类去重（D-326）**：同一考纲只保留一套词库（权威优先：真题核心/高频 > 正序版 > 新东方）；重复包在 `content/source/pack-taxonomy.json` 标 `hidden: true`，构建目录时跳过（`hiddenDetail` 记录），内容包文件不删；已安装用户仍能在商店看到本地已装包。

### 3.3 内容包详情

- 封面/简介/阶段/版本/更新说明
- 下载/更新/卸载
- Part 列表（有则显示）或学习说明 + 开始按钮
- 进度：Part 完成比例/整体进度

### 3.4 Part 列表

- 卡片：名称、主题、完成状态、进度比例 + 「已学 X/Y · 还差 N 个」（D-202）；不显示预计时间
- 默认第一 Part
- 完成当前 Part → 奖励页 → 继续下一 Part
- 不锁后续 Part；可查看/重学已完成 Part
- 无 Part 包：说明 + 开始按钮；完成后奖励 → 返回内容包列表

---

## 4. Part 进度

### 4.1 记录

- `meta.partProgress:<packId>`：`{ parts: { [partId]: { doneAt?, lastAt? } } }`
- 由 learning 服务写；platform 负责 meta 店与接口；页面不直写。
- Part 完成判定：该 Part 所有词均有首答（card.seen=true）；跳过不算首答。
- 进度比例 = 已完成首答词数 / Part 词数；界面显示百分比，不显示原始总数。
- Part 内容更新：partId 稳定则进度继承；partId 变化按新 Part 处理；旧 Part 进度保留在历史/快照中，不静默迁移。

### 4.2 与会话

- 开始 Part → new 会话，队列为该 Part 未学词（受日额度）。
- Part 完成 → 会话结束写 `partProgress` + `events(words/session)`。
- 已完成 Part 重学 → drill 会话，不评 FSRS。
- Part 完成奖励与普通 session 奖励共用奖励页；可显示“下一 Part”。

---

## 5. 下载

- Wi-Fi 自动下载；移动数据下载前询问一次。
- 支持多个内容包排队；一次下载一个。
- 网络中断恢复后，重新下载整个内容包（不做断点续传）。
- 展示下载进度；失败展示原因和重试；空间不足提示。
- 下载完成前不可用；半装不得切换指针。
- 安装事务：packs + entries + meta.pool + 指针同事务；失败全回滚。

---

## 6. 更新与回滚

### 6.1 更新流程

1. 检测新版本；内容包卡片显示“有新版本”。
2. 自动后台下载新版本；学习中可下载，当前任务继续旧版本。
3. 下载完成提示安装：立即切换 / 稍后切换。
4. 稍后：下次打开应用再次提醒；当前继续旧版。
5. 立即：校验 SHA/清单/覆盖；写旧池快照；切换指针；清理策略执行。
6. 失败：保留旧版本/旧指针；不破坏当前学习。

**自动升级范围（D-276 补全）**：第 2 步的静默后台升级由 `services/content/auto-update.ts` 统一实现，覆盖**四类已安装包**——词库包 + 真题 + 读课文 + 口语（此前 D-164 只做了词库包，模块包永远停在旧版，导致真题拿不到题目音频等新字段）。口径：

- 只升级**已安装**且有新版的包；用户没装过的包绝不自动安装（省流量、尊重选择）。
- 触发点：应用启动（`App.vue` boot 后 fire-and-forget）+ 打开背单词页（`scopes: ['word']`）；模块商店的手动「更新」入口保留。
- 词池版本相同则 `reusePool`，词包增量只有一个 `pack.json`；模块包走各自的 `install*PackFromUrl`（manifest → sha256 → 契约 → 入库）。
- 单包失败静默跳过，不影响其它包与当前操作；同一时刻只跑一轮（in-flight 锁）。
- 正在做题/背词（学习路由）时不重载 app 状态，避免打断进行中的会话；下次进入页面自然读到新版。

### 6.2 回滚

- 切换前保留旧池快照（至少一份）；切换成功后按策略清理（保留最近一份）。
- 不长期双版本并行；不做双版本同时学习。
- 回滚目标明确；失败不删除本地学习数据。

### 6.3 内容身份变化

- eid 稳定：历史/FSRS 自动继承。
- eid 变化/新增词条：按新内容处理并提示；旧历史保留；不凭相似度迁移。
- 删除官方内容包：只删包记录/内容，不删 cards/reviews/events/FSRS；重装同包恢复。
- 删除自建词库包：同时删该包及其学习记录（例外，见 05）。
- 重新下载相同内容包：识别原包并恢复历史/FSRS。

---

### 6.4 词池生命周期与失败回滚

**状态机**：

```text
absent
  │ download
  ▼
downloading ──fail──► absent/old（旧池保持）
  │ complete
  ▼
verifying ──sha mismatch──► rejected（旧池保持）
  │ ok
  ▼
parsing ──schema error──► rejected（旧池保持）
  │ ok
  ▼
staging（临时 entries/meta）
  │ commit tx
  ▼
active（meta.pool=new; entries=new）
  │ next update
  └──► downloading（提交前旧池仍 active）
```

包安装状态：`installing → installed`；失败 `error`（可重试）；缺 eid `needsUpdate`（卡保留，覆盖推导不可复习）。

**首次下载**：

1. 读包 `poolRef{ver,sha256}`；本地无池 → 请求云端池。
2. 下载完成 → 校验 manifest（ver/count/sha）→ 解析 entries（eid/sid 形状、重复 eid、count）。
3. 内存/临时结构构建 entries 与 meta.pool。
4. 单事务：entries.clear + put all、meta.pool、包记录；提交成功才可用。
5. 失败回滚，保持 absent/旧池；词音预取在内容提交后异步进行。

**更新失败**：

| 失败点 | 结果 |
|---|---|
| 下载失败 | 不写；旧池/旧 meta 完整 |
| SHA 不匹配 | 拒绝；旧池完整 |
| 解析失败 | 拒绝；旧池完整 |
| entries 写入后 abort | 事务回滚；旧池完整 |
| 提交后包缺 eid | 包 needsUpdate；卡不写；覆盖推导不可复习；历史保留 |

**poolRef 语义**：最低兼容池版本 + 构建时 SHA 参考（D-049）；实际选择以选中池自身 manifest SHA 校验。版本按数字段比较（`2026.12.10 > 2026.12.5`），缺段视为 0；生产版本出现非数字段拒绝。

**单池选择**：本地池满足 `ver >= poolRef.ver` 且覆盖新包全部 eid → 直接用；否则选满足条件的最高可用池；旧包缺 eid 不阻塞新包，切换后重新计算 coverage 并标 `needsUpdate`；不因旧包降级当前池；无池覆盖新包 → 拒绝安装并报告。

**缺失 eid vs deprecated**：

- `deprecated` 仍在当前池：旧卡可继续复习；不出新词；显示“已下架”。
- 缺失 eid：旧卡不可复习；卡/reviews/events/快照保留；不写卡；与 deprecated 分开处理。

**回滚**：本地不长期保留多版本；更新失败靠事务回滚；用户显式回滚从云端不可变旧版本重新下载并走同一校验/提交流程；回滚不删除学习卡，缺 eid 时由覆盖推导不可复习。

---

## 7. 数据模型

| 对象 | 键 | 说明 |
|---|---|---|
| `packs` | packId | 包记录/版本/状态/parts |
| `entries` | eid | 当前池物化；索 w/aliases |
| `meta.pool` | key | 当前池 ver/sha/count/importedAt/deprecatedCount |
| `meta.partProgress:<packId>` | key | Part 进度 |
| `settings.learning.currentPackId` | key | 当前词库指针（经设置服务） |
| 快照 | 本机/安装临时 | 旧池快照用于回滚；不是第二套 active 池 |

- 内容操作不写 cards/reviews/events。
- 卸载官方包不删 entries/cards/历史；`deprecated` 墓碑不物理删除。

---

## 8. 安全与校验

- 包/池 SHA、rawBytes、gzipBytes 与 manifest 一致；先验整文件 SHA 再解析。
- `packId`/`eid`/`sid`/`version` 形状校验；非法拒绝。
- 包覆盖检查：包引用的 eid 必须在池中存在；旧包缺 eid 标 needsUpdate，不阻塞新包。
- 转换：持久 eid/sid 注册表；无注册表拒绝；重复转换 SHA 一致；无 senses 生成最小回退义项并报告。

---

## 9. 验收

- `AC-P01` 内容包列表/详情/Part 列表可用；默认排序/搜索/筛选/恢复默认正确。
- `AC-P02` 有 Part 包默认第一 Part；完成→奖励→下一 Part；不锁后续；可重学。
- `AC-P03` 无 Part 包显示说明+开始；完成→奖励→返回列表。
- `AC-P04` Part 进度按首答 `seen` 计算；跳过不算；百分比正确；partId 变化不静默迁移。
- `AC-P05` 下载排队/一次一个/断网重下/进度/失败重试/空间提示正确。
- `AC-P06` 更新下载→提示立即/稍后；当前任务用旧版；失败保留旧版。
- `AC-P07` 切换前快照存在；回滚可用；不长期双版本并行。
- `AC-P08` 内容操作 cards/reviews/events=0；官方包卸载不删历史；重装恢复。
- `AC-P09` 包/池 SHA 校验失败拒绝安装；半装回滚；缺 eid 不阻塞新包。
- `AC-P10` 内容更新 eid 稳定继承；eid 变化按新内容提示；旧历史保留。

---

## 10. 未决/待验证

- Part ID 生成/迁移脚本细节。
- 旧池快照保留数量与清理策略。
- 下载队列在 Worker/R2 的具体实现。
- 内容包 schemaVersion 升级流程。

## 11. 模块内容包目录（D-268，2026-12-24）

- 阅读 / 口语的内容包来源改为**构建生成的目录**：`public/content/reading-catalog.json`、`public/content/speaking-catalog.json`，由 `content/scripts/build-module-catalogs.mjs` 扫描 `public/content/packs/*/*` 归类生成，每包含 `packId / version / name / intro / level? / baseUrl`。
- 目录内每包带一句话 `intro`（商店卡片与模块首页展示）；文案由 `build-module-catalogs.mjs` 的 `PACK_INTROS` 维护；`RETIRED_PACKS` 可下架不再推荐的包（如已按级别拆分的全集）。
- `npm run build` 在 `vite build` 前执行 `build-module-catalogs`，确保发布目录与产物一致；`reading-source` / `speaking-source` 读目录，失败回退常量。前端 `store-source` 统一列词包与三模块包。
