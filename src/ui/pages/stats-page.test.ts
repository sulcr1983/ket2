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

  it('opens all four module tabs with real data and no locked placeholder (D-209)', () => {
    expect(page).toContain('role="tablist"')
    expect(page).toContain('stats-module')
    expect(page).not.toContain('统计即将开放')
    expect(page).not.toContain('stats-locked')
    expect(page).toContain('moduleKpis')
    expect(page).toContain('各题型得分')
    // 没有记录时如实说明，不放空图表、不造零值以外的东西
    expect(page).toContain('这段时间还没有')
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
    // D-251：统计页不再放入口型卡片（词汇表 / 宠物）；动作卡只保留数据下钻。
    expect(page).not.toContain('pet-card')
    expect(page).not.toContain('entry__name">词汇表')
    expect(page).not.toContain('@click="kpiCards"')
  })

  it('states the stats scope and freshness honestly', () => {
    expect(page).toContain('刷题和浏览不计入')
    expect(page).toContain('用时缺失不估算')
    expect(page).toContain('统计截至 {{ generatedTime }}')
    expect(page).toContain('数据仅存本机')
  })

  it('keeps the today bar independent of the selected range (D-246)', () => {
    expect(page).toContain('今日新学')
    expect(page).toContain('今日复习')
    expect(page).toContain('今日正确率')
    expect(page).toContain('今日用时')
    expect(page).toContain('todayStudyTimeMs')
    expect(page).toContain('dashboard?.dayStreak')
  })

  it('renders Anki-style analytics and a 12-month heatmap (D-246)', () => {
    expect(page).toContain('activeDays')
    expect(page).toContain('trendDatasets')
    expect(page).toContain('stats-heat__grid--year')
    // D-251：热力格改为只读（避免 10px 按钮触碰目标），日详情由下方学习日历承担。
    expect(page).not.toContain('openDay(cell.dayKey)')
    expect(page).not.toContain('<StatsDayDetail')
    expect(page).toContain('单日最高')
    expect(page).toContain('未来 14 天待复习')
    expect(page).toContain('forecastDayHasData')
    expect(page).toContain('未来 14 天没有新到期的卡片')
    expect(page).toContain('日均')
    expect(page).toContain('复习留存率')
    expect(page).toContain('答题结果')
    expect(page).toContain('复习间隔分布')
    expect(page).toContain('记忆稳定性')
    expect(page).toContain('<StatsChart')
  })

  it('keeps the side column focused on statistics (D-251)', () => {
    expect(page).toContain('class="stats-side"')
    expect(page).toContain('<StatsCalendar :pack-id="selectedPackId" />')
    expect(page).toContain('词汇掌握')
    expect(page).toContain('掌握率')
    expect(page).toContain('未学习')
    expect(page).toContain('需要关注')
    expect(page).not.toContain('pet-card')
    expect(page).not.toContain('<PetHouse')
    expect(page).not.toContain('entry__name">词汇表')
  })

  it('uses user-facing copy instead of internal FSRS/English jargon (D-251)', () => {
    expect(page).not.toContain('FSRS')
    expect(page).not.toContain('Again')
    expect(page).not.toContain('Good')
    expect(page).not.toContain('scheduled_days')
    expect(page).toContain('答对')
    expect(page).toContain('答错')
    expect(page).toContain('熟练')
    expect(page).toContain('短期')
  })

  it('keeps the six-item nav clickable now that all four modules are online (D-179)', () => {
    expect(tabbar).toContain("name: 'home'")
    expect(tabbar).toContain("name: 'words'")
    expect(tabbar).toContain("name: 'exam'")
    expect(tabbar).toContain("name: 'reading'")
    expect(tabbar).toContain("name: 'speaking'")
    expect(tabbar).toContain("name: 'stats'")
    // 读课文（T-156）与口语（T-160）都已上线：导航不再有锁定占位，路由都已登记
    expect(tabbar).not.toContain('locked: true')
    expect(router).toContain("name: 'exam'")
    expect(router).toContain("name: 'reading'")
    expect(router).toContain("name: 'speaking'")
    expect(router).not.toContain("name: 'passage'")
  })
})
