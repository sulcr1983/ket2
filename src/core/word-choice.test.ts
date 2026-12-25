import { describe, expect, it } from 'vitest'
import { buildWordChoiceOptions, meaningSegments, type WordChoiceCandidate } from './word-choice'

const c = (eid: string, w: string, zh = ''): WordChoiceCandidate => ({ eid, w, zh })

describe('meaningSegments', () => {
  it('splits and strips pos prefix', () => {
    expect([...meaningSegments('n. 苹果、苹果树; 苹果公司')]).toEqual(['苹果', '苹果树', '苹果公司'])
  })
})

describe('buildWordChoiceOptions', () => {
  it('contains answer + 3 distractors, no duplicate words, no shared meaning', () => {
    const answer = c('a', 'apple', 'n. 苹果')
    const others = [c('b', 'apply', 'v. 申请'), c('c', 'apple2', 'n. 苹果'), c('d', 'apron', 'n. 围裙'), c('e', 'arrow', 'n. 箭'), c('f', 'ant', 'n. 蚂蚁')]
    const out = buildWordChoiceOptions(answer, others, 'audio', 7)
    expect(out).toHaveLength(4)
    const values = out.map((o) => o.value)
    expect(values).toContain('apple')
    expect(new Set(values.map((v) => v.toLowerCase())).size).toBe(values.length)
    expect(values).not.toContain('apple2') // 同义被排除
  })

  it('is deterministic for same seed', () => {
    const a = c('a', 'cat')
    const others = [c('b', 'car'), c('c', 'cup'), c('d', 'dog'), c('e', 'cow')]
    expect(buildWordChoiceOptions(a, others, 'picture', 3).map((o) => o.value)).toEqual(
      buildWordChoiceOptions(a, others, 'picture', 3).map((o) => o.value),
    )
  })

  it('handles too few distractors gracefully', () => {
    expect(buildWordChoiceOptions(c('a', 'cat'), [c('b', 'dog')], 'audio', 1)).toHaveLength(2)
  })
})
