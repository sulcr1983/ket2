/**
 * 页面夹具注入（check-ui 与 ui-gap-audit 共用口径）
 *
 * 用生产服务层注入真实数据，不直接伪造表结构：装池 → 装包 → 提交首答 → 跳过 → 收藏 → 提额度。
 * 目的：让 17 页都处于「有数据的正常态」，而不是首启空态。
 *
 * 为什么必须 seed：`check:pages` 不注入夹具，截图与量测都是空态
 * （quiz 显示「pack not installed」、stats 显示「还没有选词库」），
 * 拿空态跟原型的正常态比对毫无意义。
 *
 * 必须在 dev server 下运行（依赖 `/src/...` 的模块动态 import）。
 */

/** 开发用内容包（与 public/content/packs 对应） */
export const PACK = {
  packId: 'ket-core-parts',
  version: '2026.12.7.1',
  baseUrl: '/content/packs/ket-core-parts/2026.12.7.1',
}

/** 真题夹具题库（`QUIZ_PACK_SOURCES` 的唯一一项，T-152） */
export const QUIZ = {
  packId: 'ket-reading-2026',
  version: '2026.12.14.1',
  baseUrl: '/content/packs/ket-reading-2026/2026.12.14.1',
}

/**
 * 真题夹具会话 id（门禁页面清单直接引用，所以必须固定）。
 *
 * 会话 id = `qs_` + opId 去前缀（`services/quiz/session.ts`），因此固定 opId 即固定会话；
 * 重复注入只会命中已有事件（返回 `duplicate`），不会新建会话、不会改写已答内容。
 */
export const QUIZ_SESSIONS = {
  /** Part 1 · 3 选 1（带配图）：已答 4 / 标记 1 / 跳过 1，停在第 1 题（解析可见）。 */
  practice: 'qs_fixture_quiz_p1',
  /** Part 2 · 共用文本块（匹配）：第 1 题已答。 */
  matching: 'qs_fixture_quiz_p2',
  /** Part 5 · 完形填空（行内输入）：6 空填了前 2 空。 */
  cloze: 'qs_fixture_quiz_p5',
  /** 模拟考（20 题 · 15 分钟）：已答 3 / 标记 1，注入后停表，避免门禁跑久了自动交卷。 */
  mock: 'qs_fixture_quiz_mock',
  /** 已提交：三种题型都有对有错，供成绩报告与错题本入口用。 */
  report: 'qs_fixture_quiz_report',
}

/**
 * 只注入真题夹具（题库 + 五个固定会话）。
 *
 * `check:pages` / `check:font-lg` 不注入词包夹具，但真题的练习 / 模拟考 / 成绩报告
 * 必须有会话才能量到真实页面，所以这两个门禁在访问真题页前单独调本函数。
 *
 * @param {import('playwright-core').Page} page
 * @returns {Promise<object>} 夹具摘要
 */
export async function seedQuiz(page, attempts = 3) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await seedQuizOnce(page)
    } catch (error) {
      // 首启装池完成后应用会整页刷新一次，此时 evaluate 的执行上下文会被销毁；
      // 夹具本身幂等（固定 opId），等应用重新挂载后重试即可。
      const destroyed = /context was destroyed|navigation/i.test(String(error?.message))
      if (!destroyed || attempt >= attempts) throw error
      await page.waitForTimeout(1500)
      await page.waitForFunction(() => !!document.querySelector('.app'), null, { timeout: 15000 }).catch(() => {})
    }
  }
}

