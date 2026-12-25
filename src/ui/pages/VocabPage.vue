<script setup lang="ts">
/**
 * 词汇表（原型 jade-v3.html `data-screen="vocab"` / spec 05 §1 / 契约 §7）
 *
 * 结构**直接采用原型**（lightbar / search / chip--outline 筛选 / vlist vlist-grid /
 * vlist__row / vlist__meta / chip），样式全部来自 `src/ui/components.css`，
 * 本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 数据只走 listVocabulary（契约 §7），不直接读 cards 表。
 * 口径：未掌握 = 无卡或 state=New 且未首答；学习中 = 有卡未达掌握；已掌握 = state=Review 且达阈值。
 */
import { computed, nextTick, onMounted, onUpdated, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useVirtualizer, type VirtualItem } from '@tanstack/vue-virtual'
import { useApp } from '@/ui/composables/useApp'
import { useBackNav } from '@/ui/composables/useBackNav'
import { resetVocabFilters, useVocabFilters } from '@/ui/composables/vocabFilters'
import { listVocabulary, setFavorite, type VocabularyItem } from '@/services/learning/library'
import { lookupWord } from '@/services/reading/lookup'
import type { PoolEntry } from '@/core/pack'
import {
  canUseVocabWorker,
  listVocabularyInWorker,
} from '@/services/learning/vocab-worker-client'
import { userText } from '@/ui/composables/errorText'

const app = useApp()
const router = useRouter()
const backNav = useBackNav()

const loading = ref(true)
const error = ref('')
/** D-217：收藏等操作失败只做页内提示，不再用错误空态顶掉整张列表 */
const actionError = ref('')
// D-211：词汇条目只整体替换（load 后整体赋值），用 shallowRef 避免 1711 项被深度代理
const items = shallowRef<VocabularyItem[]>([])
// 筛选放模块级单例：返回本页时筛选与滚动位置保持一致，不会出现"换了内容却停在中间"
const { keyword, bucket, letter, expanded } = useVocabFilters()
/** D-222：首字母字母条默认折叠为一行触发 chip，展开后仍显示全部字母（不横滑、不缩小 44px 命中区） */
const alphaOpen = ref(false)
function pickLetter(next: string): void {
  letter.value = next
  alphaOpen.value = false
}

/**
 * D-293：首字母分组 = A–Z 字母 / 0–9 数字 / 其他符号（统一归 `#`）。
 * 释义里有些词以数字或符号开头（如 24-hour、a.m.、film/tv），原先只认 A–Z 会漏掉这些词。
 */
function alphaKey(word: string): string {
  const first = word.trim().charAt(0).toUpperCase()
  if (!first) return ''
  if (/[A-Z0-9]/.test(first)) return first
  return '#'
}
const busy = ref('')
/** D-212：虚拟滚动以页面 .content 为滚动容器，listRef/filterRef 用于测列表偏移 */
const contentRef = ref<HTMLElement | null>(null)
const listRef = ref<HTMLElement | null>(null)
const filterRef = ref<HTMLElement | null>(null)
const scrollMargin = ref(0)

const BUCKETS = [
  ['all', '全部'],
  ['new', '未掌握'],
  ['learning', '学习中'],
  ['mastered', '已掌握'],
] as const

const BUCKET_LABEL: Record<string, string> = {
  new: '未掌握',
  learning: '学习中',
  mastered: '已掌握',
}

const BUCKET_CHIP: Record<string, string> = {
  new: 'chip--outline',
  learning: 'chip--mint',
  mastered: '',
}

const filtered = computed(() => {
  let rows = items.value
  if (bucket.value !== 'all') rows = rows.filter((i) => i.bucket === bucket.value)
  if (letter.value) rows = rows.filter((i) => alphaKey(i.w) === letter.value)
  const kw = keyword.value.trim().toLowerCase()
  if (kw)
    rows = rows.filter(
      (i) =>
        i.w.toLowerCase().includes(kw) ||
        i.zh.includes(kw) ||
        (i.zhMore ?? []).some((z) => z.toLowerCase().includes(kw)),
    )
  return rows
})

