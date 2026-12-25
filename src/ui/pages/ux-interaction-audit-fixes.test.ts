import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8')

/**
 * UX 交互审计问题修复（D-222 / T-180）
 *
 * 对应诊断报告 Top 5 + 次要项：
 * 1. 工程术语清除（错题本 / 背词设置 / 我的 / 跳过提示 / 口语）
 * 2. 读课文逐词命中高度 ≥44px
 * 3. 口语对话页唯一主操作（麦克风）
 * 4. 模块首页卸载入口带文字
 * 5. 词汇表首字母筛选默认折叠
 * 6. 词库商店状态词统一 + 标题不截断
 * 7. 额度按钮带名词 + 跳过提示统一
 * 文档同步断言：spec 12 / 14 必须记录同一口径，避免代码和文档脱离。
 */
describe('ux interaction audit fixes (D-222 / T-180)', () => {
  const components = read('src/ui/components.css')
  const tokens = read('src/ui/tokens.css')
  const spec12 = read('docs/spec/12-前端UI设计.md')
  const spec14 = read('docs/spec/14-UI设计规范.md')

  it('removes engineering jargon from user-visible copy', () => {
    const wrongbook = read('src/ui/pages/WrongbookPage.vue')
    expect(wrongbook).not.toContain('MVP-1')
    expect(wrongbook).toContain('目前这里只显示背单词的错题')

    const wordSettings = read('src/ui/pages/WordSettingsPage.vue')
    for (const jargon of ['唯一评分点', '讯飞评分，失败可降级', '设置如何生效', '优先级：任务内临时修改']) {
      expect(wordSettings).not.toContain(jargon)
    }
    expect(wordSettings).toContain('必开；只有这一关判对错')
    expect(wordSettings).toContain('语音打分；打不了分会自动跳过')

    const me = read('src/ui/pages/MePage.vue')
    for (const jargon of ['申请持久化', '尚未持久化', '持久化已开启', '持久化状态未知', '自检', '讯飞密钥', '朗读降级']) {
      expect(me).not.toContain(jargon)
    }
    expect(me).toContain('检查本机数据')
    expect(me).toContain('开启长期保留')
    expect(me).toContain('长期保留已开启')
    expect(me).toContain('配置讯飞语音评测')
    expect(me).toContain('填写讯飞 AppID / APIKey / APISecret 后口语才计分；不配置也能正常学。')
  })

  it('unifies the skip hint and keeps the no-confirmation contract', () => {
    const hint = '跳过会把这个词放进错题本，先不算答错；不影响本次进度。'
    const shell = read('src/ui/components/LearnShell.vue')
    const spell = read('src/ui/pages/SpellPage.vue')
    expect(shell).toContain(hint)
    expect(spell).toContain(hint)
    expect(shell).not.toContain('稍后可以重刷')
    expect(spell).not.toContain('不计错次；不影响本次进度')
    expect(shell).toContain('aria-describedby="learn-skip-hint"')
    expect(spell).toContain('aria-describedby="spell-skip-hint"')
  })

  it('shows a single read-only status line without in-session quota buttons', () => {
    const shell = read('src/ui/components/LearnShell.vue')
    expect(shell).toContain('class="meta learn-status"')
    expect(shell).toContain('今日新词 剩')
    expect(shell).not.toContain('−1')
    expect(shell).not.toContain('+1')
    expect(shell).not.toContain('adjustQuota')
    expect(shell).not.toContain('learn-quota')
    expect(shell).not.toContain('quotaOpen')
  })

  it('enlarges the reading word hit area without breaking inline layout', () => {
    expect(tokens).toContain('--lh-prose: 2.2;')
    expect(components).toMatch(/\.sent__w \{[\s\S]*?padding: 6px 3px;[\s\S]*?margin: -6px 1px;/)
    expect(spec14).toContain('--lh-prose: 2.2')
    // 打开页面从正文顶部开始，不自动滚到当前句（切句/播放跟随保留）
    const reader = read('src/ui/pages/ReadingReaderPage.vue')
    expect(reader).not.toMatch(/await nextTick\(\)\s*scrollToCurrent\(\)/)
    expect(reader).toContain('void nextTick(scrollToCurrent)')
    expect(read('docs/spec/04-阅读.md')).toContain('进入页面从正文顶部开始')
  })

  it('keeps a single primary action on the speaking turn page', () => {
    const session = read('src/ui/pages/SpeakingSessionPage.vue')
    expect(session).toContain('const micOnly = computed(')
    expect(session).toContain('v-if="!micOnly"')
    expect(session).toContain(':class="{ grow: micOnly }"')
    expect(session).not.toContain("return '开始说'")
    expect(session).not.toContain("return '停止并提交'")
    expect(session).toContain("aria-label=\"开始录音\"")
    expect(session).toContain("aria-label=\"停止录音\"")
  })

  it('labels the uninstall entry on all three module home pages', () => {
    for (const [page, label] of [
      ['ExamHomePage.vue', '卸载题库'],
      ['ReadingHomePage.vue', '卸载课文包'],
      ['SpeakingHomePage.vue', '卸载口语包'],
    ]) {
      const source = read(`src/ui/pages/${page}`)
      expect(source, page).not.toMatch(/class="iconbtn[^"]*"[\s\S]{0,120}aria-label="卸载/)
      expect(source, page).toMatch(
        new RegExp(`class="btn btn--secondary btn--sm"[\\s\\S]{0,160}aria-label="${label}"[\\s\\S]{0,160}i-ph-trash"[\\s\\S]{0,80}卸载`),
      )
    }
  })

  it('collapses the vocabulary alphabet bar by default and expands all letters on demand', () => {
    const vocab = read('src/ui/pages/VocabPage.vue')
    expect(vocab).toContain('const alphaOpen = ref(false)')
    expect(vocab).toContain(':aria-expanded="alphaOpen"')
    expect(vocab).toContain('aria-controls="vocab-alpha-bar"')
    expect(vocab).toContain('首字母：{{ letter || \'全部\' }}')
    expect(vocab).toContain('v-if="alphaOpen"')
    expect(vocab).toContain('id="vocab-alpha-bar"')
    expect(vocab).toContain('function pickLetter(')
    expect(vocab).toContain(':aria-pressed="letter === l"')
    expect(vocab).toContain(':aria-pressed="letter === \'\'"')
    // 全部字母仍在展开区渲染，不改成横滑或下拉原生 select
    expect(vocab).toContain('v-for="l in letters"')
    // D-293：首字母支持 0-9 与其他符号（#）
    expect(vocab).toContain('function alphaKey(')
    expect(vocab).toContain("return '#'")
    expect(vocab).toContain("l === '#' ? '其他' : l")
  })

  it('unifies pack store status words and stops truncating pack names', () => {
    const packs = read('src/ui/pages/PacksPage.vue')
    expect(packs).toContain("['installed', '已安装']")
    expect(packs).toContain("['available', '未安装']")
    expect(packs).toContain("text: '使用中'")
    expect(packs).toContain('已安装 {{ g.installed }}/{{ g.total }}')
    for (const oldWord of ['已下载', '可下载', '正在使用', '未下载']) {
      expect(packs).not.toContain(oldWord)
    }
    expect(components).toContain('D-222：词库商店卡片标题不再单行省略')
    expect(components).not.toMatch(/\.pack-card__main \.pack__name \{[^}]*white-space:\s*nowrap/)
  })

  it('fixes tablet layout defects (D-223)', () => {
    const patterns = read('src/ui/patterns.css')
    expect(patterns).toContain('D-223：词汇表列宽重分配')
    expect(patterns).toMatch(/\.content--split\.content--col-b-plain\.content--vocab \{[\s\S]*?minmax\(220px, 250px\) minmax\(0, 1fr\)/)
    expect(patterns).toMatch(/\.content--split\.content--col-b\.content--detail\.content--vocab \{[\s\S]*?minmax\(180px, 220px\) minmax\(0, 1fr\) minmax\(220px, 240px\)/)
    expect(patterns).toContain('.content--split.content--col-b.content--detail.content--packs {')
    expect(patterns).toMatch(/\.learn-main > \.learn-wrap:has\(> \.col-b--detail\) \{[\s\S]{0,120}minmax\(0, 1fr\) minmax\(200px, 240px\)/)
    const vocab = read('src/ui/pages/VocabPage.vue')
    expect(vocab).toContain('content--vocab')
    expect(vocab).toContain('<div class="row row--wrap" role="group" aria-label="筛选">')
    // 统计洞察区不再双列（避免「最近 30 天」标题竖排）
    expect(components).not.toContain('grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr)')
    expect(components).toContain('D-223：统计主列在平板/桌面只有 360–430px')
    expect(components).toMatch(/\.pet-card \.btn \{[^}]*white-space: nowrap/)
    expect(patterns).toMatch(/D-223：768 竖屏右栏 293px[\s\S]*?\.content--home \.pet-card \.stars \{[\s\S]*?display: none/)
    // D-227 审计：横屏 stats-today 从实底改为玻璃卡，保留 D-223 的压 hero 对比目标
    expect(patterns).toMatch(/D-223：1024 横屏 \.content--float[\s\S]*?\.content--stats \.stats-today \{[\s\S]*?background: var\(--glass-gloss\), var\(--glass-fill\)/)
    expect(read('src/ui/pages/MePage.vue')).toContain('class="grow stack stack--sm"')
    expect(spec14).toContain('D-223 平板布局修正')
  })

  it('keeps spec 12 and spec 14 in sync with the fixes', () => {
    expect(spec12).toContain('D-222')
    expect(spec14).toContain('D-222')
    expect(spec12).toContain('已安装')
    expect(spec12).toContain('首字母：')
    expect(spec14).toContain('首字母')
  })
})
