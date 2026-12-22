import { masteryBucket } from '@/core/mastery'
import { hasWordModule } from '@/core/pack'
import { cardKeyFor } from '@/core/session'
import { localDayKey } from '@/kernel/day'
import { get, getAll, getMany } from '@/platform/idb'

export interface TodayStats {
  dayKey: string
  newLearned: number
  reviewed: number
  correct: number
  total: number
  accuracy: number | null
}

export interface MinimalStats {
  today: TodayStats
  dayStreak: number
}

export type StatsRange = 'today' | '7d' | '30d' | 'all'
export type StatsModuleId = 'words' | 'exam' | 'reading' | 'speaking'

export interface StatsRangeMeta {
  id: StatsRange
  label: string
  from: number
  to: number
}

export interface DailyPoint {
  dayKey: string
  label: string
  newLearned: number
  reviewed: number
  correct: number
  total: number
  active: boolean
}

export interface MasteryBreakdown {
  total: number
  newCount: number
  learning: number
  mastered: number
  masteryRate: number | null
}

export interface StatsWordItem {
  eid: string
  w: string
  zh: string
  count: number
  lastAt?: number
}

export interface StatsSummary {
  newLearned: number
  reviewed: number
  correct: number
  total: number
  accuracy: number | null
}

/** `degrade`：口语的降级次数（录音或评测没走通，docs/spec/03 §10.4）。 */
export type StatsKpiKey = 'new' | 'review' | 'accuracy' | 'streak' | 'sessions' | 'degrade'

export interface StatsKpi {
  key: StatsKpiKey
  label: string
  value: number | null
  unit?: string
  hint?: string
}

export interface StatsQuizPart {
  partId: string
  name: string
  score: number
  total: number
  pct: number
}

/** D-246：答题结果分布的分组。 */
export type StatsAnswerGroup = 'new' | 'review' | 'mature'

export interface StatsAnswerRow {
  group: StatsAnswerGroup
  label: string
  again: number
  good: number
  total: number
  accuracy: number | null
}

export interface StatsRetentionBucket {
  passed: number
  failed: number
  rate: number | null
}

export interface StatsRetentionRow {
  window: 'today' | '7d' | '30d' | 'all'
  label: string
  young: StatsRetentionBucket
  mature: StatsRetentionBucket
}

export interface StatsForecastPoint {
  dayKey: string
  label: string
  count: number
}

export interface StatsForecast {
  days: StatsForecastPoint[]
  overdue: number
  dailyLoad: number
}

export interface StatsHistogramBucket {
  label: string
  count: number
}

export interface StatsHourlyPoint {
  hour: number
  label: string
  total: number
  correct: number
}

export interface StatsStudyTime {
  /** 实测累计；没有任何计时字段时为 `null`（不估算）。 */
  total: number | null
  byDay: Array<{ dayKey: string; ms: number }>
}

/** Anki 式指标（D-246）；全部可追溯到 reviews/events/cards。 */
export interface StatsAnalytics {
  answers: StatsAnswerRow[]
  retention: StatsRetentionRow[]
  forecast: StatsForecast
  intervals: StatsHistogramBucket[]
  stability: StatsHistogramBucket[]
  studyTime: StatsStudyTime
  hourly: StatsHourlyPoint[]
}

export interface ModuleStats {
  id: StatsModuleId
  label: string
  available: boolean
  plannedMetrics?: string[]
  kpis?: StatsKpi[]
  summary?: StatsSummary
  today?: TodayStats
  trend?: DailyPoint[]
  activity?: DailyPoint[]
  mastery?: MasteryBreakdown
  weakWords?: StatsWordItem[]
  forgetfulWords?: StatsWordItem[]
  wrongWords?: StatsWordItem[]
  weakCount?: number
  forgetfulCount?: number
  wrongCount?: number
  spellingErrors?: StatsWordItem[]
  spellingErrorCount?: number
  /** 真题：各题型（Part）得分。 */
  parts?: StatsQuizPart[]
  /** 真题：正确率最低的题型。 */
  weakPart?: StatsQuizPart
}

/**
 * 模块适配器上下文：共享范围、词库与事实数据。
 * 未来真题/阅读/口语适配器只消费这个上下文，不直接碰页面。
 */
interface StatsModuleContext {
  db: IDBDatabase
  range: StatsRange
  from: number
  to: number
  packId?: string
  packName?: string
  /** 已装词包（全部或单包筛选）；掌握度/薄弱词按它聚合。 */
  packs: PackRecord[]
  /** 词库卡键前缀；`null` = 全部已安装词库。 */
  prefixes: string[] | null
  words: PackWordRecord[]
  reviews: ReviewRecord[]
  cards: Map<string, CardRecord>
  events: EventRecord[]
  summary: StatsSummary
  today: TodayStats
  trend: DailyPoint[]
  activity: DailyPoint[]
  dayStreak: number
}

type ModuleAdapter = (context: StatsModuleContext) => Promise<ModuleStats | undefined>

export interface StatsDashboard {
  range: StatsRange
  rangeLabel: string
  from: number
  to: number
  generatedAt: number
  packId?: string
  packName?: string
  /** 可筛选词库（全部已安装词包）。 */
  packOptions: Array<{ packId: string; name: string }>
  /** 统计页连续学习天数：由真实学习日推导（D-246）。 */
  dayStreak: number
  /** 今日实测用时；没有计时字段时为 `null`。 */
  todayStudyTimeMs: number | null
  today: TodayStats
  analytics: StatsAnalytics
  modules: ModuleStats[]
}

