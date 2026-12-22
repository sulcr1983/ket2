import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

describe('T-105 stats and rewards wiring (D-209)', () => {
  const stats = read('src/ui/pages/StatsPage.vue')
  const home = read('src/ui/pages/HomePage.vue')
  const calendar = read('src/ui/components/StatsCalendar.vue')
  const dayDetail = read('src/ui/components/StatsDayDetail.vue')
  const petHouse = read('src/ui/components/PetHouse.vue')
  const examSession = read('src/ui/pages/ExamSessionPage.vue')
  const examReport = read('src/ui/pages/ExamReportPage.vue')
  const speakingSession = read('src/ui/pages/SpeakingSessionPage.vue')
  const speakingResult = read('src/ui/pages/SpeakingResultPage.vue')

  it('opens all four module tabs with real data and drops the placeholder', () => {
    expect(stats).not.toContain('即将开放')
    expect(stats).not.toContain('stats-locked')
    expect(stats).toContain('moduleKpis')
    expect(stats).toContain('各题型得分')
  })

  it('shows the month calendar with a daily detail on every tab', () => {
    expect(stats).toContain('<StatsCalendar :pack-id="selectedPackId" />')
    expect(calendar).toContain('getMonthCalendar')
    expect(calendar).toContain('<StatsDayDetail')
    // 每日详情独立成 StatsDayDetail，由学习日历打开（年热力图只读，D-251）。
    expect(dayDetail).toContain('getDayDetail')
    expect(dayDetail).toContain('未计时')
  })

  it('opens the pet house from home; stats stays focused on statistics (D-251)', () => {
    expect(home).toContain('<PetHouse')
    expect(home).toContain('applyPetUnlocks')
    expect(home).toContain('宠物小屋')
    expect(stats).not.toContain('<PetHouse')
    expect(stats).not.toContain('宠物小屋')
    expect(petHouse).toContain('equipPetItem')
    expect(petHouse).toContain('getPetShop')
  })

  it('settles quiz and speaking with idempotent opIds and shows the reward', () => {
    for (const page of [examSession, examReport, speakingSession, speakingResult]) {
      expect(page).toContain('settleSession(db, {')
      expect(page).toContain('_settle`')
    }
    expect(examSession).toContain("kind: 'quiz'")
    expect(examReport).toContain("kind: 'quiz'")
    expect(speakingSession).toContain("kind: 'speaking'")
    expect(speakingResult).toContain("kind: 'speaking'")
    expect(examReport).toContain('本次奖励')
    expect(speakingResult).toContain('本次奖励')
  })
})
