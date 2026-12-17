/* 样张切换逻辑：2026 立体感趋势方向 + 页面 */

// 给引用 sprite 的 <svg> 补 viewBox（部分预览环境不继承 symbol 的 viewBox）
document.querySelectorAll('svg').forEach((s) => {
  if (s.querySelector('use') && !s.getAttribute('viewBox')) s.setAttribute('viewBox', '0 0 24 24')
})

const STYLES = {
  lg: {
    name: 'Liquid Glass · 液态玻璃（Apple iOS 26 风）',
    desc: '苹果 2025 年发布、2026 年最火的液态玻璃材质：半透明 + 背景模糊（blur 18px / saturate 1.75）+ 1px 白色高光边 + 上沿内高光 / 下沿内暗边 + 斜向 gloss 高光；Chromium 上叠加 SVG 位移折射（feDisplacementMap），底栏变成悬浮胶囊。',
    ref: '参考：Apple iOS 26 Liquid Glass（WWDC25）/ liquid-glass 开源复刻 / horizonx 玻璃三层配方',
    fit: '想要 2026 年最主流、最「通透高级」的观感；平板横屏尤其好看。',
    cost: '玻璃 + 模糊对旧设备有一定性能成本；文字对比度要靠底色不透明度保障；折射只在 Chromium 生效（Safari 自动降级为普通毛玻璃）。',
  },
  clay: {
    name: 'Claymorphism · 软胶立体（Clay 3D）',
    desc: '2026 教育 / 儿童类产品主流：大圆角 30px + 粉彩渐变 + 外阴影 + 双层内阴影（inset 负向暗面 + 正向亮面）做出「捏一下会弹」的软胶厚度；按钮带 6px 实体底座，按下去会下沉。',
    ref: '参考：clay.css（576★）/ claymorphism generator 公式（外阴影 + 2 个内阴影）',
    fit: '想让孩子一眼喜欢、立体感最强、更游戏化。',
    cost: '和安静阅读 / 考试场景有点冲突，不建议全站；颜色更重，家长可能觉得花。',
  },
  skeu: {
    name: 'Modern Skeuomorphism · 现代拟物',
    desc: '2026 回归的「现代拟物」：接触阴影 + 环境阴影 + 方向阴影三层堆叠，顶面 1px 受光、底沿内暗边、细颗粒纸感；按钮像实体键（底部 4px 底座，按下下沉 3px），输入框是内凹槽。',
    ref: '参考：skeuomorphism 2026 七手法（高光 / 阴影堆叠 / 内凹状态…）/ 三级阴影体系',
    fit: '喜欢高级、耐看、有真实材质感的立体；长时间阅读和背单词最不累眼。',
    cost: '第一眼冲击力弱于玻璃 / 软胶，更偏质感与细节；深绿主卡仍是最大视觉焦点。',
  },
  spatial: {
    name: 'Spatial Depth · 空间层叠（visionOS 风）',
    desc: '2026 空间 UI 思路：用 z 轴层级（surface → raised → overlay → modal）做景深——背景大气光球、卡片大扩散软阴影、悬浮玻璃控件、3D 主体从 hero 弹出并叠压更多。',
    ref: '参考：2026 Spatial UI / visionOS 深度层级 / spatial-organic 奖站风格',
    fit: '想要「立体景深」最强的感觉，像 visionOS 一样有前后层次；又不放弃白卡可读性。',
    cost: '阴影更大更软，低端屏可能显得灰；玻璃只用在控件上，卡片仍实底；需在 iPad 真机确认观感。',
  },
}

const styleButtons = [...document.querySelectorAll('[data-set-style]')]
const pageButtons = [...document.querySelectorAll('[data-set-page]')]
const pages = [...document.querySelectorAll('.page')]

function setStyle(id) {
  if (!STYLES[id]) return
  document.body.dataset.style = id
  styleButtons.forEach((b) => b.classList.toggle('is-on', b.dataset.setStyle === id))
  const info = STYLES[id]
  document.getElementById('noteName').textContent = info.name
  document.getElementById('noteDesc').textContent = info.desc
  document.getElementById('noteRef').textContent = info.ref
  document.getElementById('noteFit').textContent = info.fit
  document.getElementById('noteCost').textContent = info.cost
  const tag = document.getElementById('boardStyleTag')
  if (tag) tag.textContent = info.name.split('（')[0]
  history.replaceState(null, '', `#${id}/${document.body.dataset.page || 'home'}`)
}

function setPage(id) {
  document.body.dataset.page = id
  pageButtons.forEach((b) => b.classList.toggle('is-on', b.dataset.setPage === id))
  pages.forEach((p) => p.classList.toggle('is-on', p.dataset.page === id))
  document.querySelectorAll('.flow, .board, .scroll').forEach((el) => { el.scrollTop = 0 })
  history.replaceState(null, '', `#${document.body.dataset.style || 'lg'}/${id}`)
}

styleButtons.forEach((b) => b.addEventListener('click', () => setStyle(b.dataset.setStyle)))
pageButtons.forEach((b) => b.addEventListener('click', () => setPage(b.dataset.setPage)))

// 高光跟随指针：写入 --mx/--my（卡片斜向 / 径向高光）
document.addEventListener('pointermove', (e) => {
  const el = e.target instanceof Element ? e.target.closest('.card') : null
  if (!el) return
  const r = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`)
  el.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`)
})

// 从 hash 恢复（#style/page）
const [hStyle, hPage] = (location.hash || '').replace('#', '').split('/')
if (STYLES[hStyle]) document.body.dataset.style = hStyle
if (hPage && pages.some((p) => p.dataset.page === hPage)) document.body.dataset.page = hPage

setStyle(document.body.dataset.style || 'lg')
setPage(document.body.dataset.page || 'home')
