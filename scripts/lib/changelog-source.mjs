/**
 * 读取 src/shell/changelog.ts 的 APP_CHANGELOG（D-258 / D-259）。
 *
 * 构建脚本与发布门禁共用同一套 TS 解析，避免两处解析口径漂移。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'

/**
 * @param {string} root 仓库根目录
 * @returns {Array<{ version: string, date: string, title: string, items: string[] }>}
 */
export function loadChangelogEntries(root) {
  const sourcePath = resolve(root, 'src/shell/changelog.ts')
  const source = readFileSync(sourcePath, 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  })

  if (!/export\s+const\s+APP_CHANGELOG\s*=/.test(outputText)) {
    throw new Error('在 src/shell/changelog.ts 中找不到 APP_CHANGELOG')
  }
  const body = outputText.replace(/\bexport\s+/g, '')
  const entries = new Function(`${body}\nreturn APP_CHANGELOG`)()

  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error('APP_CHANGELOG 为空')
  }

  return entries.map((entry, index) => {
    const version = String(entry?.version ?? '')
    const date = String(entry?.date ?? '')
    const title = String(entry?.title ?? '')
    const items = Array.isArray(entry?.items) ? entry.items.map(String) : []
    if (!version || !date || !title || items.length === 0) {
      throw new Error(`APP_CHANGELOG 第 ${index + 1} 条缺少 version/date/title/items`)
    }
    return { version, date, title, items }
  })
}
