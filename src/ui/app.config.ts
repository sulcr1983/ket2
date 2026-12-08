/**
 * Nuxt UI v4 配置（纯 Vite 插件模式）
 * 依据：docs/spec/14-UI设计规范.md §7 落地映射
 *
 * 令牌单源：src/ui/tokens.css。这里只做「把 CSS 变量喂给 Nuxt UI」的桥接，
 * 不在这里写任何色值——否则又变成两套真源。
 */
export default {
  ui: {
    colors: {
      // 主色指向品牌墨玉色阶（--c-brand-50..950）
      primary: 'brand',
      // 中性色指向雾灰绿阶（--c-neutral-50..950）
      neutral: 'neutral',
      // 语义色沿用 Nuxt UI 默认名，映射到项目已有的强调色
      success: 'mint',
      warning: 'amber',
      error: 'coral',
      info: 'sky',
    },
    // 圆角与项目令牌对齐（--radius-*）
    radius: {
      sm: 'var(--radius-ctl)',
      md: 'var(--radius-row)',
      lg: 'var(--radius-card)',
    },
  },
}
