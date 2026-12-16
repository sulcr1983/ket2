/**
 * 学习日历与每日详情（T-105 / D-209 / spec 09 §2.3、§2.4）。
 *
 * 事实来源与统计页一致：单词看 `reviews`（new/review 首答），真题/阅读/口语看 `events`。
 * 「学习动作数」= 单词首答 + 真题作答 + 课文完成 + 口语轮次，只用于活跃度分级；
 * 详情里分模块列出，不混算成「学了多少」。时长只取实测字段，缺失为 `null`，不估算。
 */
import { localDayKey } from '@/kernel/day'
import { getAll } from '@/platform/idb'

export type CalendarModuleId = 'words' | 'exam' | 'reading' | 'speaking'

interface ReviewRecord {
  cardKey?: string
  module?: string
  ts?: number
  mode?: string
  rating?: string
}

interface EventRecord {
  ts?: number
  module?: string
  type?: string
  dur?: number
  payload?: Record<string, unknown>
}

export interface CalendarDay {
  dayKey: string
  day: number
  /** 当日学习动作数（只用于活跃度分级）。 */
  actions: number
  /** 0–4：相对当月最大值。 */
  level: number
  modules: CalendarModuleId[]
  future: boolean
}

export interface MonthCalendar {
  year: number
  month: number
  monthKey: string
  label: string
  /** 月初前的空白格数（周一为首列，0–6）。 */
  leading: number
  days: CalendarDay[]
  maxActions: number
  activeDays: number
  canPrev: boolean
  canNext: boolean
}

export interface DayDetail {
  dayKey: string
  label: string
  actions: number
  modules: CalendarModuleId[]
  words: { newLearned: number; reviewed: number; accuracy: number | null }
  quiz: {
    sessions: number
    score: number
    total: number
    accuracy: number | null
    durationMs: number | null
  }
  speaking: { completed: number; turns: number; scored: number; avgScore: number | null }
  reading: { completed: number }
  /** 各模块实测时长（毫秒）；`null` = 没计时，不估算。 */
  durationMs: { words: number | null; exam: number | null; reading: null; speaking: null }
}

const RETENTION_MONTHS = 12
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']
const MODULE_ORDER: readonly CalendarModuleId[] = ['words', 'exam', 'reading', 'speaking']

interface DayFacts {
  actions: number
  modules: Set<CalendarModuleId>
  newLearned: number
  reviewed: number
  correct: number
  quizSessions: number
  quizScore: number
  quizTotal: number
  examMs: number | null
  wordsMs: number | null
  readingCompleted: number
  speakingCompleted: number
  speakingTurns: number
  speakingScored: number
  speakingScoreSum: number
}

