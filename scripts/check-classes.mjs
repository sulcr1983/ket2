#!/usr/bin/env node
/**
 * 未定义类检查（D-117）
 *
 * 页面只允许使用 `base.css` / `components.css` / `patterns.css` 里已登记的类。
 * 动态类（如 `chip--${tone}`）按前缀放行；Vue/Tailwind 工具类单独白名单。
 *
 * 用法：node scripts/check-classes.mjs
 * 失败：出现未登记类名时退出码 1。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

const root = process.cwd()
const UI = resolve(root, 'src', 'ui')
const CSS = ['base.css', 'components.css', 'patterns.css'].map((f) => resolve(UI, f))

/** 不含业务语义、由 Tailwind 或全局工具提供的类 */
const UTILITY = new Set(['rotate-180', 'sr-only'])
/** 动态拼接前缀：只检查前缀后的类是否由组件层负责 */
const DYNAMIC_PREFIXES = ['chip--', 'card--', 'stats-legend__dot--', 'update-toast--']

function walk(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const path = resolve(dir, name)
    if (statSync(path).isDirectory()) out.push(...walk(path))
    else if (path.endsWith('.vue')) out.push(path)
  }
  return out
}

function cssClasses() {
  const set = new Set()
  for (const file of CSS) {
    const text = readFileSync(file, 'utf8')
    for (const match of text.matchAll(/\.([a-zA-Z][\w-]*)/g)) set.add(match[1])
  }
  return set
}

function vueClasses(file) {
  const text = readFileSync(file, 'utf8')
  const set = new Set()

  // class="a b c"（排除 :class="..." 的片段）
  for (const match of text.matchAll(/(?<!:)\bclass="([^"]*)"/g)) {
    for (const token of match[1].split(/\s+/)) {
      if (/^[a-zA-Z][\w-]*$/.test(token)) set.add(token)
    }
  }

  // :class="{ 'is-on': x, 'card--current': y }"
  for (const match of text.matchAll(/:class="([^"]*)"/g)) {
    for (const key of match[1].matchAll(/'([a-zA-Z][\w-]*)'\s*:/g)) set.add(key[1])
    for (const key of match[1].matchAll(/"([a-zA-Z][\w-]*)"\s*:/g)) set.add(key[1])
  }

  return set
}

function dynamicAllowed(name) {
  return DYNAMIC_PREFIXES.some((prefix) => name.startsWith(prefix))
}

const files = walk(UI)
const defined = cssClasses()
const used = new Map()
for (const file of files) {
  for (const name of vueClasses(file)) {
    if (!used.has(name)) used.set(name, [])
    used.get(name).push(file.replace(root + '\\', '').replace(/\\/g, '/'))
  }
}

const missing = [...used.keys()]
  .filter((name) => !defined.has(name) && !UTILITY.has(name) && !dynamicAllowed(name))
  .sort()

console.log(`check:classes: ${files.length} 个 Vue 文件，${used.size} 个类名，未定义 ${missing.length} 个`)
if (missing.length > 0) {
  for (const name of missing) {
    console.log(`  ${name} ← ${used.get(name).join(', ')}`)
  }
  process.exit(1)
}
console.log('check:classes: OK')
