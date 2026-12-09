/**
 * Part 主题展示（PackPage / PartsPage 共用，D-100 之后仍只做内部标识到中文的映射）。
 * 服务层给的是 ket-core / phrase 等内部标识；页面不应各写一份。
 */
export function partTheme(theme?: string): string {
  if (!theme) return '核心词'
  if (theme.includes('core')) return '核心词'
  if (theme.includes('phrase')) return '短语'
  if (theme.includes('academic')) return '学术词'
  if (theme.includes('topic')) return '主题词'
  return '词汇'
}
