import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

describe('word card / reading follow-up (T-187)', () => {
  it('groups word card secondary info into labelled blocks', () => {
    const card = read('src/ui/pages/CardPage.vue')
    expect(card).toContain('class="card card--stem card--stem-photo stack card--word"')
    expect(card).toContain('class="card card--tint wordcard__block wordcard__senses"')
    expect(card).toContain('class="card card--tint wordcard__block wordcard__example"')
    expect(card).toContain('class="wordcard__block-head"')
    expect(card).toContain('class="wordcard__label">中文多义项</span>')
    expect(card).toContain('class="wordcard__label">考纲</span>')
    expect(card).toContain('class="wordcard__label">例句</span>')
    expect(card).toContain('class="wordcard__meta"')
    expect(card).toContain('class="wordcard__label">搭配</span>')
    expect(card).toContain('class="wordcard__label">场景</span>')
    // D-252：手机档多义项前 2 条 +「看全部」，不再误写「看例句」
    expect(card).toContain('wordcard__more--count')
    expect(card).toContain('看全部 {{ moreSenses.length }} 条')
    expect(card).toContain("'wordcard__sense--extra': index >= 2")
    expect(card).not.toContain('>看例句</button>')
  })

  it('uses compact mobile card density and expands on tablet (D-252)', () => {
    const comp = read('src/ui/components.css')
    expect(comp).toContain('width: 176px;\n  height: 176px;')
    expect(comp).toContain('width: 100%;\n  height: 100%;')

    const css = read('src/ui/patterns.css')
    expect(css).toContain('@container app (max-width: 639px)')
    expect(css).toContain('@container app (min-width: 768px)')
    const phoneAt = css.indexOf('@container app (max-width: 767px) {\n  .card--word')
    const phone = css.slice(phoneAt, css.indexOf('\n}\n', phoneAt))
    expect(phone).toContain('.wordcard__sense--extra')
    expect(phone).toContain('display: none;')
    const tablet = css.slice(css.indexOf('.card--word .wordcard__figure {\n    width: 240px;'))
    expect(tablet.slice(0, 200)).toContain('width: 240px;')
    expect(css).toContain('@container app (min-width: 768px) {\n  .wordcard__more--count')
  })

  it('uses a 44px primary button only in narrow phone learning footers (D-253)', () => {
    const css = read('src/ui/patterns.css')
    const at = css.indexOf('@container app (max-width: 639px) {')
    const narrow = css.slice(at, css.indexOf('\n}\n', at))
    expect(narrow).toContain('padding-top: var(--space-1);')
    expect(narrow).toContain('padding-bottom: var(--space-1);')
    expect(narrow).toContain('.learn-foot > .btn {\n    min-height: var(--tap-min);')
    expect(narrow).toContain('body.font-lg .learn-foot > .btn {\n    min-height: var(--tap-btn);')
    const tablet = css.slice(css.indexOf('@container app (min-width: 768px) {'))
    expect(tablet.slice(0, 500)).not.toContain('.learn-foot > .btn')
  })

  it('fills the learning area with the card and uses two columns on tablet', () => {
    const css = read('src/ui/patterns.css')
    expect(css).toContain('.learn-col > .card--word {')
    const start = css.indexOf('词卡页（2026-12-17 二轮重排')
    const end = css.indexOf('讯飞评测明细', start)
    expect(start).toBeGreaterThan(-1)
    const block = css.slice(start, end)
    expect(block).toContain('flex: 1 1 auto;')
    expect(block).toContain('justify-content: center;')
    expect(block).toContain('grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);')
  })

  it('keeps module homes as a real grid on tablet landscape (not a flex column)', () => {
    const css = read('src/ui/patterns.css')
    const start = css.indexOf('.content--split.content--module-home {')
    expect(start).toBeGreaterThan(-1)
    const rule = css.slice(start, start + 320)
    expect(rule).toContain('display: grid;')
    expect(rule).toContain('grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);')
  })

  it('restarts a completed passage at sentence 1 and offers completion on the last sentence', () => {
    const reader = read('src/ui/pages/ReadingReaderPage.vue')
    expect(reader).toContain(
      'started.progress.completedAt !== undefined ? 0 : started.progress.sentenceIndex',
    )
    expect(reader).toContain('v-if="current < lastIndex" class="reader-bar__status"')
    expect(reader).toContain("{{ completing ? '记录中…' : '完成本篇' }}")
  })

  it('puts continue actions right under the done result card and labels done rows', () => {
    const reader = read('src/ui/pages/ReadingReaderPage.vue')
    const doneAt = reader.indexOf('这篇读完了')
    const nextAt = reader.indexOf('继续下一篇')
    const reviewAt = reader.indexOf('重点词复习')
    expect(doneAt).toBeGreaterThan(-1)
    expect(nextAt).toBeGreaterThan(doneAt)
    expect(nextAt).toBeLessThan(reviewAt)

    const home = read('src/ui/pages/ReadingHomePage.vue')
    expect(home).toContain("stateOf(passage) === 'done' ? '已读完' : '新篇'")
  })
})
