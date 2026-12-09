/**
 * 词汇表筛选状态（T-065 空间连续性）
 *
 * 为什么放模块级单例而不是页面内 ref：
 * 离开词汇表再返回时，若筛选被重置、滚动位置却被恢复，用户会落在"中间位置 + 换了内容"的
 * 割裂状态。两者必须一致，所以筛选也要保持。
 *
 * 边界：规范只要求「词库商店」每次进入恢复默认筛选（spec 12 §4.3），词汇表没有这条约束，
 * 因此这里保留筛选是合规的；商店那边反而**不能**恢复滚动（见 useBackNav 白名单注释）。
 *
 * 刷新页面即重置（模块级状态不落盘），符合"不持久化临时浏览状态"的预期。
 */
import { ref } from 'vue'

export type VocabBucket = 'all' | 'new' | 'learning' | 'mastered'

const keyword = ref('')
const bucket = ref<VocabBucket>('all')
/** '' = 全部字母；否则单个大写字母 A-Z */
const letter = ref('')
const expanded = ref<string | null>(null)

export function useVocabFilters() {
  return { keyword, bucket, letter, expanded }
}

/** 清空筛选（供测试与「清空搜索」复用，避免两处各写一遍） */
export function resetVocabFilters(): void {
  keyword.value = ''
  bucket.value = 'all'
  letter.value = ''
  expanded.value = null
}
