import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const pages = ['QuizPage', 'CardPage', 'ReadPage', 'SpellPage'].map((name) => ({
  name,
  source: readFileSync(resolve(root, `src/ui/pages/${name}.vue`), 'utf8'),
}))

describe('drill eids propagation', () => {
  it('every learning gate forwards route eids into the shared session', () => {
    for (const page of pages) {
      expect(page.source).toContain('eidsFromQuery')
      expect(page.source).toContain('...(eids ? { eids } : {})')
    }
  })

  it('every gate forwards eids and resume through advanceGate query', () => {
    for (const page of pages) {
      expect(page.source).toContain('...(route.query.eids ? { eids: String(route.query.eids) } : {})')
      expect(page.source).toContain(
        '...(route.query.resume ? { resume: String(route.query.resume) } : {})',
      )
    }
  })

  it('every gate reads the resume flag and WordsPage continues directly for drill', () => {
    for (const page of pages) {
      expect(page.source).toContain("const resume = route.query.resume === '1' || route.query.resume === 'true'")
      expect(page.source).toContain('...(resume ? { resume: true } : {})')
    }
    const wordsPage = readFileSync(resolve(root, 'src/ui/pages/WordsPage.vue'), 'utf8')
    expect(wordsPage).toContain("resume: '1'")
    // D-263：主按钮不再弹续练询问弹窗（有续练时走页面下方独立「继续上次」入口），直接开任务
    expect(wordsPage).not.toContain('resumePrompt')
  })

  it('does not reuse a drill plan with a different word list', () => {
    const source = readFileSync(
      resolve(root, 'src/ui/composables/useLearningSession.ts'),
      'utf8',
    )
    expect(source).toContain('sameDrillEids')
    expect(source).toContain("current?.items.map((item) => item.word.eid).join(',')")
  })
})
