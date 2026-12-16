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
  dayStreak: number
  today: TodayStats
  modules: ModuleStats[]
}

export interface StatsDashboardOptions {
  range?: StatsRange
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
}

interface CardRecord {
  key?: string
  packId?: string
  eid?: string
  state?: number | null
  seen?: number | boolean
  stability?: number | null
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
  payload?: {
    score?: unknown
    total?: unknown
    byPart?: unknown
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

function rangeWindow(range: StatsRange, now: number): StatsRangeMeta {
  const start = dayStart(now)
  const end = start + DAY_MS
  if (range === 'today') return { id: range, label: '今日', from: start, to: end }
  if (range === '7d') return { id: range, label: '近 7 天', from: start - 6 * DAY_MS, to: end }
  if (range === '30d') return { id: range, label: '近 30 天', from: start - 29 * DAY_MS, to: end }
  return { id: range, label: '全部', from: 0, to: end }
}

function dayKeys(from: number, to: number): string[] {
  const keys: string[] = []
  const start = dayStart(from)
  for (let ts = start; ts < to; ts += DAY_MS) {
    // 用本地日期重新构造，避免夏令时切换导致 86400000 的累计偏移。
    const date = new Date(ts)
    keys.push(localDayKey(date))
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

function isScopedReview(review: ReviewRecord, packId: string | undefined): boolean {
  if (review.module !== undefined && review.module !== 'words') return false
  if (!packId) return false
  return typeof review.cardKey === 'string' && review.cardKey.startsWith(`w:${packId}:`)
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

function masteryOf(
  words: PackWordRecord[],
  cards: Map<string, CardRecord>,
  packId: string | undefined,
): MasteryBreakdown {
  let newCount = 0
  let learning = 0
  let mastered = 0
  for (const word of words) {
    const key = packId ? cardKeyFor(packId, word) : undefined
    const bucket = masteryBucket(key ? cards.get(key) : undefined)
    if (bucket === 'new') newCount += 1
    else if (bucket === 'learning') learning += 1
    else mastered += 1
  }
  const total = words.length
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
  words: PackWordRecord[],
  cards: Map<string, CardRecord>,
  packId: string | undefined,
  kind: 'weak' | 'forget' | 'wrong',
): Array<{ eid: string; count: number; lastAt?: number }> {
  if (!packId) return []
  const out: Array<{ eid: string; count: number; lastAt?: number }> = []
  for (const word of words) {
    const card = cards.get(cardKeyFor(packId, word))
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

async function resolvePack(
  db: IDBDatabase,
  packId?: string,
): Promise<{ packId?: string; pack?: PackRecord }> {
  let resolved = packId
  if (!resolved) {
    const settings = await get<{ currentPackId?: string }>(db, 'settings', 'learning')
    resolved = settings?.currentPackId
  }
  if (resolved) {
    const pack = await get<PackRecord>(db, 'packs', resolved)
    if (pack?.status === 'installed' && hasWordModule(pack)) return { packId: resolved, pack }
  }
  // 真题包与词包共用 packs 店（D-175）：统计只归属词包
  const packs = await getAll<PackRecord>(db, 'packs')
  const installed = packs.find((item) => item.status === 'installed' && hasWordModule(item))
  return { packId: installed?.packId, pack: installed }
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
  const { db, words, cards, packId, events, from, to, summary, today, trend, activity, dayStreak } =
    context
  const mastery = masteryOf(words, cards, packId)
  const weakAll = wordItems(words, cards, packId, 'weak')
  const forgetAll = wordItems(words, cards, packId, 'forget')
  const wrongAll = wordItems(words, cards, packId, 'wrong')
  const wordEids = new Set(words.map((word) => word.eid))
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
  const { packId, pack } = await resolvePack(db, options.packId)
  const words = uniqueWords(pack)

  // D-211：四个只读查询互不依赖，并行读取；cards 只读当前包前缀
  const cardsPrefix = packId ? `w:${packId}:` : ''
  const [reviews, cards, events, pet] = await Promise.all([
    getAll<ReviewRecord>(
      db,
      'reviews',
      IDBKeyRange.bound(window.from, window.to, false, true),
      'ts',
    ),
    packId
      ? getAll<CardRecord>(
          db,
          'cards',
          IDBKeyRange.bound(cardsPrefix, `${cardsPrefix}\uffff`),
        ).then(cardMap)
      : Promise.resolve(new Map<string, CardRecord>()),
    getAll<EventRecord>(
      db,
      'events',
      IDBKeyRange.bound(window.from, window.to, false, true),
      'ts',
    ),
    get<PetRecord>(db, 'pet', 'state'),
  ])

  const scoped = reviews.filter((review) => isScopedReview(review, packId))
  const summary = summarise(scoped)
  const todayWindow = rangeWindow('today', now)
  const todaySummary = summarise(
    scoped.filter(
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

  const trendDays = range === '30d' || range === 'all' ? 30 : 7
  const trendFrom = dayStart(now) - (trendDays - 1) * DAY_MS
  const trend = buildSeries(scoped, trendFrom, dayStart(now) + DAY_MS)
  const activity = buildSeries(scoped, dayStart(now) - 29 * DAY_MS, dayStart(now) + DAY_MS)

  const dayStreak = Math.max(0, Number(pet?.dayStreak ?? 0))

  const context: StatsModuleContext = {
    db,
    range,
    from: window.from,
    to: window.to,
    packId,
    packName: pack?.name,
    words,
    reviews: scoped,
    cards,
    events,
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
    packId,
    packName: pack?.name,
    dayStreak,
    today,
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
