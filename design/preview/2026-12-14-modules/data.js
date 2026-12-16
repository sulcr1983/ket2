/* ============================================================
   三模块原型 · 演示数据（design/preview/2026-12-14-modules/data.js）
   题目 / 课文 / 口语条目取自真实内容源，词条取自真实词池：
     - content/source/data/questions.json（q001 / q002 / r2s1+r2s1q1 / r5s1）
     - content/source/data/passages/cefr-a2-1-s1.json
     - content/source/data/wordpacks/speaking-ket-part1-part2.json
     - content/pool/2026.12.11.3.json（nurse / hospital / writer / exciting）
   进度、成绩、答题卡状态等**演示态**是原型虚构值，不对应真实学习数据。
   ============================================================ */

window.KET_PROTO = window.KET_PROTO || {}

;(function (P) {
  P.ico = function (name, cls) {
    return (
      '<svg class="pv-ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-ph-' + name + '"></use></svg>'
    )
  }

  P.asset = function (name) {
    return '../../../public/assets/generated/' + name + '@2x.webp'
  }

  P.wordImg = function (name) {
    return '../../../public/content/images/w/' + name + '.png'
  }

  /* ---------- 共享行结构（与生产 .list__item / .task-row 同构） ---------- */
  P.entryRow = function (icon, tone, name, sub) {
    return (
      '<button class="list__item" type="button">' +
      '<span class="tileicon tileicon--' + tone + '">' + P.ico(icon) + '</span>' +
      '<span class="grow"><span class="entry__name">' + name + '</span>' +
      '<span class="entry__sub">' + sub + '</span></span>' +
      P.ico('caret-right', 'pv-ico--sm') +
      '</button>'
    )
  }

  P.taskRow = function (t) {
    return (
      '<button class="task-row" type="button">' +
      '<span class="grow"><span class="entry__name">' + t.name + '</span>' +
      '<span class="entry__sub">' + t.sub + '</span></span>' +
      '<span class="chip' + (t.variant ? ' chip--' + t.variant : '') + '">' + t.chip + '</span>' +
      P.ico('caret-right', 'pv-ico--sm') +
      '</button>'
    )
  }

  P.data = {
    /* ---------------- 真题 ---------------- */
    exam: {
      total: 214,
      done: 4,
      goal: 10,
      resume: {
        pack: '阅读 Part 1 · 告示与标识',
        part: 'Part 1 · 告示与标识',
        done: 73,
        of: 192,
        pct: 38,
        next: 74,
      },
      packs: [
        {
          name: '阅读 Part 1 · 告示与标识',
          desc: '192 题 · 3 选 1',
          state: '已安装',
          variant: 'mint',
          action: '练习',
        },
        {
          name: '阅读 Part 2 · 匹配',
          desc: '7 题 · 共用文本',
          state: '已安装',
          variant: 'mint',
          action: '练习',
        },
        {
          name: '阅读 Part 3–4 · 长文与选词',
          desc: '11 题 · 共用短文',
          state: '未安装',
          variant: 'amber',
          action: '安装',
        },
        {
          name: '阅读 Part 5 · 完形填空',
          desc: '1 篇 · 6 空',
          state: '未安装',
          variant: 'amber',
          action: '安装',
        },
      ],
      today: [
        { name: 'Part 1 · 告示与标识', sub: '还差 6 题到今日目标', chip: '6 题', variant: 'mint' },
        { name: 'Part 2 · 匹配', sub: '上次正确率 71%', chip: '再练', variant: 'outline' },
      ],
      parts: [
        { name: 'Part 1 · 告示与标识', theme: '3 选 1 · 192 题', state: '进行中', variant: 'mint', pct: 38, current: true },
        { name: 'Part 2 · 匹配', theme: '3 选 1 · 共用 3 段文本 · 7 题', state: '未开始', variant: '', pct: 0 },
        { name: 'Part 3 · 长文阅读', theme: '3 选 1 · 共用短文 · 5 题', state: '未开始', variant: '', pct: 0 },
        { name: 'Part 4 · 选词填空', theme: '3 选 1 · 共用短文 · 6 题', state: '未开始', variant: '', pct: 0 },
        { name: 'Part 5 · 完形填空', theme: '填空 · 1 篇 6 空', state: '未开始', variant: '', pct: 0 },
      ],
      lastScore: { score: 16, of: 20, pct: 80, when: '昨天 20:40', time: '11:24' },

      /* q001 · Part 1 · 告示（配图 chess） */
      mc3: {
        id: 'q001',
        no: 74,
        of: 192,
        kind: '告示',
        text: 'Join the Chess Club! We meet every Wednesday at 4pm in the common room. Beginners welcome.',
        image: 'chess',
        options: [
          'The club is for experienced players.',
          'The Chess Club meets on Wednesdays.',
          'The Chess Club meetings are in the library.',
        ],
        answer: 1,
        explain:
          '原文「We meet every Wednesday」说明社团每周三活动，所以选 B。A 说只对老手开放，但原文「Beginners welcome」（欢迎初学者）正好相反；C 说在图书馆，原文写的是 in the common room（公共休息室）。',
        vocab: [
          { w: 'club', ph: 'klʌb', zh: 'n. 俱乐部；社团' },
          { w: 'chess', ph: 'tʃes', zh: 'n. 国际象棋' },
          { w: 'beginner', ph: 'biˈginə', zh: 'n. 初学者' },
        ],
      },

      /* q002 · 模拟考第 5 题 */
      mock: {
        id: 'q002',
        no: 5,
        of: 20,
        kind: '告示',
        text: 'Please do not leave bags unattended.',
        image: 'bag',
        options: [
          'You can leave your bags in a specific area.',
          'You should check your bags at the entrance.',
          'You should keep your bags with you.',
        ],
        answer: 2,
        explain:
          '原文「do not leave bags unattended」是让你别让包没人看管，也就是要随身带着，所以选 C。',
        vocab: [
          { w: 'bag', ph: 'bæg', zh: 'n. 袋子；包' },
          { w: 'unattended', ph: 'ˌʌnəˈtendid', zh: 'a. 无人看管的；无人陪伴的' },
        ],
      },

      /* r2s1 + r2s1q1 · Part 2 · 匹配（共用文本块） */
      matching: {
        prompt: 'For each question, choose the correct text.',
        blocks: [
          {
            label: 'A',
            title: 'Green Hill Farm',
            text: 'Green Hill Farm is a great place for a family day out. You can feed the rabbits and ride a pony. The farm is open every day from 10 a.m. to 5 p.m. Tickets cost £6 for children and £8 for adults. On Sundays, children get a free ice cream.',
          },
          {
            label: 'B',
            title: 'Star Lane Library',
            text: 'Star Lane Library has a new holiday club for children aged 6 to 12. Members meet every Saturday morning to read stories, play word games and draw pictures. It is free, but you must bring your own notebook. The library closes at 6 p.m. on weekdays and is closed on Mondays.',
          },
          {
            label: 'C',
            title: 'Blue Wave Sports Centre',
            text: 'Blue Wave Sports Centre is next to the bus station. There is a big swimming pool, two tennis courts and a climbing wall. Classes start at 4 p.m. every afternoon. You do not need to book, just come ten minutes early. On Friday evenings, students pay only £3.',
          },
        ],
        q: {
          no: 1,
          of: 7,
          text: "Children don't have to pay to join it.",
          options: ['Text A', 'Text B', 'Text C'],
          answer: 1,
          explain:
            'Text B 写「It is free, but you must bring your own notebook.」，明确说俱乐部免费，孩子加入不用付钱，故选 Text B。',
          vocab: [
            { w: 'join', ph: 'dʒɒin', zh: 'v. 加入；参加' },
            { w: 'free', ph: 'fri:', zh: 'adj. 免费的' },
          ],
        },
      },

      /* r5s1 · Part 5 · 完形填空（6 空） */
      cloze: {
        prompt: '用合适的词填空（每空只填一个词）',
        segments: [
          'Last month our class went on a school trip to the city museum. We travelled ',
          ' bus because it was much cheaper. The museum was very big, and we walked ',
          ' two hours. I liked the dinosaur room best. The models were taller ',
          " my dad! My friend Sam ",
          " enjoy it because he was afraid of the dinosaurs. In the afternoon we had lunch in a park near the river. ",
          ' were lots of birds on the water. We took lots of photos to show our families. We came back home ',
          " six o'clock. It was a great day!",
        ],
        gaps: [
          { n: 1, answer: 'by', value: 'by', filled: true },
          { n: 2, answer: 'for', value: 'for', filled: true },
          { n: 3, answer: 'than', value: '', current: true },
          { n: 4, answer: "didn't", value: '' },
          { n: 5, answer: 'There', value: '' },
          { n: 6, answer: 'at', value: '' },
        ],
        explain:
          '1）by：交通工具前用 by，by bus = 乘公共汽车；2）for：表示“持续两个小时”，for 接时间段；3）than：比较级 taller 后用 than 引出比较对象。',
        vocab: [
          { w: 'museum', ph: "mju:'ziәm", zh: 'n. 博物馆' },
          { w: 'dinosaur', ph: "'dainәsɒ:", zh: 'n. 恐龙' },
          { w: 'trip', ph: 'trip', zh: 'n. 旅行；出行' },
        ],
      },

      /* 答题卡（20 题演示态）：d 已答 / f 标记 / c 当前 / n 未答 */
      sheet: {
        total: 20,
        current: 5,
        done: 12,
        flag: 2,
        none: 6,
        states: 'ddddcfddddddnnnnfnnn',
      },

      /* 成绩报告（演示态） */
      report: {
        score: 16,
        of: 20,
        pct: 80,
        time: '11:24',
        unanswered: 3,
        flagged: 1,
        parts: [
          { name: 'Part 1 · 告示与标识', got: 12, of: 15 },
          { name: 'Part 2 · 匹配', got: 3, of: 4 },
          { name: 'Part 3 · 长文', got: 1, of: 1 },
        ],
        wrongs: [
          {
            no: 3,
            text: 'Please do not leave bags unattended.',
            mine: 'You can leave your bags in a specific area.',
            right: 'You should keep your bags with you.',
            explain: '「do not leave bags unattended」= 别让包没人看管，也就是要随身带着。',
            word: 'unattended',
          },
          {
            no: 9,
            text: "Children don't have to pay to join it.",
            mine: 'Text A',
            right: 'Text B',
            explain: 'Text B 写「It is free」，孩子加入不用付钱。',
            word: 'free',
          },
          {
            no: 14,
            text: 'Join the Football Club! Training sessions every Tuesday and Thursday at 5pm.',
            mine: 'The Football Club trains for three days.',
            right: 'The Football Club trains on Tuesdays and Thursdays.',
            explain: '「every Tuesday and Thursday」是两天，不是一连三天。',
            word: 'training',
          },
        ],
      },
    },

    /* ---------------- 读课文 ---------------- */
    reading: {
      total: 127,
      done: 1,
      goal: 1,
      passage: {
        id: 'cefr-a2-1-s1',
        title: 'New books this month',
        srcTitle: '1 (A2)（1/3）',
        level: 'A2',
        words: 77,
        current: 2,
        sentences: [
          {
            en: "New books this month The Long Night This is David Reilly's first book.",
            zh: '本月新书　《漫长的夜晚》　这是戴维·赖利的第一本书。',
          },
          {
            en: 'David became a writer after teaching English for several years.',
            zh: '戴维教了几年英语后成了作家。',
          },
          {
            en: 'Maha is a nurse in northern Australia, where she works in a small hospital.',
            zh: '玛哈是澳大利亚北部的一名护士，在一家小医院工作。',
          },
          {
            en: 'One day a baby is so ill that Maha has to drive all night to get her to the nearest big city.',
            zh: '有一天，一个婴儿病得很重，玛哈不得不连夜开车把她送到最近的大城市。',
          },
          {
            en: 'They have a lot of problems getting there and ...',
            zh: '他们在路上遇到了很多麻烦，而且……',
          },
          {
            en: "Hard Work This exciting story is Joanna Jones's twentieth.",
            zh: '《辛苦的工作》　这个精彩的故事是乔安娜·琼斯的第二十本书。',
          },
        ],
      },
      list: [
        {
          title: 'New books this month',
          meta: 'A2 · 6 句 · 77 词',
          state: '进行中',
          variant: 'mint',
          pct: 50,
          current: true,
        },
        {
          title: 'A family of dancers',
          meta: 'A2 · 6 句 · 89 词',
          state: '未开始',
          variant: '',
          pct: 0,
        },
        {
          title: 'Starting at a new school',
          meta: 'A2 · 4 句 · 69 词',
          state: '未开始',
          variant: '',
          pct: 0,
        },
        {
          title: 'Hard Work',
          meta: 'A2 · 6 句 · 76 词',
          state: '已读完',
          variant: 'mint',
          pct: 100,
        },
      ],
      words: [
        {
          w: 'nurse',
          ph: 'nə:s',
          zh: 'n. 护士、保姆、奶妈',
          kid: '医院里发药、打针、照顾病人的人。',
          ex: { en: 'The nurse took my temperature.', zh: '护士给我量了体温。' },
        },
        {
          w: 'hospital',
          ph: "'hɒspitəl",
          zh: 'n. 医院',
          kid: '医生和护士给病人看病、住院的地方。',
          ex: { en: 'The hospital is next to our school.', zh: '医院就在我们学校旁边。' },
        },
        {
          w: 'writer',
          ph: "'raitə",
          zh: 'n. 作家、撰稿者、抄写员',
          kid: '专门写书、写文章，把故事写出来的人。',
          ex: { en: 'She wants to be a writer.', zh: '她想成为一名作家。' },
        },
        {
          w: 'exciting',
          ph: "ik'saitiŋ",
          zh: 'a. 令人兴奋的、刺激的',
          kid: '让人心跳变快、忍不住想跳起来。',
          ex: { en: 'The game was really exciting.', zh: '这场比赛真刺激。' },
        },
      ],
    },

    /* ---------------- 口语 ---------------- */
    speaking: {
      total: 108,
      done: 2,
      goal: 3,
      scenes: [
        {
          id: 'p1-01',
          topic: '自我介绍',
          mode: 'Part 1',
          prompt: "What's your name? Can you spell your family name?",
          turns: 3,
          state: '进行中',
          variant: 'mint',
          current: true,
        },
        {
          id: 'p1-02',
          topic: '自我介绍',
          mode: 'Part 1',
          prompt: "How old are you? When's your birthday?",
          turns: 3,
          state: '未开始',
          variant: '',
        },
        {
          id: 'p1-06',
          topic: '学校',
          mode: 'Part 1',
          prompt: 'Tell me about your school.',
          turns: 3,
          state: '未开始',
          variant: '',
        },
        {
          id: 'p2-01',
          topic: '周末计划',
          mode: 'Part 2',
          prompt: "It's sunny on Saturday. What can we do together?",
          turns: 2,
          state: '未开始',
          variant: '',
          img: 'p2-01',
        },
      ],
      turns: [
        {
          role: 'peer',
          name: '考官 Sarah',
          text: "What's your name? Can you spell your family name?",
          audio: true,
        },
        {
          role: 'me',
          name: '你',
          text: 'My name is Xinxin. My family name is Su — S-U, Su.',
        },
        {
          role: 'peer',
          name: '考官 Sarah',
          text: "How old are you? When's your birthday?",
          audio: true,
          current: true,
        },
      ],
      sample: {
        text: "I'm nine years old. My birthday is on the third of May.",
        tip: '年龄用 be 动词：I am nine years old.',
        tipErr: '"I have nine years."（中文直译）→ "I\'m nine years old."',
      },
      result: {
        score: 86,
        rounds: [
          { no: 1, ask: "What's your name? Can you spell your family name?", score: 92, state: '已评分' },
          { no: 2, ask: "How old are you? When's your birthday?", score: 78, state: '已评分' },
          { no: 3, ask: 'Where do you live?', score: null, state: '未评分' },
        ],
        issue: '第 2 轮 · “birthday” 的 /θ/ 偏轻，结尾没读完。',
        better: "I'm nine years old. My birthday is on the third of May.",
        advice: '先说年龄再说日期，中间停一下；日期用 on the third of May。',
      },
    },
  }
})(window.KET_PROTO)
