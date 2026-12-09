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

  it('does not reuse a drill plan with a different word list', () => {
    const source = readFileSync(
      resolve(root, 'src/ui/composables/useLearningSession.ts'),
      'utf8',
    )
    expect(source).toContain('sameDrillEids')
    expect(source).toContain("current?.items.map((item) => item.word.eid).join(',')")
  })
})
