import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string) => readFileSync(resolve(root, path), 'utf8')

const mePage = read('src/ui/pages/MePage.vue')
const quizPage = read('src/ui/pages/QuizPage.vue')
const spellPage = read('src/ui/pages/SpellPage.vue')

/**
 * 两条不可退让的交互契约（spec 12 §4.10 / §4.16、spec 14 §3.1）：
 * 1. 导入「完整替换」会覆盖本机记录，必须显式确认，并说明影响；
 * 2. 跳过单词必须无二次确认——它是高频动作，弹窗会打断学习节奏。
 *
 * T-065 引入了 Sheet 与撤销思路，但**不得**顺手把这两条改掉。
 */
describe('import replace keeps explicit confirmation', () => {
  it('requires picking a mode before importing', () => {
    expect(mePage).toContain("const importMode = ref<'merge' | 'replace'>('merge')")
    expect(mePage).toContain('确认完整替换')
    expect(mePage).toContain('确认合并导入')
  })

  it('states the impact of a full replace', () => {
    expect(mePage).toContain('完整替换会覆盖本机当前学习记录')
  })

  it('does not import until the user confirms', () => {
    // 解析文件只写 pendingImport，不落库；真正的写入在 confirmImport
    expect(mePage).toContain('pendingImport.value = { document, fileName: file.name }')
    expect(mePage).toContain('async function confirmImport()')
  })
})

describe('skip stays confirmation-free where it exists', () => {
  it('has no skip entry in the recognition gate (D-140)', () => {
    expect(quizPage).not.toContain('async function skip()')
    expect(quizPage).not.toContain('@skip=')
    expect(quizPage).toContain(':can-skip="false"')
  })

  it('skips immediately in the spelling gate', () => {
    expect(spellPage).toContain('async function skip()')
    expect(spellPage).not.toMatch(/skip[\s\S]{0,200}confirm\(/)
    // 2026-12-11：按钮文案精简为「跳过」，后果改由 aria-label + aria-describedby 承载
    expect(spellPage).toContain('aria-label="跳过这个词，把它放进错题本"')
    expect(spellPage).toContain('aria-describedby="spell-skip-hint"')
    expect(spellPage).toContain('跳过会把这个词放进错题本')
  })

  it('never asks for confirmation through the learning shell', () => {
    const shell = read('src/ui/components/LearnShell.vue')
    expect(shell).toContain("emit('skip')")
    expect(shell).not.toContain('confirm(')
  })
})
