import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

describe('MVP-1 medium fixes wiring', () => {
  it('listening fallback checks media wordAudio and playback failure', () => {
    const quiz = read('src/ui/pages/QuizPage.vue')
    expect(quiz).toContain("audioState.value === 'failed'")
    expect(quiz).toContain('Boolean(media.value.wordAudio)')
  })

  it('vocabulary detail offers 加入复习 as a drill route', () => {
    // D-242 修订：详情抽成 WordDetailPanel，由独立单词详情页承载；drill 路由在详情页
    const panel = read('src/ui/components/WordDetailPanel.vue')
    const detail = read('src/ui/pages/WordDetailPage.vue')
    expect(panel).toContain('加入复习')
    expect(detail).toContain("kind: 'drill', eids: v.eid")
    expect(detail).toContain('<WordDetailPanel')
  })

  it('wrongbook copy matches 3-strike threshold and packs default to catalog order', () => {
    expect(read('src/ui/pages/WrongbookPage.vue')).not.toContain('拼写错 5 次')
    const packs = read('src/ui/pages/PacksPage.vue')
    expect(packs).toContain('(a.order ?? 0) - (b.order ?? 0)')
    expect(packs).toContain('b.updatedAt ?? b.installedAt')
  })

  it('reward page navigates directly to the next part when available', () => {
    const reward = read('src/ui/pages/RewardPage.vue')
    expect(reward).toContain('nextPartId')
    expect(reward).toContain("query: { kind: 'new', part: nextPartId.value }")
  })

  it('first-run pool install writes entries in batches', () => {
    const install = read('src/services/content/install.ts')
    const body = install.slice(install.indexOf('export async function installPoolFromUrl'))
    expect(body).toContain('writeEntriesInBatches(entries, pool.entries')
  })
})
