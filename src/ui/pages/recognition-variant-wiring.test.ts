import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const quizPage = readFileSync(resolve(process.cwd(), 'src/ui/pages/QuizPage.vue'), 'utf8')
const sessionCore = readFileSync(resolve(process.cwd(), 'src/core/session.ts'), 'utf8')

describe('recognition variant wiring (D-170)', () => {
  it('passes the real FSRS reps into the variant policy', () => {
    expect(quizPage).toContain('reps: item.value?.card?.reps')
    // 旧注释承认“SessionCard 不含 reps”，正是 zh2en 从未生效的原因，不能回退
    expect(quizPage).not.toContain('SessionCard 是队列精简视图，不含 FSRS 的 reps')
  })

  it('exposes reps on the session card view', () => {
    expect(sessionCore).toContain('reps?: number')
  })

  it('disables a wrong option after the first wrong pick (spec 01 §3.2)', () => {
    expect(quizPage).toContain(':disabled="pickedCorrect || wrongPicks.includes(opt)"')
  })
})