async function seedQuizOnce(page) {
  return page.evaluate(
    async ({ packId, version, baseUrl, sessions }) => {
      const idb = await import('/src/platform/idb.ts')
      const db = await idb.openDatabase()
      const quiz = await import('/src/services/content/quiz.ts')
      const session = await import('/src/services/quiz/session.ts')

      if (!(await quiz.getInstalledQuizPack(db, packId))) {
        await quiz.installQuizPackFromUrl(db, { baseUrl })
      }
      const device = await idb.get(db, 'meta', 'device')
      const deviceId = device?.deviceId || 'fixture-device'
      const questions = await quiz.getQuizQuestions(db, { packId, version })
      const byId = new Map(questions.map((question) => [question.id, question]))

      /** 固定 opId：开始会话用 `op_<会话 id 去前缀>`，其余写操作再加后缀。 */
      const opOf = (sessionId) => `op_${sessionId.slice(3)}`
      const writeOp = (sessionId, suffix) => `${opOf(sessionId)}_${suffix}`

      /** 正确答案或「稳定错答」；错答也要过 `assertQuizAnswer`。 */
      const answerOf = (question, correct) => {
        if (question.type === 'cloze') {
          const gaps = question.gaps ?? []
          const answer = {}
          for (const [index, gap] of gaps.entries()) {
            answer[String(gap.n)] = correct || index < gaps.length - 1 ? gap.answer : 'wrong'
          }
          return answer
        }
        const options = question.options ?? []
        return correct ? question.answer : (question.answer + 1) % options.length
      }

      // 1) Part 1 练习：第 1 题答对（解析 + 配图可见），后 3 题答错，另标记 / 跳过各 1 题
      const p1 = (
        await session.startQuizSession(db, {
          packId,
          mode: 'practice',
          partId: 'p1',
          opId: opOf(sessions.practice),
          deviceId,
        })
      ).session
      for (const [index, qid] of p1.qids.slice(0, 4).entries()) {
        await session.saveQuizAnswer(db, {
          sessionId: p1.sessionId,
          qid,
          answer: answerOf(byId.get(qid), index === 0),
          opId: writeOp(p1.sessionId, `a${index}`),
          deviceId,
        })
      }
      await session.setQuizFlag(db, {
        sessionId: p1.sessionId,
        qid: p1.qids[5],
        flagged: true,
        opId: writeOp(p1.sessionId, 'flag'),
        deviceId,
      })
      await session.skipQuizQuestion(db, {
        sessionId: p1.sessionId,
        qid: p1.qids[6],
        opId: writeOp(p1.sessionId, 'skip'),
        deviceId,
      })
      await session.setQuizPosition(db, { sessionId: p1.sessionId, position: 0 })

      // 2) Part 2 匹配：第 1 题答错（解析可见，共用文本块在题干上方）
      const p2 = (
        await session.startQuizSession(db, {
          packId,
          mode: 'practice',
          partId: 'p2',
          opId: opOf(sessions.matching),
          deviceId,
        })
      ).session
      await session.saveQuizAnswer(db, {
        sessionId: p2.sessionId,
        qid: p2.qids[0],
        answer: answerOf(byId.get(p2.qids[0]), false),
        opId: writeOp(p2.sessionId, 'a0'),
        deviceId,
      })

      // 3) Part 5 完形：只填前 2 空（既量「已填」也量「当前空」）
      const p5 = (
        await session.startQuizSession(db, {
          packId,
          mode: 'practice',
          partId: 'p5',
          opId: opOf(sessions.cloze),
          deviceId,
        })
      ).session
      const cloze = byId.get(p5.qids[0])
      const partial = {}
      for (const gap of (cloze.gaps ?? []).slice(0, 2)) partial[String(gap.n)] = gap.answer
      await session.saveQuizAnswer(db, {
        sessionId: p5.sessionId,
        qid: cloze.id,
        answer: partial,
        opId: writeOp(p5.sessionId, 'a0'),
        deviceId,
      })

      // 4) 模拟考：抽题随机但随会话落盘；答 3 题、标记 1 题，注入后立刻停表
      const mock = (
        await session.startMockQuizSession(db, {
          packId,
          opId: opOf(sessions.mock),
          deviceId,
        })
      ).session
      for (const [index, qid] of mock.qids.slice(0, 3).entries()) {
        await session.saveQuizAnswer(db, {
          sessionId: mock.sessionId,
          qid,
          answer: answerOf(byId.get(qid), index === 0),
          opId: writeOp(mock.sessionId, `a${index}`),
          deviceId,
        })
      }
      await session.setQuizFlag(db, {
        sessionId: mock.sessionId,
        qid: mock.qids[4],
        flagged: true,
        opId: writeOp(mock.sessionId, 'flag'),
        deviceId,
      })
      await session.setQuizPosition(db, { sessionId: mock.sessionId, position: 0 })
      // 停表：剩余时间冻结在暂停瞬间，页面进入时 `resumeQuizSession` 再按剩余时间续跑，
      // 门禁跑得再久也不会「时间到自动交卷」把页面重定向到成绩报告。
      await session.pauseQuizSession(db, { sessionId: mock.sessionId })

      // 5) 已提交的一份练习：Part 1/2/3/4/5 各取前两题，隔题答对
      const answerable = questions.filter((question) => question.type !== 'set-stem')
      const firstOf = (part, skip = 0) => answerable.filter((q) => q.part === part)[skip]?.id
      const reportQids = [
        firstOf(1),
        firstOf(1, 1),
        firstOf(2),
        firstOf(2, 1),
        firstOf(3),
        firstOf(4),
        firstOf(5),
      ].filter(Boolean)
      const done = (
        await session.startQuizSession(db, {
          packId,
          mode: 'practice',
          qids: reportQids,
          opId: opOf(sessions.report),
          deviceId,
        })
      ).session
      for (const [index, qid] of done.qids.entries()) {
        await session.saveQuizAnswer(db, {
          sessionId: done.sessionId,
          qid,
          answer: answerOf(byId.get(qid), index % 2 === 0),
          opId: writeOp(done.sessionId, `a${index}`),
          deviceId,
        })
      }
      const submitted = await session.submitQuizSession(db, {
        sessionId: done.sessionId,
        opId: writeOp(done.sessionId, 'submit'),
        deviceId,
      })

      return {
        packId,
        version,
        sessions,
        totals: {
          p1: p1.qids.length,
          p2: p2.qids.length,
          p5: p5.qids.length,
          mock: mock.qids.length,
          report: done.qids.length,
        },
        report: {
          score: submitted.result.score,
          total: submitted.result.total,
          wrongs: submitted.result.wrongs.length,
        },
      }
    },
    { ...QUIZ, sessions: QUIZ_SESSIONS },
  )
}

