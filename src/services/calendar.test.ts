import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { closeDatabase, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { getDayDetail, getMonthCalendar } from './calendar'

let name: string
let db: IDBDatabase

const at = (year: number, month: number, day: number, hour = 12, minute = 0): number =>
  new Date(year, month - 1, day, hour, minute).getTime()

const NOW = at(2026, 12, 15, 18)

beforeEach(async () => {
  name = `ket2-calendar-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)

  // 12-10：四个模块都有学习
  await put(db, 'reviews', { opId: 'r1', cardKey: 'w:ket-core:e1', ts: at(2026, 12, 10, 9), mode: 'new', rating: 'good' })
  await put(db, 'reviews', { opId: 'r2', cardKey: 'w:ket-core:e2', ts: at(2026, 12, 10, 9, 5), mode: 'new', rating: 'good' })
  await put(db, 'reviews', { opId: 'r3', cardKey: 'w:ket-core:e3', ts: at(2026, 12, 10, 9, 10), mode: 'new', rating: 'again' })
  await put(db, 'reviews', { opId: 'r4', cardKey: 'w:ket-core:e1', ts: at(2026, 12, 10, 9, 20), mode: 'review', rating: 'good' })
  await put(db, 'reviews', { opId: 'r5', cardKey: 'w:other:e9', ts: at(2026, 12, 10, 9, 30), mode: 'review', rating: 'good' })
  await put(db, 'events', { opId: 'e1', ts: at(2026, 12, 10, 10), module: 'words', type: 'session', dur: 60_000 })
  await put(db, 'events', {
    opId: 'e2',
    ts: at(2026, 12, 10, 11),
    module: 'quiz',
    type: 'submit',
    payload: { score: 8, total: 10, answered: 9, durationMs: 300_000 },
  })
  await put(db, 'events', { opId: 'e3', ts: at(2026, 12, 10, 12), module: 'passage', type: 'complete', itemId: 'p1' })
  await put(db, 'events', {
    opId: 'e4',
    ts: at(2026, 12, 10, 13),
    module: 'speaking',
    type: 'complete',
    payload: { total: 4, scoredCount: 2, score: 85 },
  })
  await put(db, 'events', { opId: 'e5', ts: at(2026, 12, 10, 13, 5), module: 'speaking', type: 'turn', payload: { score: 80 } })
  await put(db, 'events', { opId: 'e6', ts: at(2026, 12, 10, 13, 10), module: 'speaking', type: 'turn', payload: { score: 90 } })
  await put(db, 'events', { opId: 'e7', ts: at(2026, 12, 10, 13, 20), module: 'speaking', type: 'turn', payload: {} })

  // 12-12：只有一次复习；11-20：上月一次复习
  await put(db, 'reviews', { opId: 'r6', cardKey: 'w:ket-core:e2', ts: at(2026, 12, 12, 20), mode: 'review', rating: 'good' })
  await put(db, 'reviews', { opId: 'r7', cardKey: 'w:ket-core:e3', ts: at(2026, 11, 20, 20), mode: 'review', rating: 'good' })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
})

describe('month calendar (D-209)', () => {
  it('builds the whole month with weekday alignment, levels and future flags', async () => {
    const month = await getMonthCalendar(db, { year: 2026, month: 12, packId: 'ket-core', now: NOW })
    expect(month).toMatchObject({ monthKey: '2026-12', label: '2026 年 12 月', maxActions: 18, activeDays: 2 })
    expect(month.days).toHaveLength(31)
    // 2026-12-01 是周二：周一为首列，前面留 1 个空格
    expect(month.leading).toBe(1)

    const day10 = month.days.find((day) => day.day === 10)!
    expect(day10).toMatchObject({ actions: 18, level: 4, future: false })
    expect(day10.modules).toEqual(['words', 'exam', 'reading', 'speaking'])
    const day12 = month.days.find((day) => day.day === 12)!
    expect(day12).toMatchObject({ actions: 1, level: 1, modules: ['words'] })
    const empty = month.days.find((day) => day.day === 11)!
    expect(empty).toMatchObject({ actions: 0, level: 0, modules: [] })
    expect(month.days.filter((day) => day.future).map((day) => day.day)).toEqual(
      Array.from({ length: 16 }, (_, index) => index + 16),
    )
    expect(month.canNext).toBe(false)
    expect(month.canPrev).toBe(true)
  })

  it('keeps 12 months of history and does not look into the future', async () => {
    const previous = await getMonthCalendar(db, { year: 2026, month: 11, packId: 'ket-core', now: NOW })
    expect(previous.activeDays).toBe(1)
    expect(previous.canNext).toBe(true)
    expect(previous.canPrev).toBe(true)

    const oldest = await getMonthCalendar(db, { year: 2026, month: 1, packId: 'ket-core', now: NOW })
    expect(oldest.canPrev).toBe(false)
    const future = await getMonthCalendar(db, { year: 2027, month: 1, packId: 'ket-core', now: NOW })
    expect(future.days.every((day) => day.future)).toBe(true)
    expect(future.canNext).toBe(false)
  })
})

describe('day detail (D-209)', () => {
  it('lists every module with real facts and measured durations', async () => {
    const detail = await getDayDetail(db, { dayKey: '2026-12-10', packId: 'ket-core' })
    expect(detail).toMatchObject({
      dayKey: '2026-12-10',
      label: '12 月 10 日 · 周四',
      actions: 18,
      modules: ['words', 'exam', 'reading', 'speaking'],
      words: { newLearned: 3, reviewed: 1, accuracy: 0.75 },
      quiz: { sessions: 1, score: 8, total: 10, accuracy: 0.8, durationMs: 300_000 },
      speaking: { completed: 1, turns: 4, scored: 2, avgScore: 85 },
      reading: { completed: 1 },
      durationMs: { words: 60_000, exam: 300_000, reading: null, speaking: null },
    })
  })

  it('counts all word packs when no pack is selected', async () => {
    const detail = await getDayDetail(db, { dayKey: '2026-12-10' })
    expect(detail.words).toEqual({ newLearned: 3, reviewed: 2, accuracy: 0.8 })
  })

  it('returns zeros and nulls for a day without learning, and rejects bad keys', async () => {
    const detail = await getDayDetail(db, { dayKey: '2026-12-11', packId: 'ket-core' })
    expect(detail).toMatchObject({
      actions: 0,
      modules: [],
      words: { newLearned: 0, reviewed: 0, accuracy: null },
      quiz: { sessions: 0, score: 0, total: 0, accuracy: null, durationMs: null },
      speaking: { completed: 0, turns: 0, scored: 0, avgScore: null },
      reading: { completed: 0 },
      durationMs: { words: null, exam: null, reading: null, speaking: null },
    })
    await expect(getDayDetail(db, { dayKey: '2026/12/10' })).rejects.toThrow('invalid dayKey')
  })

  it('does not leak records from neighbouring days', async () => {
    const detail = await getDayDetail(db, { dayKey: '2026-12-12', packId: 'ket-core' })
    expect(detail.words).toEqual({ newLearned: 0, reviewed: 1, accuracy: 1 })
    expect(detail.quiz.sessions).toBe(0)
    expect(detail.speaking.completed).toBe(0)
  })
})
