import type { VocabularyItem } from '@/services/learning/library'

/** 一行 Anki 笔记（Word / Phonetic / Meaning / Example）。 */
export interface AnkiCsvRow {
  word: string
  phonetic: string
  meaning: string
  example: string
}

/** 词库 / 错词条目 → Anki 行；缺的字段留空，不伪造。 */
export function toAnkiRows(items: readonly VocabularyItem[]): AnkiCsvRow[] {
  return items.map((item) => ({
    word: item.w,
    phonetic: item.ph ?? '',
    meaning: item.zh ?? '',
    example: item.examples?.find((example) => Boolean(example.en))?.en ?? item.kidEx?.en ?? '',
  }))
}

/** RFC 4180 CSV 字段转义：含逗号 / 引号 / 换行的字段加双引号，内部引号翻倍。 */
export function csvField(value: string): string {
  const text = String(value ?? '')
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * Anki 文本导入 CSV（D-250）：
 * 前两行是 Anki 识别的文件头注释（`#separator:Comma` / `#columns:...`），之后每行一条笔记。
 * 输出 UTF-8、无 BOM；只导出词形/音标/释义/例句，不含学习进度（FSRS 不迁移）。
 */
export function buildAnkiCsv(items: readonly VocabularyItem[]): string {
  const lines = ['#separator:Comma', '#columns:Word,Phonetic,Meaning,Example']
  for (const row of toAnkiRows(items)) {
    lines.push([row.word, row.phonetic, row.meaning, row.example].map(csvField).join(','))
  }
  return lines.join('\n') + '\n'
}