import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const page = readFileSync(resolve(root, 'src/ui/pages/StatsPage.vue'), 'utf8')
const service = readFileSync(resolve(root, 'src/services/stats.ts'), 'utf8')
const tabbar = readFileSync(resolve(root, 'src/ui/components/AppTabbar.vue'), 'utf8')
const router = readFileSync(resolve(root, 'src/shell/router.ts'), 'utf8')

describe('stats page module tabs', () => {
  it('renders four modules in blueprint order', () => {
    const ids = ["id: 'words'", "id: 'exam'", "id: 'reading'", "id: 'speaking'"]
    const positions = ids.map((id) => service.indexOf(id))
    expect(positions.every((index) => index >= 0)).toBe(true)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))

    const labels = ["label: '背单词'", "label: '真题'", "label: '读课文'", "label: '口语'"]
    const labelPositions = labels.map((label) => service.indexOf(label))
    expect(labelPositions.every((index) => index >= 0)).toBe(true)
    expect(labelPositions).toEqual([...labelPositions].sort((a, b) => a - b))
  })

  it('marks locked modules and shows planned metrics instead of zeros', () => {
    expect(page).toContain('role="tablist"')
    expect(page).toContain('stats-module')
    expect(page).toContain('is-locked')
    expect(page).toContain('plannedMetrics')
    expect(page).toContain('统计即将开放')
    expect(page).toContain('现在不显示 0 或假数据')
  })

  it('keeps the stats page free of scoped styles', () => {
    expect(page).not.toContain('<style scoped')
    expect(page).not.toContain('<style')
  })

  it('links mastery rows to the matching vocabulary filter', () => {
    expect(page).toContain('v-for="row in masteryRows"')
    expect(page).toContain('@click="goVocab(row.bucket)"')
    expect(page).toContain('filters.bucket.value = bucket')
    expect(page).toContain("router.push({ name: 'vocab' })")
  })

  it('reuses one sheet for all attention metrics with both destinations', () => {
    expect(page).toContain("import SheetShell from '@/ui/components/SheetShell.vue'")
    expect(page).toContain('openSheet(card.mode)')
    expect(page).toContain('sheetItems')
    expect(page).toContain('去错题本')
    expect(page).toContain('去词汇表')
    expect(page).not.toContain("name: 'statsDetail'")
  })

  it('only actionable cards are buttons', () => {
    expect(page).toContain('<div v-for="card in kpiCards" :key="card.key" class="card"')
    expect(page).toContain('v-for="card in attentionCards"')
    expect(page).toContain('class="card stats-attention"')
    expect(page).toContain('v-for="row in masteryRows"')
    expect(page).toContain('class="card card--row pet-card"')
    expect(page).not.toContain('@click="kpiCards"')
  })

  it('states the stats scope and freshness honestly', () => {
    expect(page).toContain('刷题和浏览不计入')
    expect(page).toContain('用时缺失不估算')
    expect(page).toContain('统计截至 {{ generatedTime }}')
    expect(page).toContain('数据仅存本机')
  })

  it('keeps future modules out of the bottom nav and router', () => {
    expect(tabbar).toContain("name: 'home'")
    expect(tabbar).toContain("name: 'words'")
    expect(tabbar).toContain("name: 'stats'")
    expect(tabbar).not.toContain("name: 'exam'")
    expect(tabbar).not.toContain("name: 'reading'")
    expect(tabbar).not.toContain("name: 'speaking'")
    expect(router).not.toContain("name: 'exam'")
    expect(router).not.toContain("name: 'passage'")
    expect(router).not.toContain("name: 'speaking'")
  })
})
