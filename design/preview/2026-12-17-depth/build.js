/**
 * 把 _source.html + proto.css + app.js + assets/generated 图片 打成单文件自包含 index.html。
 * 原因：预览面板只暴露单目录，相对路径 ../../../assets 会 403/404；单文件后图片走 base64。
 * 用法：node build.js
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = dirname(fileURLToPath(import.meta.url))
const root = resolve(dir, '../../..')

let html = readFileSync(join(dir, '_source.html'), 'utf8')
const css = readFileSync(join(dir, 'proto.css'), 'utf8')
const js = readFileSync(join(dir, 'app.js'), 'utf8')

// 1) 内联 CSS / JS
html = html.replace('<link rel="stylesheet" href="proto.css" />', `<style>\n${css}\n</style>`)
html = html.replace('<script src="app.js"></script>', `<script>\n${js}\n</script>`)

// 2) 图片转 base64（HTML 与 CSS 里的 ../../../assets/generated/xxx）
const cache = new Map()
function dataUri(name) {
  if (cache.has(name)) return cache.get(name)
  const file = join(root, 'assets/generated', name)
  const buf = readFileSync(file)
  const ext = name.endsWith('.webp') ? 'image/webp' : name.endsWith('.png') ? 'image/png' : 'image/svg+xml'
  const uri = `data:${ext};base64,${buf.toString('base64')}`
  cache.set(name, uri)
  return uri
}
const assetRe = /\.\.\/\.\.\/\.\.\/assets\/generated\/([A-Za-z0-9@._-]+)/g
let count = 0
html = html.replace(assetRe, (_m, name) => { count += 1; return dataUri(name) })

// 3) 图标 sprite 不用 display:none（部分环境 <use> 引用不渲染）；宿主 svg 由 app.js 补 viewBox
html = html.replace(
  '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">',
  '<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">',
)

writeFileSync(join(dir, 'index.html'), html)
console.log(`index.html 已生成：${(Buffer.byteLength(html) / 1024).toFixed(0)} KB，嵌入图片引用 ${count} 处（${cache.size} 张）`)
