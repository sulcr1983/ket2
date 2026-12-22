import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

describe('reading module pages wiring (T-156)', () => {
  it('registers the module home and the reader route', () => {
    const router = read('src/shell/router.ts')
    expect(router).toContain("path: '/reading', name: 'reading'")
    expect(router).toContain("path: '/reading/passage/:packId/:passageId'")
    expect(router).toContain('ReadingReaderPage.vue')
  })

  it('unlocks the reading tab and rail entry', () => {
    const tabbar = read('src/ui/components/AppTabbar.vue')
    expect(tabbar).toContain("READING_SUBPAGES = new Set(['readingPassage'])")
    expect(tabbar).not.toMatch(/iconOn: 'i-ph-book-open-fill',\s*locked: true/)

    const app = read('src/ui/App.vue')
    expect(app).toContain("RAIL_READING_ROUTES = new Set(['readingPassage'])")
    expect(app).not.toMatch(/name: 'reading', label: '读课文', icon: 'i-ph-book-open', locked: true/)
  })

  it('offers a clickable reading entry on the home page', () => {
    const home = read('src/ui/pages/HomePage.vue')
    expect(home).toContain("router.push({ name: 'reading' })")
    expect(home).not.toContain("{ key: 'read', label: '读课文'")
  })

  it('reader goes through services, settles a first completion and never opens the database itself', () => {
    const reader = read('src/ui/pages/ReadingReaderPage.vue')
    expect(reader).toContain('startReading(db,')
    expect(reader).toContain('saveReadingPosition(db,')
    expect(reader).toContain('completeReading(db,')
    expect(reader).toContain("kind: 'passage'")
    expect(reader).toContain('${opId}_settle')
    expect(reader).toContain('lookupWord(db, token.text)')
    expect(reader).toContain('getPassageSentenceAudio(sentence.audio)')
    expect(reader).toContain('recordPlayFailure(db,')
    expect(reader).toContain('recordReadAloud(db,')
    expect(reader).toContain('evaluateSentence(')
    expect(reader).toContain('recording?.cancel()')
    expect(reader).not.toContain('openDatabase(')
  })

  it('module home installs the published pack and reads progress through services', () => {
    const home = read('src/ui/pages/ReadingHomePage.vue')
    expect(home).toContain('installReadingPackFromUrl(db, { baseUrl: source.baseUrl })')
    expect(home).toContain('listReadingPassages(db, id)')
    expect(home).toContain('listReadingProgress(db, id)')
    expect(home).not.toContain('openDatabase(')
  })

  it('registers the reader components in the stylesheet', () => {
    const css = read('src/ui/components.css')
    for (const selector of ['.passage', '.passage__title', '.sent', '.sent__w', '.sent__zh', '.kw', '.reader-bar']) {
      expect(css).toContain(selector)
    }
    expect(read('src/ui/patterns.css')).toContain('.reader-bar')
  })

  it('reader persists passage word states and highlights learning/ignored words (D-248)', () => {
    const reader = read('src/ui/pages/ReadingReaderPage.vue')
    expect(reader).toContain('getReadingWordStatuses(db)')
    expect(reader).toContain('setReadingWordStatus(db,')
    expect(reader).toContain("'is-learning': tokenWordState(token) === 'learning'")
    expect(reader).toContain('@status="markWordState"')
    const card = read('src/ui/components/ReadingWordCard.vue')
    expect(card).toContain("emit('status'")
    expect(card).toContain("toggleStatus('known')")
    const css = read('src/ui/components.css')
    expect(css).toContain('.sent__w.is-learning')
    expect(css).toContain('.sent__w.is-ignored')
  })

  it('reader shows passage vocabulary difficulty through the service (D-249)', () => {
    const reader = read('src/ui/pages/ReadingReaderPage.vue')
    expect(reader).toContain('analyzePassageDifficulty(db, p)')
    expect(reader).toContain('词汇难度')
    expect(reader).toContain('openDifficultyWord(word)')
    expect(read('src/core/reading-difficulty.ts')).toContain('analyzeReadingDifficulty')
  })
})
