/* ============================================================
   三模块原型 · 18–26 口语（design/preview/2026-12-14-modules/screens-speaking.js）
   规则依据 docs/spec/03-口语.md §3（流程）/ §4（降级）/ §5（录音生命周期）。
   只用已登记类 + proto.css 提案类（.bubble / .respond）。
   口语不占底部导航：全部页面隐藏底栏，靠顶栏返回键回首页。
   ============================================================ */

window.KET_PROTO = window.KET_PROTO || {}
window.KET_PROTO.templates = window.KET_PROTO.templates || {}

;(function (P) {
  var ico = P.ico
  var asset = P.asset

  function speakingHero(s) {
    return `
      <div class="hero">
        <div class="topbar">
          <div class="topbar__title">
            口语
            <span class="topbar__sub">KET 口语 Part 1 · Part 2 · ${s.total} 个场景</span>
          </div>
          <button class="iconbtn" type="button" aria-label="口语设置">${ico('sliders-horizontal')}</button>
        </div>
        <div class="hero__body">
          <div class="hero__text">
            <h1 class="hero__headline">今天说了 ${s.done} 句</h1>
            <p class="hero__meta">目标 ${s.goal} 句 · 还差 ${s.goal - s.done} 句</p>
          </div>
          <img class="hero__art" src="${asset('speaking')}" alt="" />
        </div>
      </div>`
  }

  function sceneRow(sc) {
    return `
      <button class="card card--row${sc.current ? ' card--current' : ''}" type="button">
        <span class="tileicon tileicon--${sc.mode === 'Part 2' ? 'sky' : 'mint'}">${ico(sc.mode === 'Part 2' ? 'image' : 'microphone')}</span>
        <span class="grow">
          <b>${sc.topic} · ${sc.mode}</b>
          <span class="part__theme">${sc.prompt}</span>
        </span>
        <span class="stack stack--sm part__right">
          <span class="chip${sc.variant ? ' chip--' + sc.variant : ''}">${sc.state}</span>
          <span class="part__pct">${sc.turns} 轮</span>
        </span>
      </button>`
  }

  function speakingHomeCols(s) {
    return `
      <div class="col-a">
        <section class="card card--float">
          <div class="card-banner">
            <span class="card-banner__label">继续上次</span>
            <img class="card-banner__art" src="${asset('speaking')}" alt="" />
          </div>
          <div class="row row--between">
            <span class="card__title">自我介绍</span>
            <span class="chip chip--mint">第 2 / 3 轮</span>
          </div>
          <div class="progress"><div class="progress__fill" style="--p:33%"></div></div>
          <p class="meta">Part 1 · 3 轮 · 上一轮评分 92</p>
          <button class="btn btn--primary btn--block" type="button">继续对话</button>
          <button class="btn btn--secondary btn--block" type="button">换个场景 ${ico('caret-right', 'pv-ico--sm')}</button>
        </section>

        <p class="section-title">场景</p>
        <div class="parts-grid">
          ${s.scenes.map(sceneRow).join('')}
        </div>
      </div>

      <div class="col-b">
        <section class="card">
          <p class="section-title">最近反馈</p>
          ${P.taskRow({ name: '自我介绍 · 第 1 轮', sub: '92 分 · 拼读清楚', chip: '回听', variant: 'outline' })}
          ${P.taskRow({ name: '周末计划 · 第 1 轮', sub: '未评分 · 服务暂不可用', chip: '重练', variant: 'outline' })}
        </section>

        <section class="card card--row card--sky">
          <span class="tileicon tileicon--sky">${ico('lock-simple')}</span>
          <span class="grow">
            <span class="entry__name">录音不留存</span>
            <span class="entry__sub">离开结果页就删除；只保留评分汇总</span>
          </span>
        </section>
      </div>

      <aside class="col-b--detail" aria-label="评分与隐私">
        <section class="card card--tint">
          <p class="section-title">怎么算完成</p>
          <p class="meta">把预设轮次说完就算完成，不要求发音满分。</p>
          <p class="meta">评分不改 FSRS；语音评分不是唯一依据。</p>
        </section>

        <section class="card">
          <p class="section-title">隐私</p>
          <p class="meta">录音只在结果页临时保留，可回听；离开即删除，不进备份与同步。</p>
        </section>
      </aside>`
  }

  /* ============================================================
     18 · 场景列表
     ============================================================ */
  P.templates['speaking-home'] = function (d) {
    var s = d.speaking
    return `
      <section class="screen">
        ${speakingHero(s)}
        <div class="content content--float content--split">
          ${speakingHomeCols(s)}
        </div>
      </section>`
  }

  /* ============================================================
     19 · 场景说明
     ============================================================ */
  P.templates['speaking-brief'] = function (d) {
    var s = d.speaking
    return `
      <section class="screen">
        <div class="lightbar">
          <div class="topbar">
            <button class="iconbtn iconbtn--plain" type="button" aria-label="返回">${ico('caret-right', 'rotate-180')}</button>
            <div class="topbar__title">
              场景说明
              <span class="topbar__sub">周末计划 · Part 2</span>
            </div>
          </div>
        </div>

        <div class="content content--split">
          <div class="col-a">
            <section class="card">
              <img class="ill ill--scene" src="../../../assets/legacy/img/speaking/p2-01.jpg" alt="周六公园场景" />
              <span class="card__title">周末计划</span>
              <p class="meta">Part 2 · 2 轮 · 你和同伴一起商量周六做什么</p>
            </section>

            <section class="card">
              <span class="card__title">角色与目标</span>
              <div class="list">
                <div class="list__item">
                  <span class="tileicon tileicon--sky">${ico('student')}</span>
                  <span class="grow">
                    <span class="entry__name">同伴 Sam</span>
                    <span class="entry__sub">先开口问，你来接话</span>
                  </span>
                </div>
                <div class="list__item">
                  <span class="tileicon tileicon--mint">${ico('target')}</span>
                  <span class="grow">
                    <span class="entry__name">你的目标</span>
                    <span class="entry__sub">回应同伴，再补一句细节（时间、地点）</span>
                  </span>
                </div>
              </div>
            </section>

            <section class="card">
              <span class="card__title">轮次预览</span>
              <div class="list">
                <div class="list__item">
                  <b class="part__pct">1</b>
                  <span class="grow"><span class="meta">It's sunny on Saturday. What can we do together?</span></span>
                </div>
                <div class="list__item">
                  <b class="part__pct">2</b>
                  <span class="grow"><span class="meta">Good idea! What time shall we meet?</span></span>
                </div>
              </div>
              <button class="btn btn--primary btn--block" type="button">开始对话</button>
            </section>
          </div>

          <div class="col-b">
            <section class="card card--amber">
              <p class="section-title">录音说明</p>
              <p class="meta">点麦克风时才申请权限；说完再点一下，停止后自动提交评测。</p>
              <p class="meta">不想录音可以用文字回答，流程一样能走完。</p>
            </section>

            <section class="card">
              <p class="section-title">可用词</p>
              <div class="row row--wrap">
                <span class="chip">park</span>
                <span class="chip">ride bikes</span>
                <span class="chip">kite</span>
                <span class="chip">picnic</span>
              </div>
            </section>
          </div>

          <aside class="col-b--detail" aria-label="评分口径">
            <section class="card card--tint">
              <p class="section-title">评分口径</p>
              <p class="meta">完成预设轮次即完成；评分只作反馈，不改 FSRS。</p>
              <p class="meta">服务不可用时显示“未评分”，不认定未掌握。</p>
            </section>
          </aside>
        </div>
      </section>`
  }

  /* ============================================================
     20–24 · 对话轮次
     data-variant = idle | rec | mic-denied | ise-down | offline
     ============================================================ */
  P.templates['speaking-turn'] = function (d, ds) {
    var s = d.speaking
    var variant = ds.variant || 'idle'

    var bubbles = s.turns
      .map(function (t) {
        if (t.role === 'me') {
          return (
            '<div class="bubble bubble--me"><span class="bubble__role">' + t.name + '</span>' +
            '<p class="bubble__text">' + t.text + '</p></div>'
          )
        }
        /* 只有当前轮次给「再听一遍」：已完成的轮次不再占一行 44px 控件 */
        var audio = t.current
          ? '<div class="bubble__row"><button class="audio" type="button" aria-label="再听一遍">' +
            ico('speaker-high') +
            '</button><span class="meta">再听一遍</span></div>'
          : ''
        return (
          '<div class="bubble bubble--peer"><span class="bubble__role">' + t.name + '</span>' +
          '<p class="bubble__text">' + t.text + '</p>' + audio + '</div>'
        )
      })
      .join('')

    var respond = ''
    var footMain = '说完了'
    var footSub = '跳过这一轮'

    if (variant === 'rec') {
      footMain = '停止并提交'
      respond = `
        <section class="card respond">
          <button class="mic is-recording" type="button" aria-label="停止录音">${ico('microphone')}</button>
          <div class="wave" aria-hidden="true">
            <i style="--h:30%"></i><i style="--h:60%"></i><i style="--h:90%"></i><i style="--h:45%"></i>
            <i style="--h:75%"></i><i style="--h:35%"></i><i style="--h:85%"></i><i style="--h:50%"></i>
          </div>
          <p class="mic__timer">00:04</p>
          <p class="mic__state">正在录音，说完再点一下</p>
        </section>`
    } else if (variant === 'mic-denied') {
      footMain = '提交文字'
      respond = `
        <section class="card respond">
          <div class="banner banner--warn">
            ${ico('microphone-slash')}
            <span>没有拿到麦克风权限。可以先用文字回答，或跳过这一轮。</span>
          </div>
          <textarea class="input input--area" placeholder="用英语写下你的回答" aria-label="用文字回答"></textarea>
          <p class="meta">文字回答不评分，但这一轮算完成。</p>
        </section>`
    } else if (variant === 'ise-down') {
      footMain = '继续'
      respond = `
        <section class="card respond">
          <div class="banner banner--warn">
            ${ico('warning-circle')}
            <span>评测服务暂时不可用，这一轮先不评分。</span>
          </div>
          <p class="meta">不影响完成；可以重试一次，或直接继续。</p>
          <button class="btn btn--secondary" type="button">${ico('arrows-clockwise', 'pv-ico--sm')}重试</button>
        </section>`
    } else if (variant === 'offline') {
      footMain = '说完了'
      respond = `
        <section class="card respond">
          <div class="banner banner--warn">
            ${ico('wifi-slash')}
            <span>离线中：系统语音可能不可用，先看文本。</span>
          </div>
          <button class="mic" type="button" aria-label="开始录音">${ico('microphone')}</button>
          <p class="mic__state">点一下开始说</p>
          <button class="link" type="button">用文字回答</button>
        </section>`
    } else {
      respond = `
        <section class="card respond">
          <button class="mic" type="button" aria-label="开始录音">${ico('microphone')}</button>
          <p class="mic__state">点一下开始说</p>
          <button class="link" type="button">用文字回答</button>
        </section>`
    }

    return `
      <section class="screen">
        <header class="learnbar">
          <button class="iconbtn iconbtn--plain" type="button" aria-label="退出对话">${ico('x')}</button>
          <div class="learnbar__mid">
            <span class="learnbar__count">第 2 / 3 轮</span>
            <div class="progress"><span class="progress__fill" style="--p:33%"></span></div>
          </div>
          <span class="chip chip--mint">口语</span>
        </header>

        <div class="learn-main">
          <div class="learn-wrap">
            <aside class="learn-rail card">
              <span class="card__title">本轮</span>
              <div class="stat"><div class="stat__value">3</div><div class="stat__label">轮</div></div>
              <div class="stat"><div class="stat__value">1</div><div class="stat__label">已完成</div></div>
              <div class="stat"><div class="stat__value">92</div><div class="stat__label">上轮评分</div></div>
            </aside>

            <div class="learn-col">
              ${bubbles}
              ${respond}
            </div>

            <aside class="col-b--detail" aria-label="参考表达">
              <section class="card card--tint">
                <p class="section-title">参考表达</p>
                <p class="qcard__text">${s.sample.text}</p>
              </section>

              <section class="card">
                <p class="section-title">提示</p>
                <p class="meta">${s.sample.tip}</p>
                <p class="meta">${s.sample.tipErr}</p>
              </section>
            </aside>
          </div>
        </div>

        <footer class="learn-foot">
          <button class="btn btn--ghost" type="button">${footSub}</button>
          <button class="btn btn--primary grow" type="button">${footMain}</button>
        </footer>
      </section>`
  }

  /* ============================================================
     25 · 统一反馈
     ============================================================ */
  P.templates['speaking-result'] = function (d) {
    var s = d.speaking
    var r = s.result
    return `
      <section class="screen">
        <div class="lightbar">
          <div class="topbar">
            <button class="iconbtn iconbtn--plain" type="button" aria-label="返回">${ico('caret-right', 'rotate-180')}</button>
            <div class="topbar__title">
              对话完成
              <span class="topbar__sub">自我介绍 · Part 1 · 3 轮</span>
            </div>
          </div>
        </div>

        <div class="content content--split">
          <div class="col-a">
            <section class="card card--center">
              <img class="ill ill--result" src="${asset('lumi-win')}" alt="" />
              <span class="card__title">${r.score} 分</span>
              <div class="stars" aria-hidden="true">
                ${ico('star-fill')}${ico('star-fill')}${ico('star-fill')}
              </div>
              <p class="meta">3 轮完成 · 2 轮已评分 · 1 轮未评分</p>
              <button class="audio audio--label" type="button">${ico('speaker-high')}回听我的录音</button>
            </section>

            <section class="card">
              <span class="card__title">问题位置</span>
              <p class="meta">${r.issue}</p>
              <span class="card__title">正确表达</span>
              <p class="qcard__text">${r.better}</p>
              <span class="card__title">改进建议</span>
              <p class="meta">${r.advice}</p>
            </section>
          </div>

          <div class="col-b">
            <section class="card">
              <span class="card__title">逐轮</span>
              <div class="list">
                ${r.rounds
                  .map(function (x) {
                    return (
                      '<div class="list__item"><b class="part__pct">' + x.no + '</b>' +
                      '<span class="grow"><span class="meta">' + x.ask + '</span></span>' +
                      '<span class="chip' + (x.score === null ? '' : ' chip--mint') + '">' +
                      (x.score === null ? x.state : x.score + ' 分') +
                      '</span></div>'
                    )
                  })
                  .join('')}
              </div>
            </section>

            <section class="card card--tint">
              <div class="row row--between">
                <span class="card__title">本次奖励</span>
                <span class="chip chip--mint">能量 +6</span>
              </div>
              <div class="progress"><div class="progress__fill" style="--p:68%"></div></div>
              <p class="meta">能量 62 → 68 / 100 · 连续 5 天</p>
            </section>

            <div class="row">
              <button class="btn btn--secondary grow" type="button">再练一遍</button>
              <button class="btn btn--primary grow" type="button">完成</button>
            </div>
          </div>

          <aside class="col-b--detail" aria-label="评分口径">
            <section class="card card--sky">
              <p class="section-title">评分口径</p>
              <p class="meta">完成预设轮次即完成；未评分的一轮显示“未评分”，不认定未掌握。</p>
              <p class="meta">评分不改 FSRS。</p>
            </section>

            <section class="card">
              <p class="section-title">录音</p>
              <p class="meta">现在可以回听；离开这一页就删除原始录音，只保留评分汇总。</p>
            </section>
          </aside>
        </div>
      </section>`
  }

  /* ============================================================
     26 · 状态稿（加载 / 空 / 错误 / 离线）
     ============================================================ */
  P.templates['speaking-states'] = function (d) {
    var s = d.speaking
    return `
      <section class="screen">
        ${speakingHero(s)}
        <div class="content content--float content--split">
          ${speakingHomeCols(s)}

          <div class="state-view" data-state="loading" role="status" aria-live="polite">
            <span class="skeleton"></span>
            <span class="skeleton"></span>
            <span class="skeleton"></span>
            <p class="meta">正在读取场景…</p>
          </div>

          <div class="state-view" data-state="empty">
            <div class="empty">
              <img class="empty__art" src="${asset('emptyshelf-96')}" alt="" />
              <p class="empty__title">还没有场景</p>
              <p class="meta">去内容商店下载一个口语包，下载后离线也能练文本流程。</p>
              <button class="btn btn--primary" type="button">去内容商店</button>
            </div>
          </div>

          <div class="state-view" data-state="error">
            <div class="empty">
              <img class="empty__art" src="${asset('emptyshelf-96')}" alt="" />
              <p class="empty__title">场景读取失败</p>
              <p class="meta">本地数据没有问题，稍后再试一次。</p>
              <button class="btn btn--primary" type="button">重试</button>
            </div>
          </div>
        </div>
      </section>`
  }
})(window.KET_PROTO)
