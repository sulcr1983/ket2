/* ============================================================
   三模块原型 · 10–17 读课文（design/preview/2026-12-14-modules/screens-reading.js）
   规则依据 docs/spec/04-阅读.md §3（排版 / 逐句播放 / 查词 / 重点词）与 §4（完成规则）。
   只用已登记类 + proto.css 提案类（.passage / .sent / .sent__zh / .kw / .reader-bar）。
   查词卡沿用 spec 14 §3.6.1 的四段结构（.word-detail__head / __quote / __stats / details）。
   ============================================================ */

window.KET_PROTO = window.KET_PROTO || {}
window.KET_PROTO.templates = window.KET_PROTO.templates || {}

;(function (P) {
  var ico = P.ico
  var asset = P.asset

  var KEYWORDS = ['nurse', 'hospital', 'writer', 'exciting']

  function markKw(text) {
    KEYWORDS.forEach(function (w) {
      text = text.replace(new RegExp('\\b' + w + '\\b', 'g'), '<span class="kw">' + w + '</span>')
    })
    return text
  }

  function readingHero(r) {
    return `
      <div class="hero">
        <div class="topbar">
          <div class="topbar__title">
            读课文
            <span class="topbar__sub">A2 · ${r.total} 篇 · 逐句中英对照</span>
          </div>
          <button class="iconbtn" type="button" aria-label="阅读设置">${ico('sliders-horizontal')}</button>
        </div>
        <div class="hero__body">
          <div class="hero__text">
            <h1 class="hero__headline">今天读了 ${r.done} 篇</h1>
            <p class="hero__meta">目标 ${r.goal} 篇 · 已完成</p>
          </div>
          <img class="hero__art" src="${asset('reading')}" alt="" />
        </div>
      </div>`
  }

  function passageRow(p) {
    return `
      <button class="card card--row${p.current ? ' card--current' : ''}" type="button">
        <span class="grow">
          <b>${p.title}</b>
          <span class="part__theme">${p.meta}</span>
        </span>
        <span class="stack stack--sm part__right">
          <span class="chip${p.variant ? ' chip--' + p.variant : ''}">${p.state}</span>
          <span class="part__pct">${p.pct}%</span>
        </span>
      </button>`
  }

  function wordRow(w) {
    return `
      <button class="list__item" type="button">
        <span class="grow">
          <span class="entry__name">${w.w} <span class="vlist__ph">/${w.ph}/</span></span>
          <span class="entry__sub">${w.zh}</span>
        </span>
        ${ico('caret-right', 'pv-ico--sm')}
      </button>`
  }

  function readingHomeCols(r) {
    var p = r.passage
    return `
      <div class="col-a">
        <section class="card card--float">
          <div class="card-banner">
            <span class="card-banner__label">继续上次</span>
            <img class="card-banner__art" src="${asset('reading')}" alt="" />
          </div>
          <div class="row row--between">
            <span class="card__title">${p.title}</span>
            <span class="chip chip--mint">读到第 ${p.current + 1} 句</span>
          </div>
          <div class="progress"><div class="progress__fill" style="--p:50%"></div></div>
          <p class="meta">${p.level} · ${p.sentences.length} 句 · ${p.words} 词 · 已读 50%</p>
          <button class="btn btn--primary btn--block" type="button">继续阅读</button>
          <button class="btn btn--secondary btn--block" type="button">换一篇 ${ico('caret-right', 'pv-ico--sm')}</button>
        </section>

        <p class="section-title">课文</p>
        <div class="parts-grid">
          ${r.list.map(passageRow).join('')}
        </div>
      </div>

      <div class="col-b">
        <section class="card">
          <p class="section-title">今日阅读</p>
          ${P.taskRow({ name: p.title, sub: '读到第 ' + (p.current + 1) + ' 句 · 还差 3 句', chip: '继续', variant: 'mint' })}
          ${P.taskRow({ name: 'A family of dancers', sub: 'A2 · 6 句 · 89 词', chip: '新篇', variant: 'outline' })}
        </section>

        <section class="card card--row card--violet">
          <span class="tileicon tileicon--violet">${ico('bookmark-simple')}</span>
          <span class="grow">
            <span class="entry__name">重点词复习</span>
            <span class="entry__sub">本篇 4 个重点词 · 2 个已加入背词</span>
          </span>
          <button class="btn btn--secondary btn--sm" type="button">查看</button>
        </section>
      </div>

      <aside class="col-b--detail" aria-label="阅读说明">
        <section class="card card--sky">
          <p class="section-title">最近阅读</p>
          <p class="card__title">${p.title}</p>
          <p class="meta">${p.level} · ${p.sentences.length} 句 · ${p.words} 词</p>
          <div class="progress"><div class="progress__fill" style="--p:50%"></div></div>
        </section>

        <section class="card">
          <p class="section-title">读完就算完成</p>
          <p class="meta">读完一篇即完成任务；跟读可选，不影响完成。</p>
          <p class="meta">阅读不写 FSRS；重点词可收藏或加入背词。</p>
        </section>
      </aside>`
  }

  /* ============================================================
     10 · 读课文模块首页
     ============================================================ */
  P.templates['reading-home'] = function (d) {
    var r = d.reading
    return `
      <section class="screen">
        ${readingHero(r)}
        <div class="content content--float content--split">
          ${readingHomeCols(r)}
        </div>
      </section>`
  }

  /* ============================================================
     11 / 12 / 13 / 14 / 15 · 阅读器
     data-variant = plain（译文关）| zh（译文开）| noaudio（音频缺失）
     data-sheet   = word（查词 Sheet）| noresult（查词无结果）
     ============================================================ */
  P.templates.reader = function (d, ds) {
    var r = d.reading
    var p = r.passage
    var variant = ds.variant || 'plain'
    var zh = variant === 'zh'
    var noaudio = variant === 'noaudio'

    var sentences = p.sentences
      .map(function (s, i) {
        var cls = i === p.current ? ' is-current' : i < p.current ? ' is-read' : ''
        return (
          '<span class="sent' + cls + '">' + markKw(s.en) +
          (zh ? '<span class="sent__zh">' + s.zh + '</span>' : '') +
          '</span>'
        )
      })
      .join(' ')

    var warn = noaudio
      ? `<div class="banner banner--warn">
           ${ico('speaker-slash')}
           <span>这篇课文暂时没有音频，可以先读文本；读完同样算完成。</span>
         </div>`
      : ''

    var playBtn = noaudio
      ? `<button class="btn btn--primary" type="button" disabled>${ico('play', 'pv-ico--sm')}播放</button>`
      : `<button class="btn btn--primary" type="button">${ico('pause', 'pv-ico--sm')}暂停</button>`

    var status = noaudio
      ? '第 ' + (p.current + 1) + ' / ' + p.sentences.length + ' 句 · 暂无音频'
      : '第 ' + (p.current + 1) + ' / ' + p.sentences.length + ' 句 · 播放中'

    var word = r.words[0]

    var sheet = ''
    if (ds.sheet === 'word') {
      sheet = `
        <div class="sheet is-on" role="dialog" aria-modal="true" aria-label="查词">
          <div class="sheet__panel">
            <section class="card word-detail__head">
              <div class="row row--between">
                <span class="chip chip--outline">${ico('star-fill', 'pv-ico--sm')}收藏</span>
                <span class="meta">来自课文 · ${p.title}</span>
              </div>
              <p class="stem__word">${word.w}</p>
              <p class="stem__ph">/${word.ph}/</p>
              <p class="stem__zh">${word.zh}</p>
            </section>

            <section class="card word-detail__quote">
              <p class="ex__en">${word.ex.en}</p>
              <p class="meta">${word.ex.zh}</p>
              <p class="meta">${word.kid}</p>
            </section>

            <div class="stats word-detail__stats">
              <div class="card card--stat card--amber">
                <div class="stat__value">0</div>
                <div class="stat__label">错误次数</div>
              </div>
              <div class="card card--stat card--sky">
                <div class="stat__value">2</div>
                <div class="stat__label">复习次数</div>
              </div>
            </div>
            <p class="meta">来自目标词库 · 强化词 KET Part1 必背核心词</p>

            <button class="btn btn--primary btn--block" type="button">加入背词</button>

            <details class="details">
              <summary>来源与原始数据</summary>
              <p class="meta">词池 2026.12.11.3 · slug: ${word.w} · 查词不写学习数据</p>
            </details>
          </div>
        </div>`
    } else if (ds.sheet === 'noresult') {
      sheet = `
        <div class="sheet is-on" role="dialog" aria-modal="true" aria-label="查词">
          <div class="sheet__panel">
            <span class="card__title">暂无释义</span>
            <p class="meta">词池里没有找到 “twentieth”。</p>

            <section class="card">
              <div class="row row--between">
                <span class="entry__name">收藏到生词本</span>
                <button class="btn btn--secondary btn--sm" type="button">${ico('star-fill', 'pv-ico--sm')}收藏</button>
              </div>
            </section>

            <div class="banner banner--warn">
              ${ico('info')}
              <span>自建词库还没开放，暂时只能收藏。</span>
            </div>

            <button class="btn btn--primary btn--block" type="button">知道了</button>
          </div>
        </div>`
    }

    return `
      <section class="screen">
        <div class="lightbar">
          <div class="topbar">
            <button class="iconbtn iconbtn--plain" type="button" aria-label="返回">${ico('caret-right', 'rotate-180')}</button>
            <div class="topbar__title">
              ${p.title}
              <span class="topbar__sub">${p.level} · ${p.sentences.length} 句 · ${p.words} 词</span>
            </div>
            <button class="iconbtn iconbtn--plain" type="button" aria-label="${zh ? '关闭译文' : '显示译文'}">${ico('translate')}</button>
          </div>
        </div>

        <div class="content content--split">
          <div class="col-a">
            ${warn}
            <article class="card">
              <div class="passage${zh ? ' passage--zh' : ''}">
                <h1 class="passage__title">${p.title}</h1>
                <p class="passage__meta">${p.level} · ${p.sentences.length} 句 · ${p.words} 词 · 标题待人工维护（源：${p.srcTitle}）</p>
                <p class="passage__para">${sentences}</p>
              </div>
            </article>
          </div>

          <div class="col-b">
            <section class="card">
              <span class="card__title">句子</span>
              <div class="list">
                ${p.sentences
                  .map(function (s, i) {
                    return (
                      '<button class="list__item" type="button">' +
                      '<b class="part__pct">' + (i + 1) + '</b>' +
                      '<span class="grow"><span class="meta">' + s.en + '</span></span>' +
                      (i === p.current ? '<span class="chip chip--amber">播放中</span>' : '') +
                      '</button>'
                    )
                  })
                  .join('')}
              </div>
            </section>

            <section class="card">
              <span class="card__title">重点词</span>
              <div class="list">
                ${r.words.map(wordRow).join('')}
              </div>
              <button class="btn btn--secondary btn--block" type="button">全部加入背词</button>
            </section>
          </div>

          <aside class="col-b--detail" aria-label="查词">
            <section class="card word-detail__head">
              <div class="row row--between">
                <span class="chip chip--outline">${ico('star-fill', 'pv-ico--sm')}收藏</span>
                <span class="meta">点正文里的词</span>
              </div>
              <p class="stem__word">${word.w}</p>
              <p class="stem__ph">/${word.ph}/</p>
              <p class="stem__zh">${word.zh}</p>
            </section>

            <section class="card word-detail__quote">
              <p class="ex__en">${word.ex.en}</p>
              <p class="meta">${word.ex.zh}</p>
            </section>

            <button class="btn btn--list btn--block" type="button">加入背词</button>
          </aside>
        </div>

        <div class="reader-bar">
          ${playBtn}
          <button class="iconbtn iconbtn--plain" type="button" aria-label="上一句">${ico('caret-left')}</button>
          <button class="iconbtn iconbtn--plain" type="button" aria-label="下一句">${ico('caret-right')}</button>
          <span class="reader-bar__status">${status}</span>
        </div>
      </section>` + sheet
  }

  /* ============================================================
     16 · 完成反馈（读完即完成；奖励面板不播放动画）
     ============================================================ */
  P.templates['reading-done'] = function (d) {
    var r = d.reading
    var p = r.passage
    return `
      <section class="screen">
        <div class="lightbar">
          <div class="topbar">
            <button class="iconbtn iconbtn--plain" type="button" aria-label="返回">${ico('caret-right', 'rotate-180')}</button>
            <div class="topbar__title">
              读完啦
              <span class="topbar__sub">${p.title}</span>
            </div>
          </div>
        </div>

        <div class="content content--split">
          <div class="col-a">
            <section class="card card--center">
              <img class="ill ill--result" src="${asset('lumi-win')}" alt="" />
              <span class="card__title">这篇读完了</span>
              <p class="meta">${p.level} · ${p.sentences.length} 句 · ${p.words} 词</p>
              <div class="stars" aria-hidden="true">
                ${ico('star-fill')}${ico('star-fill')}${ico('star-fill')}
              </div>
            </section>

            <section class="card">
              <span class="card__title">重点词复习</span>
              <div class="list">
                ${r.words.map(wordRow).join('')}
              </div>
              <button class="btn btn--secondary btn--block" type="button">全部加入背词</button>
            </section>
          </div>

          <div class="col-b">
            <section class="card card--tint">
              <div class="row row--between">
                <span class="card__title">本次奖励</span>
                <span class="chip chip--mint">能量 +6</span>
              </div>
              <div class="progress"><div class="progress__fill" style="--p:68%"></div></div>
              <p class="meta">能量 62 → 68 / 100 · 连续 5 天</p>
            </section>

            <section class="card">
              <span class="card__title">跟读（可选）</span>
              <p class="meta">这一篇没有跟读；跟读不影响完成，也不写 FSRS。</p>
              <button class="btn btn--secondary btn--block" type="button">补一句跟读</button>
            </section>

            <div class="row">
              <button class="btn btn--primary grow" type="button">继续下一篇</button>
              <button class="btn btn--secondary grow" type="button">回课文列表</button>
            </div>
          </div>

          <aside class="col-b--detail" aria-label="结算口径">
            <section class="card card--sky">
              <p class="section-title">这次结算了什么</p>
              <p class="meta">读完一篇 = 完成一次阅读任务，结算星星与能量。</p>
              <p class="meta">不按阅读时长估算；阅读完成不代表词汇已掌握。</p>
            </section>
          </aside>
        </div>
      </section>`
  }

  /* ============================================================
     17 · 状态稿（加载 / 空 / 错误 / 离线）
     ============================================================ */
  P.templates['reading-states'] = function (d) {
    var r = d.reading
    return `
      <section class="screen">
        ${readingHero(r)}
        <div class="content content--float content--split">
          ${readingHomeCols(r)}

          <div class="state-view" data-state="loading" role="status" aria-live="polite">
            <span class="skeleton"></span>
            <span class="skeleton"></span>
            <span class="skeleton"></span>
            <p class="meta">正在读取课文…</p>
          </div>

          <div class="state-view" data-state="empty">
            <div class="empty">
              <img class="empty__art" src="${asset('emptyshelf-96')}" alt="" />
              <p class="empty__title">还没有课文</p>
              <p class="meta">去内容商店下载一个课文包，下载后离线也能读。</p>
              <button class="btn btn--primary" type="button">去内容商店</button>
            </div>
          </div>

          <div class="state-view" data-state="error">
            <div class="empty">
              <img class="empty__art" src="${asset('emptyshelf-96')}" alt="" />
              <p class="empty__title">课文读取失败</p>
              <p class="meta">本地数据没有问题，稍后再试一次。</p>
              <button class="btn btn--primary" type="button">重试</button>
            </div>
          </div>
        </div>
      </section>`
  }
})(window.KET_PROTO)
