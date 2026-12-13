#!/usr/bin/env node
/**
 * 生产样式债检查（D-117）
 *
 * 与 `check-visual.mjs` 的分工：
 *   - `check-visual.mjs` 检查**原型**（jade-v3.css 硬编码色值、死令牌、插画缩比）。
 *   - 本脚本检查**生产** `src/ui/*.css`，防止样式债在收编后重新累积。
 *
 * 检查项：
 *   1. 裸 px 字号：正文/说明字号必须走令牌，且不得低于 13px（spec 14 小字号下限）。
 *      图标字号（规则内同时声明固定 px 宽高，或选择器含 icon/ico/svg）只告警。
 *   2. `!important`：只允许 reduced-motion 归零与状态强制隐藏（白名单见 IMPORTANT_ALLOW）。
 *   3. 跨层属性覆盖：同一选择器在 components.css 与 patterns.css 的**顶层**
 *      （不在 @container/@media 条件块内）声明了同一属性且值不同 → 失败。
 *      条件块内属响应式覆盖，合法，不计。
 *
 * 用法：
 *   node scripts/check-css.mjs          # 人类可读
 *   node scripts/check-css.mjs --json   # 机器可读
 *
 * 失败：存在正文字号违规、未登记的 !important、或跨层属性覆盖时退出码 1。
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const UI = resolve(root, 'src', 'ui')

/** 生产业务样式层；tokens.css 是令牌定义源本身（必然含 px），不检查 */
const LAYERS = ['base.css', 'components.css', 'patterns.css']

/** 正文字号下限（spec 14 小字号下限；--fs-tab 仅底栏，走令牌故不触发裸 px 检查） */
const MIN_BODY_FONT = 13

/**
 * `!important` 白名单：按「所在规则的选择器特征」判定，而非按行号。
 * reduced-motion 归零由 atStack 判定（见 checkImportant），不在此列。
 *   - .hide：工具类强制隐藏。
 *   - [data-state=...]：四态切换需强制隐藏非状态块，不能被组件 display 覆盖。
 */
const IMPORTANT_ALLOW = [/^\.hide$/, /\[data-state=/]

const errors = []
const warnings = []
const fail = (m) => errors.push(m)
const warn = (m) => warnings.push(m)
const rel = (p) => p.replace(root + '\\', '').replace(root + '/', '').replace(/\\/g, '/')

/* ============ CSS 解析（轻量，够用即可） ============ */

/** 去掉注释，但保留长度与换行，使行号映射不偏移 */
function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
}

/**
 * 扫描出所有声明块。
 * 返回 [{ file, line, atStack, selectors: string[], props: Map<name, value> }]
 * atStack 记录所在 @ 规则条件（如 ['@container app (min-width: 700px)']），
 * 用于区分「顶层声明」与「响应式覆盖」。
 *
 * 行号用「索引 → 行」映射计算，避免逐块扫描时行号累积偏移。
 */
function parseBlocks(file, css) {
  const text = stripComments(css)

  /** 索引 → 行号（1 起）。用换行前缀和 + 二分查找 */
  const lineStarts = [0]
  for (let k = 0; k < text.length; k += 1) {
    if (text[k] === '\n') lineStarts.push(k + 1)
  }
  const lineAt = (idx) => {
    let lo = 0
    let hi = lineStarts.length - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (lineStarts[mid] <= idx) lo = mid
      else hi = mid - 1
    }
    return lo + 1
  }

  const blocks = []
  const atStack = []
  let i = 0
  let start = 0

  while (i < text.length) {
    const ch = text[i]

    if (ch === '{') {
      const head = text.slice(start, i).trim()
      if (head.startsWith('@')) {
        // at 规则（@container/@media）：入栈，内部规则继续扫描
        atStack.push(head.replace(/\s+/g, ' '))
        i += 1
        start = i
        continue
      }
      // 声明块：找到匹配的 '}'
      let depth = 1
      let j = i + 1
      while (j < text.length && depth > 0) {
        if (text[j] === '{') depth += 1
        else if (text[j] === '}') depth -= 1
        if (depth === 0) break
        j += 1
      }
      const inner = text.slice(i + 1, j)
      const props = new Map()
      for (const decl of inner.split(';')) {
        const idx = decl.indexOf(':')
        if (idx < 0) continue
        const name = decl.slice(0, idx).trim()
        const value = decl.slice(idx + 1).trim()
        if (name && value) props.set(name, value)
      }
      blocks.push({
        file,
        line: lineAt(i),
        atStack: [...atStack],
        selectors: head
          .split(',')
          .map((s) => s.replace(/\s+/g, ' ').trim())
          .filter(Boolean),
        props,
      })
      i = j + 1
      start = i
      continue
    }

    if (ch === '}') {
      // 可能是 at 规则收尾
      if (atStack.length) atStack.pop()
      i += 1
      start = i
      continue
    }

    if (ch === ';') {
      // 顶层 at 语句（如 @import），结束当前 prelude
      start = i + 1
    }
    i += 1
  }

  return blocks
}

