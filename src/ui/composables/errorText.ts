/**
 * 服务层 `message` → 用户文案（docs/spec/15 §0 与 §10）。
 *
 * 约定：服务层抛出的 `message` 是稳定英文短句，前端按**整句或固定前缀**匹配，
 * 不猜语义、也不把英文 `message` 直接显示给用户。本模块就是 §10 那张表的唯一实现，
 * 页面把 catch 到的错误交给 `userText(e)` 即可。
 *
 * 做法取「message catalog」模式（vue-i18n 的 `t()` + 本地 messages、typed error + code 映射 toast
 * 都是同一思路）：本项目是单语言应用、message 已是稳定标识，所以用一张纯表实现，不引入 i18n 依赖。
 *
 * 未知 message：一律回退到调用方给的兜底文案，绝不把英文原文漏给用户；
 * 已经是中文的 message（例如 UI 自己抛的提示）原样返回。
 */

/** 整句匹配。 */
const EXACT: Record<string, string> = {
  // ---- 设置 / 额度 ----
  'wordPerDay must be a positive integer': '每日新词额度要填一个正整数。',
  'revLimit must be a positive integer or null': '复习上限要填一个正整数，或者留空。',
  'spellMode must be tiles or keyboard': '拼写方式设置不对。',
  'autoSpeak must be boolean': '自动朗读设置不对。',
  'fontSize must be small, medium or large': '字号设置不对。',
  'byPack must be an object': '设置内容不对，请检查后重试。',
  'byPack packId must be non-empty': '设置里没有选词库。',
  'packId is required': '没有选词库。',
  'recognition gate cannot be disabled': '识别关不能关掉。',
  'stepOrder must be a non-empty array': '关卡顺序设置不对。',
  'gate modules must be an object': '关卡设置不对。',
  'petEnabled must be boolean': '宠物开关设置不对。',
  'petName must be a string or null': '宠物名字设置不对。',
  // ---- 练习 / 会话 ----
  'drillSession items must be non-empty': '这次没有词可以保存。',
  'drillSession item eid is required': '练习数据不完整。',
  // ---- 备份 ----
  'unsupported backup format': '这不是小S英语的备份文件。',
  'invalid backup version': '备份文件已损坏。',
  'invalid backup json': '备份文件已损坏。',
  'backup schema is newer than app': '这份备份来自更新的版本，请先升级应用再导入。',
  // ---- 安装 / 校验 ----
  'manifest packId mismatch': '安装失败：文件清单对不上。',
  'pool version mismatch': '安装失败：词池版本对不上。',
  'pool count mismatch': '安装失败：词池文件校验不过。',
  'pool sha mismatch': '安装失败：词池文件校验不过。',
  'pool sha256 mismatch': '安装失败：词池文件校验不过。',
  'pool rawBytes mismatch': '安装失败：词池文件不完整。',
  'local pool does not match manifest; cannot reuse': '安装失败：本机词池与清单对不上。',
  'pool data is required when reusePool is false': '安装失败：缺少词池数据。',
  'pack rawBytes mismatch': '安装失败：文件不完整，可以再试一次。',
  'pack sha256 mismatch': '安装失败：文件校验不过，可以再试一次。',
  // ---- 真题 ----
  'quiz session has no questions': '这里没有题可练，回真题首页看看。',
  'mock session requires a positive durationMs': '模拟考需要先设置时长。',
  // ---- 阅读 ----
  'no target word pack': '还没有选词库，先去词库商店选一个。',
  'read-aloud score must be a finite number': '这次跟读没有评到分。',
  'lookup word is required': '没有点到词。',
  // ---- 口语 ----
  'speaking session has unanswered turns': '还有几轮没走完，先答完再完成。',
  // ---- 云同步（T-104b / D-207） ----
  'sync unauthorized': '这台设备已退出同步，重新绑定后继续（本机学习记录都还在）。',
  'sync response invalid': '云端返回的数据不对，稍后再试一次。',
  // ---- 宠物解锁（T-105 / D-209） ----
  'invalid dayKey': '这个日期不对，换一天看看。',
  // ---- 其他 ----
  'ISE keys require appid, apikey and apisecret': '讯飞密钥要填全 AppID、APIKey 和 APISecret。',
  'Cache Storage is not available': '这台设备不支持离线缓存。',
  'only new sessions can adjust quota': '只有新词练习才能改额度。',
}