/** 阅读夹具课文包（`READING_PACK_SOURCES` 的唯一一项，T-156；T-165 升到 2026.12.15.2） */
export const READING = {
  packId: 'ket-passages-2026',
  version: '2026.12.15.2',
  baseUrl: '/content/packs/ket-passages-2026/2026.12.15.2',
}

/**
 * 阅读夹具篇目（门禁页面清单直接引用，所以必须固定）。
 *
 * 取包内前 3 篇（`cefr-a2-1-s1..s3`）；课文包版本不可变，升级版本时先确认这三篇还在且音频状态未变。
 */
export const READING_PASSAGES = {
  /** 有逐句音频：阅读器正常态。 */
  audio: 'cefr-a2-1-s2',
  /** 降级纯文本（`audio.status = none`）：阅读器音频缺失态。 */
  noaudio: 'cefr-a2-1-s1',
  /** 已读完：模块首页的「已读完」与「今天读了 1 篇」。 */
  done: 'cefr-a2-1-s3',
  /** 夹具不碰它：门禁的「完成反馈」页在它上面点完成，量首次完成态（星星 + 能量）。 */
  fresh: 'cefr-a2-10-s2',
}

/**
 * 只注入阅读夹具（课文包 + 三篇固定进度）。
 *
 * `check:pages` / `check:font-lg` 不注入词包夹具，但阅读器必须装了课文包、
 * 且模块首页要有「读到第 N 句 / 已读完 / 未读」三种状态才量得到真实页面，
 * 所以这两个门禁在访问阅读页前单独调本函数。
 *
 * 幂等：开始 / 完成用固定 opId（重复注入命中已有事件），句位每次都写回同一个值。
 *
 * @param {import('playwright-core').Page} page
 * @returns {Promise<object>} 夹具摘要
 */
