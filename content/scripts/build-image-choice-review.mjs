/**
 * ONE-OFF: render an HTML review sheet for the 听音辨图 allow-list (D-283),
 * so a human can eyeball each candidate's image vs word/meaning and prune wrong ones.
 *
 * Usage: node content/scripts/build-image-choice-review.mjs
 *   读取 public/content/image-choice-words.json → content/reports/image-choice-review.html
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const data = JSON.parse(readFileSync(resolve(root, 'public/content/image-choice-words.json'), 'utf8'))
const entries = data.entries || []
const out = resolve(root, 'content/reports/image-choice-review.html')

const rows = entries
  .map(
    (w, i) => `<tr>
  <td>${i + 1}</td>
  <td><img src="${w.image}" alt="${w.w}" loading="lazy" width="96" height="96" style="object-fit:contain;background:#eee;border-radius:8px"></td>
  <td><b>${w.w}</b><br><small>${w.pos} · Conc ${w.conc} · ${w.senses}义</small></td>
  <td>${(w.zh || '').replace(/</g, '&lt;')}</td>
  <td><audio controls preload="none" src="${w.wordAudio}"></audio></td>
</tr>`,
  )
  .join('\n')

const html = `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<title>听音辨图审核清单 (${entries.length})</title>
<style>body{font-family:system-ui,"Microsoft YaHei",sans-serif;margin:24px;color:#222}
table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #ddd;padding:6px;vertical-align:top}
th{background:#f3f3f3;position:sticky;top:0}tr:nth-child(even){background:#fafafa}small{color:#666}
.note{background:#fff7e6;border:1px solid #f0d9a8;padding:10px 14px;border-radius:8px;margin-bottom:12px}</style></head>
<body>
<h2>听音辨图可图词审核清单（共 ${entries.length}）</h2>
<div class="note">逐个核对：图片是否清楚表达了该词义、是否与中文/词性一致、音频是否为该词。<b>不符的词记录下来后从白名单移除再重生成。</b></div>
<table><thead><tr><th>#</th><th>图片</th><th>单词/词性/具体度</th><th>释义</th><th>音频</th></tr></thead>
<tbody>${rows}</tbody></table>
</body></html>`

mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, html, 'utf8')
console.log(JSON.stringify({ out, count: entries.length }, null, 2))
