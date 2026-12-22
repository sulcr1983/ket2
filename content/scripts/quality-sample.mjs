/**
 * RECURRING: 质量门禁样本表 + 自动化指标（D-242 第 9 条）。
 *
 * 字段覆盖率 ≠ 准确率。本脚本：
 *   1. 从池抽样 100 常见词（按 frq/collins 最高频）+ 50 多义词（义项最多）+ 30 易混词；
 *   2. 生成人工对照审核表（HTML + CSV），每词留「准确/完整/可理解/例句匹配」打分列；
 *   3. 跑自动化指标：例句目标词命中率、繁简残留、中文多义项重复率、各字段覆盖率。
 *
 * 用法：
 *   node content/scripts/quality-sample.mjs [--pool=content/pool/2026.12.22.5.json]
 *     [--out=delivery/quality/2026-12-22-抽检样本表.html] [--report=content/reports/quality-sample.json]
 */
import fs from 'node:fs'
import path from 'node:path'

const root = 'D:/test/ket2'
const arg = (n, f) => process.argv.find((v) => v.startsWith(`--${n}=`))?.split('=').slice(1).join('=') ?? f
const poolPath = path.join(root, arg('pool', 'content/pool/2026.12.22.5.json'))
const outPath = path.join(root, arg('out', 'delivery/quality/2026-12-22-抽检样本表.html'))
const reportPath = path.join(root, arg('report', 'content/reports/quality-sample.json'))
const pool = JSON.parse(fs.readFileSync(poolPath, 'utf8'))
const entries = pool.entries

// —— 词形还原（与 import-tatoeba 一致）——
const VOWELS = 'aeiou'
const RULES = [['ies','y'],['ves','f'],['ves','fe'],['ses','s'],['xes','x'],['zes','z'],['ches','ch'],['shes','sh'],['oes','o'],['es',''],['s',''],['ied','y'],['ed',''],['ed','e'],['ing',''],['ing','e'],['ier','y'],['iest','y'],['er',''],['er','e'],['est',''],['est','e'],['ily','y'],['ly',''],['ally','al']]
function formsOf(word) {
  const set = new Set([word])
  for (const [suf, rep] of RULES) {
    if (word.endsWith(suf)) { const stem = word.slice(0, -suf.length); set.add(stem + rep) }
  }
  // 反向：由词头生成常见变形
  const base = word
  set.add(base + 's'); set.add(base + 'es'); set.add(base + 'ed'); set.add(base + 'ing')
  set.add(base + 'er'); set.add(base + 'est')
  if (base.endsWith('y')) { set.add(base.slice(0, -1) + 'ies'); set.add(base.slice(0, -1) + 'ed'); set.add(base.slice(0, -1) + 'er'); set.add(base.slice(0, -1) + 'est') }
  if (/[bcdfghjklmnpqrstvwxyz]$/.test(base)) { set.add(base + base.at(-1) + 'ing'); set.add(base + base.at(-1) + 'ed') }
  return set
}
// 仅繁体独有字（规范简体绝不出现），避免把"里/馆/当/会"等简体字误判为繁体
const TRAD_CHARS = '們這裏說對開關進過還從眾蘇萬與馬車長門風飛語誰點線實驗應機權當會東無愛國學習題圖館觀見覺讓給經變寫讀樂擊斷極歷麗禮靈領龍錄論處數時鐘舊舉興學嚴個們'

function senseCount(e) { return (e.senses?.length || 0) + (e.zhMore?.length || 0) }
function num(v) { const n = Number(v); return Number.isFinite(n) ? n : 0 }

// 100 常见词：collins 高 + frq 高
const common = [...entries]
  .filter((e) => e.w)
  .sort((a, b) => (num(b.collins) - num(a.collins)) || (num(b.frq) - num(a.frq)))
  .slice(0, 100)
// 50 多义词：义项最多
const poly = [...entries].filter((e) => senseCount(e) >= 3).sort((a, b) => senseCount(b) - senseCount(a)).slice(0, 50)
// 30 易混词：内置常见混淆对，取池里存在的
const CONFUSE = ['accept','except','advice','advise','affect','effect','principal','principle','then','than','their','there','absence','absent','access','excess','beside','besides','could','should','do','make','other','another','study','learn','sound','voice','noise','speech']
const byWord = new Map(entries.map((e) => [String(e.w).toLowerCase(), e]))
const confuse = CONFUSE.map((w) => byWord.get(w)).filter(Boolean).slice(0, 30)