/** 固定前缀匹配（按前缀长度降序，保证更具体的规则先命中）。 */
const PREFIX: Array<[string, string]> = [
  // ---- 词包 / 词条 ----
  ['pack not installed: ', '这个词库还没安装，先去词库商店装一下。'],
  ['pack is not a word pack: ', '目标不是词库，先选一个词库。'],
  ['eid not covered by pack: ', '当前词库没有这个词。'],
  ['entry not found: ', '这个词的释义没找到。'],
  ['part not found: ', '这个 Part 不存在。'],
  ['partId not allowed: ', '这个 Part 不能选，已回到默认。'],
  ['unknown partId: ', '这个 Part 不能选，已回到默认。'],
  ['stepOrder contains ', '关卡顺序设置不对。'],
  ['unknown gate: ', '关卡设置不对。'],
  ['invalid gate state: ', '关卡设置不对。'],
  ['unknown gate preset: ', '关卡预设不对。'],
  ['duplicate drillSession eid: ', '这次练习里有重复的词。'],
  // ---- 真题 ----
  ['quiz pack not installed: ', '题库还没安装，回真题首页装一下。'],
  ['quiz part not found: ', '题库里没有这个 Part。'],
  ['quiz session not found: ', '这份练习已经不在本机了。'],
  ['quiz session is not editable: ', '这份练习已经提交，不能再改。'],
  ['quiz question not in session: ', '这道题不属于这场练习。'],
  ['quiz question not found: ', '题目没能加载。'],
  ['quiz question is not answerable: ', '这道题不能作答。'],
  ['quiz answer does not match question: ', '作答没保存，可以再试一次。'],
  ['quiz session cannot move from ', '练习状态不对，已回到练习页。'],
  ['quiz result not found: ', '这份成绩不在本机了。'],
  ['quiz contract: ', '题库文件已损坏，不要重试同一个版本。'],
  // ---- 阅读 ----
  ['reading pack not installed: ', '课文包还没安装，回读课文首页装一下。'],
  ['reading passage not found: ', '这篇课文已经不在本机了。'],
  ['reading progress not found: ', '阅读进度没找到，回课文列表看看。'],
  ['reading sentence not found: ', '这一句不属于这篇课文。'],
  ['reading passage belongs to another pack: ', '这篇课文属于另一个课文包。'],
  ['reading contract: ', '课文文件已损坏，不要重试同一个版本。'],
  // ---- 口语 ----
  ['speaking pack not installed: ', '口语包还没安装，回口语首页装一下。'],
  ['speaking scene not found: ', '这个场景已经不在本机了。'],
  ['speaking scene version mismatch: ', '这个场景刚更新过，重新开始就能继续练。'],
  ['speaking scene belongs to another pack: ', '这个场景属于另一个口语包。'],
  ['speaking session not found: ', '这次对话已经不在本机了。'],
  ['speaking session is not editable: ', '这次对话已经完成，不能再改。'],
  ['speaking turn not in session: ', '这一轮不属于这次对话。'],
  ['speaking session cannot move from ', '对话状态不对，已回到场景页。'],
  ['speaking answer: ', '这次回答没保存，可以再试一次。'],
  ['pack id is already used by another module: ', '这个包编号已被别的模块占用。'],
  ['pack contract: ', '内容包文件已损坏，不要重试同一个版本。'],
  // ---- 备份 ----
  ['invalid backup record: ', '备份文件已损坏。'],
  ['invalid backup section: ', '备份文件已损坏。'],
  // ---- 云同步（T-104b / D-207） ----
  ['pet item not unlocked: ', '这个装饰还没解锁。'],
  ['unknown pet item: ', '没有这个装饰。'],
  ['pet item is not a decoration: ', '动作不能装扮。'],
  ['sync http 409: last-device', '只剩这一台设备，不能撤销；要彻底清空请用「删除云端数据」。'],
  ['sync http 410: bind-code', '绑定码不对或已经过期，重新生成一个再试。'],
  ['sync http 400: invalid-bind-code', '绑定码格式不对，按 XXXX-XXXX 填写。'],
  ['sync http 404: family-not-found', '云端家庭空间不存在，可能已被删除。'],
  ['sync http 404: no-backup', '云端还没有备份。'],
  ['sync http 404: backup-missing', '云端备份文件不在了，重新备份一次。'],
  ['sync http 400: confirm-mismatch', '确认内容不对，没有删除任何数据。'],
  ['sync http 503: busy', '云端正忙，稍后自动重试。'],
  ['sync http 413: ', '这次要同步的内容太多，分批再来。'],
  // ---- 网络 / 幂等 ----
  ['fetch failed ', '网络没连上，可以再试一次。'],
  ['opId conflict: ', '这次操作已经记过了。'],
].sort((a, b) => b[0].length - a[0].length) as Array<[string, string]>

/**
 * 把 catch 到的错误转成给用户看的文案。
 *
 * @param error 服务层 / 平台层抛出的错误，或字符串
 * @param fallback 未知 message 时的兜底文案
 */
export function userText(error: unknown, fallback = '操作没成功，可以再试一次。'): string {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  if (!raw) return fallback
  const exact = EXACT[raw]
  if (exact) return exact
  for (const [prefix, text] of PREFIX) {
    if (raw.startsWith(prefix)) return text
  }
  // 已经是中文的提示（例如 UI 自己抛的「数据库还没准备好」）原样返回
  if (/[\u4e00-\u9fff]/.test(raw)) return raw
  return fallback
}
