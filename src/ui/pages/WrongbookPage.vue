<script setup lang="ts">
/**
 * 错题本（原型 jade-v3.html `data-screen="wrong"` / spec 05 §2 / 契约 §7）
 *
 * 结构**直接采用原型**（lightbar / content--vcenter / banner / chip--outline 排序 /
 * btn 全部重刷 / section-title / card list list--grid / list__item / chip--amber），
 * 样式全部来自 `src/ui/components.css`，本页不写 scoped（spec 14 §8.2 第 9 条）。
 *
 * 口径（spec 05 §2.3）：拼写错 3 次入本、连对 2 次出本、跳过强制入；不提供手动移出。
 * 数据只走 listWrongBook（契约 §7）。
 */
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { useApp } from '@/ui/composables/useApp'
import SheetShell from '@/ui/components/SheetShell.vue'
import { listWrongBook, listLeechWords, LEECH_THRESHOLD, type VocabularyItem, type LeechWord } from '@/services/learning/library'
import { userText } from '@/ui/composables/errorText'

const router = useRouter()
const app = useApp()

const loading = ref(true)
const error = ref('')
// D-211：条目与详情只整体替换，使用 shallowRef 避免深度代理整个错题列表
const items = shallowRef<VocabularyItem[]>([])
/** D-270 顽固词（leeches）：反复答错/遗忘达到阈值的词，拎出来重点攻。 */
const leech = shallowRef<LeechWord[]>([])
const sort = ref<'recent' | 'count'>('recent')
const detail = shallowRef<VocabularyItem>()
const detailOpen = ref(false)
const sourceName = computed(
  () => app.current.value?.meta.name ?? detail.value?.packId ?? '当前词库',
)

function openDetail(v: VocabularyItem): void {
  detail.value = v
  detailOpen.value = true
}

function closeDetail(): void {
  detailOpen.value = false
  detail.value = undefined
}

const SORTS = [
  ['recent', '按最近错误'],
  ['count', '按错误次数'],
] as const

const sorted = computed(() => {
  const rows = [...items.value]
  if (sort.value === 'count') rows.sort((a, b) => b.wrongCount - a.wrongCount)
  else rows.sort((a, b) => (b.wrongUpdatedAt ?? 0) - (a.wrongUpdatedAt ?? 0))
  return rows
})

