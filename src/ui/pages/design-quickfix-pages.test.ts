import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

/**
 * 设计系统快改推广到其余页面（D-218 / T-177）
 *
 * 延续 D-217 样板规则：错误态 role="alert"、动态反馈分色与语义角色、
 * 切换控件 aria-pressed / aria-expanded，不改默认态视觉与业务契约。
 */
describe('design system quick-fix across pages (D-218 / T-177)', () => {
  it('gives load errors an alert role on list, detail and module pages', () => {
    const pages: Array<[string, string]> = [
      ['WrongbookPage.vue', 'class="empty" role="alert"'],
      ['PacksPage.vue', 'class="empty" role="alert"'],
      ['PartsPage.vue', 'class="empty" role="alert"'],
      ['PackPage.vue', 'class="empty" role="alert"'],
      ['WordsPage.vue', 'class="empty" role="alert"'],
      ['StatsPage.vue', 'class="empty" role="alert"'],
      ['ResultPage.vue', 'class="card card--center" role="alert"'],
      ['ExamHomePage.vue', 'class="empty" role="alert"'],
      ['ExamPackPage.vue', 'class="empty" role="alert"'],
      ['ExamReportPage.vue', 'class="empty" role="alert"'],
      ['ReadingHomePage.vue', 'class="empty" role="alert"'],
      ['ReadingReaderPage.vue', 'class="empty" role="alert"'],
      ['SpeakingHomePage.vue', 'class="empty" role="alert"'],
      ['SpeakingScenePage.vue', 'class="empty" role="alert"'],
      ['SpeakingResultPage.vue', 'class="empty" role="alert"'],
      ['ExamSessionPage.vue', 'class="empty" role="alert"'],
      ['SpeakingSessionPage.vue', 'class="empty" role="alert"'],
      ['QuizPage.vue', 'class="empty" role="alert"'],
      ['CardPage.vue', 'class="empty" role="alert"'],
      ['ReadPage.vue', 'class="empty" role="alert"'],
      ['SpellPage.vue', 'class="empty" role="alert"'],
    ]
    for (const [page, needle] of pages) {
      expect(read(`src/ui/pages/${page}`), page).toContain(needle)
    }
  })

  it('upgrades settings, store and xunfei feedback to typed banners with roles', () => {
    const wordSettings = read('src/ui/pages/WordSettingsPage.vue')
    expect(wordSettings).toContain('class="banner banner--ok" role="status"')
    expect(wordSettings).toContain('class="banner banner--error" role="alert"')
    expect(wordSettings).toContain(':aria-pressed="scope === \'global\'"')
    expect(wordSettings).toContain(':aria-pressed="settings?.spellMode === mode.id"')
    expect(wordSettings).toContain(':aria-pressed="settings?.fontSize === size.id"')
    expect(wordSettings).toContain(':aria-pressed="settings?.wordPerDay === n"')
    expect(wordSettings).toContain(':aria-pressed="settings?.revLimit === option.value"')
    expect(wordSettings).toContain(':aria-label="`上移 ${GATES.find((item) => item.id === gate)?.label ?? gate}`"')

    const packs = read('src/ui/pages/PacksPage.vue')
    expect(packs).toContain('function showNotice(')
    expect(packs).toContain("showNotice(userText(e), 'error')")
    expect(packs).toContain(':aria-pressed="sort === s[0]"')
    expect(packs).toContain(":role=\"noticeTone === 'error' ? 'alert' : 'status'\"")
    expect(packs).toContain('showFirstUseHint" class="banner banner--ok" role="status"')

    const xunfei = read('src/ui/pages/XunfeiPage.vue')
    expect(xunfei).toContain("const messageTone = ref<'ok' | 'warn' | 'error'>('ok')")
    expect(xunfei).toContain(':aria-expanded="showManual"')
    expect(xunfei).toContain('class="banner banner--error" role="alert"')
    expect(xunfei).toContain('class="banner banner--ok" role="status"')
  })

  it('adds pressed state to sort chips and expanded state to gate adjustments', () => {
    const wrongbook = read('src/ui/pages/WrongbookPage.vue')
    expect(wrongbook).toContain(':aria-pressed="sort === s[0]"')
    const words = read('src/ui/pages/WordsPage.vue')
    expect(words).toContain(':aria-expanded="gatesOpen"')
  })

  it('uses alert banners for module install and uninstall failures', () => {
    for (const page of ['ExamHomePage.vue', 'ReadingHomePage.vue', 'SpeakingHomePage.vue']) {
      const source = read(`src/ui/pages/${page}`)
      expect(source, page).toContain('class="banner banner--error" role="alert"')
      expect(source, page).not.toContain('<p v-if="uninstallError" class="meta">')
    }
  })

  it('marks quiz and spelling feedback with polite status and submit errors as alerts', () => {
    const quiz = read('src/ui/pages/QuizPage.vue')
    expect(quiz).toContain('class="banner banner--ok" role="status"')
    expect(quiz).toContain('class="banner banner--error" role="status"')
    const spell = read('src/ui/pages/SpellPage.vue')
    expect(spell).toContain('class="banner banner--ok" role="status"')
    expect(spell).toContain('class="banner banner--error" role="status"')
    expect(spell).toContain('class="banner banner--error" role="alert"')
  })

  it('adds status roles to informational banners and shared components', () => {
    for (const page of ['CardPage.vue', 'ReadPage.vue', 'QuizPage.vue', 'SpellPage.vue', 'SpeakingSessionPage.vue']) {
      expect(read(`src/ui/pages/${page}`), page).toContain('class="banner banner--warn" role="status"')
    }
    expect(read('src/ui/components/CloudSyncCard.vue')).toContain('class="banner banner--error" role="alert"')
    expect(read('src/ui/components/CloudSyncCard.vue')).toContain('class="banner banner--ok" role="status"')
    expect(read('src/ui/components/PetHouse.vue')).toContain('class="banner banner--error" role="alert"')
    expect(read('src/ui/components/StatsCalendar.vue')).toContain('class="banner banner--error" role="alert"')
    expect(read('src/ui/components/ReadingWordCard.vue')).toContain('class="banner banner--warn" role="status"')
  })
})
