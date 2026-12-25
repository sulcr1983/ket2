import { describe, expect, it } from 'vitest'
import { buildZhMoreLines } from './zhMore'

describe('buildZhMoreLines', () => {
  it('drops items that repeat the primary meaning and merges same pos', () => {
    const lines = buildZhMoreLines('v. 返回；归还', [
      'n. 回来、返回、来回票、归还、报答',
      'adj. 返回、回程、报答、反向、重现',
      'v. 回来、回报、产生、反射、报告',
      '返回、归还、回去',
    ])
    expect(lines).toEqual([
      'n. 回来、来回票、报答',
      'adj. 回程、反向、重现',
      'v. 回报、产生、反射、报告',
    ])
  })

  it('drops cross-pos duplicates keeping first occurrence', () => {
    const lines = buildZhMoreLines('adj. 另一个', [
      'adj. 另外、不同、再一个、又一',
      'pron. 又一个、类似的另一个、再一个',
      '另一个',
      'prep. 另一个人',
      'det. 又一、另一',
    ])
    expect(lines).toEqual(['adj. 另外、不同、再一个、又一', 'pron. 又一个、类似的另一个', 'prep. 另一个人', 'det. 另一'])
  })

  it('merges pos-less lines when there is no pos-tagged group', () => {
    expect(buildZhMoreLines('', ['回来、归还', '回去'])).toEqual(['回来、归还、回去'])
  })

  it('returns empty for empty input and caps lines', () => {
    expect(buildZhMoreLines('v. 跑', [])).toEqual([])
    const lines = buildZhMoreLines('', ['a. 甲', 'b. 乙', 'c. 丙'], { maxLines: 2 })
    expect(lines).toHaveLength(2)
  })
})