export async function seedReading(page, attempts = 3) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await seedReadingOnce(page)
    } catch (error) {
      // 首启装池完成后应用会整页刷新一次，此时 evaluate 的执行上下文会被销毁；重试即可。
      const destroyed = /context was destroyed|navigation/i.test(String(error?.message))
      if (!destroyed || attempt >= attempts) throw error
      await page.waitForTimeout(1500)
      await page.waitForFunction(() => !!document.querySelector('.app'), null, { timeout: 15000 }).catch(() => {})
    }
  }
}

async function seedReadingOnce(page) {
  return page.evaluate(
    async ({ packId, version, baseUrl, passages }) => {
      const idb = await import('/src/platform/idb.ts')
      const db = await idb.openDatabase()
      const reading = await import('/src/services/content/reading.ts')
      const progress = await import('/src/services/reading/progress.ts')

      if (!(await reading.getInstalledReadingPack(db, packId))) {
        await reading.installReadingPackFromUrl(db, { baseUrl })
      }
      const device = await idb.get(db, 'meta', 'device')
      const deviceId = device?.deviceId || 'fixture-device'
      const now = Date.now()
      const opOf = (name) => `op_fixture_reading_${name}`

      // 1) 有音频的篇：开始过，停在第 3 句（模块首页「继续上次」+ 阅读器恢复位置）
      await progress.startReading(db, {
        packId,
        passageId: passages.audio,
        opId: opOf('start_audio'),
        deviceId,
        now: now - 60 * 60 * 1000,
      })
      await progress.saveReadingPosition(db, {
        packId,
        passageId: passages.audio,
        sentenceIndex: 2,
        now,
      })

      // 2) 无音频的篇：刚打开过，停在第 1 句
      await progress.startReading(db, {
        packId,
        passageId: passages.noaudio,
        opId: opOf('start_noaudio'),
        deviceId,
        now: now - 2 * 60 * 60 * 1000,
      })

      // 3) 已读完的篇：今天完成（模块首页「已读完」+「今天读了 1 篇」）
      await progress.startReading(db, {
        packId,
        passageId: passages.done,
        opId: opOf('start_done'),
        deviceId,
        now: now - 30 * 60 * 1000,
      })
      await progress.completeReading(db, {
        packId,
        passageId: passages.done,
        opId: opOf('complete_done'),
        deviceId,
        now: now - 10 * 60 * 1000,
      })

      const rows = await progress.listReadingProgress(db, packId)
      const pack = await reading.getReadingPackMeta(db, packId)
      return {
        packId,
        version,
        passages,
        passageCount: pack?.passageCount ?? 0,
        audioOkCount: pack?.audioOkCount ?? 0,
        progress: rows.map((row) => ({
          passageId: row.passageId,
          sentenceIndex: row.sentenceIndex,
          completed: row.completedAt !== undefined,
        })),
      }
    },
    { ...READING, passages: READING_PASSAGES },
  )
}

/** 口语夹具包（`SPEAKING_PACK_SOURCES` 的唯一一项，T-159/T-160） */
export const SPEAKING = {
  packId: 'ket-speaking-2026',
  version: '2026.12.15.1',
  baseUrl: '/content/packs/ket-speaking-2026/2026.12.15.1',
}

/**
 * 口语夹具会话 id（门禁页面清单直接引用，所以必须固定）。
 *
 * 会话 id = `sp_` + opId 去前缀（`services/speaking/session.ts`），固定 opId 即固定会话；
 * 重复注入只会命中已有事件（返回 `duplicate`），不会新建会话、不会改写已答内容。
 */
export const SPEAKING_SESSIONS = {
  /** 进行中：Part 1 第 1 轮已评分（84 分，带问题词），停在第 2 轮。 */
  active: 'sp_fixture_speaking_active',
  /** 已完成：Part 2 两轮，1 轮已评分（92 分）、1 轮文字回答（未评分）。 */
  done: 'sp_fixture_speaking_done',
}