export interface StatsDashboardOptions {
  range?: StatsRange
  /** 只统计该词库；不传 = 全部已安装词库（D-246）。 */
  packId?: string
  now?: number
}

/** 四模块固定顺序：与蓝图最终导航一致。未上线模块只返回预告，不返回零值。 */
export const STATS_MODULES: Array<{
  id: StatsModuleId
  label: string
  plannedMetrics: string[]
}> = [
  { id: 'words', label: '背单词', plannedMetrics: [] },
  {
    id: 'exam',
    label: '真题',
    plannedMetrics: ['完成套数', '正确率', '各题型得分', '薄弱题型'],
  },
  {
    id: 'reading',
    label: '读课文',
    plannedMetrics: ['读完篇数', '跟读评分', '重点词复习'],
  },
  {
    id: 'speaking',
    label: '口语',
    plannedMetrics: ['完成对话', '评分与降级', '练习记录'],
  },
]

interface ReviewRecord {
  opId?: string
  cardKey?: string
  module?: string
  ts?: number
  mode?: string
  rating?: string
  nextState?: {
    scheduled_days?: number
    stability?: number
    state?: number
  }
}

interface CardRecord {
  key?: string
  packId?: string
  eid?: string
  state?: number | null
  seen?: number | boolean
  stability?: number | null
  scheduled_days?: number | null
  due?: string | number | null
  archived?: boolean
  lapses?: number
  wrong?: boolean
  wrongCount?: number
  wrongUpdatedAt?: number
}

interface PackWordRecord {
  eid: string
  task?: string
}

interface PackRecord {
  packId?: string
  name?: string
  status?: string
  words?: PackWordRecord[]
}

interface EntryRecord {
  eid?: string
  w?: string
  zh?: string
  senses?: Array<{ zh?: string }>
}

interface EventRecord {
  ts?: number
  module?: string
  type?: string
  itemId?: string
  correct?: boolean
  dur?: number
  payload?: {
    score?: unknown
    total?: unknown
    byPart?: unknown
    answered?: unknown
    durationMs?: unknown
  }
}

interface PetRecord {
  dayStreak?: number
}

const DAY_MS = 86_400_000

