/* ============================================================
   三模块原型 · 外壳与工具栏（design/preview/2026-12-14-modules/app.js）
   - 把 screens-*.js 里的模板渲染进 index.html 的画框
   - 统一注入全局导航：底部五项 .tabbar / 横屏 .rail（生产由 App.vue 负责）
   - Sheet 归位到 .app（生产 SheetShell 是 Teleport to=".app"）
   - 离线条按 data-offline 注入到 .app__body 顶部（生产由 App.vue 按 navigator.onLine 切换）
   ============================================================ */

;(function () {
  var P = window.KET_PROTO
  var ico = P.ico

  /* 六项导航（用户 2026-12-14 拍板：口语也要底部导航；原 spec 14 §4.3 为五项） */
  var TABS = [
    { nav: 'home', label: '首页', icon: 'house', fill: 'house-fill' },
    { nav: 'words', label: '背单词', icon: 'books', fill: 'books-fill' },
    { nav: 'exam', label: '真题', icon: 'note-pencil', fill: 'note-pencil-fill' },
    { nav: 'reading', label: '读课文', icon: 'book-open', fill: 'book-open-fill' },
    { nav: 'speaking', label: '口语', icon: 'microphone', fill: 'microphone-fill' },
    { nav: 'stats', label: '统计', icon: 'chart-bar', fill: 'chart-bar-fill' },
  ]
  var RAIL = TABS.concat([{ nav: 'me', label: '我的', icon: 'gear-six', fill: 'gear-six-fill' }])

  function hasTab(nav) {
    return TABS.some(function (t) {
      return t.nav === nav
    })
  }

  function buildTabbar(nav) {
    var bar = document.createElement('nav')
    bar.className = 'tabbar tabbar--five'
    bar.setAttribute('aria-label', '主导航')
    TABS.forEach(function (item) {
      var on = item.nav === nav
      var b = document.createElement('button')
      b.type = 'button'
      b.className = 'tab' + (on ? ' is-active' : '')
      b.setAttribute('data-nav', item.nav)
      b.innerHTML =
        ico(on ? item.fill : item.icon) +
        '<span>' + item.label + '</span><span class="tab__dot"></span>'
      bar.appendChild(b)
    })
    return bar
  }

  function buildRail(nav, learning) {
    var rail = document.createElement('nav')
    rail.className = 'rail' + (learning ? ' rail--learning' : '')
    rail.setAttribute('aria-label', '主导航')
    RAIL.forEach(function (item) {
      if (item.nav === 'me') {
        var gap = document.createElement('span')
        gap.className = 'rail__gap'
        rail.appendChild(gap)
      }
      var on = item.nav === nav
      var b = document.createElement('button')
      b.type = 'button'
      b.className = 'rail__item' + (on ? ' is-on' : '')
      b.setAttribute('data-nav', item.nav)
      b.innerHTML = ico(on ? item.fill : item.icon) + '<span>' + item.label + '</span>'
      rail.appendChild(b)
    })
    return rail
  }

  function buildShell(app) {
    var nav = app.getAttribute('data-nav') || 'none'
    var showTab = app.getAttribute('data-tabbar') !== '0' && hasTab(nav)
    var learning = app.getAttribute('data-rail') === 'learning'

    /* 模板里自带的底栏一律清掉，统一由外壳注入，避免重复 */
    Array.prototype.forEach.call(app.querySelectorAll('.tabbar'), function (el) {
      el.remove()
    })

    /* Sheet 属于 .app，先摘出来，等 .app__body 建好再挂回去 */
    var sheets = Array.prototype.slice.call(app.querySelectorAll(':scope > .sheet'))
    sheets.forEach(function (s) {
      s.remove()
    })

    var body = document.createElement('div')
    body.className = 'app__body'
    while (app.firstChild) body.appendChild(app.firstChild)

    if (app.getAttribute('data-offline') === '1') {
      var bar = document.createElement('div')
      bar.className = 'offline-bar is-on'
      bar.setAttribute('role', 'status')
      bar.innerHTML = ico('wifi-slash') + '<span>现在离线，已下载的内容可以继续学。</span>'
      body.insertBefore(bar, body.firstChild)
    }

    if (showTab) body.appendChild(buildTabbar(nav))
    app.appendChild(buildRail(nav, learning))
    app.appendChild(body)
    sheets.forEach(function (s) {
      app.appendChild(s)
    })
  }

  /* ---------- 渲染全部画框 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.app[data-template]'), function (app) {
    var name = app.getAttribute('data-template')
    var tpl = P.templates && P.templates[name]
    if (tpl) app.innerHTML = tpl(P.data, app.dataset)
    buildShell(app)
  })

  /* ---------- 工具栏：标准 / 大字体 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.pv-btn[data-size]'), function (btn) {
    btn.addEventListener('click', function () {
      Array.prototype.forEach.call(document.querySelectorAll('.pv-btn[data-size]'), function (b) {
        b.classList.toggle('is-on', b === btn)
      })
      document.body.classList.toggle('font-lg', btn.getAttribute('data-size') === 'lg')
    })
  })

  /* ---------- 工具栏：手机 / 平板竖屏 / 平板横屏 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.pv-btn[data-device]'), function (btn) {
    btn.addEventListener('click', function () {
      Array.prototype.forEach.call(document.querySelectorAll('.pv-btn[data-device]'), function (b) {
        b.classList.toggle('is-on', b === btn)
      })
      document.body.setAttribute('data-device', btn.getAttribute('data-device'))
    })
  })
})()
