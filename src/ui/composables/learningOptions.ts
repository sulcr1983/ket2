/**
 * 学习设置里的离散选项与手动输入解析（MePage / WordSettingsPage 共用）。
 *
 * 选项只做展示；解析只把「输入框文本」转成正整数（D-206：额度/上限不设最高值）。
 * 最终校验仍在 services/settings（正整数），这里不替代它。
 */
export const QUOTA_OPTIONS = [10, 15, 20, 30, 50] as const

export const REV_OPTIONS: ReadonlyArray<{ label: string; value: number | null }> = [
  { label: '20', value: 20 },
  { label: '40', value: 40 },
  { label: '80', value: 80 },
  { label: '不限', value: null },
]

/** 只接受纯数字（不接受小数、负号、指数、空格与其它字符）。 */
const DIGITS_ONLY = /^\d+$/

/** 手动填写的数量 → 正整数；非法返回 null。不设上限，只排除超出安全整数范围的输入。 */
export function parsePositiveCount(text: string): number | null {
  const raw = text.trim()
  if (!DIGITS_ONLY.test(raw)) return null
  const value = Number(raw)
  return Number.isSafeInteger(value) && value > 0 ? value : null
}

/**
 * 复习上限输入 → 正整数 / `null`（不限）/ `undefined`（非法）。
 * 留空表示「不限」，与 REV_OPTIONS 的「不限」一致。
 */
export function parseRevLimitInput(text: string): number | null | undefined {
  const raw = text.trim()
  if (!raw) return null
  const value = parsePositiveCount(raw)
  return value === null ? undefined : value
}