function dayStart(now: number): number {
  const date = new Date(now)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function dayLabel(dayKey: string): string {
  const [, month, day] = dayKey.split('-')
  return `${Number(month)}/${Number(day)}`
}

function addDays(ts: number, days: number): number {
  const date = new Date(ts)
  date.setDate(date.getDate() + days)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

function rangeWindow(range: StatsRange, now: number): StatsRangeMeta {
  const start = dayStart(now)
  const end = addDays(start, 1)
  if (range === 'today') return { id: range, label: '今日', from: start, to: end }
  if (range === '7d') return { id: range, label: '近 7 天', from: addDays(start, -6), to: end }
  if (range === '30d') return { id: range, label: '近 30 天', from: addDays(start, -29), to: end }
  return { id: range, label: '全部', from: 0, to: end }
}

function dayKeys(from: number, to: number): string[] {
  const keys: string[] = []
  let cursor = addDays(from, 0)
  while (cursor < to) {
    keys.push(localDayKey(new Date(cursor)))
    cursor = addDays(cursor, 1)
  }
  return keys
}

function emptyDay(dayKey: string): DailyPoint {
  return {
    dayKey,
    label: dayLabel(dayKey),
    newLearned: 0,
    reviewed: 0,
    correct: 0,
    total: 0,
    active: false,
  }
}

function reviewPrefixes(packIds: string[]): string[] {
  return packIds.map((packId) => `w:${packId}:`)
}

/**
 * 词库范围：
 * - `prefixes === null`：全部已安装词库（含旧格式/无前缀 review），切库不丢历史；
 * - 否则只认选中词库的 `cardKey` 前缀。
 */
function isScopedReview(review: ReviewRecord, prefixes: string[] | null): boolean {
  if (review.module !== undefined && review.module !== 'words') return false
  if (prefixes === null) return true
  return (
    typeof review.cardKey === 'string' &&
    prefixes.some((prefix) => (review.cardKey as string).startsWith(prefix))
  )
}

function summarise(reviews: ReviewRecord[]): StatsSummary {
  let newLearned = 0
  let reviewed = 0
  let correct = 0
  for (const review of reviews) {
    if (review.mode === 'review') reviewed += 1
    else newLearned += 1
    if (review.rating === 'good') correct += 1
  }
  const total = newLearned + reviewed
  return {
    newLearned,
    reviewed,
    correct,
    total,
    accuracy: total > 0 ? correct / total : null,
  }
}

function buildSeries(reviews: ReviewRecord[], from: number, to: number): DailyPoint[] {
  const points = new Map(dayKeys(from, to).map((key) => [key, emptyDay(key)]))
  for (const review of reviews) {
    if (typeof review.ts !== 'number' || review.ts < from || review.ts >= to) continue
    const key = localDayKey(new Date(review.ts))
    const point = points.get(key)
    if (!point) continue
    if (review.mode === 'review') point.reviewed += 1
    else point.newLearned += 1
    if (review.rating === 'good') point.correct += 1
    point.total += 1
    point.active = true
  }
  return [...points.values()]
}

function buildHourlySeries(reviews: ReviewRecord[], from: number, to: number): DailyPoint[] {
  const points = new Map<number, DailyPoint>()
  for (let hour = 0; hour < 24; hour += 1) {
    points.set(hour, {
      dayKey: `h:${String(hour).padStart(2, '0')}`,
      label: `${hour}时`,
      newLearned: 0,
      reviewed: 0,
      correct: 0,
      total: 0,
      active: false,
    })
  }
  for (const review of reviews) {
    if (typeof review.ts !== 'number' || review.ts < from || review.ts >= to) continue
    const point = points.get(new Date(review.ts).getHours())
    if (!point) continue
    if (review.mode === 'review') point.reviewed += 1
    else point.newLearned += 1
    if (review.rating === 'good') point.correct += 1
    point.total += 1
    point.active = true
  }
  return [...points.values()]
}

function monthKeyOf(ts: number): string {
  const date = new Date(ts)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function buildMonthlySeries(reviews: ReviewRecord[], now: number, months = 12): DailyPoint[] {
  const anchor = new Date(now)
  const points: DailyPoint[] = []
  const index = new Map<string, DailyPoint>()
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const date = new Date(anchor.getFullYear(), anchor.getMonth() - offset, 1)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const point: DailyPoint = {
      dayKey: key,
      label: `${date.getMonth() + 1}月`,
      newLearned: 0,
      reviewed: 0,
      correct: 0,
      total: 0,
      active: false,
    }
    points.push(point)
    index.set(key, point)
  }
  for (const review of reviews) {
    if (typeof review.ts !== 'number') continue
    const point = index.get(monthKeyOf(review.ts))
    if (!point) continue
    if (review.mode === 'review') point.reviewed += 1
    else point.newLearned += 1
    if (review.rating === 'good') point.correct += 1
    point.total += 1
    point.active = true
  }
  return points
}

/** 趋势分桶：今日按小时、7/30 天按天、全部按最近 12 个月（D-246）。 */
function trendSeries(reviews: ReviewRecord[], range: StatsRange, now: number): DailyPoint[] {
  const todayStart = dayStart(now)
  const end = addDays(todayStart, 1)
  if (range === 'today') return buildHourlySeries(reviews, todayStart, end)
  if (range === '7d') return buildSeries(reviews, addDays(todayStart, -6), end)
  if (range === '30d') return buildSeries(reviews, addDays(todayStart, -29), end)
  return buildMonthlySeries(reviews, now, 12)
}

function bucketKeyOf(ts: number, range: StatsRange): string {
  if (range === 'today') return `h:${String(new Date(ts).getHours()).padStart(2, '0')}`
  if (range === 'all') return monthKeyOf(ts)
  return localDayKey(new Date(ts))
}

/** 非单词模块的趋势：复用同一个分桶骨架（今日小时 / 7·30 天 / 全部按月）。 */
function eventTrend(
  base: DailyPoint[],
  events: EventRecord[],
  range: StatsRange,
  countOf: (event: EventRecord) => number,
): DailyPoint[] {
  const points: DailyPoint[] = base.map((point) => ({
    ...point,
    newLearned: 0,
    reviewed: 0,
    correct: 0,
    total: 0,
    active: false,
  }))
  const index = new Map(points.map((point) => [point.dayKey, point]))
  for (const event of events) {
    if (typeof event.ts !== 'number') continue
    const count = countOf(event)
    if (count <= 0) continue
    const point = index.get(bucketKeyOf(event.ts, range))
    if (!point) continue
    point.total += count
    point.active = true
  }
  return points
}

function isLearningEvent(event: EventRecord): boolean {
  if (event.module === 'quiz' && event.type === 'submit') return true
  if (event.module === 'passage' && event.type === 'complete') return true
  if (event.module === 'speaking' && event.type === 'complete') return true
  return false
}

function eventActions(event: EventRecord): number {
  if (event.module === 'quiz' && event.type === 'submit') {
    return typeof event.payload?.answered === 'number' && event.payload.answered > 0
      ? event.payload.answered
      : 0
  }
  if (event.module === 'passage' && event.type === 'complete') return 1
  if (event.module === 'speaking' && event.type === 'complete') {
    return typeof event.payload?.total === 'number' && event.payload.total > 0
      ? event.payload.total
      : 0
  }
  return 0
}

/** 热力活跃度：单词首答 + 全模块汇总事件，与学习日历口径一致（spec 09 §2.4）。 */
function addEventActions(points: DailyPoint[], events: EventRecord[], from: number, to: number): void {
  const index = new Map(points.map((point) => [point.dayKey, point]))
  for (const event of events) {
    if (typeof event.ts !== 'number' || event.ts < from || event.ts >= to) continue
    const actions = eventActions(event)
    if (actions <= 0) continue
    const point = index.get(localDayKey(new Date(event.ts)))
    if (!point) continue
    point.total += actions
    point.active = true
  }
}

/** 连续学习天数：真实学习日并集；今天还没学不立刻归零（D-246）。 */
function computeDayStreak(reviews: ReviewRecord[], events: EventRecord[], now: number): number {
  const days = new Set<string>()
  for (const review of reviews) {
    if (typeof review.ts !== 'number') continue
    if (review.module !== undefined && review.module !== 'words') continue
    days.add(localDayKey(new Date(review.ts)))
  }
  for (const event of events) {
    if (typeof event.ts !== 'number' || !isLearningEvent(event)) continue
    days.add(localDayKey(new Date(event.ts)))
  }
  if (days.size === 0) return 0
  let cursor = dayStart(now)
  if (!days.has(localDayKey(new Date(cursor)))) cursor = addDays(cursor, -1)
  if (!days.has(localDayKey(new Date(cursor)))) return 0
  let count = 0
  while (days.has(localDayKey(new Date(cursor)))) {
    count += 1
    cursor = addDays(cursor, -1)
  }
  return count
}

function scheduledDaysOf(review: ReviewRecord, cards: Map<string, CardRecord>): number {
  const fromNext = review.nextState?.scheduled_days
  if (typeof fromNext === 'number' && Number.isFinite(fromNext)) return fromNext
  const card = typeof review.cardKey === 'string' ? cards.get(review.cardKey) : undefined
  const fromCard = Number(card?.scheduled_days)
  return Number.isFinite(fromCard) ? fromCard : 0
}

function answerBreakdown(reviews: ReviewRecord[], cards: Map<string, CardRecord>): StatsAnswerRow[] {
  const groups: Array<{ group: StatsAnswerGroup; label: string }> = [
    { group: 'new', label: '新学' },
    { group: 'review', label: '复习' },
    { group: 'mature', label: '熟练' },
  ]
  const rows = new Map<StatsAnswerGroup, StatsAnswerRow>(
    groups.map((item) => [item.group, { ...item, again: 0, good: 0, total: 0, accuracy: null }]),
  )
  for (const review of reviews) {
    if (review.rating !== 'good' && review.rating !== 'again') continue
    const group: StatsAnswerGroup =
      review.mode === 'review' ? (scheduledDaysOf(review, cards) >= 21 ? 'mature' : 'review') : 'new'
    const row = rows.get(group)
    if (!row) continue
    if (review.rating === 'good') row.good += 1
    else row.again += 1
    row.total += 1
  }
  return groups.map((item) => {
    const row = rows.get(item.group) as StatsAnswerRow
    row.accuracy = row.total > 0 ? row.good / row.total : null
    return row
  })
}

function emptyRetentionBucket(): StatsRetentionBucket {
  return { passed: 0, failed: 0, rate: null }
}

function retentionRows(
  reviews: ReviewRecord[],
  cards: Map<string, CardRecord>,
  now: number,
): StatsRetentionRow[] {
  const windows: Array<{ window: StatsRetentionRow['window']; label: string; from: number; to: number }> = (
    ['today', '7d', '30d', 'all'] as const
  ).map((id) => {
    const win = rangeWindow(id, now)
    return { window: id, label: win.label, from: win.from, to: win.to }
  })
  const firsts: ReviewRecord[] = []
  const seen = new Set<string>()
  const sorted = reviews
    .filter(
      (review) =>
        review.mode === 'review' &&
        typeof review.ts === 'number' &&
        (review.rating === 'good' || review.rating === 'again'),
    )
    .sort((a, b) => (a.ts as number) - (b.ts as number))
  for (const review of sorted) {
    const key = `${review.cardKey ?? ''}|${localDayKey(new Date(review.ts as number))}`
    if (seen.has(key)) continue
    seen.add(key)
    firsts.push(review)
  }
  return windows.map((win) => {
    const young = emptyRetentionBucket()
    const mature = emptyRetentionBucket()
    for (const review of firsts) {
      const ts = review.ts as number
      if (ts < win.from || ts >= win.to) continue
      const bucket = scheduledDaysOf(review, cards) >= 21 ? mature : young
      if (review.rating === 'good') bucket.passed += 1
      else bucket.failed += 1
    }
    for (const bucket of [young, mature]) {
      const total = bucket.passed + bucket.failed
      bucket.rate = total > 0 ? bucket.passed / total : null
    }
    return { window: win.window, label: win.label, young, mature }
  })
}

function dayDiff(fromStart: number, toStart: number): number {
  const a = new Date(fromStart)
  const b = new Date(toStart)
  a.setHours(12, 0, 0, 0)
  b.setHours(12, 0, 0, 0)
  return Math.round((b.getTime() - a.getTime()) / DAY_MS)
}

function forecastOf(cards: Map<string, CardRecord>, now: number): StatsForecast {
  const todayStart = dayStart(now)
  const days: StatsForecastPoint[] = []
  for (let offset = 0; offset < 14; offset += 1) {
    const dayKey = localDayKey(new Date(addDays(todayStart, offset)))
    days.push({ dayKey, label: dayLabel(dayKey), count: 0 })
  }
  let overdue = 0
  let dailyLoad = 0
  for (const card of cards.values()) {
    if (card.archived) continue
    if (card.state === null || card.state === undefined || card.state === 0) continue
    dailyLoad += 1 / Math.max(1, Number(card.scheduled_days ?? 0) || 1)
    const rawDue = card.due
    const due =
      typeof rawDue === 'number' ? rawDue : typeof rawDue === 'string' ? Date.parse(rawDue) : NaN
    if (!Number.isFinite(due)) continue
    const diff = dayDiff(todayStart, dayStart(due))
    if (diff < 0) overdue += 1
    else if (diff < days.length) days[diff].count += 1
  }
  return { days, overdue, dailyLoad: Math.round(dailyLoad * 100) / 100 }
}

interface HistogramRange {
  label: string
  min: number
  max: number
}

const INTERVAL_RANGES: HistogramRange[] = [
  { label: '1 天内', min: 0, max: 1 },
  { label: '1–3 天', min: 1, max: 4 },
  { label: '4–7 天', min: 4, max: 8 },
  { label: '8–14 天', min: 8, max: 15 },
  { label: '15–30 天', min: 15, max: 31 },
  { label: '31–90 天', min: 31, max: 91 },
  { label: '91–180 天', min: 91, max: 181 },
  { label: '181–365 天', min: 181, max: 366 },
  { label: '365 天以上', min: 366, max: Infinity },
]

const STABILITY_RANGES: HistogramRange[] = [
  { label: '1 天内', min: 0, max: 1 },
  { label: '1–7 天', min: 1, max: 8 },
  { label: '8–30 天', min: 8, max: 31 },
  { label: '31–90 天', min: 31, max: 91 },
  { label: '91–180 天', min: 91, max: 181 },
  { label: '181–365 天', min: 181, max: 366 },
  { label: '365 天以上', min: 366, max: Infinity },
]

function histogramOf(values: number[], ranges: HistogramRange[]): StatsHistogramBucket[] {
  const counts = ranges.map((range) => ({ label: range.label, count: 0 }))
  for (const value of values) {
    if (!Number.isFinite(value) || value < 0) continue
    const index = ranges.findIndex((range) => value >= range.min && value < range.max)
    if (index >= 0) counts[index].count += 1
  }
  return counts.filter((item) => item.count > 0)
}

function cardValues(cards: Map<string, CardRecord>, pick: (card: CardRecord) => unknown): number[] {
  const values: number[] = []
  for (const card of cards.values()) {
    if (card.archived) continue
    if (card.state === null || card.state === undefined || card.state === 0) continue
    const value = Number(pick(card))
    if (Number.isFinite(value)) values.push(value)
  }
  return values
}

function studyTimeOf(events: EventRecord[], from: number, to: number): StatsStudyTime {
  const byDay = new Map<string, number>()
  let total = 0
  let measured = false
  for (const event of events) {
    if (typeof event.ts !== 'number' || event.ts < from || event.ts >= to) continue
    let ms = 0
    if (event.module === 'words' && event.type === 'session') {
      if (typeof event.dur === 'number' && Number.isFinite(event.dur) && event.dur > 0) ms = event.dur
    } else if (event.module === 'quiz' && event.type === 'submit') {
      const duration = event.payload?.durationMs
      if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) ms = duration
    }
    if (ms <= 0) continue
    measured = true
    total += ms
    const key = localDayKey(new Date(event.ts))
    byDay.set(key, (byDay.get(key) ?? 0) + ms)
  }
  return {
    total: measured ? total : null,
    byDay: [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dayKey, ms]) => ({ dayKey, ms })),
  }
}

