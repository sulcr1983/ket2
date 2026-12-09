/**
 * 学习设置里的离散选项（MePage / WordSettingsPage 共用）。
 * 只做展示选项，不参与校验；校验仍在 services/settings。
 */
export const QUOTA_OPTIONS = [10, 15, 20, 30, 50] as const

export const REV_OPTIONS: ReadonlyArray<{ label: string; value: number | null }> = [
  { label: '20', value: 20 },
  { label: '40', value: 40 },
  { label: '80', value: 80 },
  { label: '不限', value: null },
]
