/**
 * 口语录音的页面内存交接（docs/spec/03 §5；T-160）
 *
 * 会话页拿到的 PCM 只留在内存里，结果页据此生成 Blob URL 回听；离开结果页即
 * `releaseSpeakingRecordings(sessionId)` 删除。**不写 IDB、不进备份 / 同步 / 导出 / 日志**。
 *
 * 为什么要有这一层：结果页是独立路由（成绩要能从模块首页回看），而原始录音不能落库，
 * 所以只在「会话 → 结果」这一次跳转之间把 PCM 留在模块级内存里。
 */
const store = new Map<string, Map<string, ArrayBuffer>>()

/** 记住一轮的录音（同一轮重试会覆盖上一条）。 */
export function rememberSpeakingRecording(
  sessionId: string,
  turnId: string,
  pcm: ArrayBuffer,
): void {
  const turns = store.get(sessionId) ?? new Map<string, ArrayBuffer>()
  turns.set(turnId, pcm)
  store.set(sessionId, turns)
}

export function getSpeakingRecording(
  sessionId: string,
  turnId: string,
): ArrayBuffer | undefined {
  return store.get(sessionId)?.get(turnId)
}

/** 本次对话还留着录音的轮次 id（按记住的顺序）。 */
export function listSpeakingRecordingTurns(sessionId: string): string[] {
  return [...(store.get(sessionId)?.keys() ?? [])]
}

/** 离开结果页：删除这次对话的全部原始录音。 */
export function releaseSpeakingRecordings(sessionId: string): void {
  store.delete(sessionId)
}