/** 选择器是否为图标类（图标字号不按正文下限判定） */
function isIconSelector(sel) {
  return /icon|ico\b|svg/i.test(sel)
}

/** 规则块是否为图标尺寸块：同时声明了固定 px 宽高 */
function hasFixedBox(props) {
  const w = props.get('width')
  const h = props.get('height')
  return /\d/.test(w || '') && /\d/.test(h || '')
}

/* ============ 1. 裸 px 字号 ============ */
function checkFontSizes(blocks) {
  const bodyIssues = []
  const iconIssues = []

  for (const b of blocks) {
    const fs = b.props.get('font-size')
    if (!fs) continue
    const m = fs.match(/^([\d.]+)px$/)
    if (!m) continue // var() 令牌，放行
    const px = parseFloat(m[1])
    const icon = b.selectors.some(isIconSelector) || hasFixedBox(b.props)
    const item = `${rel(b.file)}:${b.line} ${b.selectors.join(', ')} → font-size: ${fs}`
    if (icon) iconIssues.push(item)
    else bodyIssues.push({ px, item })
  }

  for (const it of bodyIssues) {
    if (it.px < MIN_BODY_FONT) {
      fail(`正文字号 ${it.px}px 低于下限 ${MIN_BODY_FONT}px：${it.item}`)
    } else {
      warn(`正文裸 px 字号（应改用令牌）：${it.item}`)
    }
  }
  for (const it of iconIssues) {
    warn(`图标裸 px 字号（建议改用 --icon-sm/--icon-md）：${it}`)
  }

  return { body: bodyIssues.length, icon: iconIssues.length }
}

/* ============ 2. !important ============ */
function checkImportant(blocks) {
  const issues = []
  for (const b of blocks) {
    for (const [name, value] of b.props) {
      if (!/!important/.test(value)) continue
      const inReducedMotion = b.atStack.some((a) => /prefers-reduced-motion/.test(a))
      const allowed = inReducedMotion || IMPORTANT_ALLOW.some((r) => b.selectors.some((s) => r.test(s)))
      if (allowed) continue
      issues.push(`${rel(b.file)}:${b.line} ${b.selectors.join(', ')} → ${name}: ${value}`)
    }
  }
  for (const it of issues) fail(`未登记的 !important：${it}`)
  return issues.length
}

/* ============ 3. 跨层属性覆盖 ============ */
function checkCrossLayerOverride(blocks) {
  const byLayer = new Map()
  for (const b of blocks) {
    const name = b.file.split(/[\\/]/).pop()
    if (!byLayer.has(name)) byLayer.set(name, [])
    byLayer.get(name).push(b)
  }

  const comp = byLayer.get('components.css') || []
  const pat = byLayer.get('patterns.css') || []

  /** 顶层声明（不在任何 @container/@media 条件内）按选择器聚合属性 */
  function topLevel(blocks) {
    const map = new Map()
    for (const b of blocks) {
      if (b.atStack.length > 0) continue
      for (const sel of b.selectors) {
        if (!map.has(sel)) map.set(sel, new Map())
        const props = map.get(sel)
        for (const [name, value] of b.props) {
          if (!props.has(name)) props.set(name, [])
          props.get(name).push({ value, line: b.line, file: b.file })
        }
      }
    }
    return map
  }

  const compTop = topLevel(comp)
  const patTop = topLevel(pat)

  const overrides = []
  for (const [sel, cProps] of compTop) {
    const pProps = patTop.get(sel)
    if (!pProps) continue
    for (const [name, cList] of cProps) {
      const pList = pProps.get(name)
      if (!pList) continue
      const cVal = cList[0].value
      const pVal = pList[0].value
      if (cVal === pVal) continue
      overrides.push(
        `${sel} → ${name}: components.css:${cList[0].line}=${cVal} 被 patterns.css:${pList[0].line}=${pVal} 覆盖`,
      )
    }
  }

  for (const it of overrides) fail(`跨层属性覆盖：${it}`)
  return overrides.length
}

