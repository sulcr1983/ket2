import { describe, expect, it } from 'vitest'
import { ZH_GLOSS_MAX_CHARS, cleanZhGloss, shortZhOf } from './zh-gloss'

describe('cleanZhGloss', () => {
  it('去掉常见词性前缀，只留中文释义', () => {
    expect(cleanZhGloss('n. 选择')).toBe('选择')
    expect(cleanZhGloss('adj. 危险的')).toBe('危险的')
    expect(cleanZhGloss('adj. 感兴趣的')).toBe('感兴趣的')
    expect(cleanZhGloss('adv. 立即')).toBe('立即')
    expect(cleanZhGloss('n. 设备')).toBe('设备')
    expect(cleanZhGloss('v. 服务')).toBe('服务')
    expect(cleanZhGloss('a. 大的')).toBe('大的')
    expect(cleanZhGloss('abbr. 美国')).toBe('美国')
    expect(cleanZhGloss('pl. 儿童')).toBe('儿童')
    expect(cleanZhGloss('det. 这个')).toBe('这个')
  })

  it('组合词性前缀也能剥掉', () => {
    expect(cleanZhGloss('n. v. 测试')).toBe('测试')
    expect(cleanZhGloss('n./v. 测试')).toBe('测试')
    expect(cleanZhGloss('(n.) 测试')).toBe('测试')
    expect(cleanZhGloss('[adj.] 安静的')).toBe('安静的')
  })

  it('短语与 & 连接的复合词性前缀整体剥掉', () => {
    expect(cleanZhGloss('phr v. 出故障')).toBe('出故障')
    expect(cleanZhGloss('phr v. 查明、弄清楚')).toBe('查明')
    expect(cleanZhGloss('n&a. 佛洛伊德学说').startsWith('佛洛伊德')).toBe(true)
    expect(cleanZhGloss('vt&vi. 停止')).toBe('停止')
    expect(cleanZhGloss('a&ad. 远的')).toBe('远的')
    expect(cleanZhGloss('n & v. 倒退，退步')).toBe('倒退')
    expect(cleanZhGloss('n v&n. 呻吟，呻吟着表示')).toBe('呻吟')
    expect(cleanZhGloss('n pl. 很长时间')).toBe('很长时间')
  })

  it('多义项取第一个', () => {
    expect(cleanZhGloss('v. 改善；提高')).toBe('改善')
    expect(cleanZhGloss('n. 大修道院，大寺院')).toBe('大修道院')
    expect(cleanZhGloss('几个、少数')).toBe('几个')
    expect(cleanZhGloss('一些、 一点点、 一点儿、 稍微、 些许')).toBe('一些')
    expect(cleanZhGloss('v. 教唆, 煽动, 帮助, 支持')).toBe('教唆')
  })

  it('去掉括号补充和首尾标点 / 省略号', () => {
    expect(cleanZhGloss('art. 一（个）')).toBe('一')
    expect(cleanZhGloss('n. 苹果 [植] 果实')).toBe('苹果')
    expect(cleanZhGloss('一对...、 三两个...')).toBe('一对')
    expect(cleanZhGloss('n. 选择；')).toBe('选择')
    expect(cleanZhGloss('（使）变大')).toBe('变大')
  })

  it('没有前缀的中文原样保留', () => {
    expect(cleanZhGloss('苹果')).toBe('苹果')
    expect(cleanZhGloss(' 苹果 ')).toBe('苹果')
  })

  it('空字符串与纯符号不产出空结果以外的内容', () => {
    expect(cleanZhGloss('')).toBe('')
    expect(cleanZhGloss('   ')).toBe('')
    expect(cleanZhGloss('n.')).toBe('n.')
    expect(cleanZhGloss('……')).toBe('……')
  })

  it('超长义项截到上限字数', () => {
    const long = '披着羊皮的狼，伪装好友的敌人'
    expect(Array.from(cleanZhGloss(long)).length).toBe(ZH_GLOSS_MAX_CHARS)
    expect(cleanZhGloss(long)).toBe('披着羊皮的狼')
    expect(cleanZhGloss('n. 一个非常非常长的中文释义')).toBe('一个非常非常')
  })
})

describe('shortZhOf', () => {
  it('优先 zh，回退 kidZh，并做清洗', () => {
    expect(shortZhOf({ zh: 'n. 选择', kidZh: '挑' })).toBe('选择')
    expect(shortZhOf({ kidZh: 'v. 改善；提高' })).toBe('改善')
    expect(shortZhOf({ zh: '  adj. 危险的  ' })).toBe('危险的')
  })

  it('两者都没有返回空串', () => {
    expect(shortZhOf({})).toBe('')
    expect(shortZhOf({ zh: '   ' })).toBe('')
  })
})
