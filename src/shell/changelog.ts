export interface ChangelogEntry {
  version: string
  date: string
  title: string
  items: string[]
}

/**
 * 用户可见的更新记录（设置 → 更新）。
 *
 * 只记录已经交付的事实；发布新版本时在顶部追加一条，
 * 并让 `package.json` 的 version 与最新一条保持一致。
 */
export const APP_CHANGELOG: ChangelogEntry[] = [
  {
    version: '0.1.0',
    date: '2026-12-08',
    title: 'MVP-1 首个可用版本',
    items: [
      '背单词四关：识别 / 词卡 / 朗读 / 拼写，关卡与顺序可配置',
      '内容包优先：词库商店、Part 分组、安装 / 更新 / 卸载',
      '首启只下载 24,079 词基础词池，词库由商店自选',
      '词汇表、错题本、收藏、统计、结果页与奖励页',
      '本地导出 / 导入换机，导入前自动快照',
      'PWA 离线可用；后台定期检查并在安全时机自动更新',
    ],
  },
]
