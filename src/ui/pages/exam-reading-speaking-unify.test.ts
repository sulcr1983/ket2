import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

describe('exam / reading / speaking task pages unify (D-256)', () => {
  const exam = read('src/ui/pages/ExamSessionPage.vue')
  const speaking = read('src/ui/pages/SpeakingSessionPage.vue')
  const reader = read('src/ui/pages/ReadingReaderPage.vue')
  const patterns = read('src/ui/patterns.css')
  const components = read('src/ui/components.css')

  it('drops the 本轮 number card from exam and speaking task pages', () => {
    expect(exam).not.toContain('class="learn-rail')
    expect(speaking).not.toContain('class="learn-rail')
    // LearnShell 四关横屏恢复真正的「本轮信息栏」learn-rail（D-256 修订）；exam / speaking 仍无该侧栏
    expect(patterns).toContain('.learn-rail')
    expect(components).not.toContain('.learn-rail')
  })

  it('drops the persistent answer-sheet column from exam and keeps the top-bar sheet', () => {
    expect(exam).not.toContain('class="col-b--detail"')
    expect(exam).toContain('aria-label="答题卡"')
    expect(exam).toContain('<SheetShell v-model:open="sheetOpen" title="答题卡">')
    // 横屏主卡横向化：题干卡 + 选项/解析两栏，替代常驻答题卡侧栏
    expect(patterns).toMatch(/\.learn-col:has\(> \.qcard\) \{[\s\S]{0,160}grid-template-columns: minmax\(0, 0\.96fr\) minmax\(0, 1\.04fr\)/)
  })

  it('auto-advances in practice mode only after a correct answer (about 0.8s)', () => {
    expect(exam).toContain('const AUTO_NEXT_MS = 800')
    expect(exam).toContain('function scheduleAutoNext()')
    expect(exam).toContain('if (isMock.value || isLast.value) return')
    // D-292：练习答对才落库并跳下一题；答错只标红提示、可重选（不再答完即跳/揭晓答案）
    expect(exam).toMatch(/if \(optionIndex === q\.answer\) \{[\s\S]{0,700}scheduleAutoNext\(\)/)
    expect(exam).toContain("pickError.value = '答错了，再选一次～'")
    expect(exam).toContain('clearAutoNext()')
  })

  it('keeps the speaking reference column on landscape and drops the rail column', () => {
    expect(speaking).toContain('class="col-b--detail" aria-label="参考表达"')
    expect(patterns).toMatch(/\.learn-main > \.learn-wrap:has\(> \.col-b--detail\) \{[\s\S]{0,80}grid-template-columns: minmax\(0, 1fr\) minmax\(200px, 240px\)/)
  })

  it('makes the reading passage the main column on tablet landscape (D-281 A 方案)', () => {
    expect(reader).toContain('content--reader')
    // 横屏正文优先：单栏 flex、正文限宽居中（不再是三栏 grid）
    expect(patterns).toMatch(/\.content--reader \{[\s\S]{0,160}display: flex/)
    // 常驻查词栏横屏隐藏、句子/重点词/难度收进「本课信息」折叠栏
    expect(patterns).toMatch(/\.content--reader > \.col-b--detail \{[\s\S]{0,40}display: none/)
    expect(reader).toContain('reader-aside')
  })
})
