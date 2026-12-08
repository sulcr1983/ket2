import type { FontSize } from '@/services/settings'

/**
 * 全局字号档位（D-089 / spec 12 §7：标准 / 大两档）。
 * 只切 `body.font-lg`，令牌在 tokens.css 单源定义；不写页面级字号。
 */
export function applyFontSize(size: FontSize): void {
  document.body.classList.toggle('font-lg', size === 'large')
}