function emptyFacts(): DayFacts {
  return {
    actions: 0,
    modules: new Set(),
    newLearned: 0,
    reviewed: 0,
    correct: 0,
    quizSessions: 0,
    quizScore: 0,
    quizTotal: 0,
    examMs: null,
    wordsMs: null,
    readingCompleted: 0,
    speakingCompleted: 0,
    speakingTurns: 0,
    speakingScored: 0,
    speakingScoreSum: 0,
  }
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function positiveMs(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

function isWordReview(review: ReviewRecord, packId?: string): boolean {
  if (review.module !== undefined && review.module !== 'words') return false
  if (!packId) return true
  return typeof review.cardKey === 'string' && review.cardKey.startsWith(`w:${packId}:`)
}

function addReview(facts: DayFacts, review: ReviewRecord): void {
  if (review.mode === 'review') facts.reviewed += 1
  else facts.newLearned += 1
  if (review.rating === 'good') facts.correct += 1
  facts.actions += 1
  facts.modules.add('words')
}

function addEvent(facts: DayFacts, event: EventRecord): void {
  const payload = event.payload ?? {}
  if (event.module === 'words' && event.type === 'session') {
    const dur = positiveMs(event.dur)
    if (dur !== null) facts.wordsMs = (facts.wordsMs ?? 0) + dur
    return
  }
  if (event.module === 'quiz' && event.type === 'submit') {
    facts.quizSessions += 1
    facts.quizScore += num(payload.score)
    facts.quizTotal += num(payload.total)
    facts.actions += num(payload.answered)
    const dur = positiveMs(payload.durationMs)
    if (dur !== null) facts.examMs = (facts.examMs ?? 0) + dur
    facts.modules.add('exam')
    return
  }
  if (event.module === 'passage' && event.type === 'complete') {
    facts.readingCompleted += 1
    facts.actions += 1
    facts.modules.add('reading')
    return
  }
  if (event.module === 'speaking' && event.type === 'complete') {
    facts.speakingCompleted += 1
    facts.speakingTurns += num(payload.total)
    facts.actions += num(payload.total)
    facts.modules.add('speaking')
    return
  }
  if (event.module === 'speaking' && event.type === 'turn' && typeof payload.score === 'number') {
    facts.speakingScored += 1
    facts.speakingScoreSum += payload.score
  }
}

async function readFacts(
  db: IDBDatabase,
  from: number,
  to: number,
  packId?: string,
): Promise<{ reviews: ReviewRecord[]; events: EventRecord[] }> {
  const range = IDBKeyRange.bound(from, to, false, true)
  const [reviews, events] = await Promise.all([
    getAll<ReviewRecord>(db, 'reviews', range, 'ts'),
    getAll<EventRecord>(db, 'events', range, 'ts'),
  ])
  return {
    reviews: reviews.filter(
      (review) => typeof review.ts === 'number' && isWordReview(review, packId),
    ),
    events: events.filter((event) => typeof event.ts === 'number'),
  }
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function dayBounds(dayKey: string): { from: number; to: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const from = new Date(year, month - 1, day).getTime()
  const to = new Date(year, month - 1, day + 1).getTime()
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null
  return { from, to, month, day }
}

/** 当月整月日历；`packId` 只影响单词部分。 */
export async function getMonthCalendar(
  db: IDBDatabase,
  options: { year: number; month: number; packId?: string; now?: number },
): Promise<MonthCalendar> {
  const now = options.now ?? Date.now()
  const { year, month } = options
  const from = new Date(year, month - 1, 1).getTime()
  const to = new Date(year, month, 1).getTime()
  const { reviews, events } = await readFacts(db, from, to, options.packId)

  const byDay = new Map<string, DayFacts>()
  const factsOf = (ts: number): DayFacts => {
    const key = localDayKey(new Date(ts))
    let facts = byDay.get(key)
    if (!facts) {
      facts = emptyFacts()
      byDay.set(key, facts)
    }
    return facts
  }
  for (const review of reviews) addReview(factsOf(review.ts as number), review)
  for (const event of events) addEvent(factsOf(event.ts as number), event)

  const todayKey = localDayKey(new Date(now))
  const daysInMonth = new Date(year, month, 0).getDate()
  const days: CalendarDay[] = []
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dayKey = `${year}-${pad(month)}-${pad(day)}`
    const facts = byDay.get(dayKey)
    days.push({
      dayKey,
      day,
      actions: facts?.actions ?? 0,
      level: 0,
      modules: MODULE_ORDER.filter((id) => facts?.modules.has(id)),
      future: dayKey > todayKey,
    })
  }
  const maxActions = days.reduce((max, item) => Math.max(max, item.actions), 0)
  for (const item of days) {
    item.level =
      item.actions <= 0 || maxActions <= 0 ? 0 : Math.min(4, Math.ceil((item.actions / maxActions) * 4))
  }

  const nowDate = new Date(now)
  const earliest = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth() - (RETENTION_MONTHS - 1),
    1,
  ).getTime()
  const currentMonth = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1).getTime()
  return {
    year,
    month,
    monthKey: `${year}-${pad(month)}`,
    label: `${year} 年 ${month} 月`,
    leading: (new Date(from).getDay() + 6) % 7,
    days,
    maxActions,
    activeDays: days.filter((item) => item.actions > 0).length,
    canPrev: from > earliest,
    canNext: from < currentMonth,
  }
}

/** 某一天的详情；当天没有任何学习时各字段为 0 / `null`。 */
export async function getDayDetail(
  db: IDBDatabase,
  options: { dayKey: string; packId?: string },
): Promise<DayDetail> {
  const bounds = dayBounds(options.dayKey)
  if (!bounds) throw new Error('invalid dayKey')
  const { reviews, events } = await readFacts(db, bounds.from, bounds.to, options.packId)
  const facts = emptyFacts()
  for (const review of reviews) addReview(facts, review)
  for (const event of events) addEvent(facts, event)

  const wordsTotal = facts.newLearned + facts.reviewed
  return {
    dayKey: options.dayKey,
    label: `${bounds.month} 月 ${bounds.day} 日 · 周${WEEKDAYS[new Date(bounds.from).getDay()]}`,
    actions: facts.actions,
    modules: MODULE_ORDER.filter((id) => facts.modules.has(id)),
    words: {
      newLearned: facts.newLearned,
      reviewed: facts.reviewed,
      accuracy: wordsTotal > 0 ? facts.correct / wordsTotal : null,
    },
    quiz: {
      sessions: facts.quizSessions,
      score: facts.quizScore,
      total: facts.quizTotal,
      accuracy: facts.quizTotal > 0 ? facts.quizScore / facts.quizTotal : null,
      durationMs: facts.examMs,
    },
    speaking: {
      completed: facts.speakingCompleted,
      turns: facts.speakingTurns,
      scored: facts.speakingScored,
      avgScore: facts.speakingScored > 0 ? facts.speakingScoreSum / facts.speakingScored : null,
    },
    reading: { completed: facts.readingCompleted },
    durationMs: { words: facts.wordsMs, exam: facts.examMs, reading: null, speaking: null },
  }
}