const letters = computed(() => {
  const set = new Set<string>()
  for (const i of items.value) {
    const key = alphaKey(i.w)
    if (key) set.add(key)
  }
  const rank = (c: string): string => (/[A-Z]/.test(c) ? `0${c}` : /[0-9]/.test(c) ? `1${c}` : `2${c}`)
  return [...set].sort((a, b) => rank(a).localeCompare(rank(b)))
})

/**
 * D-168（2026-12-11）：平板竖屏左筛选栏实测空洞 606px——搜索 + 4 个 chip + 字母条
 * 只占到 348px，下面全是死白。填充必须用**真实增量信息**，不得拉伸卡片（D-168 修订）、
 * 也不得复制右列已有数字（D-148）。这里给筛选本身补计数：孩子按字母/按掌握度筛词时，
 * 「这个字母下有几个词」是筛选决策真正需要、此前却看不到的信息。
 */
const bucketCounts = computed(() => {
  const counts: Record<string, number> = { all: items.value.length, new: 0, learning: 0, mastered: 0 }
  for (const it of items.value) counts[it.bucket] = (counts[it.bucket] ?? 0) + 1
  return counts
})

/** D-212：列表在 .content 内的起点偏移；虚拟坐标 = 滚动容器内容坐标 */
function measureScrollMargin(): void {
  const list = listRef.value
  const scroller = contentRef.value
  if (!list || !scroller) return
  const offset =
    list.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
  const next = Math.max(0, Math.round(offset))
  if (next !== scrollMargin.value) scrollMargin.value = next
}

/**
 * D-212：@tanstack/vue-virtual 虚拟滚动（只渲染可见行 + overscan）。
 * estimateSize 用生产标准档实测行高 61px；大字体档（66.4px）等由 measureElement
 * 的 ResizeObserver 动态测高修正，不写死行高。
 */
const virtualizer = useVirtualizer(
  computed(() => ({
    count: filtered.value.length,
    getScrollElement: () => contentRef.value,
    estimateSize: () => 61,
    overscan: 5,
    scrollMargin: scrollMargin.value,
    getItemKey: (index: number) => filtered.value[index]?.eid ?? index,
  })),
)

const virtualRows = computed(() =>
  virtualizer.value
    .getVirtualItems()
    .map((virtualRow) => ({ virtualRow, item: filtered.value[virtualRow.index] }))
    .filter((row): row is { virtualRow: VirtualItem; item: VocabularyItem } => Boolean(row.item)),
)
const totalSize = computed(() => virtualizer.value.getTotalSize())

/**
 * 动态行高测量按官方 dynamic 示例：模板用 v-for 数组 ref 收集行元素，
 * 在 DOM 更新完成后统一 measureElement（一次布局），不在每行挂载的瞬间读
 * getBoundingClientRect——否则新行插入会逐行触发强制同步布局，滚动时
 * 整帧卡死（本机 4× CPU 实测 13fps → 批量测量后恢复）。
 */
const virtualItemEls = shallowRef<HTMLElement[]>([])
function measureRows(): void {
  virtualizer.value.measureElement(null)
  for (const el of virtualItemEls.value) {
    if (el) virtualizer.value.measureElement(el)
  }
}
onMounted(measureRows)
onUpdated(measureRows)

watch(listRef, (el, _previous, onCleanup) => {
  if (!el) return
  measureScrollMargin()
  const observer = new ResizeObserver(() => measureScrollMargin())
  if (contentRef.value) observer.observe(contentRef.value)
  if (filterRef.value) observer.observe(filterRef.value)
  onCleanup(() => observer.disconnect())
})

/** 筛选变化时收起详情并回到列表开头，避免详情显示已被筛掉的词。 */
watch([keyword, bucket, letter], async () => {
  expanded.value = null
  await nextTick()
  measureScrollMargin()
  const scroller = contentRef.value
  if (scroller && scroller.scrollTop > scrollMargin.value) {
    scroller.scrollTo({ top: scrollMargin.value })
  }
})

/**
 * D-242：全池查词。当前词库包没匹配、但完整基础词池里有这个词时，只读展示。
 * entries 表装的是完整池（install.ts 全量写入），lookupWord 直接命中全池；查词不写学习数据。
 */