/** 夹具用到的两个场景（包内顺序的前两个：Part 1 / Part 2 各一）。 */
export const SPEAKING_SCENES = {
  part1: 'sp-p1-01',
  part2: 'sp-p2-01',
}

/**
 * 只注入口语夹具（口语包 + 一个进行中的会话 + 一份已完成成绩）。
 *
 * 口语页面必须装了口语包、且有「进行中 / 已完成」两种会话才量得到真实页面，
 * 所以门禁在访问口语页前单独调本函数。幂等：开始 / 回答 / 完成都用固定 opId。
 *
 * @param {import('playwright-core').Page} page
 * @returns {Promise<object>} 夹具摘要
 */
export async function seedSpeaking(page, attempts = 3) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await seedSpeakingOnce(page)
    } catch (error) {
      // 首启装池完成后应用会整页刷新一次，此时 evaluate 的执行上下文会被销毁；重试即可。
      const destroyed = /context was destroyed|navigation/i.test(String(error?.message))
      if (!destroyed || attempt >= attempts) throw error
      await page.waitForTimeout(1500)
      await page.waitForFunction(() => !!document.querySelector('.app'), null, { timeout: 15000 }).catch(() => {})
    }
  }
}

async function seedSpeakingOnce(page) {
  return page.evaluate(
    async ({ packId, version, baseUrl, sessions, scenes }) => {
      const idb = await import('/src/platform/idb.ts')
      const db = await idb.openDatabase()
      const content = await import('/src/services/content/speaking.ts')
      const session = await import('/src/services/speaking/session.ts')

      if (!(await content.getInstalledSpeakingPack(db, packId))) {
        await content.installSpeakingPackFromUrl(db, { baseUrl })
      }
      const device = await idb.get(db, 'meta', 'device')
      const deviceId = device?.deviceId || 'fixture-device'
      const opOf = (sessionId) => `op_${sessionId.slice(3)}`
      const writeOp = (sessionId, suffix) => `${opOf(sessionId)}_${suffix}`

      // 1) 进行中：Part 1 第 1 轮语音 84 分（带问题词），停在第 2 轮
      const active = (
        await session.startSpeakingSession(db, {
          packId,
          sceneId: scenes.part1,
          opId: opOf(sessions.active),
          deviceId,
        })
      ).session
      await session.answerSpeakingTurn(db, {
        sessionId: active.sessionId,
        turnId: active.turnIds[0],
        kind: 'speech',
        score: 84,
        weakWords: [{ word: 'family', score: 52 }],
        opId: writeOp(active.sessionId, 'a0'),
        deviceId,
      })

      // 2) 已完成：Part 2 两轮，一轮语音 92 分、一轮文字回答（未评分）
      const done = (
        await session.startSpeakingSession(db, {
          packId,
          sceneId: scenes.part2,
          opId: opOf(sessions.done),
          deviceId,
        })
      ).session
      await session.answerSpeakingTurn(db, {
        sessionId: done.sessionId,
        turnId: done.turnIds[0],
        kind: 'speech',
        score: 92,
        weakWords: [],
        opId: writeOp(done.sessionId, 'a0'),
        deviceId,
      })
      await session.answerSpeakingTurn(db, {
        sessionId: done.sessionId,
        turnId: done.turnIds[1],
        kind: 'text',
        text: "Let's meet at ten in the morning, at the park gate.",
        opId: writeOp(done.sessionId, 'a1'),
        deviceId,
      })
      const completed = await session.completeSpeakingSession(db, {
        sessionId: done.sessionId,
        opId: writeOp(done.sessionId, 'complete'),
        deviceId,
      })

      const meta = await content.getSpeakingPackMeta(db, packId)
      return {
        packId,
        version,
        sessions,
        scenes,
        sceneCount: meta?.sceneCount ?? 0,
        turnCount: meta?.turnCount ?? 0,
        activeTurns: active.turnIds.length,
        result: {
          score: completed.result.score,
          total: completed.result.total,
          scoredCount: completed.result.scoredCount,
        },
      }
    },
    { ...SPEAKING, sessions: SPEAKING_SESSIONS, scenes: SPEAKING_SCENES },
  )
}

