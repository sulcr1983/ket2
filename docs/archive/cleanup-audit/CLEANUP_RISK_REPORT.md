# 清理风险与依赖关系报告（CLEANUP RISK REPORT）

> 只读审计产出。用于评估各清理候选的**依赖关系、删除影响、回滚难度与连带风险**，供审批时决策。本阶段未执行任何操作。

---

## 一、总体风险判断

- **低风险区**：`tests/results/` 历史快照、`vite.config.ts` 调试日志、纯死导出（CC-05/06/07/08）。这些与运行时代码无数据/控制依赖，删除或归档后系统行为不变。
- **中风险区**：`content/reports/`（输入/输出混合）、`public/content/quiz/`（发布静态内容）、旧版媒体 `2026.12.14.1`（可能涉及已安装旧客户端）。
- **不建议动**：`docs/archive`、`design/preview`、手动工具脚本、本地大媒体、gitignore 生成物。

---

## 二、依赖关系（谁依赖谁）

```
构建/部署 (npm run build / deploy)
  ├─ scripts/check-release.mjs, build-changelog-json.mjs, build-module-catalogs.mjs
  ├─ content/scripts/build-pack-catalog.mjs  ──写──▶ public/content/pack-catalog.json
  ├─ scripts/sync-public-assets.mjs          ──复制──▶ public/assets/generated (gitignored)
  ├─ vite build                              ──产出──▶ dist (gitignored)
  └─ prepare-pool-gz.mjs / prune-audio-core.mjs

运行时 App
  ├─ src/services/content/quiz-source.ts ──指向──▶ /content/packs/*/2026.12.24.1  (NOT /content/quiz)
  ├─ public/content/media-index.json ──引用──▶ /content/images（本地, gitignored）+ R2 *.webp / *.mp3
  └─ public/content/packs/*/media        ──被──▶ 真题/阅读/口语包安装后按版本读题

测试
  ├─ quiz.test.ts 用 "2026.12.14.1" 仅作 mock 字符串（不读 public/content/quiz 真实文件）
  └─ 内容测试读取 tests/fixtures/ 与 public/content/packs/...（需核实是否读旧版本目录）

产物落点（可归档）
  └─ tests/results/<时间戳>/  ← check-pages, ui-gap-audit, prod-smoke, e2e-adversarial 等**写**入
```

**关键结论**：
- `tests/results/` 只被"写入"，不被读取 → 安全归档对象。
- `content/reports/` 被"读+写" → 必须区分，不能整删。
- `/content/quiz/` 在运行时**无出边引用**（quiz-source 指向 `/content/packs/`），但仍可能被部署/历史客户端间接取用 → 需核实。
- `2026.12.14.1` 旧媒体被 IDB 中"按 `packId@version` 读题"的旧会话可能引用。

---

## 三、逐项风险明细

### CC-01 tests/results（385MB / 2974 文件）
- **删除影响**：不影响运行/构建/测试运行（脚本只需目录存在）。历史验证截图/日志丢失（可归档保留）。
- **依赖**：无反向依赖；脚本写新目录。
- **回滚难度**：极低（`git revert` 恢复，或从归档拷回）。
- **连带**：需与 CC-14（`.gitignore` 增 `tests/results/`）配套，且**建议先在干净分支操作**避免与当前 14 个已修改文档混在一起。
- **风险等级**：**低（A）**。

### CC-02 content/reports（6MB / 123 文件）
- **删除影响**：误删**被读取的输入**（`convert-2026.12.5.1.json`、`word-audio-coverage.json`、`media-index-*`）会导致相应内容脚本失败。
- **依赖**：`content/scripts/*.mjs` 存在 `readJson('content/reports/…')`。
- **回滚难度**：中（git revert 可恢复，若已提交）。
- **连带**：需先做依赖核对，仅归档"纯输出"报告。
- **风险等级**：**中（B）**。

