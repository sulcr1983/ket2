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
    const dashboard = await getStatsDashboard(db, { range: '7d', now: noon })

    expect(dashboard).toMatchObject({
      range: '7d',
      rangeLabel: '近 7 天',
      packId: 'p1',
      packName: 'KET 核心词汇',
      dayStreak: 7,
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
    expect(words?.activity).toHaveLength(30)
  })

  it('includes older reviews only in the matching range', async () => {
    await seed()
    const today = await getStatsDashboard(db, { range: 'today', now: noon })
    const thirty = await getStatsDashboard(db, { range: '30d', now: noon })
    const all = await getStatsDashboard(db, { range: 'all', now: noon })

    const summaryOf = (value: typeof today) =>
      value.modules.find((item) => item.id === 'words')?.summary

    expect(summaryOf(today)).toMatchObject({ newLearned: 1, reviewed: 1, total: 2 })
    expect(summaryOf(thirty)).toMatchObject({ newLearned: 2, reviewed: 1, total: 3 })
    expect(summaryOf(all)).toMatchObject({ newLearned: 2, reviewed: 2, total: 4 })
  })

  it('uses a 30-bar trend for 30d while keeping 30-day activity', async () => {
    await seed()
    const seven = await getStatsDashboard(db, { range: '7d', now: noon })
    const thirty = await getStatsDashboard(db, { range: '30d', now: noon })
    const sevenWords = seven.modules.find((item) => item.id === 'words')
    const thirtyWords = thirty.modules.find((item) => item.id === 'words')

    expect(sevenWords?.trend).toHaveLength(7)
    expect(sevenWords?.activity).toHaveLength(30)
    expect(thirtyWords?.trend).toHaveLength(30)
    expect(thirtyWords?.activity).toHaveLength(30)
  })

  it('keeps the four-module contract with every module adapter registered', async () => {
    await seed()
    const dashboard = await getStatsDashboard(db, { range: '7d', now: noon })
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

    const dashboard = await getStatsDashboard(db, { range: '7d', now: noon })
    const speaking = dashboard.modules.find((item) => item.id === 'speaking')
    expect(speaking?.kpis).toEqual([
      { key: 'sessions', label: '完成对话', value: 1, unit: '次' },
      { key: 'accuracy', label: '平均评分', value: 0.7, unit: '%' },
      { key: 'degrade', label: '降级次数', value: 2, unit: '次', hint: '未评上分' },
    ])
    // 词库统计不受口语事件影响（今日口径与阅读用例一致）
    const today = await getStatsDashboard(db, { range: 'today', now: noon })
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

    const dashboard = await getStatsDashboard(db, { range: '7d', now: noon })
    expect(dashboard.packId).toBe('p1')
    const reading = dashboard.modules.find((item) => item.id === 'reading')
    expect(reading?.kpis).toEqual([
      { key: 'sessions', label: '读完篇数', value: 3, unit: '篇' },
      { key: 'accuracy', label: '跟读评分', value: 0.7, unit: '%' },
    ])

    const today = await getStatsDashboard(db, { range: 'today', now: noon })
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

    const dashboard = await getStatsDashboard(db, { range: '7d', now: noon })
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

    const today = await getStatsDashboard(db, { range: 'today', now: noon })
    expect(today.modules.find((item) => item.id === 'exam')?.kpis?.[0]?.value).toBe(2)
  })

  it('derives mastery, attention counts and spelling errors from facts', async () => {
    await seed()
    const dashboard = await getStatsDashboard(db, { range: '7d', now: noon })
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
