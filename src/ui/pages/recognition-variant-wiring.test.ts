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
    expect(quizPage).toContain(':disabled="pickedCorrect || wrongPicks.includes(opt.value)"')
  })
})

describe('zh2en 音频口径接线（D-203）', () => {
  it('作答前不给任何发音入口（题干按钮与壳层重播都隐藏）', () => {
    expect(quizPage).toContain("v-if=\"variant !== 'listening' && audioAllowed\"")
    expect(quizPage).toContain(":right-icon=\"audioAllowed ? 'i-ph-speaker-high' : ''\"")
  })

  it('自动发音与切换题型都受 audioAllowed 约束，换词时停掉在播音频', () => {
    expect(quizPage).toContain('autoSpeak.value && audioAllowed.value')
    expect(quizPage).toContain('audio.stop()')
  })

  it('答对后播一次强化发音（缺资源时静默）', () => {
    expect(quizPage).toContain("audioPolicy.value === 'reinforce'")
    expect(quizPage).toContain('playAudio({}, true)')
  })
})

describe('识别关答对直接进入下一关（D-221）', () => {
  it('不显示答对提示，也不等待 1.4 秒', () => {
    expect(quizPage).not.toContain('答对了，继续下一个')
    expect(quizPage).not.toContain("feedback.value = 'ok'")
    expect(quizPage).not.toContain('1400')
    expect(quizPage).toContain('void goNext()')
  })
})

describe('识别关体验（D-233：去词图 / 中英随机 / 答对提示音）', () => {
  it('新词变体用稳定 seedKey 在会话内随机', () => {
    expect(quizPage).toContain('seedKey: it.key')
  })

  it('识别关不再渲染词图', () => {
    expect(quizPage).not.toContain('ill ill--stem')
  })

  it('答对时播放提示音（点击同步栈内解锁音频）', () => {
    expect(quizPage).toContain('playCorrectSound()')
    expect(quizPage).toContain('primeFeedbackSound()')
  })
})