/* ============ 4. 断点白名单（spec 14 §2.6.1 / D-143） ============ */
/**
 * 只允许 Tailwind 标准断点。历史教训：自造的 700/900 存在两个月无人拦，
 * 因为没有任何检查覆盖断点值——断点必须进闸门，否则规范必被绕过。
 *   640(sm) / 768(md) / 1024(lg) / 1280(xl)
 * max-width 允许比标准值小 1（767），用于「小于 md」的互补区间。
 */
const ALLOWED_BREAKPOINTS = new Set([640, 768, 1024, 1280])
const BREAKPOINT_TOLERANCE = 1

function checkBreakpoints(blocks) {
  const issues = []
  const seen = new Set()
  for (const b of blocks) {
    for (const at of b.atStack) {
      // 只检查容器查询与媒体查询里的宽度条件
      if (!/@container|@media/.test(at)) continue
      for (const m of at.matchAll(/(min|max)-width:\s*([\d.]+)px/g)) {
        const px = Math.round(parseFloat(m[2]))
        const isMax = m[1] === 'max'
        const ok = isMax
          ? [...ALLOWED_BREAKPOINTS].some((v) => px === v - BREAKPOINT_TOLERANCE)
          : ALLOWED_BREAKPOINTS.has(px)
        if (ok) continue
        const key = `${rel(b.file)}:${b.line}:${at}`
        if (seen.has(key)) continue
        seen.add(key)
        issues.push(`${rel(b.file)}:${b.line} ${at}`)
      }
    }
  }
  for (const it of issues) {
    fail(
      `非标准断点：${it} —— 只允许 ${[...ALLOWED_BREAKPOINTS].join('/')}（min）或 ${[...ALLOWED_BREAKPOINTS].map((v) => v - BREAKPOINT_TOLERANCE).join('/')}（max），见 spec 14 §2.6.1`,
    )
  }
  return issues.length
}

/* ============ 主流程 ============ */
const blocks = []
for (const layer of LAYERS) {
  const file = resolve(UI, layer)
  const css = readFileSync(file, 'utf8')
  blocks.push(...parseBlocks(file, css))
}

const summary = {
  blocks: blocks.length,
  fontSize: checkFontSizes(blocks),
  important: checkImportant(blocks),
  crossLayer: checkCrossLayerOverride(blocks),
  breakpoints: checkBreakpoints(blocks),
}

const JSON_OUT = process.argv.includes('--json')
if (JSON_OUT) {
  console.log(JSON.stringify({ ok: errors.length === 0, errors, warnings, summary }, null, 2))
} else {
  console.log('\n=== 生产样式债检查 ===')
  console.log(`  声明块         ${summary.blocks}`)
  console.log(`  裸 px 字号     正文 ${summary.fontSize.body} · 图标 ${summary.fontSize.icon}`)
  console.log(`  !important     ${summary.important} 处未登记`)
  console.log(`  跨层属性覆盖   ${summary.crossLayer} 处`)
  console.log(`  非标准断点     ${summary.breakpoints} 处（只允许 640/768/1024/1280）`)

  if (warnings.length) {
    console.log('\n警告：')
    warnings.forEach((w) => console.log(`  - ${w}`))
  }
  if (errors.length) {
    console.log('\n失败：')
    errors.forEach((e) => console.log(`  ✗ ${e}`))
    console.log('')
    process.exit(1)
  }
  console.log('\n通过 ✅\n')
}