/**
 * 在页面内注入夹具（词包 + 真题 + 阅读 + 口语）。
 * @param {import('playwright-core').Page} page
 * @returns {Promise<object>} 夹具摘要
 */
export async function seed(page) {
  const words = await seedWords(page)
  // 真题与词包同属一个 profile：check-ui / check-layout3 / check-portrait-density
  // 都从这里注入，真题页面才能量到「有题库、有会话、有成绩」的正常态。
  const quiz = await seedQuiz(page)
  // 阅读同理：课文包 + 三篇固定进度，否则模块首页与阅读器都是「还没有课文」空态。
  const reading = await seedReading(page)
  // 口语同理（T-161）：口语包 + 进行中会话 + 已完成成绩，否则四页都是「还没有场景」空态。
  const speaking = await seedSpeaking(page)
  return { ...words, quiz, reading, speaking }
}

/**
 * 词包夹具：装池 → 装包 → 首答 → 跳过 → 收藏 → 提额度。
 * @param {import('playwright-core').Page} page
 * @returns {Promise<object>} 夹具摘要
 */
async function seedWords(page) {
  return page.evaluate(async ({ packId, version, baseUrl }) => {
    const idb = await import('/src/platform/idb.ts')
    const db = await idb.openDatabase()
    const { installPoolFromUrl } = await import('/src/services/content/install.ts')
    const { downloadPack } = await import('/src/services/content/download.ts')
    const { submitFirstAnswer } = await import('/src/services/learning/answer.ts')
    const { skipWord } = await import('/src/services/learning/skip.ts')
    const { setFavorite } = await import('/src/services/learning/library.ts')

    const pool = await idb.get(db, 'meta', 'pool')
    if (!pool) await installPoolFromUrl(db)

    let pack = await idb.get(db, 'packs', packId)
    if (!pack || pack.status !== 'installed') {
      const result = await downloadPack(db, { packId, version, baseUrl, allowCellular: true })
      if (!result.installed) throw new Error(`fixture install failed: ${JSON.stringify(result)}`)
      pack = await idb.get(db, 'packs', packId)
    }

    const device = await idb.get(db, 'meta', 'device')
    const deviceId = device?.deviceId || 'fixture-device'
    const words = (pack?.words || []).map((w) => w.eid)
    const seeded = words.slice(0, 24)
    const now = Date.now()

    let answers = 0
    for (let i = 0; i < 20; i += 1) {
      await submitFirstAnswer(db, {
        packId,
        eid: seeded[i],
        correct: i % 5 !== 0,
        opId: `op_fixture_${i}`,
        deviceId,
        now: now - i * 60000,
        mode: 'new',
      })
      answers += 1
    }
    for (let i = 20; i < 23; i += 1) {
      await skipWord(db, {
        packId,
        eid: seeded[i],
        stage: 'recognition',
        opId: `op_fixture_skip_${i}`,
        deviceId,
        now: now - i * 60000,
      })
    }
    await setFavorite(db, { packId, eid: seeded[2], fav: true })
    await setFavorite(db, { packId, eid: seeded[3], fav: true })

    const learning = await idb.get(db, 'settings', 'learning')
    // 夹具会造 20 个新词；默认额度 20 会让四关直接进「今日额度用完」空态，
    // 拍不到真实内容。这里把额度调高，只影响本 profile。
    await idb.put(db, 'settings', {
      ...(learning ?? {}),
      k: 'learning',
      wordPerDay: 80,
    })

    return {
      answers,
      skipped: 3,
      favorites: 2,
      seeded: seeded.length,
      totalWords: words.length,
      deviceId,
      wordPerDay: 80,
      currentPackId: learning?.currentPackId,
    }
  }, PACK)
}