function hourlyOf(reviews: ReviewRecord[], now: number): StatsHourlyPoint[] {
  const win = rangeWindow('today', now)
  const points: StatsHourlyPoint[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${hour}时`,
    total: 0,
    correct: 0,
  }))
  for (const review of reviews) {
    if (typeof review.ts !== 'number' || review.ts < win.from || review.ts >= win.to) continue
    const point = points[new Date(review.ts).getHours()]
    if (!point) continue
    point.total += 1
    if (review.rating === 'good') point.correct += 1
  }
  return points
}

function uniqueWords(pack: PackRecord | undefined): PackWordRecord[] {
  const seen = new Set<string>()
  const words: PackWordRecord[] = []
  for (const word of pack?.words ?? []) {
    if (seen.has(word.eid)) continue
    seen.add(word.eid)
    words.push(word)
  }
  return words
}

function cardMap(cards: CardRecord[]): Map<string, CardRecord> {
  return new Map(cards.filter((card) => card.key).map((card) => [card.key as string, card]))
}

function masteryOf(packs: PackRecord[], cards: Map<string, CardRecord>): MasteryBreakdown {
  let newCount = 0
  let learning = 0
  let mastered = 0
  let total = 0
  for (const pack of packs) {
    for (const word of uniqueWords(pack)) {
      total += 1
      const key = pack.packId ? cardKeyFor(pack.packId, word) : undefined
      const bucket = masteryBucket(key ? cards.get(key) : undefined)
      if (bucket === 'new') newCount += 1
      else if (bucket === 'learning') learning += 1
      else mastered += 1
    }
  }
  return {
    total,
    newCount,
    learning,
    mastered,
    masteryRate: total > 0 ? mastered / total : null,
  }
}

async function attachWords(
  db: IDBDatabase,
  items: Array<{ eid: string; count: number; lastAt?: number }>,
): Promise<StatsWordItem[]> {
  if (items.length === 0) return []
  // D-211：同一事务批量 get，避免最多 80 个词各开一次事务
  const entries = await getMany<EntryRecord>(
    db,
    'entries',
    items.map((item) => item.eid),
  )
  return items.map((item, index) => {
    const entry = entries[index]
    return {
      eid: item.eid,
      w: entry?.w ?? item.eid,
      zh: entry?.zh ?? entry?.senses?.[0]?.zh ?? '',
      count: item.count,
      ...(item.lastAt !== undefined ? { lastAt: item.lastAt } : {}),
    }
  })
}

function wordItems(
  packs: PackRecord[],
  cards: Map<string, CardRecord>,
  kind: 'weak' | 'forget' | 'wrong',
): Array<{ eid: string; count: number; lastAt?: number }> {
  const out: Array<{ eid: string; count: number; lastAt?: number }> = []
  for (const pack of packs) {
    if (!pack.packId) continue
    for (const word of uniqueWords(pack)) {
      const card = cards.get(cardKeyFor(pack.packId, word))
      if (!card) continue
      if (kind === 'weak') {
        const count = Number(card.wrongCount ?? 0)
        if (card.wrong === true && count >= 2) {
          out.push({
            eid: word.eid,
            count,
            ...(card.wrongUpdatedAt ? { lastAt: Number(card.wrongUpdatedAt) } : {}),
          })
        }
        continue
      }
      if (kind === 'forget') {
        const count = Number(card.lapses ?? 0)
        if (count >= 2) {
          out.push({
            eid: word.eid,
            count,
            ...(card.wrongUpdatedAt ? { lastAt: Number(card.wrongUpdatedAt) } : {}),
          })
        }
        continue
      }
      if (card.wrong === true) {
        out.push({
          eid: word.eid,
          count: Number(card.wrongCount ?? 0),
          ...(card.wrongUpdatedAt ? { lastAt: Number(card.wrongUpdatedAt) } : {}),
        })
      }
    }
  }
  out.sort((a, b) => b.count - a.count || (b.lastAt ?? 0) - (a.lastAt ?? 0))
  return out
}

function spellingItems(
  events: EventRecord[],
  wordEids: Set<string>,
  from: number,
  to: number,
): Array<{ eid: string; count: number; lastAt?: number }> {
  const byEid = new Map<string, { eid: string; count: number; lastAt?: number }>()
  for (const event of events) {
    if (event.module !== 'words' || event.type !== 'spelling' || event.correct !== false) continue
    if (typeof event.ts !== 'number' || event.ts < from || event.ts >= to) continue
    if (typeof event.itemId !== 'string' || !wordEids.has(event.itemId)) continue
    const current = byEid.get(event.itemId)
    if (current) {
      current.count += 1
      current.lastAt = Math.max(current.lastAt ?? 0, event.ts)
    } else {
      byEid.set(event.itemId, { eid: event.itemId, count: 1, lastAt: event.ts })
    }
  }
  return [...byEid.values()].sort(
    (a, b) => b.count - a.count || (b.lastAt ?? 0) - (a.lastAt ?? 0),
  )
}

async function resolvePacks(
  db: IDBDatabase,
  packId?: string,
): Promise<{
  packs: PackRecord[]
  packId?: string
  packName: string
  packOptions: Array<{ packId: string; name: string }>
}> {
  // 全部已安装词库（D-246）：切库不丢历史；真题包与词包共用 packs 店，只取词包。
  const all = await getAll<PackRecord>(db, 'packs')
  const installed = all.filter(
    (item) =>
      item.status === 'installed' &&
      hasWordModule(item) &&
      typeof item.packId === 'string' &&
      Array.isArray(item.words),
  )
  const packOptions = installed.map((item) => ({
    packId: item.packId as string,
    name: item.name ?? (item.packId as string),
  }))
  if (packId) {
    const pack = installed.find((item) => item.packId === packId)
    if (pack) {
      return { packs: [pack], packId, packName: pack.name ?? packId, packOptions }
    }
  }
  return { packs: installed, packName: '全部词库', packOptions }
}

function reservedModule(meta: (typeof STATS_MODULES)[number]): ModuleStats {
  return {
    id: meta.id,
    label: meta.label,
    available: false,
    plannedMetrics: [...meta.plannedMetrics],
  }
}

async function buildWordsModule(context: StatsModuleContext): Promise<ModuleStats> {
  const { db, packs, cards, events, from, to, summary, today, trend, activity, dayStreak } = context
  const mastery = masteryOf(packs, cards)
  const weakAll = wordItems(packs, cards, 'weak')
  const forgetAll = wordItems(packs, cards, 'forget')
  const wrongAll = wordItems(packs, cards, 'wrong')
  const wordEids = new Set(packs.flatMap((pack) => uniqueWords(pack).map((word) => word.eid)))
  const spelling = spellingItems(events, wordEids, from, to)

  const [weakWords, forgetfulWords, wrongWords, spellingErrors] = await Promise.all([
    attachWords(db, weakAll.slice(0, 20)),
    attachWords(db, forgetAll.slice(0, 20)),
    attachWords(db, wrongAll.slice(0, 20)),
    attachWords(db, spelling.slice(0, 20)),
  ])

  return {
    id: 'words',
    label: '背单词',
    available: true,
    kpis: [
      { key: 'new', label: '新学', value: summary.newLearned, unit: '词' },
      { key: 'review', label: '复习', value: summary.reviewed, unit: '词' },
      { key: 'accuracy', label: '正确率', value: summary.accuracy, unit: '%' },
      {
        key: 'streak',
        label: '连续学习天数',
        value: dayStreak,
        unit: '天',
        hint: '全应用',
      },
    ],
    summary,
    today,
    trend,
    activity,
    mastery,
    weakWords,
    forgetfulWords,
    wrongWords,
    weakCount: weakAll.length,
    forgetfulCount: forgetAll.length,
    wrongCount: wrongAll.length,
    spellingErrors,
    spellingErrorCount: spelling.reduce((sum, item) => sum + item.count, 0),
  }
}

/**
 * 真题适配器：真题不写 reviews（D-175 第 3 条），事实来自 `events(quiz/submit)`。
 * 按范围累计得分点；`isScopedReview` 仍只认 words，词库统计不被真题影响。
 */
async function buildExamModule(context: StatsModuleContext): Promise<ModuleStats> {
  const byPart = new Map<string, { partId: string; name: string; score: number; total: number }>()
  let sessions = 0
  let score = 0
  let total = 0

  for (const event of context.events) {
    if (event.module !== 'quiz' || event.type !== 'submit') continue
    const payload = event.payload
    if (typeof payload?.score !== 'number' || typeof payload.total !== 'number') continue
    sessions += 1
    score += payload.score
    total += payload.total
    if (!Array.isArray(payload.byPart)) continue
    for (const raw of payload.byPart) {
      const part = raw as { partId?: unknown; name?: unknown; score?: unknown; total?: unknown }
      if (typeof part.partId !== 'string' || typeof part.score !== 'number' || typeof part.total !== 'number') {
        continue
      }
      const current = byPart.get(part.partId) ?? {
        partId: part.partId,
        name: typeof part.name === 'string' ? part.name : part.partId,
        score: 0,
        total: 0,
      }
      current.score += part.score
      current.total += part.total
      byPart.set(part.partId, current)
    }
  }

  const parts: StatsQuizPart[] = [...byPart.values()]
    .map((part) => ({ ...part, pct: part.total > 0 ? Math.round((part.score / part.total) * 100) : 0 }))
    .sort((a, b) => a.partId.localeCompare(b.partId))
  const weakPart = parts
    .filter((part) => part.total > 0 && part.score < part.total)
    .sort((a, b) => a.pct - b.pct || b.total - a.total)[0]
  const accuracy = total > 0 ? score / total : null

  return {
    id: 'exam',
    label: '真题',
    available: true,
    kpis: [
      { key: 'sessions', label: '完成套数', value: sessions, unit: '套' },
      { key: 'accuracy', label: '正确率', value: accuracy, unit: '%' },
    ],
    summary: { newLearned: 0, reviewed: 0, correct: score, total, accuracy },
    trend: eventTrend(context.trend, context.events, context.range, (event) =>
      event.module === 'quiz' && event.type === 'submit' ? 1 : 0,
    ),
    parts,
    ...(weakPart ? { weakPart } : {}),
  }
}

/**
 * 阅读适配器：阅读不写 reviews（D-175 第 3 条），事实来自 `events(passage/*)`。
 * 读完篇数按 `complete` 事件计（已完成的篇不重复计，docs/spec/04 §4）；跟读评分取 `read-aloud` 的平均分。
 */
async function buildReadingModule(context: StatsModuleContext): Promise<ModuleStats> {
  let completed = 0
  let scored = 0
  let scoreSum = 0

  for (const event of context.events) {
    if (event.module !== 'passage') continue
    if (event.type === 'complete') completed += 1
    if (event.type === 'read-aloud' && typeof event.payload?.score === 'number') {
      scored += 1
      scoreSum += event.payload.score
    }
  }

  return {
    id: 'reading',
    label: '读课文',
    available: true,
    kpis: [
      { key: 'sessions', label: '读完篇数', value: completed, unit: '篇' },
      { key: 'accuracy', label: '跟读评分', value: scored > 0 ? scoreSum / scored / 100 : null, unit: '%' },
    ],
    trend: eventTrend(context.trend, context.events, context.range, (event) =>
      event.module === 'passage' && event.type === 'complete' ? 1 : 0,
    ),
  }
}

/**
 * 口语适配器：口语不写 reviews（D-175 第 3 条），事实来自 `events(speaking/*)`。
 * 完成对话数按 `complete` 计；平均评分取已评分轮次（`turn` 且有分数）的平均；降级次数按 `degrade` 计。
 */
async function buildSpeakingModule(context: StatsModuleContext): Promise<ModuleStats> {
  let completed = 0
  let scored = 0
  let scoreSum = 0
  let degraded = 0

  for (const event of context.events) {
    if (event.module !== 'speaking') continue
    if (event.type === 'complete') completed += 1
    if (event.type === 'degrade') degraded += 1
    if (event.type === 'turn' && typeof event.payload?.score === 'number') {
      scored += 1
      scoreSum += event.payload.score
    }
  }

  return {
    id: 'speaking',
    label: '口语',
    available: true,
    kpis: [
      { key: 'sessions', label: '完成对话', value: completed, unit: '次' },
      { key: 'accuracy', label: '平均评分', value: scored > 0 ? scoreSum / scored / 100 : null, unit: '%' },
      { key: 'degrade', label: '降级次数', value: degraded, unit: '次', hint: '未评上分' },
    ],
    trend: eventTrend(context.trend, context.events, context.range, (event) =>
      event.module === 'speaking' && event.type === 'complete' ? 1 : 0,
    ),
  }
}

/**
 * 模块适配器表：口语上线时只需在这里注册。
 * 页面只消费 ModuleStats，Tab、卡片布局与 Sheet 不需要改。
 */
const MODULE_ADAPTERS: Partial<Record<StatsModuleId, ModuleAdapter>> = {
  words: buildWordsModule,
  exam: buildExamModule,
  reading: buildReadingModule,
  speaking: buildSpeakingModule,
}

export async function getStatsDashboard(
  db: IDBDatabase,
  options: StatsDashboardOptions = {},
): Promise<StatsDashboard> {
  const now = options.now ?? Date.now()
  const range = options.range ?? '7d'
  const window = rangeWindow(range, now)
  const todayWindow = rangeWindow('today', now)
  const scope = await resolvePacks(db, options.packId)
  const prefixes = scope.packId ? reviewPrefixes([scope.packId]) : null
  const words = scope.packs.flatMap((pack) => uniqueWords(pack))
  const todayEnd = todayWindow.to
  const activityFrom = addDays(todayWindow.from, -364)
  // 热力固定看最近 12 个月；模块 KPI 在 all 时覆盖全部历史。
  const eventFrom = range === 'all' ? 0 : Math.min(window.from, activityFrom)

  // D-211：四个只读查询互不依赖，并行读取；D-246：reviews 全量读，范围在内存分桶。
  const cardQueries = scope.packs.map((pack) => {
    const cardsPrefix = `w:${pack.packId}:`
    return getAll<CardRecord>(
      db,
      'cards',
      IDBKeyRange.bound(cardsPrefix, `${cardsPrefix}\uffff`),
    )
  })
  const [reviewsAll, cardsByPack, events, pet] = await Promise.all([
    getAll<ReviewRecord>(db, 'reviews', undefined, 'ts'),
    Promise.all(cardQueries),
    getAll<EventRecord>(db, 'events', IDBKeyRange.bound(eventFrom, window.to, false, true), 'ts'),
    get<PetRecord>(db, 'pet', 'state'),
  ])

  const cards = cardMap(cardsByPack.flat())
  const windowEvents = events.filter(
    (event) =>
      typeof event.ts === 'number' && event.ts >= window.from && event.ts < window.to,
  )
  const scopedAll = reviewsAll.filter((review) => isScopedReview(review, prefixes))
  const scoped = scopedAll.filter(
    (review) =>
      typeof review.ts === 'number' && review.ts >= window.from && review.ts < window.to,
  )
  const summary = summarise(scoped)
  const todaySummary = summarise(
    scopedAll.filter(
      (review) =>
        typeof review.ts === 'number' &&
        review.ts >= todayWindow.from &&
        review.ts < todayWindow.to,
    ),
  )
  const today: TodayStats = {
    dayKey: localDayKey(new Date(now)),
    ...todaySummary,
  }

  const trend = trendSeries(scopedAll, range, now)
  const activity = buildSeries(scopedAll, activityFrom, todayEnd)
  addEventActions(activity, events, activityFrom, todayEnd)

  // D-246：连续天数由真实学习日推导；pet.dayStreak 不再参与统计页。
  const dayStreak = computeDayStreak(reviewsAll, events, now)
  const analytics: StatsAnalytics = {
    answers: answerBreakdown(scoped, cards),
    retention: retentionRows(scopedAll, cards, now),
    forecast: forecastOf(cards, now),
    intervals: histogramOf(
      cardValues(cards, (card) => card.scheduled_days),
      INTERVAL_RANGES,
    ),
    stability: histogramOf(
      cardValues(cards, (card) => card.stability),
      STABILITY_RANGES,
    ),
    studyTime: studyTimeOf(events, window.from, window.to),
    hourly: hourlyOf(scopedAll, now),
  }
  const todayStudyTimeMs = studyTimeOf(events, todayWindow.from, todayWindow.to).total

  const context: StatsModuleContext = {
    db,
    range,
    from: window.from,
    to: window.to,
    packId: scope.packId,
    packName: scope.packName,
    packs: scope.packs,
    prefixes,
    words,
    reviews: scoped,
    cards,
    events: windowEvents,
    summary,
    today,
    trend,
    activity,
    dayStreak,
  }

  const modules = await Promise.all(
    STATS_MODULES.map(async (meta): Promise<ModuleStats> => {
      const adapter = MODULE_ADAPTERS[meta.id]
      const built = adapter ? await adapter(context) : undefined
      return built ?? reservedModule(meta)
    }),
  )

  return {
    range,
    rangeLabel: window.label,
    from: window.from,
    to: window.to,
    generatedAt: now,
    packId: scope.packId,
    packName: scope.packName,
    packOptions: scope.packOptions,
    dayStreak,
    todayStudyTimeMs,
    today,
    analytics,
    modules,
  }
}

/**
 * 兼容 MVP-1 的最小统计：只算全部 reviews，不受当前词库限制。
 * 新页面使用 getStatsDashboard；首页/旧调用继续走这里，避免行为变化。
 */
export async function getMinimalStats(db: IDBDatabase, now = Date.now()): Promise<MinimalStats> {
  const start = dayStart(now)
  const end = start + DAY_MS
  // D-211：review 与 pet 并行读取
  const [reviews, pet] = await Promise.all([
    getAll<ReviewRecord>(db, 'reviews', IDBKeyRange.bound(start, end), 'ts'),
    get<PetRecord>(db, 'pet', 'state'),
  ])

  const summary = summarise(reviews)

  return {
    today: {
      dayKey: localDayKey(new Date(now)),
      ...summary,
    },
    dayStreak: Math.max(0, Number(pet?.dayStreak ?? 0)),
  }
}
