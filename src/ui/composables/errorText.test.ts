import { describe, expect, it } from 'vitest'
import { userText } from './errorText'

describe('userText（docs/spec/15 §10 错误码 → 文案）', () => {
  it('整句匹配', () => {
    expect(userText(new Error('no target word pack'))).toBe('还没有选词库，先去词库商店选一个。')
    expect(userText(new Error('unsupported backup format'))).toBe('这不是小S英语的备份文件。')
    expect(userText('pack sha256 mismatch')).toBe('安装失败：文件校验不过，可以再试一次。')
  })

  it('固定前缀匹配（带参数）', () => {
    expect(userText(new Error('pack not installed: ket-core-parts'))).toBe('这个词库还没安装，先去词库商店装一下。')
    expect(userText(new Error('eid not covered by pack: e_p5ggyind'))).toBe('当前词库没有这个词。')
    expect(userText(new Error('quiz session not found: qs_x'))).toBe('这份练习已经不在本机了。')
    expect(userText(new Error('reading passage not found: cefr-a2-1-s2'))).toBe('这篇课文已经不在本机了。')
    expect(userText(new Error('speaking scene version mismatch: sp-p1-01'))).toBe(
      '这个场景刚更新过，重新开始就能继续练。',
    )
    expect(userText(new Error('speaking session not found: sp_x'))).toBe('这次对话已经不在本机了。')
    expect(userText(new Error('speaking session has unanswered turns'))).toBe('还有几轮没走完，先答完再完成。')
    expect(userText(new Error('fetch failed 404: /content/x.json'))).toBe('网络没连上，可以再试一次。')
    expect(userText(new Error('pack contract: pack.modules must include words'))).toBe(
      '内容包文件已损坏，不要重试同一个版本。',
    )
  })

  it('未知英文 message 回退到兜底文案，不漏原文', () => {
    expect(userText(new Error('something went wrong'))).toBe('操作没成功，可以再试一次。')
    expect(userText(new Error('something went wrong'), '保存失败')).toBe('保存失败')
    expect(userText(undefined)).toBe('操作没成功，可以再试一次。')
    expect(userText({})).toBe('操作没成功，可以再试一次。')
  })

  it('已经是中文的提示原样返回', () => {
    expect(userText(new Error('数据库还没准备好'))).toBe('数据库还没准备好')
  })
})