// 自动化指标
let exTotal = 0, exHit = 0, tradWords = 0, dupZhWords = 0
for (const e of entries) {
  const word = String(e.w).toLowerCase()
  const fset = formsOf(word)
  for (const ex of e.examples || []) {
    exTotal += 1
    const toks = new Set(String(ex.en).toLowerCase().match(/[a-z]+/g) || [])
    if (toks.has(word) || [...toks].some((t) => fset.has(t))) exHit += 1
  }
  const allZh = [e.zh || '', ...(e.zhMore || []), ...(e.examples || []).map((x) => x.zh || '')]
  if (allZh.some((z) => [...z].some((c) => TRAD_CHARS.includes(c)))) tradWords += 1
  const seen = new Set(); let dup = false
  for (const z of e.zhMore || []) { const k = z.replace(/[a-z.．\s]/gi, ''); if (seen.has(k)) dup = true; seen.add(k) }
  if (dup) dupZhWords += 1
}
const cov = (k) => { const n = entries.filter((e) => (Array.isArray(e[k]) ? e[k].length : Boolean(e[k]))).length; return { n, pct: +(100 * n / entries.length).toFixed(1) } }
const metrics = {
  total: entries.length,
  exampleTargetHitRate: exTotal ? +((100 * exHit) / exTotal).toFixed(1) : null,
  exampleTotal: exTotal,
  traditionalResidualWords: tradWords,
  dupZhMoreWords: dupZhWords,
  coverage: {
    zh: cov('zh'), zhMore: cov('zhMore'), defEn: cov('defEn'), forms: cov('forms'),
    ph: cov('ph'), examTags: cov('examTags'), examples: cov('examples'),
    collocations: cov('collocations'), cefr: cov('cefr'), synonyms: cov('synonyms'), antonyms: cov('antonyms'),
  },
}

const esc = (v) => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
function rows(list) {
  return list.map((e) => `<tr>
    <td><b>${esc(e.w)}</b><br><span class="m">${esc(e.ph || '')}</span></td>
    <td>${esc(e.zh)}</td>
    <td class="sm">${(e.zhMore || []).map(esc).join(' / ')}</td>
    <td class="sm">${(e.examples || []).slice(0, 2).map((x) => `${esc(x.en)}<br><span class="m">${esc(x.zh)}</span>`).join('<hr>')}</td>
    <td class="sc"><input></td><td class="sc"><input></td><td class="sc"><input></td><td class="sc"><input></td>
  </tr>`).join('')
}
const head = `<tr><th>词</th><th>主释义</th><th>中文多义项</th><th>例句</th><th>准确?</th><th>完整?</th><th>可理解?</th><th>例句匹配?</th></tr>`
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>基础词池 100/50/30 人工抽检表</title>
<style>body{font:14px/1.6 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif;margin:24px;color:#1f2a24}h2{margin-top:28px;border-bottom:2px solid #2f7d5f;padding-bottom:6px}table{border-collapse:collapse;width:100%;margin:10px 0}th,td{border:1px solid #dde4df;padding:6px 8px;text-align:left;vertical-align:top}th{background:#eaf5ef;font-size:12px}.sm{font-size:12px}.m{color:#6b7a70;font-size:11px}.sc{width:64px}.sc input{width:52px;height:24px}.cards{display:flex;gap:14px;flex-wrap:wrap;margin:14px 0}.kpi{background:#eaf5ef;border-radius:10px;padding:12px 16px;min-width:150px}.kpi b{font-size:22px;color:#2f7d5f;display:block}.note{background:#fdf3e4;border-left:4px solid #b26b14;padding:10px 14px;border-radius:8px;font-size:13px}</style></head><body>
<h1>基础词池 · 100/50/30 人工抽检表</h1>
<div class="note">池版本 <b>${esc(pool.ver)}</b>。字段覆盖率 ≠ 准确率——本表用于人工对照：每词在「准确/完整/可理解/例句匹配」列填 0/1 或 Y/N。建议阈值：中文准确 ≥95%、完整 ≥90%、儿童可理解 ≥90%、主要义项保留 ≥90%、例句目标词命中 100%、英中匹配 ≥95%。</div>
<h2>自动化指标（无需人工）</h2>
<div class="cards">
  <div class="kpi"><b>${metrics.exampleTargetHitRate}%</b>例句目标词命中率</div>
  <div class="kpi"><b>${metrics.traditionalResidualWords}</b>繁简残留词数</div>
  <div class="kpi"><b>${metrics.dupZhMoreWords}</b>多义项重复词数</div>
  <div class="kpi"><b>${metrics.coverage.examples.pct}%</b>例句覆盖率</div>
  <div class="kpi"><b>${metrics.coverage.zhMore.pct}%</b>中文多义项覆盖率</div>
</div>
<h2>① 100 个常见词（高频）</h2><table>${head}${rows(common)}</table>
<h2>② 50 个多义词（义项最多）</h2><table>${head}${rows(poly)}</table>
<h2>③ 30 个易混词</h2><table>${head}${rows(confuse)}</table>
</body></html>`
fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, html)
const csv = ['section,word,zh,zhMore,examples'].concat(
  [['common', common], ['poly', poly], ['confuse', confuse]].flatMap(([sec, list]) =>
    list.map((e) => `${sec},"${e.w}","${(e.zh || '').replaceAll('"', '""')}","${(e.zhMore || []).join(' | ').replaceAll('"', '""')}","${(e.examples || []).map((x) => x.en).join(' | ').replaceAll('"', '""')}"`),
  ),
).join('\n')
fs.writeFileSync(outPath.replace(/\.html$/, '.csv'), csv)
fs.mkdirSync(path.dirname(reportPath), { recursive: true })
fs.writeFileSync(reportPath, JSON.stringify({ poolVer: pool.ver, samples: { common: common.length, poly: poly.length, confuse: confuse.length }, metrics }, null, 2) + '\n')
console.log(JSON.stringify({ outPath, samples: { common: common.length, poly: poly.length, confuse: confuse.length }, metrics }, null, 2))
