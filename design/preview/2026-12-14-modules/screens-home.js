/* ============================================================
   三模块原型 · 01 首页（design/preview/2026-12-14-modules/screens-home.js）
   结构沿用已验收的四模块态：delivery/ai-20261207/proposals/jade-v3.html
   的 data-screen="home-4mod"（.mods-grid + .mod-card + 五项 .tabbar--five）。
   本轮只把三个锁定入口换成上线态，并按 D-167 给横屏补右侧辅助栏。
   ============================================================ */

window.KET_PROTO = window.KET_PROTO || {}
window.KET_PROTO.templates = window.KET_PROTO.templates || {}

;(function (P) {
  var ico = P.ico
  var asset = P.asset

  function modCard(opts) {
    return `
      <button class="mod-card${opts.main ? ' mod-card--main' : ''}" type="button">
        <img src="${asset(opts.art)}" alt="" />
        <span class="mod-card__name">${opts.name}</span>
        <span class="mod-card__meta">${opts.meta}</span>
        ${
          opts.pct
            ? `<span class="progress progress--on-dark"><span class="progress__fill" style="--p:${opts.pct}%"></span></span>`
            : ''
        }
      </button>`
  }

  function entryRow(icon, tone, name, sub) {
    return P.entryRow(icon, tone, name, sub)
  }

  P.templates.home = function () {
    return `
      <section class="screen">
        <div class="hero hero--img hero--home">
          <div class="topbar topbar--brand">
            <img class="brand__logo" src="${asset('logo')}" alt="" />
            <span class="brand__text">
              <span class="brand__name">小S英语</span>
              <span class="brand__slogan">我家的私人英语教练</span>
            </span>
            <span class="grow"></span>
            <button class="iconbtn" type="button" aria-label="我的">${ico('gear-six')}</button>
          </div>
        </div>

        <div class="content content--float content--split content--home">
          <div class="col-a">
            <div class="mods-grid">
              ${modCard({ main: true, art: 'flashcards', name: '背单词', meta: '今日新词 6/12', pct: 50 })}
              ${modCard({ art: 'exam', name: '真题', meta: '今日 4/10 题' })}
              ${modCard({ art: 'reading', name: '读课文', meta: '今日 1/1 篇' })}
              ${modCard({ art: 'speaking', name: '口语', meta: '今日 2/3 句' })}
            </div>
          </div>

          <div class="col-b">
            <p class="section-title">词库</p>
            <div class="card list list--compact">
              ${entryRow('package-fill', 'sky', '词库商店', '已安装 6 个')}
              ${entryRow('book-open-fill', 'violet', '词汇表', '2400 词')}
              ${entryRow('warning-circle-fill', 'amber', '错题本', '6 词 · 3 题')}
            </div>

            <section class="card card--row pet-card" aria-label="宠物">
              <img class="pet__img" src="${asset('lumi-idle')}" alt="宠物 Lumi" />
              <span class="grow">
                <span class="entry__name">Lumi 陪着你</span>
                <span class="entry__sub">连续 5 天 · 能量 62/100</span>
                <span class="progress"><span class="progress__fill" style="--p:62%"></span></span>
              </span>
            </section>
          </div>

          <aside class="col-b--detail" aria-label="横屏学习概览">
            <section class="card card--tint">
              <p class="section-title">今日</p>
              <p class="card__title">四个模块都上线了</p>
              <p class="meta">背单词 6/12 · 真题 4/10 · 读课文 1/1 · 口语 2/3</p>
              <div class="progress"><div class="progress__fill" style="--p:62%"></div></div>
            </section>

            <section class="card">
              <p class="section-title">本周</p>
              <div class="stats">
                <div class="stat"><div class="stat__value">42</div><div class="stat__label">新学</div></div>
                <div class="stat"><div class="stat__value">86</div><div class="stat__label">复习</div></div>
              </div>
            </section>
          </aside>
        </div>
      </section>`
  }
})(window.KET_PROTO)
