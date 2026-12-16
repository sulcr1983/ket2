/**
 * 真题页面的展示格式（T-152）：用时 / 倒计时与日期。
 * 只做格式化，不含业务口径；判分与计时都在 `core/quiz.ts`。
 */

/** 毫秒 → `m:ss` 或 `h:mm:ss`。 */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  const two = (value: number): string => String(value).padStart(2, '0')
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${minutes}:${two(seconds)}`
}

function dayStart(value: number): number {
  const date = new Date(value)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** 时间戳 → `今天 20:40` / `昨天 20:40` / `12月3日`。 */
export function formatDayLabel(ts: number, now: number = Date.now()): string {
  const diff = Math.round((dayStart(now) - dayStart(ts)) / 86_400_000)
  const date = new Date(ts)
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  if (diff === 0) return `今天 ${time}`
  if (diff === 1) return `昨天 ${time}`
  return `${date.getMonth() + 1}月${date.getDate()}日`
}
