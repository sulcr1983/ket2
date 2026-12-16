/* ============================================================
   三模块原型 · 02–09 真题（design/preview/2026-12-14-modules/screens-exam.js）
   页面清单与三端结构见 delivery/ai-20261214/下一阶段调研-剩余工作与分工.md §2.1。
   规则依据 docs/spec/02-真题.md §3（普通练习）/ §4（模拟考）。
   只用已登记类 + proto.css 提案类（.qcard / .opts--single / .timer / .asheet / .explain / .score-row）。
   ============================================================ */

window.KET_PROTO = window.KET_PROTO || {}
window.KET_PROTO.templates = window.KET_PROTO.templates || {}

;(function (P) {
  var ico = P.ico
  var asset = P.asset
  var wordImg = P.wordImg

  /* ---------- 共用：模块 hero（渐变底 + 右侧插画，不新造 hero 变体） ---------- */
  function examHero(e) {
    return `
      <div class="hero">
        <div class="topbar">
          <div class="topbar__title">
            真题
            <span class="topbar__sub">KET 阅读 · ${e.total} 题 · ${e.parts.length} 个 Part</span>
          </div>
          <button class="iconbtn" type="button" aria-label="真题设置">${ico('sliders-horizontal')}</button>
        </div>
        <div class="hero__body">
          <div class="hero__text">
            <h1 class="hero__headline">今天做了 ${e.done} 题</h1>
            <p class="hero__meta">目标 ${e.goal} 题 · 还差 ${e.goal - e.done} 题</p>
          </div>
          <img class="hero__art" src="${asset('exam')}" alt="" />
        </div>
      </div>`
  }

  /* ---------- 共用：题库单行卡（D-156 单行式） ---------- */
  function packRow(p) {
    return `
      <article class="card pack-card">
        <img class="pack-card__cover" src="${asset('pack-64')}" alt="" />
        <button class="pack-card__main" type="button">
          <span class="pack__name">${p.name}</span>
          <span class="pack__desc">${p.desc}</span>
        </button>
        <span class="pack-card__chips"><span class="chip chip--${p.variant}">${p.state}</span></span>
        <span class="pack-card__actions">
          <button class="btn ${p.action === '安装' ? 'btn--list' : 'btn--secondary'} btn--sm" type="button">${p.action}</button>
        </span>
      </article>`
  }

  function partRow(p) {
    return `
      <button class="card card--row${p.current ? ' card--current' : ''}" type="button">
        <span class="grow">
          <b>${p.name}</b>
          <span class="part__theme">${p.theme}</span>
        </span>
        <span class="stack stack--sm part__right">
          <span class="chip${p.variant ? ' chip--' + p.variant : ''}">${p.state}</span>
          <span class="part__pct">${p.pct}%</span>
        </span>
      </button>`
  }

  /* ---------- 共用：模块首页三栏（02 与 09 状态稿共用） ---------- */
  function examHomeCols(e) {
    return `
      <div class="col-a">
        <section class="card card--float">
          <div class="card-banner">
            <span class="card-banner__label">继续上次</span>
            <img class="card-banner__art" src="${asset('exam')}" alt="" />
          </div>
          <div class="row row--between">
            <span class="card__title">${e.resume.part}</span>
            <span class="chip chip--mint">练习中</span>
          </div>
          <div class="progress"><div class="progress__fill" style="--p:${e.resume.pct}%"></div></div>
          <p class="meta">已做 ${e.resume.done} / ${e.resume.of} 题 · 上次停在第 ${e.resume.next} 题</p>
          <button class="btn btn--primary btn--block" type="button">继续练习</button>
          <button class="btn btn--secondary btn--block" type="button">选择 Part ${ico('caret-right', 'pv-ico--sm')}</button>
        </section>

        <p class="section-title">题库</p>
        <div class="packs">
          ${e.packs.map(packRow).join('')}
        </div>
      </div>

      <div class="col-b">
        <section class="card">
          <p class="section-title">今日练习</p>
          ${e.today.map(P.taskRow).join('')}
        </section>

        <section class="card card--row card--amber">
          <span class="tileicon tileicon--amber">${ico('timer')}</span>
          <span class="grow">
            <span class="entry__name">模拟考</span>
            <span class="entry__sub">20 题 · 15 分钟 · 提交后锁定</span>
          </span>
          <button class="btn btn--secondary btn--sm" type="button">开始</button>
        </section>

        <div class="card list list--compact">
          ${P.entryRow('warning-circle-fill', 'amber', '错题本', '真题 3 题 · 单词 6 词')}
          ${P.entryRow('book-open-fill', 'violet', '词汇表', '从真题加入的词')}
        </div>
      </div>

      <aside class="col-b--detail" aria-label="最近成绩">
        <section class="card card--sky">
          <p class="section-title">最近成绩</p>
          <p class="card__title">${e.lastScore.score} / ${e.lastScore.of}</p>
          <p class="meta">正确率 ${e.lastScore.pct}% · 用时 ${e.lastScore.time} · ${e.lastScore.when}</p>
          <div class="progress"><div class="progress__fill" style="--p:${e.lastScore.pct}%"></div></div>
        </section>

        <section class="card">
          <p class="section-title">两种模式</p>
          <p class="meta"><b>练习</b>：一题一页，可改答案、跳过、标记，每题后看解析。</p>
          <p class="meta"><b>模拟考</b>：倒计时、暂停停表、自动保存，提交后不能改答案。</p>
        </section>
      </aside>`
  }

  /* ---------- 共用：答题卡 ---------- */
  function asheetNos(states) {
    var html = ''
    for (var i = 0; i < states.length; i++) {
      var s = states[i]
      var cls = s === 'd' ? ' is-done' : s === 'f' ? ' is-flag' : s === 'c' ? ' is-done is-current' : ''
      var label = s === 'f' ? '，已标记' : s === 'c' ? '，当前题' : s === 'd' ? '，已答' : '，未答'
      html +=
        '<button class="asheet__no' + cls + '" type="button" aria-label="第 ' + (i + 1) + ' 题' + label + '">' +
        (i + 1) +
        '</button>'
    }
    return html
  }

  function asheetLegend(sh) {
    return `
      <div class="asheet__legend">
        <span><i class="is-done"></i>已答 ${sh.done}</span>
        <span><i></i>未答 ${sh.none}</span>
        <span><i class="is-flag"></i>标记 ${sh.flag}</span>
      </div>`
  }

  function asheetCard(e) {
    return `
      <section class="card">
        <span class="card__title">答题卡</span>
        <div class="asheet">${asheetNos(e.sheet.states)}</div>
        ${asheetLegend(e.sheet)}
      </section>`
  }

  /* ---------- 共用：学习壳（learnbar / learn-main / learn-foot） ---------- */
  function learnShell(o) {
    return `
      <section class="screen">
        <header class="learnbar">
          <button class="iconbtn iconbtn--plain" type="button" aria-label="退出">${ico('x')}</button>
          <div class="learnbar__mid">
            <span class="learnbar__count">${o.count}</span>
            <div class="progress"><span class="progress__fill" style="--p:${o.pct}%"></span></div>
          </div>
          ${o.timer || ''}
          ${o.chip ? `<span class="chip chip--mint">${o.chip}</span>` : ''}
          <button class="iconbtn iconbtn--plain" type="button" aria-label="答题卡">${ico('grid-nine')}</button>
        </header>

        <div class="learn-main">
          <div class="learn-wrap">
            <aside class="learn-rail card">
              <span class="card__title">本轮</span>
              ${o.rail}
            </aside>
            <div class="learn-col">${o.body}</div>
            <aside class="col-b--detail" aria-label="答题卡">${o.side}</aside>
          </div>
        </div>

        <footer class="learn-foot">${o.foot}</footer>
      </section>`
  }

  function railStat(value, label) {
    return `<div class="stat"><div class="stat__value">${value}</div><div class="stat__label">${label}</div></div>`
  }

  function opts(list, correctIndex) {
    return `
      <div class="opts opts--single">
        ${list
          .map(function (t, i) {
            var key = 'ABCDEFGH'[i]
            var cls = i === correctIndex ? ' is-correct' : ''
            return (
              '<button class="opt' + cls + '" type="button"><span class="opt__key">' + key + '</span><span>' + t + '</span></button>'
            )
          })
          .join('')}
      </div>`
  }

  function explainBlock(title, explain, vocab) {
    return `
      <div class="explain">
        <b>${title}</b>
        <p>${explain}</p>
        <p>词汇：${vocab
          .map(function (v) {
            return v.w + ' /' + v.ph + '/ ' + v.zh
          })
          .join(' · ')}</p>
      </div>`
  }

  function foot(prev, next) {
    return `
      <button class="btn btn--ghost" type="button">${prev}</button>
      <button class="btn btn--secondary" type="button">${ico('flag', 'pv-ico--sm')}标记</button>
      <button class="btn btn--primary grow" type="button">${next}</button>`
  }

  /* ============================================================
     02 · 真题模块首页
     ============================================================ */
  P.templates['exam-home'] = function (d) {
    var e = d.exam
    return `
      <section class="screen">
        ${examHero(e)}
        <div class="content content--float content--split">
          ${examHomeCols(e)}
        </div>
      </section>`
  }

  /* ============================================================
     03 · 套题详情（摘要与操作 / Part 列表 / 横屏规则说明）
     ============================================================ */
  P.templates['exam-pack'] = function (d) {
    var e = d.exam
    return `
      <section class="screen">
        <div class="lightbar">
          <div class="topbar">
            <button class="iconbtn iconbtn--plain" type="button" aria-label="返回">${ico('caret-right', 'rotate-180')}</button>
            <div class="topbar__title">
              套题详情
              <span class="topbar__sub">${e.resume.pack}</span>
            </div>
            <button class="iconbtn iconbtn--plain" type="button" aria-label="套题设置">${ico('sliders-horizontal')}</button>
          </div>
        </div>

        <div class="content content--split">
          <div class="col-a">
            <section class="card card--row">
              <img class="ill--packcover" src="${asset('pack')}" alt="" />
              <span class="grow">
                <span class="card__title">${e.resume.pack}</span>
                <span class="row row--wrap">
                  <span class="chip">v2026.12.14.1</span>
                  <span class="chip chip--mint">已安装</span>
                  <span class="chip chip--outline">A2 · 剑桥</span>
                </span>
                <span class="pack__desc">192 题 · 3 选 1 · 配图 172 张</span>
                <span class="pack__intro">KET 阅读 Part 1：读告示、短信、邮件，选出正确含义。题目与配图随包下载，离线可练。</span>
              </span>
            </section>

            <section class="card">
              <div class="row row--between"><b>整体进度</b><b>${e.resume.pct}%</b></div>
              <div class="progress"><div class="progress__fill" style="--p:${e.resume.pct}%"></div></div>
              <p class="meta">已做 ${e.resume.done} / ${e.resume.of} 题 · 正确率 81%</p>
              <button class="btn btn--primary btn--block" type="button">继续练习</button>
              <button class="btn btn--secondary btn--block" type="button">模拟考（20 题 · 15 分钟）</button>
            </section>
          </div>

          <div class="col-b">
            <p class="section-title">Part 列表</p>
            <div class="parts-grid">
              ${e.parts.map(partRow).join('')}
            </div>
          </div>

          <aside class="col-b--detail" aria-label="练习规则">
            <section class="card card--tint">
              <p class="section-title">练习规则</p>
              <p class="meta">一题一页；可改答案、跳过、标记不确定；每题后看解析，或全部做完再看。</p>
              <p class="meta">练习不评 FSRS；答错进错题本，可加入背词。</p>
            </section>

            <section class="card">
              <details class="details">
                <summary>模拟考规则</summary>
                <p class="meta">倒计时、暂停停表、自动保存；时间到自动提交；提交后不能改答案。</p>
              </details>
            </section>
          </aside>
        </div>
      </section>`
  }

  /* ============================================================
     04 / 05 · 普通练习（三种题型）+ 答题卡 Sheet
     data-variant = mc3 | matching | cloze；data-sheet = 1 时打开答题卡
     ============================================================ */
  P.templates['exam-practice'] = function (d, ds) {
    var e = d.exam
    var variant = ds.variant || 'mc3'
    var body = ''
    var count = ''
    var footHtml = foot('上一题', '下一题')

    if (variant === 'matching') {
      var m = e.matching
      count = 'Part 2 · 第 ' + m.q.no + ' / ' + m.q.of + ' 题'
      body =
        '<section class="card qcard">' +
        '<div class="qcard__lead"><span class="chip">匹配</span><span class="meta">' + count + '</span></div>' +
        '<p class="qcard__text">' + m.prompt + '</p>' +
        '<div class="qcard__blocks">' +
        m.blocks
          .map(function (b) {
            return (
              '<div class="qcard__block"><b>Text ' + b.label + ' · ' + b.title + '</b><p>' + b.text + '</p></div>'
            )
          })
          .join('') +
        '</div>' +
        '<p class="qcard__text"><b>' + m.q.no + '.</b> ' + m.q.text + '</p>' +
        '</section>' +
        opts(m.q.options, m.q.answer) +
        explainBlock('正确答案 Text ' + 'ABC'[m.q.answer], m.q.explain, m.q.vocab)
    } else if (variant === 'cloze') {
      var c = e.cloze
      count = 'Part 5 · 第 3 / 6 空'
      footHtml = foot('上一空', '下一空')
      var text = ''
      for (var i = 0; i < c.segments.length; i++) {
        text += c.segments[i]
        if (i < c.gaps.length) {
          var g = c.gaps[i]
          /* 行内输入：直接在空位里打字，不另设输入框（用户 2026-12-14 拍板） */
          text +=
            '<input class="qcard__gap' +
            (g.filled ? ' is-filled' : '') +
            (g.current ? ' is-current' : '') +
            '" type="text" size="8" value="' + g.value + '" aria-label="第 ' + g.n + ' 空" />'
        }
      }
      body =
        '<section class="card qcard">' +
        '<div class="qcard__lead"><span class="chip">完形填空</span><span class="meta">Part 5 · 1 篇 · 6 空</span></div>' +
        '<p class="qcard__text">' + c.prompt + '</p>' +
        '<p class="qcard__text">' + text + '</p>' +
        '<p class="meta">点空位直接输入；底部「上一空 / 下一空」切换当前空。</p>' +
        '</section>' +
        explainBlock('参考解析', c.explain, c.vocab)
    } else {
      var q = e.mc3
      count = 'Part 1 · 第 ' + q.no + ' / ' + q.of + ' 题'
      body =
        '<section class="card qcard">' +
        '<div class="qcard__lead"><span class="chip">' + q.kind + '</span><span class="meta">' + count + '</span></div>' +
        '<p class="qcard__text">' + q.text + '</p>' +
        '<img class="qcard__img" src="' + wordImg(q.image) + '" alt="题目配图" />' +
        '</section>' +
        opts(q.options, q.answer) +
        explainBlock('正确答案 ' + 'ABC'[q.answer], q.explain, q.vocab)
    }

    var sheet = ''
    if (ds.sheet === '1') {
      sheet = `
        <div class="sheet is-on" role="dialog" aria-modal="true" aria-label="答题卡">
          <div class="sheet__panel">
            <span class="card__title">答题卡</span>
            <p class="meta">已答 ${e.sheet.done} · 未答 ${e.sheet.none} · 标记 ${e.sheet.flag}</p>
            <div class="asheet">${asheetNos(e.sheet.states)}</div>
            ${asheetLegend(e.sheet)}
            <div class="row">
              <button class="btn btn--secondary grow" type="button">继续作答</button>
              <button class="btn btn--primary grow" type="button">提交</button>
            </div>
          </div>
        </div>`
    }

    return (
      learnShell({
        count: count,
        pct: 38,
        chip: '练习',
        rail: railStat(20, '题') + railStat(12, '已答') + railStat(2, '标记') + railStat(1, '跳过'),
        body: body,
        side: asheetCard(e),
        foot: footHtml,
      }) + sheet
    )
  }

  /* ============================================================
     06 / 07 · 模拟考 + 提交确认 Sheet
     ============================================================ */
  P.templates['exam-mock'] = function (d, ds) {
    var e = d.exam
    var q = e.mock
    var count = '第 ' + q.no + ' / ' + q.of + ' 题'

    var body =
      '<section class="card qcard">' +
      '<div class="qcard__lead"><span class="chip">' + q.kind + '</span><span class="meta">Part 1 · 模拟考</span></div>' +
      '<p class="qcard__text">' + q.text + '</p>' +
      '<img class="qcard__img" src="' + wordImg(q.image) + '" alt="题目配图" />' +
      '</section>' +
      opts(q.options, -1)

    var sheet = ''
    if (ds.sheet === '1') {
      sheet = `
        <div class="sheet is-on" role="dialog" aria-modal="true" aria-label="提交确认">
          <div class="sheet__panel">
            <span class="card__title">提交这份试卷？</span>
            <p class="meta">提交后答案锁定，不能再改；未答的题按错题处理。</p>
            <div class="banner banner--warn">
              ${ico('warning-circle')}
              <span>还有 ${e.sheet.none} 题没答 · 标记 ${e.sheet.flag} 题</span>
            </div>
            <div class="row">
              <button class="btn btn--secondary grow" type="button">继续检查</button>
              <button class="btn btn--primary grow" type="button">确认提交</button>
            </div>
          </div>
        </div>`
    }

    return (
      learnShell({
        count: count,
        pct: 25,
        timer:
          '<button class="timer is-warn" type="button" aria-label="暂停计时，剩余 14 分 32 秒">' +
          ico('pause', 'pv-ico--sm') +
          '<span>14:32</span></button>',
        rail:
          railStat(20, '题') + railStat(4, '已答') + railStat(16, '未答') + railStat(1, '标记'),
        body: body,
        side:
          asheetCard(e) +
          '<button class="btn btn--secondary btn--block" type="button">提交试卷</button>',
        foot: foot('上一题', '下一题'),
      }) + sheet
    )
  }

  /* ============================================================
     08 · 成绩报告
     ============================================================ */
  P.templates['exam-report'] = function (d) {
    var r = d.exam.report
    return `
      <section class="screen">
        <div class="lightbar">
          <div class="topbar">
            <button class="iconbtn iconbtn--plain" type="button" aria-label="返回">${ico('caret-right', 'rotate-180')}</button>
            <div class="topbar__title">
              成绩报告
              <span class="topbar__sub">模拟考 · 阅读 Part 1–3 · ${r.of} 题</span>
            </div>
          </div>
        </div>

        <div class="content content--split">
          <div class="col-a">
            <section class="card card--center">
              <img class="ill ill--result" src="${asset('medal')}" alt="" />
              <span class="card__title">${r.score} / ${r.of}</span>
              <p class="meta">正确率 ${r.pct}% · 用时 ${r.time}</p>
              <div class="stars" aria-hidden="true">
                ${ico('star-fill')}${ico('star-fill')}${ico('star-fill')}
              </div>
            </section>

            <div class="stats">
              <div class="card card--stat card--tint">
                <span class="stats-kpi__icon">${ico('seal-check')}</span>
                <div class="stat__value">${r.score}</div>
                <div class="stat__label">答对</div>
              </div>
              <div class="card card--stat card--sky">
                <span class="stats-kpi__icon">${ico('target')}</span>
                <div class="stat__value">${r.pct}%</div>
                <div class="stat__label">正确率</div>
              </div>
              <div class="card card--stat card--violet">
                <span class="stats-kpi__icon">${ico('clock')}</span>
                <div class="stat__value">${r.time}</div>
                <div class="stat__label">用时</div>
              </div>
              <div class="card card--stat card--amber">
                <span class="stats-kpi__icon">${ico('warning-circle')}</span>
                <div class="stat__value">${r.unanswered}</div>
                <div class="stat__label">未答</div>
              </div>
            </div>

            <section class="card">
              <span class="card__title">各题型得分</span>
              ${r.parts
                .map(function (p) {
                  var pct = Math.round((p.got / p.of) * 100)
                  return (
                    '<div class="score-row"><span>' + p.name + '</span>' +
                    '<span class="progress"><span class="progress__fill" style="--p:' + pct + '%"></span></span>' +
                    '<b>' + p.got + ' / ' + p.of + '</b></div>'
                  )
                })
                .join('')}
              <p class="meta">薄弱题型：Part 2 · 匹配（75%）</p>
            </section>
          </div>

          <div class="col-b">
            <p class="section-title">错题与解析</p>
            ${r.wrongs
              .map(function (w) {
                return (
                  '<section class="card">' +
                  '<div class="row row--between">' +
                  '<span class="chip chip--coral">第 ' + w.no + ' 题 · 错</span>' +
                  '<button class="btn btn--list btn--sm" type="button">' + ico('plus', 'pv-ico--sm') + '加入背词</button>' +
                  '</div>' +
                  '<p class="qcard__text">' + w.text + '</p>' +
                  '<p class="meta">你的答案：' + w.mine + '</p>' +
                  '<p class="meta"><b>正确答案：' + w.right + '</b></p>' +
                  '<details class="details"><summary>解析</summary><p class="meta">' + w.explain + '</p></details>' +
                  '</section>'
                )
              })
              .join('')}
          </div>

          <aside class="col-b--detail" aria-label="成绩口径">
            <section class="card card--tint">
              <p class="section-title">这份成绩怎么算</p>
              <p class="meta">每题 1 分；未答按错处理；标记不影响得分。</p>
              <p class="meta">模拟考不写 FSRS；错题自动进错题本，可加入背词。</p>
            </section>

            <section class="card">
              <p class="section-title">下一步</p>
              <button class="btn btn--secondary btn--block" type="button">只练错题</button>
              <button class="btn btn--secondary btn--block" type="button">回题库</button>
            </section>
          </aside>
        </div>
      </section>`
  }

  /* ============================================================
     09 · 状态稿（加载 / 空 / 错误 / 离线）
     加载、空、错误三态用生产机制 .app[data-state] + .state-view，
     会隐藏整个内容区，因此这三帧是单列状态块；离线帧保留完整三端结构。
     ============================================================ */
  P.templates['exam-states'] = function (d) {
    var e = d.exam
    return `
      <section class="screen">
        ${examHero(e)}
        <div class="content content--float content--split">
          ${examHomeCols(e)}

          <div class="state-view" data-state="loading" role="status" aria-live="polite">
            <span class="skeleton"></span>
            <span class="skeleton"></span>
            <span class="skeleton"></span>
            <span class="skeleton"></span>
            <p class="meta">正在读取题库…</p>
          </div>

          <div class="state-view" data-state="empty">
            <div class="empty">
              <img class="empty__art" src="${asset('emptyshelf-96')}" alt="" />
              <p class="empty__title">还没有题库</p>
              <p class="meta">去题库商店下载一个 KET 真题包，下载后离线也能练。</p>
              <button class="btn btn--primary" type="button">去题库商店</button>
            </div>
          </div>

          <div class="state-view" data-state="error">
            <div class="empty">
              <img class="empty__art" src="${asset('emptyshelf-96')}" alt="" />
              <p class="empty__title">题库读取失败</p>
              <p class="meta">本地数据没有问题，稍后再试一次。</p>
              <button class="btn btn--primary" type="button">重试</button>
            </div>
          </div>
        </div>
      </section>`
  }
})(window.KET_PROTO)