const poolHit = ref<PoolEntry | null>(null)
const poolSearching = ref(false)
watch(keyword, async () => {
  poolHit.value = null
  const kw = keyword.value.trim()
  if (!kw || filtered.value.length) return
  const db = app.db.value
  if (!db) return
  poolSearching.value = true
  try {
    const result = await lookupWord(db, kw)
    if (result.status === 'found' && result.entry) poolHit.value = result.entry
  } catch {
    poolHit.value = null
  } finally {
    poolSearching.value = false
  }
})

const poolView = computed(() => {
  const e = poolHit.value
  if (!e) return null
  const strs = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  const rawEx = Array.isArray(e.examples) ? (e.examples as Array<Record<string, unknown>>) : []
  return {
    w: e.w,
    ph: typeof e.ph === 'string' ? e.ph : '',
    zh: e.zh ?? e.senses?.[0]?.zh ?? '',
    kidZh: typeof e.kidZh === 'string' ? e.kidZh : '',
    zhMore: strs(e.zhMore),
    forms: typeof e.forms === 'string' ? e.forms : '',
    examTags: strs(e.examTags),
    cefr: typeof e.cefr === 'string' ? e.cefr : '',
    examples: rawEx
      .map((x) => ({
        en: typeof x.en === 'string' ? x.en : '',
        zh: typeof x.zh === 'string' ? x.zh : '',
        ai: x.aiGenerated === true,
      }))
      .filter((x) => x.en)
      .slice(0, 3),
  }
})

const masteredCount = computed(() => items.value.filter((i) => i.bucket === 'mastered').length)
const hasFilters = computed(
  () => Boolean(keyword.value.trim()) || bucket.value !== 'all' || Boolean(letter.value),
)

/** D-217：虚拟行是 role=button，聚合可读标签（词 + 释义 + 状态 + 收藏） */
function rowLabel(item: VocabularyItem): string {
  return `${item.w}，${item.zh}，${BUCKET_LABEL[item.bucket] ?? ''}${item.fav ? '，已收藏' : ''}`
}

