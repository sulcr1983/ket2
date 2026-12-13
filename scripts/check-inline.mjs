#!/usr/bin/env node
/**
 * 页面内联样式门禁（D-163）
 *
 * 为什么需要它：`check:classes` 只校验「类名是否已登记」，
 * `check:css` 只校验 CSS 文件本身。两者都**不看页面里的 `style` 属性**，
 * 于是新增页面可以直接写 `style="font-size: 20px; padding: 16px"` 绕过整套令牌，
 * 这就是「新增一个页面又硬编码」的实际入口。
 *
 * 规则：`.vue` 里的内联样式只允许 **CSS 自定义属性**（`--x: value`），
 * 以及极少数确需动态计算的渲染属性（白名单见 STATE_PROPS）。
 * 任何布局/视觉属性（font-size / padding / color / width / display 等）
 * 写在内联样式里都判失败——它们必须回到 tokens.css 或 components.css。
 *
 * 用法：node scripts/check-inline.mjs
 * 失败：出现非自定义属性的内联声明时退出码 1。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

const root = process.cwd()
const UI = resolve(root, 'src', 'ui')

/**
 * 允许出现在内联样式里的非自定义属性。
 * `animation` 仅用于「正在更新」的转圈态：它由运行时状态决定（开/关），
 * 不是设计值，无法也不该在 CSS 里预设。
 */
const STATE_PROPS = new Set(['animation'])

/** 所有 CSS 属性名（小写）。用于识别「这是不是一个属性声明」。 */
const CSS_PROPS = new Set([
  'align-content', 'align-items', 'align-self', 'animation', 'animation-delay',
  'animation-direction', 'animation-duration', 'animation-fill-mode',
  'animation-iteration-count', 'animation-name', 'animation-play-state',
  'animation-timing-function', 'aspect-ratio', 'backdrop-filter',
  'background', 'background-color', 'background-image', 'background-position',
  'background-repeat', 'background-size', 'border', 'border-bottom',
  'border-bottom-color', 'border-bottom-left-radius', 'border-bottom-right-radius',
  'border-bottom-style', 'border-bottom-width', 'border-collapse', 'border-color',
  'border-image', 'border-left', 'border-left-color', 'border-left-style',
  'border-left-width', 'border-radius', 'border-right', 'border-right-color',
  'border-right-style', 'border-right-width', 'border-spacing', 'border-style',
  'border-top', 'border-top-color', 'border-top-left-radius',
  'border-top-right-radius', 'border-top-style', 'border-top-width', 'border-width',
  'bottom', 'box-shadow', 'box-sizing', 'clip-path', 'color', 'column-gap',
  'content', 'cursor', 'direction', 'display', 'filter', 'flex', 'flex-basis',
  'flex-direction', 'flex-flow', 'flex-grow', 'flex-shrink', 'flex-wrap', 'float',
  'font', 'font-family', 'font-size', 'font-style', 'font-variant',
  'font-variant-numeric', 'font-weight', 'gap', 'grid', 'grid-area',
  'grid-auto-columns', 'grid-auto-flow', 'grid-auto-rows', 'grid-column',
  'grid-column-end', 'grid-column-start', 'grid-row', 'grid-row-end',
  'grid-row-start', 'grid-template', 'grid-template-areas', 'grid-template-columns',
  'grid-template-rows', 'height', 'inset', 'justify-content', 'justify-items',
  'justify-self', 'left', 'letter-spacing', 'line-height', 'list-style',
  'margin', 'margin-bottom', 'margin-left', 'margin-right', 'margin-top',
  'max-height', 'max-width', 'min-height', 'min-width', 'object-fit',
  'object-position', 'opacity', 'order', 'outline', 'overflow', 'overflow-x',
  'overflow-y', 'padding', 'padding-bottom', 'padding-left', 'padding-right',
  'padding-top', 'place-content', 'place-items', 'place-self', 'pointer-events',
  'position', 'right', 'rotate', 'row-gap', 'scale', 'text-align',
  'text-decoration', 'text-overflow', 'text-shadow', 'text-transform', 'top',
  'transform', 'transform-origin', 'transition', 'translate', 'user-select',
  'vertical-align', 'visibility', 'white-space', 'width', 'word-break',
  'word-spacing', 'z-index', 'zoom',
])

function walk(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const path = resolve(dir, name)
    if (statSync(path).isDirectory()) out.push(...walk(path))
    else if (path.endsWith('.vue')) out.push(path)
  }
  return out
}

/** 从 `style="..."` 的静态值里抽出属性名。 */
function staticPropNames(value) {
  return value
    .split(';')
    .map((decl) => decl.trim())
    .filter(Boolean)
    .map((decl) => {
      const idx = decl.indexOf(':')
      return idx === -1 ? '' : decl.slice(0, idx).trim().toLowerCase()
    })
    .filter(Boolean)
}

/**
 * 从 `:style="{ ... }"` 的绑定表达式里抽出属性名。
 * 支持带引号的键（`'--p'` / `"font-size"`）与裸键（`animation`）。
 */
function boundPropNames(expr) {
  const names = []
  for (const m of expr.matchAll(/['"]([a-zA-Z-]+)['"]\s*:/g)) names.push(m[1].toLowerCase())
  for (const m of expr.matchAll(/[{,]\s*([a-zA-Z][a-zA-Z-]*)\s*:/g)) names.push(m[1].toLowerCase())
  return names
}

function checkFile(path) {
  const text = readFileSync(path, 'utf8')
  const violations = []

  // 静态 style="..."（跨行也要抓）
  for (const m of text.matchAll(/\sstyle\s*=\s*"([^"]*)"/g)) {
    const value = m[1]
    for (const prop of staticPropNames(value)) {
      if (prop.startsWith('--')) continue
      violations.push({ kind: 'static', prop, snippet: value.slice(0, 60) })
    }
  }

  // 动态 :style="..."（跨行）
  for (const m of text.matchAll(/:style\s*=\s*"([^"]*)"/g)) {
    const expr = m[1]
    for (const prop of boundPropNames(expr)) {
      if (prop.startsWith('--')) continue
      if (STATE_PROPS.has(prop)) continue
      if (!CSS_PROPS.has(prop)) continue
      violations.push({ kind: 'bound', prop, snippet: expr.slice(0, 60) })
    }
  }

  return violations
}

const files = walk(UI)
let total = 0
const rows = []
for (const file of files) {
  const violations = checkFile(file)
  if (violations.length === 0) continue
  total += violations.length
  rows.push({ file: file.replace(root + '\\', '').replace(root + '/', ''), violations })
}

console.log('=== 页面内联样式门禁（D-163）===')
console.log(`扫描 ${files.length} 个 .vue · 违规 ${total} 处\n`)

if (total === 0) {
  console.log('通过 ✅ 内联样式只使用 CSS 自定义属性（设计值一律走令牌与组件层）\n')
  process.exit(0)
}

for (const row of rows) {
  console.log(`${row.file}`)
  for (const v of row.violations) {
    console.log(`  ${v.kind === 'static' ? '静态' : '绑定'} \`${v.prop}\`  → ${v.snippet}`)
  }
}

console.log('\n修法：把该值改成 tokens.css 的令牌，或写进 components.css / patterns.css 的类。')
console.log('内联样式只允许 CSS 自定义属性（如 style="--p: 40%"）。')
process.exit(1)