### CC-03 public/content/quiz（164 文件）
- **删除影响**：若真题安装仍走 `/content/quiz/`（如遗留客户端），会导致下载 404；若已全走 `/content/packs/`，则无影响。
- **依赖**：运行时代码无引用；但已部署站点静态文件变更、旧客户端行为未知。
- **回滚难度**：中（内容版本不可变策略下，需重新部署）。
- **连带**：与 CC-04 同属"内容发布体积优化"，应一并评估。
- **风险等级**：**中（B）**。

### CC-04 旧版媒体 2026.12.14.1
- **删除影响**：少数停留在旧版本的客户端按 `packId@version` 读题/取媒体可能失败；减小部署体积、加快同步。
- **依赖**：IDB `quizQuestions`/`readingPassages` 键含 `version`；旧会话可能指向旧版本。
- **回滚难度**：中（重新生成/部署旧版本内容）。
- **连带**：需产品侧确认"是否允许下线旧版本内容"。
- **风险等级**：**中（B/E）**。

### CC-05 src/modules/*（2 文件）
- **删除影响**：无运行影响；削弱架构层表达，可能影响未来多模块注册的落点。
- **依赖**：无代码依赖。
- **回滚难度**：极低。
- **连带**：涉及架构，需 D-xxx 决策；`AGENTS.md` 将 `modules` 列为正式层。
- **风险等级**：**低-中（B，架构相关需判断）**。

### CC-06/07/08 零引用导出
- **删除影响**：无功能影响（导出死代码）。
- **依赖**：无。
- **回滚难度**：极低。
- **连带**：需先以 `npm run typecheck` + `npm run test` 验证无被隐藏引用（动态/反射）。
- **风险等级**：**低（B，偏 A）**。

### CC-09 vite.config.ts:108 console.log
- **删除影响**：无（构建配置非产物）。
- **回滚难度**：极低。
- **风险等级**：**低（A）**。

### CC-14 .gitignore 增 tests/results/
- **删除影响**：仅影响 Git 跟踪行为，不删数据。
- **依赖**：需与 CC-01 归档同步；若先生效会导致已跟踪文件"未跟踪但仍存在"的混淆，应一次性 `git rm --cached` + 归档 + ignore 配套。
- **回滚难度**：极低。
- **风险等级**：**低（A）**。

---

## 四、连带与顺序约束

1. **CC-01 必须与 CC-14 同批**：先归档 → `git rm -r --cached tests/results` → 加 `.gitignore`，否则会留下"已删但目录仍被跟踪"或"目录被忽略但旧 blob 仍在历史"的混乱。
2. **CC-02 与 CC-03/CC-04 分开批次**：前者是内容脚本输入核对，后者是发布内容版本策略，风险来源不同，不要混在一个 PR。
3. **CC-06/07/08 死导出清理** 依赖先跑 `npm run check`（typecheck+test+layout）确保无隐藏引用，再删。
4. **本轮工作区已脏**（14 个已修改文档 + 3 未跟踪）：任何清理都应在**独立干净分支**上做，避免与用户现有改动纠缠、避免误覆盖。

---

## 五、不可逆性提示

- 删除被 Git 跟踪的文件（CC-01/02/03/04）在**提交后**仍可从历史恢复，但若执行 `filter-repo`/重写历史以彻底减小 `.git` 体积，则**不可逆**——此操作必须单独审批，且需先备份。
- 未跟踪的本地大媒体（`dist/delivery/vibe_images/.reasonix` 等）一旦清理**不可从 Git 恢复**（本就不在 Git），需先确认可重新生成/备份。
- 内容版本（CC-04）发布后按项目规则"不可变"，下线旧版本属产品决策，非纯技术清理。

---

## 六、结论

- **可安全执行（低风险）**：CC-01 + CC-14（tests/results 归档与忽略）、CC-09（调试日志）、CC-06/07/08（死导出，前提 check 通过）。
- **需核实后再动（中风险）**：CC-02、CC-03、CC-04、CC-05。
- **保留**：C/D/E 类。
- 建议**最小执行范围**：仅 `CC-01 + CC-14 + CC-09`，其余全部排在审批之后。