async function load(): Promise<void> {
  // D-212：已有数据时刷新（如收藏）不清空列表/滚动位置，只在首次或空列表时显示骨架
  if (!items.value.length) loading.value = true
  error.value = ''
  actionError.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    if (canUseVocabWorker()) {
      try {
        items.value = await listVocabularyInWorker()
      } catch {
        // Worker 不可用/异常时回退主线程，功能不受影响
        items.value = await listVocabulary(db)
      }
    } else {
      items.value = await listVocabulary(db)
    }
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

/** 点词跳独立单词详情页（D-242 修订：词汇表只留列表，详情独占整页，根治横屏左空右满） */
function openDetail(eid: string): void {
  router.push({ name: 'wordDetail', query: { eid } })
}

async function toggleFav(v: VocabularyItem): Promise<void> {
  const db = app.db.value
  const packId = String((v.card as { packId?: string } | undefined)?.packId ?? app.currentPackId.value ?? '')
  if (!db || !packId || busy.value) return
  busy.value = v.eid
  try {
    await setFavorite(db, { packId, eid: v.eid, fav: !v.fav })
    await load()
  } catch (e) {
    actionError.value = userText(e)
  } finally {
    busy.value = ''
  }
}

function back(): void {
  // 有应用内历史就回真实来路（从首页、我的或背词页进来都能正确返回）
  backNav.back({ name: 'words' })
}

onMounted(load)
</script>

<template>
  <section class="screen">
    <div class="lightbar">
      <div class="topbar">
        <button class="iconbtn iconbtn--plain" type="button" aria-label="返回" @click="back">
          <UIcon name="i-ph-caret-right" class="rotate-180" />
        </button>
        <div class="topbar__title">
          词汇表
          <span class="topbar__sub">{{ items.length }} 词 · 已掌握 {{ masteredCount }}</span>
        </div>
      </div>
    </div>

    <div
      ref="contentRef"
      class="content content--split content--col-b-plain content--col-b content--detail content--vocab"
    >
      <aside ref="filterRef" class="col-a col-a--alpha" aria-label="词汇筛选与索引">
      <label class="search">
        <UIcon name="i-ph-magnifying-glass" />
        <input
          v-model="keyword"
          class="input"
          type="search"
          placeholder="搜索单词或释义"
          aria-label="搜索单词或释义"
        />
      </label>

      <div class="row row--wrap" role="group" aria-label="筛选">
        <button
          v-for="b in BUCKETS"
          :key="b[0]"
          type="button"
          class="chip chip--outline"
          :class="{ 'is-on': bucket === b[0] }"
          :aria-pressed="bucket === b[0]"
          @click="bucket = b[0]"
        >
          {{ b[1] }} · {{ bucketCounts[b[0]] }}
        </button>
      </div>

      <button
        class="chip chip--outline"
        type="button"
        :class="{ 'is-on': letter !== '' }"
        :aria-expanded="alphaOpen"
        aria-controls="vocab-alpha-bar"
        @click="alphaOpen = !alphaOpen"
      >
        首字母：{{ letter || '全部' }}
        <UIcon :name="alphaOpen ? 'i-ph-caret-up' : 'i-ph-caret-down'" />
      </button>
      <div
        v-if="alphaOpen"
        id="vocab-alpha-bar"
        class="alpha-bar"
        role="group"
        aria-label="按首字母筛选"
      >
        <button
          type="button"
          class="chip chip--outline"
          :class="{ 'is-on': letter === '' }"
          :aria-pressed="letter === ''"
          @click="pickLetter('')"
        >
          全部
        </button>
        <button
          v-for="l in letters"
          :key="l"
          type="button"
          class="chip chip--outline"
          :class="{ 'is-on': letter === l }"
          :aria-pressed="letter === l"
          @click="pickLetter(l)"
        >
          {{ l === '#' ? '其他' : l }}
        </button>
      </div>

      <section class="card card--tint vocab-overview" aria-label="词汇概览">
        <p class="section-title">词汇概览</p>
        <p class="card__title">{{ items.length }} 词</p>
        <div class="wd-overview">
          <span class="wd-overview__row"><span>未掌握</span><b>{{ bucketCounts.new }}</b></span>
          <span class="wd-overview__row"><span>学习中</span><b>{{ bucketCounts.learning }}</b></span>
          <span class="wd-overview__row"><span>已掌握</span><b>{{ bucketCounts.mastered }}</b></span>
        </div>
        <p class="meta">点单词查看完整详情</p>
      </section>
      </aside>

      <div class="col-b">
      <div v-if="loading" class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取词汇…</p>
      </div>

      <div v-else-if="error" class="empty" role="alert">
        <p class="empty__title">词汇表没能加载</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="load">重试</button>
      </div>

      <div v-else-if="!filtered.length" class="stack" data-reveal style="--i: 0">
        <template v-if="poolView">
          <p class="meta" role="status">
            不在当前词库 · 全词池查词
          </p>
          <section class="card word-detail__head">
            <div class="row row--between">
              <span class="stack stack--sm">
                <b class="stem__word">{{ poolView.w }}</b>
                <span v-if="poolView.ph" class="stem__ph">{{ poolView.ph }}</span>
              </span>
            </div>
            <p class="stem__zh">{{ poolView.zh }}</p>
            <p v-if="poolView.kidZh" class="muted">{{ poolView.kidZh }}</p>
          </section>
          <section v-if="poolView.zhMore.length" class="card card--tint">
            <p class="section-title">中文多义项</p>
            <p v-for="(z, index) in poolView.zhMore" :key="index" class="meta">{{ z }}</p>
          </section>
          <section
            v-if="poolView.examTags.length || poolView.cefr || poolView.forms"
            class="card card--tint"
          >
            <p class="section-title">考纲与词形</p>
            <div v-if="poolView.examTags.length || poolView.cefr" class="row row--wrap">
              <span v-for="tag in poolView.examTags" :key="tag" class="chip chip--outline">
                {{ tag }}
              </span>
              <span v-if="poolView.cefr" class="chip chip--outline">{{ poolView.cefr }}</span>
            </div>
            <p v-if="poolView.forms" class="meta">词形：{{ poolView.forms }}</p>
          </section>
          <section v-if="poolView.examples.length" class="card word-detail__quote">
            <p class="section-title">例句</p>
            <template v-for="(ex, index) in poolView.examples" :key="index">
              <p class="ex__en">{{ ex.en }}</p>
              <p v-if="ex.zh" class="muted">
                {{ ex.zh }}<span v-if="ex.ai" class="meta"> · AI</span>
              </p>
            </template>
          </section>
        </template>
        <div v-else class="empty">
          <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
          <p class="empty__title">{{ hasFilters ? '没有匹配的单词' : '这个词库还没有单词' }}</p>
          <p class="meta">{{ hasFilters ? '换个筛选或关键词试试。' : '先学一轮，词汇表就会有内容。' }}</p>
          <button
            v-if="hasFilters"
            class="btn btn--secondary"
            type="button"
            @click="resetVocabFilters()"
          >
            清空筛选
          </button>
        </div>
      </div>

      <template v-else>

        <!-- D-217：列表摘要条（spec 14 §3.6.8），替代底部重复计数 -->
        <div class="list-summary">
          <p class="meta" role="status" aria-live="polite">
            {{
              hasFilters
                ? `筛选后 ${filtered.length} / 共 ${items.length} 词`
                : `共 ${items.length} 词`
            }}
          </p>
          <button
            v-if="hasFilters"
            class="link"
            type="button"
            @click="resetVocabFilters()"
          >
            清空筛选
          </button>
        </div>

        <p v-if="actionError" class="banner banner--error" role="alert">
          <UIcon name="i-ph-warning-circle-fill" />
          <span>{{ actionError }}</span>
        </p>

        <!-- D-212：虚拟滚动列表（@tanstack/vue-virtual）；外层 .vlist 仅作边框容器，
             行绝对定位在 .vlist__spacer 内，随 .content 页面滚动 -->
        <div ref="listRef" class="vlist vlist--rows" data-reveal style="--i: 0">
          <div class="vlist__spacer" :style="{ '--vlist-total': `${totalSize}px` }">
            <div
              v-for="row in virtualRows"
              :key="row.item.eid"
              ref="virtualItemEls"
              :data-index="row.virtualRow.index"
              class="vlist__row"
              :class="{
                'is-on': expanded === row.item.eid,
                'vlist__row--last': row.virtualRow.index === filtered.length - 1,
              }"
              :style="{ '--vlist-y': `${row.virtualRow.start - scrollMargin}px` }"
              role="button"
              tabindex="0"
              :aria-label="rowLabel(row.item)"
              :aria-posinset="row.virtualRow.index + 1"
              :aria-setsize="filtered.length"
              @click="openDetail(row.item.eid)"
              @keydown.enter.prevent="openDetail(row.item.eid)"
              @keydown.space.prevent="openDetail(row.item.eid)"
            >
              <span class="vlist__avatar" :class="`vlist__avatar--${row.item.bucket}`">
                {{ (row.item.w[0] || '').toUpperCase() }}
              </span>
              <span class="vlist__word">
                <b>{{ row.item.w }}</b>
                <span v-if="row.item.ph" class="vlist__ph">{{ row.item.ph }}</span>
              </span>
              <span class="vlist__meta">
                <span class="list__sub">{{ row.item.zh }}</span>
              </span>
              <!-- D-150：状态 chip 原先与释义一起塞在 .vlist__meta 内纵排，把该列顶到
                   52px、整行 69px。拆成独立列后行高降到 60px，释义列反而变宽。 -->
              <span class="chip" :class="BUCKET_CHIP[row.item.bucket]">
                {{ BUCKET_LABEL[row.item.bucket] }}
              </span>
              <button
                class="iconbtn vlist__fav"
                type="button"
                :aria-label="row.item.fav ? `取消收藏 ${row.item.w}` : `收藏 ${row.item.w}`"
                :aria-pressed="row.item.fav"
                :disabled="busy === row.item.eid"
                @click.stop="toggleFav(row.item)"
              >
                <UIcon :name="row.item.fav ? 'i-ph-star-fill' : 'i-ph-star'" />
              </button>
            </div>
          </div>
        </div>
      </template>
      </div>
    </div>
  </section>
</template>
