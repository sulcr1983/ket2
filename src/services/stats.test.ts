import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { localDayKey } from '@/kernel/day'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { getMinimalStats, getStatsDashboard } from './stats'

let name: string
let db: IDBDatabase

const noon = new Date(2026, 11, 7, 12).getTime()
const yesterday = new Date(2026, 11, 6, 12).getTime()

beforeEach(async () => {
  name = `ket2-stats-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('minimal statistics', () => {
  it('counts today reviews split by mode and rating', async () => {
    await put(db, 'reviews', { opId: 'r1', ts: noon, mode: 'new', rating: 'good' })
    await put(db, 'reviews', { opId: 'r2', ts: noon + 1, mode: 'new', rating: 'again' })
    await put(db, 'reviews', { opId: 'r3', ts: noon + 2, mode: 'review', rating: 'good' })
    await put(db, 'reviews', { opId: 'r4', ts: noon + 3, mode: 'review', rating: 'again' })
    await put(db, 'reviews', { opId: 'r5', ts: yesterday, mode: 'new', rating: 'good' })
    await put(db, 'pet', { k: 'state', dayStreak: 3 })

    const stats = await getMinimalStats(db, noon)
    expect(stats.today).toEqual({
      dayKey: localDayKey(new Date(noon)),
      newLearned: 2,
      reviewed: 2,
      correct: 2,
      total: 4,
      accuracy: 0.5,
    })
    expect(stats.dayStreak).toBe(3)
  })

  it('ignores drill/browse events and other days', async () => {
    await put(db, 'reviews', { opId: 'r1', ts: yesterday, mode: 'review', rating: 'good' })
    await put(db, 'events', { opId: 'e1', ts: noon, module: 'words', type: 'drill' })
    await put(db, 'events', { opId: 'e2', ts: noon, module: 'words', type: 'session', kind: 'browse' })

    const stats = await getMinimalStats(db, noon)
    expect(stats.today).toMatchObject({ newLearned: 0, reviewed: 0, total: 0, accuracy: null })
    expect(stats.dayStreak).toBe(0)
  })

  it('returns honest zeros on an empty database', async () => {
    const stats = await getMinimalStats(db, noon)
    expect(stats.today.total).toBe(0)
    expect(stats.today.accuracy).toBeNull()
    expect(stats.dayStreak).toBe(0)
  })
})

describe('stats dashboard', () => {
  async function seed() {
    await put(db, 'packs', {
      packId: 'p1',
      name: 'KET 核心词汇',
      status: 'installed',
      words: [{ eid: 'e1' }, { eid: 'e2' }],
    })
    await put(db, 'packs', {
      packId: 'p2',
      name: '其他词库',
      status: 'installed',
      words: [{ eid: 'e9' }],
    })
    await put(db, 'settings', { k: 'learning', currentPackId: 'p1' })
    await put(db, 'entries', { eid: 'e1', w: 'apple', zh: '苹果' })
    await put(db, 'entries', { eid: 'e2', w: 'banana', zh: '香蕉' })
    await put(db, 'cards', {
      key: 'w:p1:e1',
      packId: 'p1',
      eid: 'e1',
      state: 2,
      seen: 5,
      stability: 10,
      lapses: 3,
      wrong: true,
      wrongCount: 4,
      wrongUpdatedAt: noon,
    })
    await put(db, 'reviews', {
      opId: 'r1',
      cardKey: 'w:p1:e1',
      module: 'words',
      ts: noon,
      mode: 'new',
      rating: 'good',
    })
    await put(db, 'reviews', {
      opId: 'r2',
      cardKey: 'w:p1:e2',
      module: 'words',
      ts: noon + 1,
      mode: 'review',
      rating: 'again',
    })
    await put(db, 'reviews', {
      opId: 'r3',
      cardKey: 'w:p1:e1',
      module: 'words',
      ts: noon - 3 * 86_400_000,
      mode: 'new',
      rating: 'good',
    })
    await put(db, 'reviews', {
      opId: 'r4',
      cardKey: 'w:p1:e1',
      module: 'words',
      ts: noon - 40 * 86_400_000,
      mode: 'review',
      rating: 'good',
    })
    await put(db, 'reviews', {
      opId: 'r5',
      cardKey: 'w:p2:e9',
      module: 'words',
      ts: noon,
      mode: 'new',
      rating: 'good',
    })
    await put(db, 'events', {
      opId: 's1',
      ts: noon,
      module: 'words',
      type: 'spelling',
      itemId: 'e1',
      correct: false,
    })
    await put(db, 'pet', { k: 'state', dayStreak: 7 })
  }

  it('keeps today separate from the selected range and scopes to the current pack', async () => {
    await seed()
    const dashboard = await getStatsDashboard(db, { range: '7d', packId: 'p1', now: noon })

    expect(dashboard).toMatchObject({
      range: '7d',
      rangeLabel: '近 7 天',
      packId: 'p1',
      packName: 'KET 核心词汇',
      // D-246：由真实学习日推导（今天学了、昨天没学 → 1），不再取 pet.dayStreak。
      dayStreak: 1,
    })
    expect(dashboard.today).toMatchObject({
      dayKey: localDayKey(new Date(noon)),
      newLearned: 1,
      reviewed: 1,
      correct: 1,
      total: 2,
      accuracy: 0.5,
    })

    const words = dashboard.modules.find((item) => item.id === 'words')
    expect(words?.summary).toEqual({
      newLearned: 2,
      reviewed: 1,
      correct: 2,
      total: 3,
      accuracy: 2 / 3,
    })
    expect(words?.trend).toHaveLength(7)
    expect(words?.trend?.at(-1)).toMatchObject({ total: 2, active: true })
    // D-246：热力固定最近 12 个月（365 天）。
    expect(words?.activity).toHaveLength(365)
  })

  it('includes older reviews only in the matching range', async () => {
    await seed()
    const today = await getStatsDashboard(db, { range: 'today', packId: 'p1', now: noon })
    const thirty = await getStatsDashboard(db, { range: '30d', packId: 'p1', now: noon })
    const all = await getStatsDashboard(db, { range: 'all', packId: 'p1', now: noon })

    const summaryOf = (value: typeof today) =>
      value.modules.find((item) => item.id === 'words')?.summary

    expect(summaryOf(today)).toMatchObject({ newLearned: 1, reviewed: 1, total: 2 })
    expect(summaryOf(thirty)).toMatchObject({ newLearned: 2, reviewed: 1, total: 3 })
    expect(summaryOf(all)).toMatchObject({ newLearned: 2, reviewed: 2, total: 4 })
  })

  it('buckets trend by range and keeps today independent of range (D-246)', async () => {
    await seed()
    const today = await getStatsDashboard(db, { range: 'today', packId: 'p1', now: noon })
    const seven = await getStatsDashboard(db, { range: '7d', packId: 'p1', now: noon })
    const thirty = await getStatsDashboard(db, { range: '30d', packId: 'p1', now: noon })
    const all = await getStatsDashboard(db, { range: 'all', packId: 'p1', now: noon })
    const trendOf = (value: typeof today) =>
      value.modules.find((item) => item.id === 'words')?.trend ?? []

    // 今日按小时（24 桶），只含当天的 2 条首答；今日条不随范围变化。
    expect(trendOf(today)).toHaveLength(24)
    expect(trendOf(today).reduce((sum, point) => sum + point.total, 0)).toBe(2)
    expect(today.today.total).toBe(2)
    expect(all.today).toEqual(today.today)
    expect(seven.today).toEqual(today.today)

    // 7/30 天按天；全部按月（最近 12 个月），但 all 的汇总仍覆盖全部历史。
    expect(trendOf(seven)).toHaveLength(7)
    expect(trendOf(thirty)).toHaveLength(30)
    expect(trendOf(all)).toHaveLength(12)
    expect(trendOf(all).at(-1)?.dayKey).toBe(localDayKey(new Date(noon)).slice(0, 7))
    expect(all.modules.find((item) => item.id === 'words')?.summary?.total).toBe(4)
  })

  it('uses a 30-bar trend for 30d while keeping a full-year heatmap', async () => {
    await seed()
    const seven = await getStatsDashboard(db, { range: '7d', packId: 'p1', now: noon })
    const thirty = await getStatsDashboard(db, { range: '30d', packId: 'p1', now: noon })
    const sevenWords = seven.modules.find((item) => item.id === 'words')
    const thirtyWords = thirty.modules.find((item) => item.id === 'words')

    expect(sevenWords?.trend).toHaveLength(7)
    expect(sevenWords?.activity).toHaveLength(365)
    expect(thirtyWords?.trend).toHaveLength(30)
    expect(thirtyWords?.activity).toHaveLength(365)
  })

  it('keeps the four-module contract with every module adapter registered', async () => {
    await seed()
    const dashboard = await getStatsDashboard(db, { range: '7d', packId: 'p1', now: noon })
    expect(dashboard.modules.map((item) => item.id)).toEqual([
      'words',
      'exam',
      'reading',
      'speaking',
    ])
    const words = dashboard.modules.find((item) => item.id === 'words')
    expect(words?.kpis?.map((item) => item.key)).toEqual([
      'new',
      'review',
      'accuracy',
      'streak',
    ])
    expect(words?.kpis?.find((item) => item.key === 'new')?.value).toBe(2)
    expect(words?.kpis?.find((item) => item.key === 'accuracy')?.value).toBeCloseTo(2 / 3)

    // 真题适配器已注册：没有提交记录时给诚实的零值与「—」，不是假数据
    const exam = dashboard.modules.find((item) => item.id === 'exam')
    expect(exam).toMatchObject({ available: true, label: '真题' })
    expect(exam?.kpis).toEqual([
      { key: 'sessions', label: '完成套数', value: 0, unit: '套' },
      { key: 'accuracy', label: '正确率', value: null, unit: '%' },
    ])
    expect(exam?.parts).toEqual([])
    expect(exam?.weakPart).toBeUndefined()

    // 阅读适配器已注册（T-155）：没有事件时同样是诚实的零值与「—」
    const reading = dashboard.modules.find((item) => item.id === 'reading')
    expect(reading).toMatchObject({ available: true, label: '读课文' })
    expect(reading?.kpis).toEqual([
      { key: 'sessions', label: '读完篇数', value: 0, unit: '篇' },
      { key: 'accuracy', label: '跟读评分', value: null, unit: '%' },
    ])

    // 口语适配器已注册（T-159）：没有事件时同样是诚实的零值与「—」
    const speaking = dashboard.modules.find((item) => item.id === 'speaking')
    expect(speaking).toMatchObject({ available: true, label: '口语' })
    expect(speaking?.kpis).toEqual([
      { key: 'sessions', label: '完成对话', value: 0, unit: '次' },
      { key: 'accuracy', label: '平均评分', value: null, unit: '%' },
      { key: 'degrade', label: '降级次数', value: 0, unit: '次', hint: '未评上分' },
    ])
    expect(speaking?.plannedMetrics).toBeUndefined()
  })

  it('reports speaking progress from speaking events without touching word statistics', async () => {
    await seed()
    await put(db, 'events', { opId: 's1', ts: noon, module: 'speaking', type: 'start', itemId: 'sp-p1-01' })
    await put(db, 'events', {
      opId: 's2',
      ts: noon + 1,
      module: 'speaking',
      type: 'turn',
      itemId: 'sp-p1-01-t1',
      payload: { kind: 'speech', scored: true, score: 80 },
    })
    await put(db, 'events', {
      opId: 's3',
      ts: noon + 2,
      module: 'speaking',
      type: 'turn',
      itemId: 'sp-p1-01-t2',
      payload: { kind: 'speech', scored: true, score: 60 },
    })
    await put(db, 'events', {
      opId: 's4',
      ts: noon + 3,
      module: 'speaking',
      type: 'turn',
      itemId: 'sp-p1-01-t3',
      payload: { kind: 'text', scored: false, score: null },
    })
    await put(db, 'events', {
      opId: 's5',
      ts: noon + 4,
      module: 'speaking',
      type: 'degrade',
      itemId: 'sp-p1-01-t3',
      payload: { reason: 'ise-unavailable' },
    })
    await put(db, 'events', {
      opId: 's6',
      ts: noon + 5,
      module: 'speaking',
      type: 'degrade',
      itemId: 'sp-p1-01-t3',
      payload: { reason: 'mic-denied' },
    })
    await put(db, 'events', { opId: 's7', ts: noon + 6, module: 'speaking', type: 'complete', itemId: 'sp-p1-01' })

    const dashboard = await getStatsDashboard(db, { range: '7d', packId: 'p1', now: noon })
    const speaking = dashboard.modules.find((item) => item.id === 'speaking')
    expect(speaking?.kpis).toEqual([
      { key: 'sessions', label: '完成对话', value: 1, unit: '次' },
      { key: 'accuracy', label: '平均评分', value: 0.7, unit: '%' },
      { key: 'degrade', label: '降级次数', value: 2, unit: '次', hint: '未评上分' },
    ])
    // 词库统计不受口语事件影响（今日口径与阅读用例一致）
    const today = await getStatsDashboard(db, { range: 'today', packId: 'p1', now: noon })
    expect(today.modules.find((item) => item.id === 'words')?.summary).toMatchObject({ total: 2 })
  })

  it('reports reading progress from passage events without touching word statistics', async () => {
    await seed()
    await put(db, 'events', { opId: 'p1', ts: noon, module: 'passage', type: 'start', itemId: 'cefr-a2-1-s1' })
    await put(db, 'events', { opId: 'p2', ts: noon + 1, module: 'passage', type: 'complete', itemId: 'cefr-a2-1-s1' })
    await put(db, 'events', { opId: 'p3', ts: noon + 2, module: 'passage', type: 'complete', itemId: 'cefr-a2-2-s1' })
    await put(db, 'events', {
      opId: 'p4',
      ts: noon + 3,
      module: 'passage',
      type: 'read-aloud',
      itemId: 'cefr-a2-1-s1',
      payload: { scored: true, score: 80 },
    })
    await put(db, 'events', {
      opId: 'p5',
      ts: noon + 4,
      module: 'passage',
      type: 'read-aloud',
      itemId: 'cefr-a2-1-s1',
      payload: { scored: true, score: 60 },
    })
    await put(db, 'events', {
      opId: 'p6',
      ts: noon + 5,
      module: 'passage',
      type: 'read-aloud',
      itemId: 'cefr-a2-1-s1',
      payload: { scored: false, score: null },
    })
    await put(db, 'events', { opId: 'p7', ts: noon + 6, module: 'passage', type: 'lookup', itemId: 'cefr-a2-1-s1' })
    await put(db, 'events', {
      opId: 'p8',
      ts: yesterday,
      module: 'passage',
      type: 'complete',
      itemId: 'cefr-a2-3-s1',
    })

    const dashboard = await getStatsDashboard(db, { range: '7d', packId: 'p1', now: noon })
    expect(dashboard.packId).toBe('p1')
    const reading = dashboard.modules.find((item) => item.id === 'reading')
    expect(reading?.kpis).toEqual([
      { key: 'sessions', label: '读完篇数', value: 3, unit: '篇' },
      { key: 'accuracy', label: '跟读评分', value: 0.7, unit: '%' },
    ])

    const today = await getStatsDashboard(db, { range: 'today', packId: 'p1', now: noon })
    expect(today.modules.find((item) => item.id === 'reading')?.kpis?.[0]?.value).toBe(2)
    // 词库统计不受课文事件影响
    expect(today.modules.find((item) => item.id === 'words')?.summary).toMatchObject({ total: 2 })
  })

  it('reports quiz sessions from submit events without touching word statistics', async () => {
    await seed()
    await put(db, 'packs', {
      packId: 'ket-reading-2026',
      name: 'KET 阅读',
      modules: ['quiz'],
      status: 'installed',
    })
    await put(db, 'events', {
      opId: 'q1',
      ts: noon,
      module: 'quiz',
      type: 'submit',
      payload: {
        score: 3,
        total: 5,
        byPart: [
          { partId: 'p1', name: 'Part 1', score: 1, total: 2 },
          { partId: 'p5', name: 'Part 5', score: 2, total: 3 },
        ],
      },
    })
    await put(db, 'events', {
      opId: 'q2',
      ts: noon + 1,
      module: 'quiz',
      type: 'submit',
      payload: {
        score: 4,
        total: 5,
        byPart: [
          { partId: 'p1', name: 'Part 1', score: 2, total: 2 },
          { partId: 'p5', name: 'Part 5', score: 2, total: 3 },
        ],
      },
    })
    await put(db, 'events', { opId: 'q3', ts: noon + 2, module: 'quiz', type: 'answer', itemId: 'q001' })
    await put(db, 'events', {
      opId: 'q4',
      ts: yesterday,
      module: 'quiz',
      type: 'submit',
      payload: { score: 5, total: 5, byPart: [{ partId: 'p1', name: 'Part 1', score: 5, total: 5 }] },
    })

    const dashboard = await getStatsDashboard(db, { range: '7d', packId: 'p1', now: noon })
    // 词库归属不被真题包抢走
    expect(dashboard.packId).toBe('p1')

    const exam = dashboard.modules.find((item) => item.id === 'exam')
    expect(exam?.kpis).toEqual([
      { key: 'sessions', label: '完成套数', value: 3, unit: '套' },
      { key: 'accuracy', label: '正确率', value: 0.8, unit: '%' },
    ])
    expect(exam?.summary).toMatchObject({ correct: 12, total: 15, accuracy: 0.8 })
    expect(exam?.parts).toEqual([
      { partId: 'p1', name: 'Part 1', score: 8, total: 9, pct: 89 },
      { partId: 'p5', name: 'Part 5', score: 4, total: 6, pct: 67 },
    ])
    expect(exam?.weakPart).toEqual({ partId: 'p5', name: 'Part 5', score: 4, total: 6, pct: 67 })

    const today = await getStatsDashboard(db, { range: 'today', packId: 'p1', now: noon })
    expect(today.modules.find((item) => item.id === 'exam')?.kpis?.[0]?.value).toBe(2)
  })

  it('derives mastery, attention counts and spelling errors from facts', async () => {
    await seed()
    const dashboard = await getStatsDashboard(db, { range: '7d', packId: 'p1', now: noon })
    const words = dashboard.modules.find((item) => item.id === 'words')

    expect(words?.mastery).toEqual({
      total: 2,
      newCount: 1,
      learning: 0,
      mastered: 1,
      masteryRate: 0.5,
    })
    expect(words?.weakCount).toBe(1)
    expect(words?.forgetfulCount).toBe(1)
    expect(words?.wrongCount).toBe(1)
    expect(words?.weakWords?.[0]).toMatchObject({ eid: 'e1', w: 'apple', count: 4 })
    expect(words?.forgetfulWords?.[0]).toMatchObject({ eid: 'e1', count: 3 })
    expect(words?.wrongWords?.[0]).toMatchObject({ eid: 'e1', count: 4 })
    expect(words?.spellingErrorCount).toBe(1)
    expect(words?.spellingErrors?.[0]).toMatchObject({ eid: 'e1', w: 'apple', count: 1 })
  })
})

describe('stats day streak', () => {
  const dayMs = 86_400_000

  async function seedDays() {
    await put(db, 'packs', { packId: 'p1', name: '词库', status: 'installed', words: [{ eid: 'e1' }] })
    await put(db, 'reviews', {
      opId: 'y1',
      cardKey: 'w:p1:e1',
      module: 'words',
      ts: noon - dayMs,
      mode: 'review',
      rating: 'good',
    })
    await put(db, 'reviews', {
      opId: 'y2',
      cardKey: 'w:p1:e1',
      module: 'words',
      ts: noon - 2 * dayMs,
      mode: 'review',
      rating: 'good',
    })
  }

  it('counts consecutive real study days and does not reset when today is empty', async () => {
    await seedDays()
    const dashboard = await getStatsDashboard(db, { range: '7d', now: noon })
    // 今天还没学，但昨天 + 前天连续 → 2；不立刻归零，也不取 pet.dayStreak。
    expect(dashboard.dayStreak).toBe(2)
  })

  it('includes module completion events and keeps pet.dayStreak untouched', async () => {
    await seedDays()
    await put(db, 'events', {
      opId: 'q1',
      ts: noon - 3 * dayMs,
      module: 'quiz',
      type: 'submit',
      payload: { score: 1, total: 2, answered: 2 },
    })
    await put(db, 'pet', { k: 'state', dayStreak: 99 })

    const dashboard = await getStatsDashboard(db, { range: '7d', now: noon })
    const minimal = await getMinimalStats(db, noon)

    expect(dashboard.dayStreak).toBe(3)
    // 首页/旧调用的 pet 连签口径保持不变。
    expect(minimal.dayStreak).toBe(99)
  })

  it('returns zero when neither today nor yesterday has study', async () => {
    await seedDays() // 只有今天-1 / 今天-2 天之前的数据
    await put(db, 'reviews', {
      opId: 'old',
      cardKey: 'w:p1:e1',
      module: 'words',
      ts: noon - 10 * dayMs,
      mode: 'review',
      rating: 'good',
    })
    // 用“今天”为 noon + 5 天：最近两天都没学。
    const dashboard = await getStatsDashboard(db, { range: '7d', now: noon + 5 * dayMs })
    expect(dashboard.dayStreak).toBe(0)
  })
})

describe('stats analytics (Anki-style)', () => {
  const dayMs = 86_400_000

  async function seedAnalytics() {
    await put(db, 'packs', { packId: 'p1', name: '词库', status: 'installed', words: [{ eid: 'e1' }] })
    // 今日：新学 good、年轻复习 again、成熟复习 good + 同卡同日第二条 again（留存只算首答）。
    await put(db, 'reviews', {
      opId: 'a1',
      cardKey: 'w:p1:e1',
      module: 'words',
      ts: noon,
      mode: 'new',
      rating: 'good',
      nextState: { scheduled_days: 1, stability: 1, state: 1 },
    })
    await put(db, 'reviews', {
      opId: 'a2',
      cardKey: 'w:p1:e2',
      module: 'words',
      ts: noon + 1,
      mode: 'review',
      rating: 'again',
      nextState: { scheduled_days: 5, stability: 5, state: 2 },
    })
    await put(db, 'reviews', {
      opId: 'a3',
      cardKey: 'w:p1:e3',
      module: 'words',
      ts: noon + 2,
      mode: 'review',
      rating: 'good',
      nextState: { scheduled_days: 30, stability: 20, state: 2 },
    })
    await put(db, 'reviews', {
      opId: 'a4',
      cardKey: 'w:p1:e3',
      module: 'words',
      ts: noon + 3,
      mode: 'review',
      rating: 'again',
      nextState: { scheduled_days: 30, stability: 20, state: 2 },
    })
    await put(db, 'reviews', {
      opId: 'a5',
      cardKey: 'w:p1:e4',
      module: 'words',
      ts: noon - dayMs,
      mode: 'review',
      rating: 'good',
      nextState: { scheduled_days: 40, stability: 30, state: 2 },
    })
    await put(db, 'reviews', {
      opId: 'a6',
      cardKey: 'w:p1:e5',
      module: 'words',
      ts: noon - 2 * dayMs,
      mode: 'review',
      rating: 'good',
      nextState: { scheduled_days: 40, stability: 30, state: 2 },
    })

    const dueInTwoDays = new Date(noon + 2 * dayMs).toISOString()
    const yesterday = new Date(noon - dayMs).toISOString()
    await put(db, 'cards', {
      key: 'w:p1:e1',
      packId: 'p1',
      eid: 'e1',
      state: 2,
      due: dueInTwoDays,
      scheduled_days: 10,
      stability: 20,
    })
    await put(db, 'cards', {
      key: 'w:p1:e2',
      packId: 'p1',
      eid: 'e2',
      state: 2,
      due: yesterday,
      scheduled_days: 4,
      stability: 3,
    })
    await put(db, 'cards', {
      key: 'w:p1:e3',
      packId: 'p1',
      eid: 'e3',
      state: 1,
      due: dueInTwoDays,
      scheduled_days: 0,
      stability: 0.5,
    })
    // 从未学习与已归档的卡不参与到期预测。
    await put(db, 'cards', {
      key: 'w:p1:e4',
      packId: 'p1',
      eid: 'e4',
      state: 0,
      due: dueInTwoDays,
      scheduled_days: 0,
    })
    await put(db, 'cards', {
      key: 'w:p1:e5',
      packId: 'p1',
      eid: 'e5',
      state: 2,
      archived: true,
      due: dueInTwoDays,
      scheduled_days: 10,
      stability: 20,
    })

    await put(db, 'events', {
      opId: 't1',
      ts: noon + 5,
      module: 'words',
      type: 'session',
      dur: 30_000,
    })
    await put(db, 'events', {
      opId: 't2',
      ts: noon + 6,
      module: 'quiz',
      type: 'submit',
      payload: { score: 1, total: 1, answered: 1, durationMs: 45_000 },
    })
  }

  it('builds answer breakdown and true retention (first answer per card per day)', async () => {
    await seedAnalytics()
    const dashboard = await getStatsDashboard(db, {
      range: 'today',
      packId: 'p1',
      now: noon,
    })
    const { analytics } = dashboard

    expect(analytics.answers).toEqual([
      { group: 'new', label: '新学', again: 0, good: 1, total: 1, accuracy: 1 },
      { group: 'review', label: '复习', again: 1, good: 0, total: 1, accuracy: 0 },
      { group: 'mature', label: '熟练', again: 1, good: 1, total: 2, accuracy: 0.5 },
    ])

    const today = analytics.retention.find((row) => row.window === 'today')
    expect(today?.young).toEqual({ passed: 0, failed: 1, rate: 0 })
    // 同卡同日第二条 again 不计入：成熟只算首答 good。
    expect(today?.mature).toEqual({ passed: 1, failed: 0, rate: 1 })

    const all = analytics.retention.find((row) => row.window === 'all')
    expect(all?.mature).toMatchObject({ passed: 3, failed: 0, rate: 1 })
  })

  it('computes 14-day forecast, backlog, daily load and histograms', async () => {
    await seedAnalytics()
    const dashboard = await getStatsDashboard(db, { range: '7d', packId: 'p1', now: noon })
    const { forecast, intervals, stability } = dashboard.analytics

    expect(forecast.days).toHaveLength(14)
    expect(forecast.days[2]?.count).toBe(2)
    expect(forecast.overdue).toBe(1)
    expect(forecast.dailyLoad).toBeCloseTo(1.35, 2)
    expect(intervals).toEqual([
      { label: '1 天内', count: 1 },
      { label: '4–7 天', count: 1 },
      { label: '8–14 天', count: 1 },
    ])
    expect(stability).toEqual([
      { label: '1 天内', count: 1 },
      { label: '1–7 天', count: 1 },
      { label: '8–30 天', count: 1 },
    ])
  })

  it('sums only measured study time and reports null when nothing was timed', async () => {
    await seedAnalytics()
    const dashboard = await getStatsDashboard(db, {
      range: 'today',
      packId: 'p1',
      now: noon,
    })
    expect(dashboard.analytics.studyTime.total).toBe(75_000)
    expect(dashboard.analytics.studyTime.byDay).toEqual([
      { dayKey: localDayKey(new Date(noon)), ms: 75_000 },
    ])
    expect(dashboard.todayStudyTimeMs).toBe(75_000)
    expect(dashboard.analytics.hourly).toHaveLength(24)
    expect(dashboard.analytics.hourly[12]?.total).toBe(4)
  })

  it('returns empty analytics and null study time on an empty database', async () => {
    const dashboard = await getStatsDashboard(db, { range: '7d', now: noon })
    expect(dashboard.analytics.answers.every((row) => row.total === 0 && row.accuracy === null)).toBe(true)
    expect(dashboard.analytics.retention.every((row) => row.young.rate === null && row.mature.rate === null)).toBe(
      true,
    )
    expect(dashboard.analytics.forecast.days.every((day) => day.count === 0)).toBe(true)
    expect(dashboard.analytics.forecast.overdue).toBe(0)
    expect(dashboard.analytics.forecast.dailyLoad).toBe(0)
    expect(dashboard.analytics.intervals).toEqual([])
    expect(dashboard.analytics.stability).toEqual([])
    expect(dashboard.analytics.studyTime).toEqual({ total: null, byDay: [] })
    expect(dashboard.todayStudyTimeMs).toBeNull()
    expect(dashboard.packOptions).toEqual([])
  })

  it('merges weak/forget/wrong across packs and filters by pack (D-246)', async () => {
    await put(db, 'packs', { packId: 'p1', name: '旧词库', status: 'installed', words: [{ eid: 'e1' }] })
    await put(db, 'packs', { packId: 'p2', name: '新词库', status: 'installed', words: [{ eid: 'e2' }] })
    await put(db, 'entries', { eid: 'e1', w: 'apple', zh: '苹果' })
    await put(db, 'entries', { eid: 'e2', w: 'banana', zh: '香蕉' })
    await put(db, 'cards', {
      key: 'w:p1:e1',
      packId: 'p1',
      eid: 'e1',
      state: 2,
      wrong: true,
      wrongCount: 3,
      lapses: 2,
    })
    await put(db, 'cards', {
      key: 'w:p2:e2',
      packId: 'p2',
      eid: 'e2',
      state: 2,
      wrong: true,
      wrongCount: 2,
      lapses: 2,
    })
    await put(db, 'reviews', {
      opId: 'r1',
      cardKey: 'w:p1:e1',
      module: 'words',
      ts: noon,
      mode: 'review',
      rating: 'good',
    })
    await put(db, 'reviews', {
      opId: 'r2',
      cardKey: 'w:p2:e2',
      module: 'words',
      ts: noon,
      mode: 'review',
      rating: 'good',
    })

    const all = await getStatsDashboard(db, { range: '7d', now: noon })
    const p1 = await getStatsDashboard(db, { range: '7d', packId: 'p1', now: noon })
    const allWords = all.modules.find((item) => item.id === 'words')
    const p1Words = p1.modules.find((item) => item.id === 'words')

    expect(allWords?.weakCount).toBe(2)
    expect(allWords?.forgetfulCount).toBe(2)
    expect(allWords?.wrongCount).toBe(2)
    expect(allWords?.weakWords).toHaveLength(2)
    expect(p1Words?.weakCount).toBe(1)
    expect(p1Words?.weakWords?.[0]).toMatchObject({ eid: 'e1', w: 'apple', count: 3 })
  })

  it('merges mastery across packs and exposes pack options (D-246)', async () => {    await put(db, 'packs', { packId: 'p1', name: '旧词库', status: 'installed', words: [{ eid: 'e1' }] })
    await put(db, 'packs', { packId: 'p2', name: '新词库', status: 'installed', words: [{ eid: 'e2' }] })
    await put(db, 'packs', { packId: 'quiz-pack', name: '真题包', status: 'installed' })
    await put(db, 'cards', { key: 'w:p1:e1', packId: 'p1', eid: 'e1', state: 2 })
    await put(db, 'cards', { key: 'w:p2:e2', packId: 'p2', eid: 'e2', state: 1 })

    const all = await getStatsDashboard(db, { range: '7d', now: noon })
    const words = all.modules.find((item) => item.id === 'words')
    expect(all.packOptions).toEqual([
      { packId: 'p1', name: '旧词库' },
      { packId: 'p2', name: '新词库' },
    ])
    expect(words?.mastery).toMatchObject({ total: 2, mastered: 1, learning: 1, newCount: 0 })
    expect(words?.summary?.accuracy).toBeNull()
  })
})

describe('stats scope across packs', () => {
  const dayMs = 86_400_000

  async function seedPacks() {
    await put(db, 'packs', {
      packId: 'p1',
      name: '旧词库',
      status: 'installed',
      words: [{ eid: 'e1' }, { eid: 'e2' }],
    })
    await put(db, 'packs', {
      packId: 'p2',
      name: '新词库',
      status: 'installed',
      words: [{ eid: 'e9' }],
    })
    // 用户已经切到新词库：旧词库历史不应因此消失。
    await put(db, 'settings', { k: 'learning', currentPackId: 'p2' })
    await put(db, 'entries', { eid: 'e1', w: 'apple', zh: '苹果' })
    await put(db, 'entries', { eid: 'e9', w: 'zebra', zh: '斑马' })
    await put(db, 'cards', { key: 'w:p1:e1', packId: 'p1', eid: 'e1', state: 2, seen: 4 })
    await put(db, 'cards', { key: 'w:p2:e9', packId: 'p2', eid: 'e9', state: 1, seen: 1 })

    const p1Reviews = [
      { opId: 'a1', cardKey: 'w:p1:e1', module: 'words', ts: noon - 3 * dayMs, mode: 'new', rating: 'good' },
      { opId: 'a2', cardKey: 'w:p1:e2', module: 'words', ts: noon - 3 * dayMs, mode: 'new', rating: 'again' },
      { opId: 'a3', cardKey: 'w:p1:e1', module: 'words', ts: noon - dayMs, mode: 'review', rating: 'good' },
      { opId: 'a4', cardKey: 'w:p1:e1', module: 'words', ts: noon, mode: 'review', rating: 'good' },
    ]
    const p2Reviews = [
      { opId: 'b1', cardKey: 'w:p2:e9', module: 'words', ts: noon, mode: 'new', rating: 'good' },
    ]
    // 旧格式（V1/V2 迁移）没有词库前缀，只能在“全部词库”口径下计入。
    const legacyReviews = [
      { opId: 'c1', cardKey: 'e_legacy', module: 'words', ts: noon - 2 * dayMs, mode: 'new', rating: 'good' },
    ]
    for (const review of [...p1Reviews, ...p2Reviews, ...legacyReviews]) {
      await put(db, 'reviews', review)
    }
  }

  it('keeps history from every installed pack when no pack filter is set', async () => {
    await seedPacks()
    const dashboard = await getStatsDashboard(db, { range: '30d', now: noon })
    const words = dashboard.modules.find((item) => item.id === 'words')

    // 新契约：不传 packId = 全部已安装词库，而不是回退到 currentPackId。
    expect(dashboard.packId).toBeUndefined()
    expect(dashboard.packName).toBe('全部词库')
    expect(words?.summary).toMatchObject({ newLearned: 4, reviewed: 2, total: 6, correct: 5 })
    expect(words?.mastery?.total).toBe(3)

    const byDay = new Map((words?.trend ?? []).map((point) => [point.dayKey, point.total]))
    expect(byDay.get(localDayKey(new Date(noon)))).toBe(2)
    expect(byDay.get(localDayKey(new Date(noon - dayMs)))).toBe(1)
    expect(byDay.get(localDayKey(new Date(noon - 2 * dayMs)))).toBe(1)
    expect(byDay.get(localDayKey(new Date(noon - 3 * dayMs)))).toBe(2)
  })

  it('filters to one pack when packId is passed', async () => {
    await seedPacks()
    const dashboard = await getStatsDashboard(db, { range: '30d', packId: 'p1', now: noon })
    const words = dashboard.modules.find((item) => item.id === 'words')

    expect(dashboard.packId).toBe('p1')
    expect(dashboard.packName).toBe('旧词库')
    expect(words?.summary).toMatchObject({ newLearned: 2, reviewed: 2, total: 4, correct: 3 })
    expect(words?.mastery?.total).toBe(2)
    expect(words?.summary?.total).not.toBe(6)
  })

  it('counts legacy reviews without a pack prefix only in the all-packs scope', async () => {
    await seedPacks()
    const all = await getStatsDashboard(db, { range: '30d', now: noon })
    const p1 = await getStatsDashboard(db, { range: '30d', packId: 'p1', now: noon })
    const p2 = await getStatsDashboard(db, { range: '30d', packId: 'p2', now: noon })

    expect(all.modules.find((item) => item.id === 'words')?.summary?.total).toBe(6)
    expect(p1.modules.find((item) => item.id === 'words')?.summary?.total).toBe(4)
    expect(p2.modules.find((item) => item.id === 'words')?.summary?.total).toBe(1)
  })
})
