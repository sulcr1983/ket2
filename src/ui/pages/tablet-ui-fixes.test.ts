import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), 'utf8')

describe('tablet legibility & listening-match balance (D-330)', () => {
  it('keeps wrong/correct option colors when the option is disabled', () => {
    const components = read('src/ui/components.css')
    // 禁用灰只作用于普通禁用项，不得洗掉答对/答错语义色（答错即 disabled）
    expect(components).toMatch(/\.opt:disabled:not\(\.is-wrong\):not\(\.is-correct\) \{/)
    expect(components).not.toMatch(
      /\.opt:disabled\s*\{\s*opacity: 1;\s*background: var\(--color-surface-sunken\);\s*color: var\(--color-text-subtle\);/,
    )
    // 语义容器仍在（红底红字 / 绿底深绿字）
    expect(components).toMatch(
      /\.opt\.is-wrong \{[\s\S]{0,160}background: var\(--color-state-danger-container\);[\s\S]{0,120}color: var\(--color-on-danger\);/,
    )
    expect(components).toMatch(
      /\.opt\.is-correct \{[\s\S]{0,160}background: var\(--color-accent-mint-container\);[\s\S]{0,120}color: var\(--color-primary-deep\);/,
    )
    // 字母徽标跟随语义色：真题 .opts--single 在 components.css，小屏四色徽标在 patterns.css 同容器块后声明
    expect(components).toMatch(
      /\.opts--single \.opt\.is-wrong \.opt__key \{\s*background: var\(--color-danger-container-strong\);\s*color: var\(--color-on-danger\);/,
    )
    expect(components).toMatch(
      /\.opts--single \.opt\.is-correct \.opt__key \{\s*background: var\(--color-primary-container\);\s*color: var\(--color-primary-deep\);/,
    )
    const patterns = read('src/ui/patterns.css')
    expect(patterns).toMatch(
      /\.opt\.is-wrong \.opt__key \{[\s\S]{0,120}background: var\(--color-danger-container-strong\);[\s\S]{0,80}color: var\(--color-on-danger\);/,
    )
    expect(patterns).toMatch(
      /\.opt\.is-correct \.opt__key \{[\s\S]{0,120}background: var\(--color-primary-container\);[\s\S]{0,80}color: var\(--color-primary-deep\);/,
    )
  })

  it('listening-match board is symmetric on tablet (equal halves, aligned card)', () => {
    const components = read('src/ui/components.css')
    // 768+ 棋盘左右两列等宽（不再 固定 70px 左列 + 36%/44% 右列）
    expect(components).toMatch(
      /@container app \(min-width: 768px\) \{[\s\S]*?\.lm-card \{ grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); gap: var\(--space-5\); padding: var\(--space-5\); \}/,
    )
    expect(components).toContain('.lm-col--right { grid-column: 2; }')
    // 主卡吃满主列高度，与右侧栏卡片底部对齐
    expect(components).toMatch(/\.lm-layout \{[^}]*align-items: stretch;/)
    expect(components).toContain('.lm-main-col > .lm-card { flex: 1 1 auto; }')
    // 旧的不对称三列已移除
    expect(components).not.toContain('minmax(0, 44%)')
    expect(components).not.toContain('minmax(0, 36%)')
  })

  it('landscape exam side column scrolls so the full explain is reachable (D-331)', () => {
    const patterns = read('src/ui/patterns.css')
    // 横屏 .learn-main:has(.qcard) 是 overflow: hidden；右栏必须自己可滚，否则看解析被裁下半截
    expect(patterns).toMatch(
      /\.learn-col:has\(> \.qcard\) > \.qcard__side \{[\s\S]{0,220}max-height: 100%;[\s\S]{0,120}overflow-y: auto;/,
    )
  })

  it('portrait tablet listening-match is single column, chunky and centered (D-331 / D-332)', () => {
    const components = read('src/ui/components.css')
    const at768 = components.indexOf('@container app (min-width: 768px) {', components.indexOf('.lm-screen {'))
    const atPortrait = components.indexOf('@container app (min-width: 768px) and (max-width: 1023px) {', at768)
    const at1024 = components.indexOf('@container app (min-width: 1024px) and (orientation: landscape) {', atPortrait)
    expect(at768).toBeGreaterThan(-1)
    expect(atPortrait).toBeGreaterThan(at768)
    expect(at1024).toBeGreaterThan(atPortrait)
    const block768 = components.slice(at768, atPortrait)
    // 768 块不再隐藏顶部工具/状态行、不再展示右侧栏（竖屏改单列）
    expect(block768).not.toContain('.lm-status--main { display: none; }')
    expect(block768).not.toContain('.lm-head-tools { display: none; }')
    expect(block768).not.toContain('.lm-side { display: flex; }')
    expect(block768).toContain('.lm-layout { display: flex; flex-direction: column;')
    const portrait = components.slice(atPortrait, at1024)
    // D-332：紧凑积木式居中（不再纵向拉伸、不再 space-evenly 撑大间距）
    expect(portrait).toContain('--lm-row: calc(var(--tap-opt) * 2 + var(--space-2));')
    expect(portrait).toContain('justify-content: safe center;')
    expect(portrait).toContain('flex: 0 0 auto;')
    expect(portrait).toContain('.lm-word { font-size: var(--fs-h1); }')
    expect(portrait).not.toContain('justify-content: space-evenly;')
    const block1024 = components.slice(at1024)
    expect(block1024).toContain('.lm-status--main { display: none; }')
    expect(block1024).toContain('.lm-head-tools { display: none; }')
    expect(block1024).toContain('.lm-side { display: flex; }')
    expect(block1024).toMatch(
      /\.lm-layout \{ display: grid; grid-template-columns: minmax\(0, 1fr\) calc\(var\(--tap-opt\) \* 3 \+ var\(--space-4\)\);/,
    )
  })
})