function fmtTime(ts?: number): string {
  if (!ts) return '—'
  const d = new Date(ts)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${m}-${day}`
}

/** 跳过也会入本，但 wrongCount 不增加；不要把“错 0 次”误读成系统 bug。 */
function wrongLabel(v: VocabularyItem): string {
  return v.wrongCount > 0 ? `错 ${v.wrongCount} 次` : '跳过加入'
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    await app.boot()
    const db = app.db.value
    if (!db) return
    items.value = await listWrongBook(db)
    leech.value = await listLeechWords(db, {
      ...(app.currentPackId.value ? { packId: app.currentPackId.value } : {}),
    }).catch(() => [])
  } catch (e) {
    error.value = userText(e)
  } finally {
    loading.value = false
  }
}

function drill(eids: string[]): void {
  const packId = app.currentPackId.value
  if (!packId || eids.length === 0) return
  router.push({
    name: 'quiz',
    params: { packId },
    query: { kind: 'drill', eids: eids.join(',') },
  })
}

function drillAll(): void {
  drill(items.value.map((i) => i.eid))
}

function drillOne(v: VocabularyItem): void {
  closeDetail()
  drill([v.eid])
}

function back(): void {
  router.push({ name: 'words' })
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
          错题本
          <span class="topbar__sub">{{ items.length }} 词 · 背单词</span>
        </div>
      </div>
    </div>

    <div class="content content--vcenter">
      <section v-if="!loading && items.length" class="card wrong-summary" data-reveal style="--i: 0">
        <div class="wrong-summary__head">
          <span class="wrong-summary__num">{{ items.length }}</span>
          <span class="grow wrong-summary__copy">
            <b>个待巩固</b>
            <span class="meta">拼写连对 2 次自动移出；跳过也会进本。</span>
          </span>
          <img class="wrong-summary__art" src="/assets/generated/wrongbook@2x.webp" alt="" width="56" height="56" loading="lazy" decoding="async" />
        </div>
        <div class="row" role="group" aria-label="排序">
          <button
            v-for="s in SORTS"
            :key="s[0]"
            type="button"
            class="chip chip--outline"
            :class="{ 'is-on': sort === s[0] }"
            :aria-pressed="sort === s[0]"
            @click="sort = s[0]"
          >
            {{ s[1] }}
          </button>
        </div>
        <button class="btn btn--primary btn--block" type="button" @click="drillAll">
          全部重刷
        </button>
      </section>

      <div v-if="loading" class="stack" role="status" aria-live="polite" aria-busy="true">
        <div v-for="i in 4" :key="i" class="skeleton" />
        <p class="meta">正在读取错题…</p>
      </div>

      <div v-else-if="error" class="empty" role="alert">
        <p class="empty__title">错题本没能加载</p>
        <p class="meta">{{ error }}</p>
        <button class="btn btn--primary" type="button" @click="load">重试</button>
      </div>

      <div v-else-if="!items.length && !leech.length" class="empty" data-reveal style="--i: 0">
        <img class="empty__art" src="/assets/generated/emptyshelf-96@2x.webp" alt="" width="96" height="96" loading="lazy" decoding="async" />
        <p class="empty__title">错题本是空的</p>
        <p class="meta">拼写错 3 次或跳过单词会自动进来。</p>
        <button class="btn btn--primary" type="button" @click="router.push({ name: 'words' })">
          去背单词
        </button>
      </div>

      <template v-else>
        <!-- D-270 顽固词（Leech）：反复忘的词，拎出来重点攻 -->
        <section v-if="leech.length" class="card stack stack--sm">
          <div class="row row--between">
            <span class="card__title">顽固词</span>
            <span class="chip chip--coral">{{ leech.length }} 词</span>
          </div>
          <p class="meta">反复答错或遗忘达到 {{ LEECH_THRESHOLD }} 次的词，自动拎出来重点攻。</p>
          <div class="wrong-list">
            <div v-for="l in leech" :key="l.eid" class="wrong-row">
              <span class="wrong-row__main">
                <b>{{ l.w }}</b>
                <span class="meta">{{ l.zh }}</span>
              </span>
              <span class="wrong-row__side">
                <span class="chip chip--amber">忘 {{ Math.max(l.againCount, l.lapses) }} 次</span>
              </span>
            </div>
          </div>
          <button class="btn btn--primary btn--block" type="button" @click="drill(leech.map((l) => l.eid))">
            练这些顽固词
          </button>
        </section>

        <template v-if="items.length">
        <p class="section-title">待巩固单词</p>
        <div class="wrong-list">
          <button
            v-for="v in sorted"
            :key="v.eid"
            type="button"
            class="wrong-row"
            @click="openDetail(v)"
          >
            <span class="wrong-row__main">
              <b>{{ v.w }}</b>
              <span class="meta">{{ v.zh }}</span>
            </span>
            <span class="wrong-row__side">
              <span class="chip chip--amber">{{ wrongLabel(v) }}</span>
              <span class="meta">最近 {{ fmtTime(v.wrongUpdatedAt) }}</span>
            </span>
            <UIcon name="i-ph-caret-right" class="wrong-row__go" />
          </button>
        </div>

        <p class="meta center">目前这里只显示背单词的错题，其他模块的错题暂时不列。</p>
        </template>
      </template>
    </div>

    <SheetShell v-model:open="detailOpen" title="错题详情">
      <template v-if="detail">
        <span class="card__title">{{ detail.w }}</span>
        <span v-if="detail.ph" class="stem__ph">{{ detail.ph }}</span>
        <span class="stem__zh">{{ detail.zh }}</span>
        <span class="meta">
          来源：{{ sourceName }} · {{ wrongLabel(detail) }} · 最近
          {{ fmtTime(detail.wrongUpdatedAt) }}
        </span>
        <span class="meta">
          当前状态：{{ detail.bucket === 'mastered' ? '已掌握' : detail.bucket === 'learning' ? '学习中' : '未掌握' }}
        </span>
        <p class="meta">
          拼写连续答对 2 次会自动移出；跳过也会进错题本。重刷是非评分练习，不改 FSRS。
        </p>
        <div class="row">
          <button class="btn btn--primary btn--sm grow" type="button" @click="drillOne(detail)">
            重刷这个词
          </button>
          <button class="btn btn--secondary btn--sm" type="button" @click="closeDetail">
            关闭
          </button>
        </div>
      </template>
    </SheetShell>
  </section>
</template>
