import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

describe('performance fixes wiring (T-169 / D-211 / D-212)', () => {
  it('vocabulary list is virtualized and offloads loading to a worker with fallback', () => {
    const vocab = read('src/ui/pages/VocabPage.vue')
    expect(vocab).toContain("from '@tanstack/vue-virtual'")
    expect(vocab).toContain('useVirtualizer(')
    expect(vocab).toContain('measureElement(')
    expect(vocab).toContain('onUpdated(measureRows)')
    expect(vocab).toContain('ref="virtualItemEls"')
    expect(vocab).toContain('scrollMargin')
    expect(vocab).not.toContain('PAGE_SIZE')
    expect(vocab).not.toContain('显示更多')
    expect(vocab).toContain('shallowRef<VocabularyItem[]>')
    expect(vocab).toContain('listVocabularyInWorker')
    expect(vocab).toContain('listVocabulary(db)')
    expect(read('src/services/learning/vocab.worker.ts')).toContain('listVocabulary(db')
    expect(read('src/services/learning/vocab-worker-client.ts')).toContain(
      "new Worker(new URL('./vocab.worker.ts', import.meta.url)",
    )
  })

  it('pool install and non-reuse pack pool decoding run in a module worker', () => {
    const firstRun = read('src/services/system/first-run.ts')
    expect(firstRun).toContain('installPoolInWorker')
    expect(firstRun).toContain('installPoolFromUrl(db')
    const download = read('src/services/content/download.ts')
    expect(download).toContain('installPackWithPoolInWorker')
    expect(download).toContain('fetchWithProgress(')
    const worker = read('src/services/content/content.worker.ts')
    expect(worker).toContain('installPoolFromUrl(')
    expect(worker).toContain('JSON.parse(')
    expect(worker).toContain('installPackData(')
    expect(read('src/services/content/content-worker-client.ts')).toContain(
      "new Worker(new URL('./content.worker.ts', import.meta.url)",
    )
  })

  it('split layout selectors avoid :has() on .content (D-213)', () => {
    const patterns = read('src/ui/patterns.css')
    expect(patterns).not.toMatch(/\.content[^\n{]*:has\(/)
    for (const cls of ['content--col-b-plain', 'content--col-b', 'content--detail', 'content--packs', 'col-a--alpha']) {
      expect(patterns).toContain(cls)
    }
    const vocab = read('src/ui/pages/VocabPage.vue')
    expect(vocab).toContain('content--col-b-plain')
    expect(vocab).toContain('content--col-b')
    expect(vocab).toContain('content--detail')
    expect(vocab).toContain('col-a--alpha')
  })

  it('library reads current-pack cards by key range, uses a shared collator and caches entries', () => {
    const library = read('src/services/learning/library.ts')
    expect(library).toContain('IDBKeyRange.bound(prefix, `${prefix}\\uffff`)')
    expect(library).toContain('new Intl.Collator')
    expect(library).toContain('entriesCaches = new WeakMap<IDBDatabase, EntriesCache>()')
  })

  it('stats dashboard queries in parallel and attaches words with getMany', () => {
    const stats = read('src/services/stats.ts')
    expect(stats).toContain('Promise.all([')
    expect(stats).toContain('getMany<EntryRecord>')
    expect(stats).toContain('IDBKeyRange.bound(cardsPrefix, `${cardsPrefix}\\uffff`)')
  })

  it('stats and calendar keep large snapshots shallow', () => {
    expect(read('src/ui/pages/StatsPage.vue')).toContain('shallowRef<StatsDashboard>')
    expect(read('src/ui/components/StatsCalendar.vue')).toContain('shallowRef<MonthCalendar>')
  })

  it('pool entries are written in 500-entry batches', () => {
    expect(read('src/services/content/install.ts')).toContain('batchSize = 500')
  })
})
